/**
 * LiteLLM streaming support
 * Features: streaming responses, backpressure handling, error recovery
 */

import { Logger, generateRequestId, measureDuration } from "./logger";
import { AppError, ErrorType, classifyError } from "./errors";

export interface StreamChunk {
  type: "start" | "content" | "tool_call" | "end" | "error";
  content?: string;
  toolCall?: {
    name: string;
    arguments: string;
  };
  error?: {
    message: string;
    type: string;
  };
  metadata?: {
    model?: string;
    stopReason?: string;
    usage?: {
      promptTokens: number;
      completionTokens: number;
    };
  };
}

export async function* streamLLM(
  messages: any[],
  tools: any[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    onChunk?: (chunk: StreamChunk) => void;
  }
): AsyncGenerator<StreamChunk, void, unknown> {
  const startTime = Date.now();
  const requestId = generateRequestId();

  Logger.info("Starting LLM stream", {
    requestId,
    messageCount: messages.length,
    toolCount: tools.length
  });

  try {
    const res = await fetch(`${process.env.LITELLM_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer x",
        "X-Request-ID": requestId
      },
      body: JSON.stringify({
        model: options?.model || process.env.LITELLM_MODEL,
        messages,
        tools: tools.map(t => ({
          type: "function",
          function: {
            name: t.name,
            description: t.description,
            parameters: t.parameters
          }
        })),
        stream: true,
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens ?? 2000
      })
    });

    if (!res.ok) {
      throw new AppError(
        ErrorType.LLM_ERROR,
        `LLM API error: ${res.status} ${res.statusText}`,
        res.status,
        { endpoint: "chat/completions", requestId }
      );
    }

    if (!res.body) {
      throw new AppError(
        ErrorType.LLM_ERROR,
        "No response body from LLM",
        500,
        { requestId }
      );
    }

    // Emit start chunk
    const startChunk: StreamChunk = { type: "start" };
    yield startChunk;
    options?.onChunk?.(startChunk);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          // Process any remaining buffer
          if (buffer.trim()) {
            processStreamLine(buffer, requestId, options?.onChunk);
          }

          // Emit end chunk
          const endChunk: StreamChunk = {
            type: "end",
            metadata: {
              duration: measureDuration(startTime)
            }
          };
          yield endChunk;
          options?.onChunk?.(endChunk);

          Logger.info("LLM stream completed", {
            requestId,
            duration: measureDuration(startTime)
          });
          break;
        }

        buffer += decoder.decode(value, { stream: true });

        // Process complete lines
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.trim()) {
            const chunk = processStreamLine(line, requestId, options?.onChunk);
            if (chunk) {
              yield chunk;
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  } catch (error) {
    const appError = classifyError(error);

    Logger.error("LLM stream error", appError.originalError, {
      requestId,
      duration: measureDuration(startTime),
      errorType: appError.type
    });

    const errorChunk: StreamChunk = {
      type: "error",
      error: {
        message: appError.message,
        type: appError.type
      }
    };

    yield errorChunk;
    options?.onChunk?.(errorChunk);
  }
}

/**
 * Process individual stream lines
 */
function processStreamLine(
  line: string,
  requestId: string,
  onChunk?: (chunk: StreamChunk) => void
): StreamChunk | null {
  try {
    if (!line.startsWith("data: ")) {
      return null;
    }

    const data = line.slice(6);

    if (data === "[DONE]") {
      return null;
    }

    const parsed = JSON.parse(data);
    const delta = parsed.choices?.[0]?.delta;

    if (!delta) {
      return null;
    }

    let chunk: StreamChunk | null = null;

    // Handle content chunks
    if (delta.content) {
      chunk = {
        type: "content",
        content: delta.content
      };
    }

    // Handle tool calls
    if (delta.tool_calls) {
      const toolCall = delta.tool_calls[0];
      chunk = {
        type: "tool_call",
        toolCall: {
          name: toolCall.function.name,
          arguments: toolCall.function.arguments
        }
      };
    }

    if (chunk) {
      onChunk?.(chunk);
    }

    return chunk;
  } catch (error) {
    Logger.warn("Failed to parse stream line", {
      requestId,
      lineLength: line.length,
      error: String(error)
    });
    return null;
  }
}

/**
 * Non-streaming LLM call (for backward compatibility)
 */
export async function callLLM(
  messages: any[],
  tools: any[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
  }
): Promise<any> {
  const startTime = Date.now();
  const requestId = generateRequestId();

  Logger.debug("Calling LLM", {
    requestId,
    messageCount: messages.length,
    toolCount: tools.length
  });

  try {
    const res = await fetch(`${process.env.LITELLM_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer x",
        "X-Request-ID": requestId
      },
      body: JSON.stringify({
        model: options?.model || process.env.LITELLM_MODEL,
        messages,
        tools: tools.map(t => ({
          type: "function",
          function: {
            name: t.name,
            description: t.description,
            parameters: t.parameters
          }
        })),
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens ?? 2000
      })
    });

    if (!res.ok) {
      throw new AppError(
        ErrorType.LLM_ERROR,
        `LLM API error: ${res.status} ${res.statusText}`,
        res.status,
        { requestId }
      );
    }

    const response = await res.json();

    Logger.info("LLM call completed", {
      requestId,
      duration: measureDuration(startTime),
      model: response.model,
      usage: response.usage
    });

    return response;
  } catch (error) {
    const appError = classifyError(error);

    Logger.error("LLM call failed", appError.originalError, {
      requestId,
      duration: measureDuration(startTime),
      errorType: appError.type
    });

    throw appError;
  }
}
