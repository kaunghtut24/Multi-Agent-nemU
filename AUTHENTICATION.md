# Agent Platform - Authentication & Vector DB Layer

## Overview

This production-grade layer adds:

1. **JWT-based Authentication** - Self-hosted auth service
2. **User Isolation** - Per-user memory namespacing
3. **Vector Database Integration** - Qdrant for memU
4. **Memory Viewer UI** - Searchable memory interface
5. **Secure API Routes** - Authorization on all endpoints

---

## Architecture

```
┌─────────────┐
│   Frontend  │
│  (Next.js)  │
└──────┬──────┘
       │ /api/chat (Bearer token)
       │ /api/memory (Bearer token)
       │ /api/upload (Bearer token)
       │
    ┌──▼───────────────┐
    │  Next.js Backend │
    │  API Routes      │
    └──┬───────────────┘
       │
   ┌───┴────────┬──────────┬──────────┐
   │            │          │          │
   ▼            ▼          ▼          ▼
┌──────┐  ┌────────┐  ┌──────┐  ┌─────────┐
│ Auth │  │ memU   │  │Qdrant│  │LiteLLM  │
└──────┘  └────────┘  └──────┘  └─────────┘
```

---

## Services

### 1. Auth Service (FastAPI)

**Port:** 9000

**Endpoints:**

- `POST /login` - Issue JWT token
  ```bash
  curl -X POST http://localhost:9000/login \
    -H "Content-Type: application/json" \
    -d '{"username": "alice"}'
  ```
  Response:
  ```json
  {
    "token": "eyJ0eXAiOiJKV1QiLCJhbGc...",
    "username": "alice",
    "expires_in": 604800
  }
  ```

- `POST /verify` - Verify token
- `GET /health` - Health check

**Startup:**
```bash
docker-compose up auth
```

---

### 2. Qdrant (Vector Database)

**Port:** 6333

**Purpose:** Stores embeddings for memU

**Startup:**
```bash
docker-compose up qdrant
```

**Persistence:** Docker volume `qdrant_storage`

---

### 3. memU Integration

memU now uses Qdrant as vector backend:

```yaml
environment:
  - VECTOR_DB=qdrant
  - QDRANT_URL=http://qdrant:6333
```

---

## Authentication Flow

### Login

1. User enters username in Login component
2. Frontend POST to `http://localhost:9000/login`
3. Auth service issues JWT token
4. Token stored in localStorage
5. User authenticated globally

### Protected API Routes

All frontend API routes check JWT token:

```typescript
import { getUserFromRequest } from "@/lib/auth";

export async function POST(req: Request) {
  const userId = getUserFromRequest(req); // Extracts & verifies JWT
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Use userId for all operations
}
```

### Token Injection

Frontend automatically includes token in all API calls:

```typescript
import { getAuthHeader } from "@/lib/auth";

fetch("/api/chat", {
  headers: getAuthHeader() // Returns { Authorization: "Bearer <token>" }
});
```

---

## User Isolation

### Memory Namespacing

All memory operations are scoped to user:

```typescript
// Chat route
const userId = getUserFromRequest(req); // From JWT
await retrieveMemory(userId, query);    // Scoped to user
await storeMemory(userId, content);     // Scoped to user
```

### Per-User Memory Viewer

`/api/memory` returns only authenticated user's memory:

```typescript
export async function GET(req: Request) {
  const userId = requireAuth(req);        // Throws if unauthorized
  const data = await retrieveAllMemory(userId);
  return Response.json({ memory: data });
}
```

---

## Components

### Login.tsx

User authentication entry point.

**Props:**
- `onLogin(username, token)` - Called on successful login

**Usage:**
```tsx
<Login onLogin={handleLogin} />
```

---

### ChatWindow.tsx

Main chat interface with token injection.

**Props:**
- `userId` (string) - Authenticated user
- `onMessageSent` (callback) - Fired after message, triggers memory refresh

**Features:**
- Auto-injects JWT token
- Shows agent type for each response
- Error handling
- Textarea with Enter to send

**Usage:**
```tsx
<ChatWindow userId={username} onMessageSent={handleMemoryRefresh} />
```

---

### MemoryViewer.tsx

Searchable view of user's memory.

**Props:**
- `refreshTrigger` (number) - Change to trigger reload

**Features:**
- Auto-loads on mount
- Real-time search
- Entry count
- Manual refresh button

**Usage:**
```tsx
const [refresh, setRefresh] = useState(0);
<MemoryViewer refreshTrigger={refresh} />
```

---

### FileUpload.tsx

Document upload with auth.

**Features:**
- JWT token injection
- File size validation (10MB max)
- Upload status feedback
- Error handling

---

## API Routes

### POST /api/chat

**Headers:**
```
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

**Body:**
```json
{
  "userId": "alice",
  "message": "Search for latest AI news"
}
```

**Response:**
```json
{
  "reply": "Here are the latest AI stories...",
  "agent": "researcher",
  "userId": "alice"
}
```

---

### GET /api/memory

**Headers:**
```
Authorization: Bearer <JWT_TOKEN>
```

**Response:**
```json
{
  "userId": "alice",
  "count": 42,
  "memory": [
    {
      "content": "User: What is AI?",
      "timestamp": "2025-01-08T10:30:00Z"
    },
    ...
  ]
}
```

---

### POST /api/upload

**Headers:**
```
Authorization: Bearer <JWT_TOKEN>
```

**Body:** FormData with `file` field

**Response:**
```json
{
  "status": "ok",
  "fileName": "research.pdf",
  "userId": "alice"
}
```

---

## Setup Steps

### 1. Create .env.local

```bash
cp frontend/.env.local.example frontend/.env.local
```

Edit and ensure:
```
JWT_SECRET=supersecret
LITELLM_URL=http://litellm:4000
MEMU_URL=http://memu:8000
```

### 2. Build & Start Services

```bash
docker-compose up -d
```

This starts:
- Frontend (3000)
- Auth (9000)
- memU (8000)
- LiteLLM (4000)
- Qdrant (6333)
- SearXNG (8080)

### 3. Access App

Navigate to `http://localhost:3000`

1. Login with any username
2. Chat, upload documents, view memory
3. Each user's data is isolated

---

## Security Notes

### Production Deployment

1. **Change JWT_SECRET**
   ```bash
   export JWT_SECRET=$(openssl rand -base64 32)
   ```

2. **HTTPS Only**
   - Use reverse proxy (nginx) with SSL
   - Never send tokens over HTTP

3. **CORS Configuration**
   - Restrict Auth service to frontend origin only

4. **Token Expiry**
   - Currently 7 days, adjust in `auth/main.py`

5. **Rate Limiting**
   - Add on auth endpoint to prevent brute force

### Environment Variables

**Never** commit `.env.local` - add to `.gitignore`

---

## Utilities

### lib/auth.ts

Exports:

- `getTokenFromStorage()` - Retrieve token from localStorage
- `getUsernameFromStorage()` - Get authenticated username
- `storeAuth(token, username)` - Save auth data
- `clearAuth()` - Clear authentication
- `getAuthHeader()` - Create Authorization header
- `verifyJWT(token, secret)` - Server-side verification
- `getUserFromRequest(req)` - Extract user from Request
- `requireAuth(req)` - Throw if unauthorized

### lib/memu.ts

Exports:

- `retrieveMemory(userId, query)` - Get relevant memory
- `storeMemory(userId, content)` - Save memory
- `retrieveAllMemory(userId)` - Get all user memory
- `deleteMemory(userId, id)` - Delete entry
- `searchMemory(userId, query, limit)` - Search memory

---

## Examples

### Login & Chat Flow

```tsx
function App() {
  const [logged, setLogged] = useState(false);
  const [user, setUser] = useState("");

  function handleLogin(username, token) {
    setUser(username);
    setLogged(true);
  }

  if (!logged) return <Login onLogin={handleLogin} />;

  return (
    <>
      <ChatWindow userId={user} />
      <MemoryViewer />
    </>
  );
}
```

### Direct API Call (with token)

```typescript
const token = localStorage.getItem("token");

const res = await fetch("/api/chat", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${token}`
  },
  body: JSON.stringify({
    userId: "alice",
    message: "Hello"
  })
});
```

---

## Troubleshooting

### "Unauthorized: No valid JWT token"

- Check token in localStorage: `console.log(localStorage.getItem("token"))`
- Verify Auth service is running: `curl http://localhost:9000/health`
- Check JWT_SECRET matches in `.env.local` and auth service

### Memory not persisting

- Verify Qdrant is running: `curl http://localhost:6333/health`
- Check memU is configured for Qdrant backend
- Verify volume: `docker volume ls | grep qdrant`

### Login fails

- Check Auth service port: `lsof -i :9000`
- Verify network connectivity: `docker network ls`
- Check logs: `docker-compose logs auth`

---

## Next Steps

1. **Roles & Permissions** - Add role-based access control
2. **Admin Dashboard** - Monitor users, memory usage
3. **Webhooks** - Trigger actions on events
4. **Multi-tenant** - Support organization-level isolation
5. **API Keys** - Alternative to JWT for services

