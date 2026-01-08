/**
 * Streaming chat endpoint
 * Returns SSE (Server-Sent Events) for real-time updates
 */

import { retrieveMemory, storeMemory } from "@/lib/memu";
import { tools } from "@/lib/tools";
import { agents } from "@/lib/agents";
import { routeAgent } from "@/lib/router";
import { getUserFromRequest } from "@/lib/auth";
import { Logger, generateRequestId, measureDuration } from "@/lib/logger";
import { streamLLM, StreamChunk } from "@/lib/litellm";
import { classifyError, validateRequiredFields } from "@/lib/errors";

export async function POST(req: Request) {
  const requestId = generateRequestId();
  const startTime = Date.now();

  Logger.info("Streaming chat request received", { requestId });

  try {
    // Extract and validate user
    const tokenUser = getUserFromRequest(req);
    const { userId, message } = await req.json();
    const finalUserId = tokenUser || userId;

    validateRequiredFields(
      { finalUserId, message },
      ["finalUserId", "message"]
    );

    Logger.info("Streaming user validated", {
      requestId,
      userId: finalUserId,
      messageLength: message.length
    });

    // Route to agent
    const agentKey = routeAgent(message);
    const agentConfig = agents[agentKey];

    // Retrieve memory
    let memory: any[] = [];
    try {
      memory = await retrieveMemory(finalUserId, message);
    } catch (error) {
      Logger.warn("Failed to retrieve memory for streaming", { requestId });
    }

    // Build messages
    const messages: any[] = [
      {
        role: "system",
        content: agentConfig.system
      },
      ...memory.map((m: any) => ({ role: "system", content: m.content })),
      { role: "user", content: message }
    ];

    // Create readable stream
    const { readable, writable } = new TransformStream<string>();
    const writer = writable.getWriter();

    // Send data in background
    (async () => {
      try {
        let fullReply = "";

        for await (const chunk of streamLLM(messages, tools)) {
          const sseData = `data: ${JSON.stringify({
            ...chunk,
            requestId,
            agent: agentKey
          })}\n\n`;

          await writer.write(sseData);

          if (chunk.type === "content") {
            fullReply += chunk.content || "";
          }
        }

        // Store memory
        try {
          if (fullReply.trim()) {
            await Promise.all([
              storeMemory(finalUserId, `User: ${message}`),
              storeMemory(finalUserId, `Assistant: ${fullReply}`)
            ]);

            Logger.info("Streaming memory stored", { requestId });
          }
        } catch (error) {
          Logger.warn("Failed to store streaming memory", { requestId });
        }

        Logger.info("Streaming completed", {
          requestId,
          replyLength: fullReply.length,
          duration: measureDuration(startTime)
        });

        await writer.write(
          `data: ${JSON.stringify({
            type: "complete",
            requestId,
            duration: measureDuration(startTime)
          })}\n\n`
        );
      } catch (error) {
        const appError = classifyError(error);

        Logger.error("Streaming error", appError.originalError, {
          requestId,
          errorType: appError.type
        });

        await writer.write(
          `data: ${JSON.stringify({
            type: "error",
            error: appError.message,
            errorType: appError.type,
            requestId
          })}\n\n`
        );
      } finally {
        await writer.close();
      }
    })();

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        "X-Request-ID": requestId
      }
    });
  } catch (error) {
    const appError = classifyError(error);

    Logger.error("Streaming request setup failed", appError.originalError, {
      requestId
    });

    return Response.json(
      {
        error: appError.message,
        type: appError.type,
        requestId
      },
      { status: appError.statusCode }
    );
  }
}
