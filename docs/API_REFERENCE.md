# Complete API Reference

## Overview

The agent platform exposes REST API endpoints for chat, memory, authentication, and file management. All endpoints require JWT authentication (except `/login`).

---

## Authentication

### POST /auth/login
**Purpose:** Authenticate user and receive JWT token

**URL:** `http://localhost:9000/login`

**Method:** POST

**Request Headers:**
```
Content-Type: application/json
```

**Request Body:**
```json
{
  "username": "string (required)",
  "password": "string (required)"
}
```

**Success Response (200 OK):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expires_in": 3600,
  "user_id": "test-user"
}
```

**Error Responses:**
```json
// 400 Bad Request - Missing fields
{
  "detail": "Missing username or password"
}

// 401 Unauthorized - Invalid credentials
{
  "detail": "Invalid username or password"
}
```

**Example:**
```bash
curl -X POST http://localhost:9000/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "john@example.com",
    "password": "secure-password-123"
  }'
```

**Token Usage:**
Include in all subsequent requests:
```bash
curl http://localhost:3000/api/chat \
  -H "Authorization: Bearer $TOKEN"
```

---

## Chat Endpoints

### POST /api/chat
**Purpose:** Send a message and receive a complete response (non-streaming)

**URL:** `http://localhost:3000/api/chat`

**Method:** POST

**Request Headers:**
```
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

**Request Body:**
```json
{
  "userId": "string (optional, uses JWT user if not provided)",
  "message": "string (required, 1-10000 characters)"
}
```

**Success Response (200 OK):**
```json
{
  "reply": "The AI's complete response text",
  "agent": "researcher|coder|planner",
  "requestId": "1704787200-abc123def",
  "duration": 2500
}
```

**Error Responses:**
```json
// 400 Bad Request - Validation error
{
  "error": "Missing required field: message",
  "type": "VALIDATION_ERROR",
  "statusCode": 400,
  "requestId": "1704787200-abc123"
}

// 401 Unauthorized - Invalid token
{
  "error": "Unauthorized",
  "type": "AUTH_ERROR",
  "statusCode": 401,
  "requestId": "1704787200-abc123"
}

// 429 Too Many Requests - Rate limited
{
  "error": "Rate limit exceeded",
  "type": "LLM_RATE_LIMIT",
  "statusCode": 429,
  "context": {
    "retryAfter": 60
  },
  "requestId": "1704787200-abc123"
}

// 500 Internal Server Error - Server error
{
  "error": "Internal server error",
  "type": "LLM_ERROR",
  "statusCode": 500,
  "requestId": "1704787200-abc123"
}
```

**Response Headers:**
```
X-Request-ID: 1704787200-abc123def
Content-Type: application/json
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "message": "How do I write a Python function to reverse a list?"
  }'
```

**Response Example:**
```json
{
  "reply": "Here's a simple Python function to reverse a list:\n\n```python\ndef reverse_list(lst):\n    return lst[::-1]\n```\n\nOr using the built-in method:\n\n```python\nlst.reverse()\n```",
  "agent": "coder",
  "requestId": "1704787200-abc123",
  "duration": 2341
}
```

---

### POST /api/chat/stream
**Purpose:** Send a message and receive real-time response via Server-Sent Events

**URL:** `http://localhost:3000/api/chat/stream`

**Method:** POST

**Request Headers:**
```
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

**Request Body:**
```json
{
  "userId": "string (optional, uses JWT user if not provided)",
  "message": "string (required, 1-10000 characters)"
}
```

**Success Response (200 OK - Server-Sent Events):**
```
HTTP/1.1 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
X-Request-ID: 1704787200-abc123def

data: {"type":"start","agent":"researcher","requestId":"1704787200-abc123"}

data: {"type":"content","content":"The latest","requestId":"1704787200-abc123"}

data: {"type":"content","content":" research shows","requestId":"1704787200-abc123"}

data: {"type":"content","content":" that...","requestId":"1704787200-abc123"}

data: {"type":"complete","requestId":"1704787200-abc123","duration":2500}
```

**Stream Event Types:**

**1. Start Event** - Indicates streaming has begun
```json
{
  "type": "start",
  "agent": "researcher|coder|planner",
  "requestId": "1704787200-abc123"
}
```

**2. Content Event** - Chunk of AI response
```json
{
  "type": "content",
  "content": "Text chunk (may include newlines)",
  "requestId": "1704787200-abc123"
}
```

**3. Tool Call Event** - Tool is being executed
```json
{
  "type": "tool_call",
  "name": "search|execute_code|etc",
  "args": {
    "query": "search term"
  },
  "requestId": "1704787200-abc123"
}
```

**4. Complete Event** - Stream ended successfully
```json
{
  "type": "complete",
  "requestId": "1704787200-abc123",
  "duration": 2500
}
```

**5. Error Event** - Error occurred during streaming
```json
{
  "type": "error",
  "error": "Connection failed",
  "errorType": "NETWORK_ERROR",
  "requestId": "1704787200-abc123"
}
```

**Error Response (Non-200 Status):**
```json
// 400 Bad Request
{
  "error": "Missing required field: message",
  "type": "VALIDATION_ERROR",
  "statusCode": 400,
  "requestId": "1704787200-abc123"
}
```

**Example with curl:**
```bash
# Follow SSE stream (curl with -N flag)
curl -N -X POST http://localhost:3000/api/chat/stream \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "message": "Write me a poem about coding"
  }'
```

**Example with JavaScript:**
```typescript
const response = await fetch("/api/chat/stream", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    userId: "user123",
    message: "Your question here"
  })
});

const reader = response.body.getReader();
const decoder = new TextDecoder();

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  const text = decoder.decode(value);
  const lines = text.split("\n");

  for (const line of lines) {
    if (line.startsWith("data: ")) {
      const event = JSON.parse(line.slice(6));
      
      if (event.type === "content") {
        console.log(event.content); // Display content
      } else if (event.type === "error") {
        console.error(event.error);
      }
    }
  }
}
```

---

## Memory Endpoints

### GET /api/memory
**Purpose:** Retrieve authenticated user's memory entries

**URL:** `http://localhost:3000/api/memory`

**Method:** GET

**Request Headers:**
```
Authorization: Bearer <JWT_TOKEN>
```

**Query Parameters:**
```
q: string (optional, search query)
limit: number (optional, default: 10, max: 100)
offset: number (optional, default: 0)
```

**Success Response (200 OK):**
```json
{
  "entries": [
    {
      "id": "memory-1",
      "content": "User asked about Python functions, Assistant explained list comprehension",
      "timestamp": "2024-01-09T10:30:00Z",
      "similarity": 0.95
    },
    {
      "id": "memory-2",
      "content": "Discussed debugging techniques for web applications",
      "timestamp": "2024-01-09T10:15:00Z",
      "similarity": 0.87
    }
  ],
  "count": 2,
  "total": 42,
  "requestId": "1704787200-abc123"
}
```

**Error Response (401 Unauthorized):**
```json
{
  "error": "Unauthorized",
  "type": "AUTH_ERROR",
  "statusCode": 401,
  "requestId": "1704787200-abc123"
}
```

**Example:**
```bash
# Get all memory
curl http://localhost:3000/api/memory \
  -H "Authorization: Bearer $TOKEN"

# Search memory
curl http://localhost:3000/api/memory?q=python&limit=20 \
  -H "Authorization: Bearer $TOKEN"

# Paginated results
curl http://localhost:3000/api/memory?limit=10&offset=20 \
  -H "Authorization: Bearer $TOKEN"
```

---

### DELETE /api/memory/:id
**Purpose:** Delete a specific memory entry

**URL:** `http://localhost:3000/api/memory/:id`

**Method:** DELETE

**Request Headers:**
```
Authorization: Bearer <JWT_TOKEN>
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "message": "Memory entry deleted",
  "requestId": "1704787200-abc123"
}
```

**Error Response (404 Not Found):**
```json
{
  "error": "Memory entry not found",
  "type": "DATABASE_ERROR",
  "statusCode": 404,
  "requestId": "1704787200-abc123"
}
```

**Example:**
```bash
curl -X DELETE http://localhost:3000/api/memory/memory-1 \
  -H "Authorization: Bearer $TOKEN"
```

---

## File Upload Endpoints

### POST /api/upload
**Purpose:** Upload a file for ingestion into the system

**URL:** `http://localhost:3000/api/upload`

**Method:** POST

**Request Headers:**
```
Authorization: Bearer <JWT_TOKEN>
Content-Type: multipart/form-data
```

**Request Body:**
```
file: File object (required)
  - Supported types: .pdf, .txt, .json, .md
  - Max size: 10MB
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "fileId": "file-12345",
  "fileName": "document.pdf",
  "size": 245780,
  "uploadedAt": "2024-01-09T10:30:00Z",
  "requestId": "1704787200-abc123"
}
```

**Error Responses:**
```json
// 400 Bad Request - File too large
{
  "error": "File size exceeds 10MB limit",
  "type": "STORAGE_ERROR",
  "statusCode": 400,
  "context": {
    "maxSize": 10485760,
    "providedSize": 15728640
  },
  "requestId": "1704787200-abc123"
}

// 400 Bad Request - Invalid file type
{
  "error": "File type not allowed. Allowed: .pdf, .txt, .json, .md",
  "type": "VALIDATION_ERROR",
  "statusCode": 400,
  "requestId": "1704787200-abc123"
}
```

**Example:**
```bash
# Using curl
curl -X POST http://localhost:3000/api/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/document.pdf"

# Using FormData (JavaScript)
const formData = new FormData();
formData.append("file", fileInput.files[0]);

const response = await fetch("/api/upload", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${token}`
  },
  body: formData
});
```

---

## Health Check Endpoints

### GET /api/health
**Purpose:** Check if frontend service is running

**URL:** `http://localhost:3000/api/health`

**Method:** GET

**Success Response (200 OK):**
```json
{
  "status": "ok",
  "timestamp": "2024-01-09T10:30:00Z",
  "version": "1.0.0"
}
```

**Example:**
```bash
curl http://localhost:3000/api/health
```

---

### GET /api/deps/health
**Purpose:** Check status of all dependencies

**URL:** `http://localhost:3000/api/deps/health`

**Method:** GET

**Success Response (200 OK):**
```json
{
  "status": "ok",
  "dependencies": {
    "litellm": {
      "status": "healthy",
      "latency": 45
    },
    "qdrant": {
      "status": "healthy",
      "latency": 12
    },
    "auth": {
      "status": "healthy",
      "latency": 8
    }
  },
  "timestamp": "2024-01-09T10:30:00Z"
}
```

**Error Response (503 Service Unavailable):**
```json
{
  "status": "degraded",
  "dependencies": {
    "litellm": {
      "status": "unhealthy",
      "error": "Connection refused"
    },
    "qdrant": {
      "status": "healthy",
      "latency": 12
    }
  }
}
```

**Example:**
```bash
curl http://localhost:3000/api/deps/health
```

---

## Error Codes Reference

### HTTP Status Codes

| Code | Type | Meaning |
| --- | --- | --- |
| 200 | OK | Request succeeded |
| 400 | Bad Request | Invalid input or validation error |
| 401 | Unauthorized | Missing or invalid authentication |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server error |
| 503 | Service Unavailable | Dependency service unavailable |

### Error Types

| Error Type | Cause | HTTP Status | Retryable |
| --- | --- | --- | --- |
| VALIDATION_ERROR | Missing/invalid required fields | 400 | No |
| AUTH_ERROR | Invalid or expired JWT token | 401 | No |
| LLM_ERROR | LiteLLM service error | 500 | Yes |
| LLM_RATE_LIMIT | Too many LLM requests | 429 | Yes* |
| LLM_TIMEOUT | LLM request timed out | 500 | Yes |
| NETWORK_ERROR | Network connectivity issue | 503 | Yes |
| TIMEOUT_ERROR | Request execution timeout | 500 | Yes |
| DATABASE_ERROR | Database operation failed | 500 | Yes |
| TOOL_ERROR | Tool execution failed | 500 | Yes |
| STORAGE_ERROR | File storage issue | 500 | No |
| MEMORY_ERROR | Memory retrieval/storage issue | 500 | Yes |

*Yes with Retry-After header support

---

## Request/Response Format

### Common Headers

**Request Headers (All Endpoints Except Login):**
```
Authorization: Bearer <JWT_TOKEN>    # Required for protected endpoints
Content-Type: application/json       # For POST/PUT requests
X-Request-ID: custom-id             # Optional, for request tracing
```

**Response Headers (All Endpoints):**
```
X-Request-ID: 1704787200-abc123      # Unique request identifier
Content-Type: application/json       # Response format
Cache-Control: no-cache              # Caching directive
```

### Error Response Format

All error responses follow this format:

```json
{
  "error": "Human-readable error message",
  "type": "ErrorType (e.g., VALIDATION_ERROR)",
  "statusCode": 400,
  "requestId": "1704787200-abc123",
  "context": {
    "field": "error-specific-context",
    "retryAfter": 60
  },
  "timestamp": "2024-01-09T10:30:00Z"
}
```

### Request ID Format

Format: `{timestamp}-{randomHash}`
- Timestamp: Current Unix timestamp in milliseconds
- Random hash: 6-8 alphanumeric characters

Example: `1704787200123-abc123def`

---

## Rate Limiting

### Rate Limit Headers

Responses include rate limit information:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1704787200
Retry-After: 60
```

### Rate Limit Behavior

- **Endpoint:** `/api/chat` (streaming and non-streaming)
- **Limit:** 100 requests per hour per user
- **Exceed:** Returns 429 Too Many Requests
- **Retry:** Check Retry-After header for seconds to wait

**Example Retry Logic:**
```typescript
async function retryWithBackoff(fn, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (error.status === 429) {
        const retryAfter = parseInt(error.headers["retry-after"]) * 1000;
        await new Promise(resolve => setTimeout(resolve, retryAfter));
        continue;
      }
      throw error;
    }
  }
}
```

---

## Testing Endpoints

### Quick Test Script

```bash
#!/bin/bash

# 1. Login
echo "1. Testing login..."
TOKEN=$(curl -s -X POST http://localhost:9000/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"testpass"}' \
  | jq -r '.token')

echo "Token: $TOKEN"

# 2. Send chat message
echo -e "\n2. Testing chat..."
curl -X POST http://localhost:3000/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"test","message":"Hello"}' | jq .

# 3. Get memory
echo -e "\n3. Testing memory retrieval..."
curl http://localhost:3000/api/memory \
  -H "Authorization: Bearer $TOKEN" | jq .

# 4. Health check
echo -e "\n4. Testing health..."
curl http://localhost:3000/api/health | jq .
```

---

## Integration Examples

### Python Client

```python
import requests
import json

class AgentPlatformClient:
    def __init__(self, base_url="http://localhost:3000", auth_url="http://localhost:9000"):
        self.base_url = base_url
        self.auth_url = auth_url
        self.token = None
    
    def login(self, username, password):
        response = requests.post(
            f"{self.auth_url}/login",
            json={"username": username, "password": password}
        )
        self.token = response.json()["token"]
        return self.token
    
    def chat(self, message, user_id=None):
        headers = {"Authorization": f"Bearer {self.token}"}
        response = requests.post(
            f"{self.base_url}/api/chat",
            headers=headers,
            json={"userId": user_id, "message": message}
        )
        return response.json()
    
    def get_memory(self, query=None):
        headers = {"Authorization": f"Bearer {self.token}"}
        params = {"q": query} if query else {}
        response = requests.get(
            f"{self.base_url}/api/memory",
            headers=headers,
            params=params
        )
        return response.json()

# Usage
client = AgentPlatformClient()
client.login("testuser", "testpass")
result = client.chat("What's the weather?")
print(result["reply"])
```

### Node.js Client

```javascript
class AgentPlatformClient {
  constructor(baseUrl = "http://localhost:3000", authUrl = "http://localhost:9000") {
    this.baseUrl = baseUrl;
    this.authUrl = authUrl;
    this.token = null;
  }

  async login(username, password) {
    const res = await fetch(`${this.authUrl}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    this.token = data.token;
    return this.token;
  }

  async chat(message, userId = null) {
    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ userId, message })
    });
    return res.json();
  }

  async getMemory(query = null) {
    const params = new URLSearchParams();
    if (query) params.append("q", query);
    
    const res = await fetch(`${this.baseUrl}/api/memory?${params}`, {
      headers: { "Authorization": `Bearer ${this.token}` }
    });
    return res.json();
  }
}

// Usage
const client = new AgentPlatformClient();
await client.login("testuser", "testpass");
const result = await client.chat("Hello!");
console.log(result.reply);
```

---

**Last Updated:** 2024-01-09  
**API Version:** 1.0.0  
**Status:** Production Ready ✅
