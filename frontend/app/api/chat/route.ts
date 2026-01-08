import { retrieveMemory, storeMemory } from "@/lib/memu";
import { tools } from "@/lib/tools";
import { agents } from "@/lib/agents";
import { routeAgent } from "@/lib/router";
import { getUserFromRequest } from "@/lib/auth";
import { Logger, generateRequestId, measureDuration } from "@/lib/logger";
import { callLLM, streamLLM } from "@/lib/litellm";
import { AppError, ErrorType, classifyError, validateRequiredFields } from "@/lib/errors";

async function executeToolCall(
  toolName: string,
  toolArgs: any,
  requestId: string
): Promise<any> {
  const tool = tools.find(t => t.name === toolName);

  if (!tool) {
    Logger.warn("Tool not found", {
      requestId,
      toolName
    });
    return {
      error: `Tool '${toolName}' not found`
    };
  }

  try {
    Logger.info("Executing tool", {
      requestId,
      toolName,
      argsLength: JSON.stringify(toolArgs).length
    });

    const result = await tool.handler(toolArgs);

    Logger.info("Tool execution completed", {
      requestId,
      toolName,
      resultLength: JSON.stringify(result).length
    });

    return result;
  } catch (error) {
    Logger.error("Tool execution failed", error as Error, {
      requestId,
      toolName
    });

    return {
      error: `Tool execution failed: ${String(error)}`
    };
  }
}

async function processToolLoop(
  initialMessages: any[],
  requestId: string,
  maxIterations: number = 5
): Promise<{
  response: any;
  messages: any[];
  iterations: number;
}> {
  let messages = [...initialMessages];
  let response = await callLLM(messages, tools);
  let iterations = 0;

  while (
    response.choices?.[0]?.finish_reason === "tool_calls" &&
    iterations < maxIterations
  ) {
    iterations++;

    const call = response.choices[0].message?.tool_calls?.[0];
    if (!call) break;

    Logger.info("Processing tool call", {
      requestId,
      iteration: iterations,
      toolName: call.function.name
    });

    const args = JSON.parse(call.function.arguments || "{}");
    const result = await executeToolCall(call.function.name, args, requestId);

    messages.push(response.choices[0].message);
    messages.push({
      role: "tool",
      tool_call_id: call.id,
      content: JSON.stringify(result)
    });

    response = await callLLM(messages, tools);
  }

  if (iterations >= maxIterations) {
    Logger.warn("Tool loop max iterations reached", {
      requestId,
      maxIterations
    });
  }

  return { response, messages, iterations };
}

export async function POST(req: Request) {
  const requestId = generateRequestId();
  const startTime = Date.now();

  Logger.info("Chat request received", {
    requestId,
    method: req.method,
    contentType: req.headers.get("content-type")
  });

  try {
    // Extract and validate user
    const tokenUser = getUserFromRequest(req);
    const { userId, message } = await req.json();
    const finalUserId = tokenUser || userId;

    validateRequiredFields(
      { finalUserId, message },
      ["finalUserId", "message"]
    );

    Logger.info("User validated", {
      requestId,
      userId: finalUserId,
      messageLength: message.length
    });

    // Route to agent
    const agentKey = routeAgent(message);
    const agentConfig = agents[agentKey];

    Logger.info("Agent selected", {
      requestId,
      agent: agentKey
    });

    // Retrieve memory
    let memory: any[] = [];
    try {
      memory = await retrieveMemory(finalUserId, message);
      Logger.info("Memory retrieved", {
        requestId,
        memoryCount: memory.length
      });
    } catch (error) {
      Logger.warn("Failed to retrieve memory", {
        requestId,
        error: String(error)
      });
      // Continue without memory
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

    Logger.debug("Messages prepared", {
      requestId,
      messageCount: messages.length
    });

    // Process with tool loop
    const { response, messages: finalMessages, iterations } = await processToolLoop(
      messages,
      requestId
    );

    const reply = response.choices?.[0]?.message?.content || "No response generated";

    Logger.info("Chat processing completed", {
      requestId,
      toolIterations: iterations,
      replyLength: reply.length,
      duration: measureDuration(startTime)
    });

    // Store memory
    try {
      await Promise.all([
        storeMemory(finalUserId, `User: ${message}`),
        storeMemory(finalUserId, `Assistant: ${reply}`)
      ]);

      Logger.info("Memory stored", {
        requestId,
        userId: finalUserId
      });
    } catch (error) {
      Logger.warn("Failed to store memory", {
        requestId,
        error: String(error)
      });
      // Don't fail the entire request
    }

    const responseData = {
      reply,
      agent: agentKey,
      userId: finalUserId,
      requestId,
      duration: measureDuration(startTime)
    };

    Logger.info("Chat request completed successfully", {
      requestId,
      duration: measureDuration(startTime)
    });

    return Response.json(responseData);
  } catch (error) {
    const appError = classifyError(error);

    Logger.error("Chat request failed", appError.originalError, {
      requestId,
      errorType: appError.type,
      duration: measureDuration(startTime)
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
