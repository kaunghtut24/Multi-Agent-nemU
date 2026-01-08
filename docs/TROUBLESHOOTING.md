# Troubleshooting Guide

## Common Issues & Solutions

### 1. Chat Endpoint Returns 401 Unauthorized

**Symptoms:**
```json
{
  "error": "Unauthorized",
  "type": "AUTH_ERROR",
  "requestId": "1704787200-abc123"
}
```

**Root Causes:**
- Missing Authorization header
- Invalid or expired JWT token
- Token signed with wrong secret

**Solutions:**

a) **Check token format:**
```bash
# Token should be: Authorization: Bearer <token>
# NOT: Authorization: <token>

curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/chat
```

b) **Verify token is valid:**
```bash
# Decode JWT (install jq first)
echo $TOKEN | cut -d'.' -f2 | base64 -D | jq .

# Check expiration (exp field)
# Should be greater than current timestamp
```

c) **Get new token:**
```bash
curl -X POST http://localhost:9000/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "your-username",
    "password": "your-password"
  }'

# Response includes "token" field
```

d) **Check auth service is running:**
```bash
docker-compose ps auth
# Should show "Up"

curl http://localhost:9000/health
# Should return 200
```

---

### 2. Chat Returns VALIDATION_ERROR (400)

**Symptoms:**
```json
{
  "error": "Missing required field: message",
  "type": "VALIDATION_ERROR",
  "statusCode": 400
}
```

**Root Causes:**
- Missing required fields in request body
- Empty message string
- Invalid user ID format

**Solutions:**

a) **Verify request body:**
```bash
# WRONG:
curl -X POST http://localhost:3000/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"userId":"user1"}'  # Missing message!

# CORRECT:
curl -X POST http://localhost:3000/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user1",
    "message": "Hello world"
  }'
```

b) **Check field types:**
```bash
# message must be a string (not null, not array)
# userId must be a string

# JSON validation
cat request.json | jq .
# Should show valid JSON structure
```

c) **Message must not be empty:**
```bash
# WRONG - empty string
"message": ""

# CORRECT - non-empty string
"message": "Hello"
```

---

### 3. LiteLLM Connection Fails (NETWORK_ERROR)

**Symptoms:**
```json
{
  "error": "Failed to connect to LiteLLM service",
  "type": "NETWORK_ERROR",
  "context": {
    "retryAfter": 2000,
    "service": "litellm"
  }
}
```

**Root Causes:**
- LiteLLM service not running
- Port 4000 not accessible
- Network connectivity issue
- Wrong LiteLLM URL in environment

**Solutions:**

a) **Check LiteLLM is running:**
```bash
docker-compose ps litellm
# Should show "Up" status

# Check health endpoint
curl http://localhost:4000/health
```

b) **Restart LiteLLM:**
```bash
docker-compose restart litellm

# Wait for it to be ready
sleep 5
curl http://localhost:4000/health
```

c) **Check environment variable:**
```bash
# In .env.local or .env
cat frontend/.env.local | grep LITELLM_URL

# Should be: http://litellm:4000 (or your production URL)
# NOT: http://localhost:4000 (inside Docker)
```

d) **Check Docker networking:**
```bash
# All services in same docker-compose network
docker network ls | grep agent_platform

# Test connectivity from frontend
docker-compose exec frontend ping litellm
```

e) **Check LiteLLM logs:**
```bash
docker-compose logs litellm | tail -50

# Look for errors like:
# - "Address already in use" → port conflict
# - "Connection refused" → service not ready
# - "Model not found" → configuration issue
```

---

### 4. Streaming Returns Empty/Incomplete Response

**Symptoms:**
- SSE stream starts but stops mid-response
- Client sees only partial content
- "Stream ended prematurely" error

**Root Causes:**
- Client connection timeout
- Server timeout during streaming
- LiteLLM connection lost mid-stream
- Firewall/proxy closing connection

**Solutions:**

a) **Check for timeouts:**
```bash
# Increase fetch timeout on client
const controller = new AbortController();
const timeout = setTimeout(() => {
  controller.abort();
}, 60000); // 60 second timeout

const response = await fetch("/api/chat/stream", {
  signal: controller.signal
});
```

b) **Verify SSE stream format:**
```bash
# Stream should have this format:
# data: {json_event}
# (blank line)

# Test streaming manually
curl -N http://localhost:3000/api/chat/stream \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"test","message":"hello"}' \
  -v

# Look for "data:" prefixed lines
```

c) **Check for network interruptions:**
```bash
# Monitor network during streaming
tcpdump -i eth0 -n 'tcp port 3000'

# Look for RST (connection reset) packets
```

d) **Check streaming endpoint logs:**
```bash
docker-compose logs frontend | grep "Streaming"

# Should see:
# "Streaming chat request received"
# "Streaming completed"
```

---

### 5. Memory Not Storing (STORAGE_ERROR)

**Symptoms:**
- Chat works but memory is empty
- Error: "Failed to store memory"
- Memory count is 0 even after multiple chats

**Root Causes:**
- Qdrant vector DB not running
- Memory storage is failing silently
- User ID mismatch in memory storage
- Embedding service not working

**Solutions:**

a) **Check Qdrant is running:**
```bash
docker-compose ps qdrant
# Should show "Up"

curl http://localhost:6333/readiness
# Should return 200 OK
```

b) **Check Qdrant has data:**
```bash
# List collections
curl http://localhost:6333/collections

# Should have a "memories" collection
# Or similar user data storage

# Count points in collection
curl http://localhost:6333/collections/memories/points/count
# Should show number of stored memories
```

c) **Verify memory endpoint works:**
```bash
curl http://localhost:3000/api/memory \
  -H "Authorization: Bearer $TOKEN"

# Should return entries array
# If empty, memory storage is failing
```

d) **Check memory logs:**
```bash
docker-compose logs memu | tail -50

# Look for embedding errors
# Connection errors to Qdrant
# User ID mismatches
```

e) **Debug memory storage:**
```bash
# Add console logs to storeMemory function
# frontend/lib/memu.ts

// Before deployment:
Logger.info("Storing memory", {
  userId,
  contentLength: content.length
});
```

f) **Restart memory services:**
```bash
docker-compose restart memu qdrant

# Wait for initialization
sleep 10

# Test again
curl http://localhost:3000/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"userId":"test","message":"test"}'
```

---

### 6. High Response Times (Performance Issue)

**Symptoms:**
- Requests taking > 10 seconds
- SSE streaming is very slow
- Multiple requests timeout

**Root Causes:**
- LiteLLM overloaded
- Qdrant queries slow
- System resources exhausted
- Network latency

**Solutions:**

a) **Check resource usage:**
```bash
# CPU and memory
docker stats --no-stream

# LiteLLM high CPU?
# Qdrant high memory?
# Frontend high memory?

# Identify bottleneck
```

b) **Monitor request duration:**
```bash
docker-compose logs frontend | grep duration

# Look for requests taking > 5000ms
# Note which ones (chat vs memory vs tools)
```

c) **Check LiteLLM performance:**
```bash
# Test direct LiteLLM call
curl -X POST http://localhost:4000/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-3.5-turbo",
    "messages": [{"role":"user","content":"hello"}]
  }' \
  -w "\nTotal time: %{time_total}s\n"

# If LiteLLM is slow, that's the bottleneck
```

d) **Optimize Qdrant queries:**
```bash
# Check Qdrant performance
curl http://localhost:6333/collections/memories \
  -w "\nTotal time: %{time_total}s\n"

# Large collection? Limit search results
# In retrieveMemory function, reduce limit parameter
```

e) **Scale resources:**
```bash
# Increase container limits in docker-compose.yml
services:
  litellm:
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 4G
  
  qdrant:
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 4G
```

f) **Enable caching:**
```bash
# Cache recent memories (don't query every time)
// In ChatWindow component
const [memoryCache, setMemoryCache] = useState({});
```

---

### 7. Tool Calling Fails (TOOL_ERROR)

**Symptoms:**
```json
{
  "error": "Tool execution failed: search",
  "type": "TOOL_ERROR",
  "context": {
    "toolName": "search",
    "iteration": 2
  }
}
```

**Root Causes:**
- Tool function not implemented
- Tool parameters invalid
- External service (SearXNG) not available
- Tool returning invalid response

**Solutions:**

a) **Check tools are defined:**
```bash
# frontend/lib/tools.ts
cat frontend/lib/tools.ts | head -50

# Should have tool definitions (search, read_code, etc.)
# Each with name, description, parameters
```

b) **Verify tool execution:**
```bash
# Test tool directly
import { tools } from "@/lib/tools";

const searchTool = tools.find(t => t.name === "search");
console.log(searchTool);

// Try calling it
const result = await searchTool.execute({ query: "test" });
```

c) **Check external services:**
```bash
# SearXNG search service
curl http://localhost:8080/search?q=test

# Should return search results
```

d) **Check tool loop iteration limit:**
```bash
// In route.ts
const MAX_TOOL_ITERATIONS = 5;

// If tool keeps calling itself, request stops after 5
// Check logs for "Tool iteration limit reached"
```

e) **Debug tool arguments:**
```bash
// Add logging to processToolLoop
Logger.info("Tool call", {
  toolName: toolCall.name,
  args: toolCall.arguments,
  iteration
});
```

---

### 8. Agent Routing Not Working

**Symptoms:**
- Wrong agent selected for message
- Always using same agent
- Agent type incorrect in response

**Root Causes:**
- Router patterns not matching
- Case sensitivity issues
- Pattern priority wrong
- Message too short

**Solutions:**

a) **Check router configuration:**
```bash
# frontend/lib/router.ts
cat frontend/lib/router.ts

# Check pattern matching:
# - "debug|error|bug" → researcher
# - "code|function|class" → coder
# - "plan|schedule|organize" → planner
```

b) **Test router directly:**
```typescript
import { routeAgent } from "@/lib/router";

console.log(routeAgent("Debug this code")); // Should be "coder"
console.log(routeAgent("Search for AI news")); // Should be "researcher"
console.log(routeAgent("Plan my project")); // Should be "planner"
```

c) **Check message content:**
```bash
# Router uses first 200 characters
# Very short messages might not match patterns

# Message too short?
# Try with more descriptive text
```

d) **Case sensitivity:**
```bash
# Patterns should be case-insensitive
# If not working, check router.ts:

const pattern = /debug|error|bug/i; // "i" flag for case-insensitive
```

e) **Update patterns:**
```typescript
// frontend/lib/router.ts
export function routeAgent(message: string): string {
  const msg = message.toLowerCase();
  
  // Add more patterns as needed
  if (msg.match(/your-keyword-here/)) {
    return "researcher";
  }
  
  return "researcher"; // default
}
```

---

### 9. File Upload Fails

**Symptoms:**
- Upload endpoint returns 400/500
- Files not stored
- File size limit errors

**Root Causes:**
- Endpoint not implemented
- File size too large
- Wrong file type
- Storage directory missing

**Solutions:**

a) **Check upload endpoint exists:**
```bash
# frontend/app/api/upload/route.ts
ls -la frontend/app/api/upload/

# Should have route.ts file
```

b) **Verify file size limits:**
```typescript
// In upload handler
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

if (file.size > MAX_FILE_SIZE) {
  throw new AppError("File too large", "STORAGE_ERROR");
}
```

c) **Check allowed file types:**
```typescript
// In upload handler
const ALLOWED_TYPES = [
  "application/pdf",
  "text/plain",
  "application/json"
];

if (!ALLOWED_TYPES.includes(file.type)) {
  throw new AppError("File type not allowed", "STORAGE_ERROR");
}
```

d) **Create storage directory:**
```bash
# Ensure upload directory exists
mkdir -p frontend/public/uploads

# Verify permissions
chmod 755 frontend/public/uploads
```

---

### 10. Request IDs Not Propagating

**Symptoms:**
- SSE events have different request IDs
- Log entries can't be traced
- Request ID missing from response

**Root Causes:**
- generateRequestId called multiple times
- Request ID not passed through function calls
- Logging not including request ID

**Solutions:**

a) **Check request ID generation:**
```typescript
// frontend/lib/logger.ts
export function generateRequestId(): string {
  const timestamp = Date.now().toString();
  const random = Math.random().toString(36).substring(2, 8);
  return `${timestamp}-${random}`;
}

// Should generate unique ID per request
// Format: number-string
```

b) **Trace request ID through code:**
```bash
# Should appear in:
# 1. POST /api/chat response
# 2. Streaming response header (X-Request-ID)
# 3. All SSE events
# 4. All log entries

grep "1704787200-abc123" logs/*.log
```

c) **Verify propagation in streaming:**
```typescript
// In chat/stream/route.ts
const requestId = generateRequestId(); // Generated once

// Passed to:
// - Logger.info(..., { requestId })
// - await writer.write(..., { requestId })
// - Response header: X-Request-ID

// Verify all stream events have same requestId
```

---

## Debug Mode

### Enable Verbose Logging

```bash
# Set environment variable
export LOG_LEVEL=DEBUG

# Or in .env.local
LOG_LEVEL=DEBUG

# Restart frontend
docker-compose restart frontend
```

### Check All Logs

```bash
# Follow all services
docker-compose logs -f

# Specific service
docker-compose logs -f frontend | grep ERROR

# Last 100 lines
docker-compose logs --tail 100 frontend
```

### Test Endpoints Directly

```bash
# POST with verbose output
curl -v -X POST http://localhost:3000/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"test","message":"test"}'

# Follow redirects
curl -L http://localhost:3000/

# Show response headers
curl -i http://localhost:3000/api/memory \
  -H "Authorization: Bearer $TOKEN"
```

### Database Inspection

```bash
# Qdrant collections
curl http://localhost:6333/collections

# Point count
curl http://localhost:6333/collections/memories/points/count

# Export data
docker exec qdrant tar czf /tmp/backup.tar.gz /qdrant/storage
docker cp qdrant:/tmp/backup.tar.gz ./backup.tar.gz
```

---

## Getting Help

**Still stuck?** Try these steps:

1. **Collect logs:**
   ```bash
   docker-compose logs > logs.txt
   # Include last 500 lines per service
   docker-compose logs --tail 500 > detailed-logs.txt
   ```

2. **Gather diagnostics:**
   ```bash
   docker ps -a
   docker network ls
   docker volume ls
   ```

3. **Test each service:**
   ```bash
   # Auth
   curl http://localhost:9000/health
   
   # LiteLLM
   curl http://localhost:4000/health
   
   # Qdrant
   curl http://localhost:6333/readiness
   
   # memU
   curl http://localhost:8000/health
   
   # Frontend
   curl http://localhost:3000/
   ```

4. **Share with support:**
   - Request ID from failing request
   - Full error message and type
   - Steps to reproduce
   - Attached logs (anonymized)

---

**Last Updated:** 2024-01-09  
**Version:** 1.0.0  
**Support:** DevOps Team
