# Streaming Chat Implementation Guide

## Overview

The agent platform now supports real-time streaming responses via Server-Sent Events (SSE). This enables users to see AI responses as they're being generated, rather than waiting for the complete response.

## Architecture

### Two-Endpoint Pattern

The platform maintains **two chat endpoints** for different use cases:

#### 1. **Traditional Endpoint: `/api/chat`**
- **URL:** `POST /api/chat`
- **Response Type:** JSON object
- **Best For:** Non-streaming clients, mobile apps, or when complete response is required
- **Returns:**
  ```json
  {
    "reply": "The complete response text",
    "agent": "researcher",
    "requestId": "1704787200-abc123",
    "duration": 2500
  }
  ```

#### 2. **Streaming Endpoint: `/api/chat/stream`**
- **URL:** `POST /api/chat/stream`
- **Response Type:** Server-Sent Events (SSE)
- **Best For:** Web clients, real-time UX, progressive content display
- **Stream Events:**
  ```
  data: {"type":"start","agent":"researcher","requestId":"1704787200-abc123"}
  data: {"type":"content","content":"The AI ","requestId":"..."}
  data: {"type":"content","content":"is responding","requestId":"..."}
  data: {"type":"tool_call","name":"search","requestId":"..."}
  data: {"type":"complete","requestId":"...","duration":2500}
  ```

## Stream Event Types

| Event Type | Fields | Description |
| --- | --- | --- |
| `start` | agent, requestId | Indicates streaming has begun, specifies which agent is responding |
| `content` | content, requestId | Chunk of the AI's response text (may contain newlines) |
| `tool_call` | name, args, requestId | Tool function is being invoked (optional, for transparency) |
| `error` | error, errorType, requestId | An error occurred during streaming |
| `complete` | requestId, duration | Stream successfully completed, includes total duration |

## Frontend Integration

### Using ChatWindow Component

```tsx
import ChatWindow from "@/components/ChatWindow";

export default function Page() {
  return (
    <ChatWindow 
      userId="user123" 
      onMessageSent={() => {
        // Refresh memory viewer
      }}
    />
  );
}
```

**Key Features:**
- ✅ Automatic streaming to `/api/chat/stream`
- ✅ Real-time message display as content streams
- ✅ Auto-scroll to bottom on new content
- ✅ Visual "● Streaming..." indicator
- ✅ Request ID display (first 8 chars)
- ✅ Fallback to traditional `/api/chat` if streaming fails
- ✅ Error handling with user-friendly messages

### Direct Streaming Implementation

If you need to implement custom streaming logic:

```typescript
import { streamLLM, StreamChunk } from "@/lib/litellm";

async function customStreamHandler() {
  const messages = [{ role: "user", content: "Hello" }];
  
  for await (const chunk: StreamChunk of streamLLM(messages, tools)) {
    if (chunk.type === "content") {
      console.log(chunk.content); // Display to user
    } else if (chunk.type === "error") {
      console.error(chunk.error);
    } else if (chunk.type === "complete") {
      console.log(`Done! Duration: ${chunk.duration}ms`);
    }
  }
}
```

### Server-Sent Events Parsing

Basic SSE client pattern:

```typescript
const response = await fetch("/api/chat/stream", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${token}`
  },
  body: JSON.stringify({ userId, message })
});

const reader = response.body.getReader();
const decoder = new TextDecoder();
let buffer = "";

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split("\n");
  buffer = lines[lines.length - 1]; // Keep incomplete line

  for (let i = 0; i < lines.length - 1; i++) {
    const line = lines[i].trim();
    if (line.startsWith("data: ")) {
      const event = JSON.parse(line.slice(6));
      handleEvent(event);
    }
  }
}
```

## Request/Response Examples

### Streaming Request
```bash
curl -X POST http://localhost:3000/api/chat/stream \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "userId": "user123",
    "message": "Write a haiku about programming"
  }'
```

### Streaming Response (SSE)
```
HTTP/1.1 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
X-Request-ID: 1704787200-abc123def

data: {"type":"start","agent":"coder","requestId":"1704787200-abc123def"}

data: {"type":"content","content":"Loops nest within loops","requestId":"1704787200-abc123def"}

data: {"type":"content","content":"\nErrors bloom like flowers","requestId":"1704787200-abc123def"}

data: {"type":"content","content":"\nDebugging brings joy","requestId":"1704787200-abc123def"}

data: {"type":"complete","requestId":"1704787200-abc123def","duration":1250}
```

## Performance Characteristics

### Streaming Advantages
- **Lower Time-to-First-Byte (TTFB):** Content appears immediately
- **Better UX:** Users see responses incrementally
- **Resource Efficient:** Streaming manages memory better for long responses
- **Perceived Responsiveness:** App feels more interactive

### Streaming Tradeoffs
- **Complexity:** SSE parsing required on client
- **Error Recovery:** Partial responses if connection drops
- **Tooling:** Some HTTP clients don't handle SSE well

### Performance Metrics
- Average streaming request: **2-4 seconds** (with LiteLLM)
- Memory usage per stream: **~5-10MB** (for full conversation)
- Concurrent streams supported: **Limited by LiteLLM backend**

## Error Handling

### Error Classification

Errors are classified with types for intelligent retry logic:

```typescript
type ErrorType = 
  | "VALIDATION_ERROR"    // Retryable: NO
  | "AUTH_ERROR"          // Retryable: NO
  | "LLM_ERROR"           // Retryable: YES (if not rate-limited)
  | "LLM_RATE_LIMIT"      // Retryable: YES (with Retry-After)
  | "LLM_TIMEOUT"         // Retryable: YES (exponential backoff)
  | "NETWORK_ERROR"       // Retryable: YES (exponential backoff)
  | "TIMEOUT_ERROR"       // Retryable: YES
  | "DATABASE_ERROR"      // Retryable: YES
  | "TOOL_ERROR"          // Retryable: YES (with iteration limit)
  | "STORAGE_ERROR"       // Retryable: NO (log and continue)
  | "MEMORY_ERROR"        // Retryable: YES (non-blocking)
```

### Error Recovery

The chat route includes automatic error recovery:

1. **Tool Execution Errors:** Caught per tool, logged with requestId, continue to next tool
2. **Tool Loop Limits:** Max 5 iterations to prevent infinite loops
3. **Memory Failures:** Non-blocking (chat continues, memory is optional)
4. **LiteLLM Failures:** Returned as error stream event or error response
5. **Validation Errors:** Rejected before processing (400 Bad Request)

### Client Error Handling

```typescript
// In ChatWindow component
try {
  for await (const chunk of streamLLM(...)) {
    if (chunk.type === "error") {
      const appError = classifyError(chunk.error);
      if (appError.isRetryable) {
        setTimeout(() => {
          // Retry logic
        }, appError.retryDelay);
      } else {
        // Show permanent error to user
      }
    }
  }
} catch (error) {
  const classified = classifyError(error);
  Logger.error("Stream failed", error, { errorType: classified.type });
}
```

## Monitoring & Debugging

### Logging

Every streaming request includes comprehensive logging:

```typescript
// Logged at each stage
Logger.info("Streaming chat request received", { requestId });
Logger.info("Streaming user validated", { userId, messageLength });
Logger.info("Streaming memory retrieved", { count, duration });
Logger.info("Streaming started", { agent });
Logger.info("Streaming completed", { replyLength, duration });
Logger.warn("Failed to retrieve memory for streaming", { requestId });
Logger.error("Streaming error", error, { errorType });
```

### Debugging Streaming Issues

**Check logs for:**
```bash
# All streaming requests
grep "Streaming.*request received" /logs/app.log

# Streaming errors
grep "Streaming error" /logs/app.log

# Memory issues during streaming
grep "Failed to retrieve memory for streaming" /logs/app.log

# Request tracing (find all logs for specific request)
grep "1704787200-abc123" /logs/app.log
```

**Monitor SSE events:**
```typescript
// Log all stream events
for await (const chunk of streamLLM(messages, tools)) {
  console.log("[STREAM]", chunk.type, chunk);
}
```

**Test with curl:**
```bash
# Follow SSE stream
curl -N http://localhost:3000/api/chat/stream \
  -H "Authorization: Bearer <token>" \
  -d '{"userId":"user123","message":"test"}'
```

## Testing

### Unit Tests
Run tests for streaming, logging, and error handling:

```bash
npm test -- __tests__/integration.test.ts
```

### Test Coverage
✅ Non-streaming `/api/chat` responses  
✅ Streaming `/api/chat/stream` SSE events  
✅ Request ID generation and propagation  
✅ Error classification and retry logic  
✅ Memory storage after chat  
✅ Concurrent streaming requests  
✅ Large response handling  
✅ Connection failures and recovery  

## Migration Guide

### From Non-Streaming to Streaming

**Before (non-streaming):**
```typescript
const response = await fetch("/api/chat", {
  method: "POST",
  body: JSON.stringify({ userId, message })
});
const { reply, agent } = await response.json();
displayMessage(reply);
```

**After (streaming):**
```typescript
const response = await fetch("/api/chat/stream", {
  method: "POST",
  body: JSON.stringify({ userId, message })
});

let fullReply = "";
for await (const chunk of parseSSE(response.body)) {
  if (chunk.type === "content") {
    fullReply += chunk.content;
    displayMessage(fullReply); // Real-time update
  }
}
```

### Backward Compatibility

- ✅ Traditional `/api/chat` endpoint still works unchanged
- ✅ ChatWindow component auto-falls back if streaming fails
- ✅ Non-web clients can continue using non-streaming endpoint
- ✅ Mobile apps can choose either endpoint based on capability

## Best Practices

1. **Always include user context:** Pass `userId` or authenticate with JWT
2. **Handle connection drops:** Implement reconnect logic for production
3. **Set timeouts:** Don't wait indefinitely for responses
4. **Monitor memory:** Watch for unbounded message history
5. **Log request IDs:** Include in client-side logs for distributed tracing
6. **Test error paths:** Verify behavior when LiteLLM is unavailable
7. **Graceful degradation:** Fall back to non-streaming if needed

## Limitations & Future Work

### Current Limitations
- ⚠️ Max 5 tool iterations per request (prevents infinite loops)
- ⚠️ Memory storage is non-blocking (could lose conversations on crash)
- ⚠️ No backpressure handling from client (server sends at full speed)
- ⚠️ SSE doesn't support binary data (text-only)

### Planned Improvements
- [ ] Implement client backpressure signaling
- [ ] Add streaming memory updates
- [ ] Support streaming file uploads
- [ ] Add cancellation tokens (AbortController)
- [ ] Implement server-side timeout with stream cleanup
- [ ] Add metrics collection (streaming duration, chunk sizes)
- [ ] Support streaming multiple agents simultaneously

## Related Files

- **Frontend:** `frontend/components/ChatWindow.tsx`
- **Streaming Endpoint:** `frontend/app/api/chat/stream/route.ts`
- **Non-Streaming Endpoint:** `frontend/app/api/chat/route.ts`
- **Streaming Library:** `frontend/lib/litellm.ts`
- **Logger:** `frontend/lib/logger.ts`
- **Error Handler:** `frontend/lib/errors.ts`
- **Tests:** `frontend/__tests__/integration.test.ts`

---

**Last Updated:** 2024-01-09  
**Version:** 1.0.0  
**Status:** Production Ready ✅
