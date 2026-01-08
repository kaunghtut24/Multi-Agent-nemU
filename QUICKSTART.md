# Quick Start - Authentication & Memory Layer

## 5-Minute Setup

### 1. Copy Environment File

```bash
cp frontend/.env.local.example frontend/.env.local
```

### 2. Start All Services

```bash
docker-compose up -d
```

Wait ~30 seconds for services to initialize.

### 3. Access Application

```
http://localhost:3000
```

### 4. Login

Enter any username (e.g., `alice`, `bob`, `dev`)

Click **Login** → token automatically saved

### 5. Start Chatting

- Type a message
- Watch the agent route automatically (`researcher`, `coder`, `planner`)
- View your memory in the sidebar
- Upload documents to embed them

---

## Service Ports

| Service  | Port | Purpose              |
| -------- | ---- | -------------------- |
| Frontend | 3000 | UI                   |
| Auth     | 9000 | JWT authentication   |
| memU     | 8000 | Vector memory        |
| Qdrant   | 6333 | Vector database      |
| LiteLLM  | 4000 | LLM API              |
| SearXNG  | 8080 | Web search           |

---

## Test Commands

### Check Auth Service

```bash
curl -X POST http://localhost:9000/login \
  -H "Content-Type: application/json" \
  -d '{"username": "test"}'
```

### Check memU

```bash
curl http://localhost:8000/health
```

### Check Qdrant

```bash
curl http://localhost:6333/health
```

---

## Key Files

**Authentication:**
- `frontend/lib/auth.ts` - JWT utilities
- `auth/main.py` - FastAPI auth server
- `auth/Dockerfile` - Container definition

**Memory:**
- `frontend/lib/memu.ts` - memU client + new retrieval functions
- `frontend/app/api/memory/route.ts` - Memory API endpoint
- `frontend/components/MemoryViewer.tsx` - Memory UI

**Components:**
- `frontend/components/Login.tsx` - Login UI
- `frontend/components/ChatWindow.tsx` - Chat with token injection
- `frontend/components/FileUpload.tsx` - Document upload with auth
- `frontend/app/page.tsx` - Main app shell

**API Routes:**
- `frontend/app/api/chat/route.ts` - Chat with JWT verification
- `frontend/app/api/memory/route.ts` - Memory retrieval
- `frontend/app/api/upload/route.ts` - Document upload with auth

---

## Features

✅ JWT-based authentication
✅ User isolation (per-user memory)
✅ Vector database (Qdrant)
✅ Searchable memory viewer
✅ Secure API routes
✅ Agent routing (researcher/coder/planner)
✅ Web search tool
✅ Document embedding & upload
✅ Production-ready error handling
✅ Self-hosted & scalable

---

## Architecture

```
User Login → JWT Token → Stored in localStorage
                ↓
All API Calls → Authorization: Bearer <token>
                ↓
Backend Verification → Extract userId from JWT
                ↓
Namespace all operations by userId (memory, chat history, documents)
```

---

## User Isolation

- Each user gets their own:
  - Chat history
  - Memory entries
  - Uploaded documents
  - Settings (future)

- Data never leaks between users
- Vector embeddings namespaced by user_id

---

## Extending

### Add Custom Tools

Edit `frontend/lib/tools.ts`:

```typescript
export const myTool: Tool = {
  name: "my_tool",
  description: "Does something cool",
  parameters: { /* ... */ },
  handler: async (args) => {
    // Implementation
    return result;
  }
};

export const tools = [
  webSearchTool,
  myTool,  // Add here
  // ... existing tools
];
```

### Add Roles & Permissions

Edit `auth/main.py` to track roles in JWT:

```python
payload = {
  "sub": data["username"],
  "role": "admin",  # Add role
  "exp": datetime.datetime.utcnow() + datetime.timedelta(days=7)
}
```

### Add Admin Dashboard

Create `frontend/app/admin/page.tsx` to:
- Monitor all users
- View memory statistics
- Manage API keys
- System health

---

## Troubleshooting

### Can't login

```bash
# Check auth service
docker-compose logs auth

# Verify it's running
docker ps | grep auth
```

### Memory viewer empty

```bash
# Check memU is connected to Qdrant
docker-compose logs memu

# Verify Qdrant health
curl http://localhost:6333/health
```

### Tokens not working

```bash
# Check JWT_SECRET in .env.local
cat frontend/.env.local | grep JWT_SECRET

# Should match: supersecret (for dev)
```

---

## Production Checklist

- [ ] Change `JWT_SECRET` to strong random value
- [ ] Enable HTTPS on all endpoints
- [ ] Set up rate limiting on `/login`
- [ ] Configure CORS properly
- [ ] Enable database backups for Qdrant
- [ ] Set up monitoring & logging
- [ ] Add user account management
- [ ] Enable audit logging
- [ ] Document API for clients
- [ ] Set up CI/CD pipeline

---

## Security

- Tokens expire in 7 days
- Never store tokens in cookies (XSS protection)
- Always use HTTPS in production
- Validate file size on upload (10MB max)
- Sanitize user inputs
- Use environment variables for secrets

---

## Documentation

See `AUTHENTICATION.md` for detailed guide.

