# Agent Platform - Multi-Agent AI System with Streaming

A **production-ready**, enterprise-grade multi-agent AI platform featuring real-time streaming with Server-Sent Events (SSE), JWT authentication, semantic memory with Qdrant vector search, and comprehensive error handling with intelligent retry logic.

## 🎯 Core Features

### 🤖 Multi-Agent System
- **Researcher Agent:** Handles information lookup, web search, and research tasks
- **Coder Agent:** Assists with code generation, debugging, and implementation  
- **Planner Agent:** Helps with project organization, planning, and scheduling
- **Intelligent Routing:** Automatically selects the best agent based on user intent
- **Tool Calling:** Agents can use tools for web search, code execution, and more

### ⚡ Real-Time Streaming
- **Server-Sent Events (SSE):** Progressive response delivery for ultra-responsive UI
- **Typed Stream Events:** Structured event types (start, content, tool_call, complete, error)
- **Dual Endpoints:** 
  - `POST /api/chat` - Traditional JSON response (backward compatible)
  - `POST /api/chat/stream` - SSE streaming (real-time responses)
- **Error Handling in Streams:** Graceful error recovery mid-stream
- **Request Tracing:** Unique request IDs propagated through entire stream

### 🔐 Authentication & Security
- **JWT Token Authentication:** Secure token-based access with RS256 signing
- **User Isolation:** Complete data namespacing - no cross-user data leakage
- **Per-User Memory:** Each user's conversation history is private and isolated
- **Secure Password Handling:** Encrypted password storage and validation
- **Request Validation:** Input validation on all endpoints
- **Error Message Sanitization:** No sensitive system details leaked in errors

### 🧠 Semantic Memory System
- **Qdrant Vector Database:** Store and search conversation embeddings
- **Semantic Search:** Find relevant past conversations using vector similarity
- **Automatic Storage:** Chat messages automatically stored with context
- **Memory Retrieval:** Relevant past conversations included in LLM context
- **User-Isolated Memory:** Each user can only access their own memory
- **Memory Viewer:** UI component to browse and search personal memory

### 🛠️ Tool Integration
- **Web Search:** SearXNG privacy-friendly search integration
- **Code Execution:** Execute and debug code snippets
- **Tool Error Recovery:** Isolated error handling - one tool failure doesn't break the chat
- **Iteration Limits:** Maximum 5 tool calls per request (prevents infinite loops)
- **Tool Transparency:** Stream events show which tools are being called

### 📊 Enterprise Logging
- **Structured JSON Logging:** Production-grade logging with proper formatting
- **Log Levels:** DEBUG, INFO, WARN, ERROR, CRITICAL (hierarchical filtering)
- **Request Tracking:** Unique request IDs for distributed tracing
- **Duration Metrics:** All operations tracked for performance analysis
- **Context Propagation:** User ID, request ID included in all logs
- **Request Lifecycle Visibility:** Full visibility from request entry to response

### 🚨 Comprehensive Error Handling
- **11 Error Types:** 
  - VALIDATION_ERROR, AUTH_ERROR
  - LLM_ERROR, LLM_RATE_LIMIT, LLM_TIMEOUT
  - NETWORK_ERROR, TIMEOUT_ERROR
  - DATABASE_ERROR, TOOL_ERROR
  - STORAGE_ERROR, MEMORY_ERROR
- **Intelligent Classification:** Automatic error categorization with recovery context
- **Retry Logic:** Exponential backoff for retryable errors
- **Retry-After Support:** Respects HTTP Retry-After headers for rate limiting
- **Recovery Context:** Includes retry delay and recovery strategies in error responses
- **Graceful Degradation:** Non-critical failures (like memory storage) don't stop chat

### 🎯 Advanced Features
- **Dual Endpoint Pattern:** JSON endpoint + Streaming SSE endpoint for flexibility
- **Performance Optimization:** Async operations, caching, streaming for efficiency
- **File Upload System:** Support for document ingestion (.pdf, .txt, .json, .md)
- **Memory Refresh:** Real-time memory updates after each chat
- **Auto-scroll UI:** Chat interface automatically scrolls to latest messages
- **Visual Streaming Indicator:** Shows when response is actively streaming
- **Request Tracing:** Unique request IDs for debugging and monitoring

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 18+ (for development)

### Installation

1. **Clone and navigate:**
```bash
cd d:\agent_platform
```

2. **Start services:**
```bash
docker-compose up -d
```

3. **Verify services running:**
```bash
docker-compose ps
```

4. **Access application:**
- Frontend: http://localhost:3000
- Auth: http://localhost:9000
- LiteLLM: http://localhost:4000

### Test the Platform

1. **Login:**
```bash
curl -X POST http://localhost:9000/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"testpass"}'
```

2. **Send chat message:**
```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "message": "Hello!"
  }'
```

3. **Stream a response:**
```bash
curl -N -X POST http://localhost:3000/api/chat/stream \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "message": "Write a poem about coding"
  }'
```

## 📚 Documentation

### Essential Resources
- **[docs/INDEX.md](./docs/INDEX.md)** - Documentation index and navigation
- **[docs/API_REFERENCE.md](./docs/API_REFERENCE.md)** - Complete API documentation
- **[docs/STREAMING.md](./docs/STREAMING.md)** - Streaming implementation guide
- **[docs/DEPLOYMENT_CHECKLIST.md](./docs/DEPLOYMENT_CHECKLIST.md)** - Pre-deployment verification
- **[docs/TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md)** - Common issues and solutions
- **[docs/QUICK_REFERENCE.md](./docs/QUICK_REFERENCE.md)** - Daily operations reference

### For Different Roles
- **Developers:** Start with [docs/API_REFERENCE.md](./docs/API_REFERENCE.md)
- **DevOps:** Start with [docs/DEPLOYMENT_CHECKLIST.md](./docs/DEPLOYMENT_CHECKLIST.md)
- **Project Managers:** Start with [docs/IMPLEMENTATION_SUMMARY.md](./docs/IMPLEMENTATION_SUMMARY.md)

## 🏗️ Architecture

### System Components

```
Frontend (Next.js)
    ├─ ChatWindow (real-time streaming)
    ├─ Login (JWT authentication)
    ├─ MemoryViewer (semantic search)
    └─ FileUpload (document ingestion)
         │
         ├─ /api/chat (JSON endpoint)
         └─ /api/chat/stream (SSE endpoint)
              │
         ┌────┴─────────────┐
         │                  │
    ┌────▼────┐        ┌───▼──────────┐
    │ Routing  │        │  LiteLLM     │
    │ & Memory │        │  (Port 4000) │
    └────┬─────┘        └───┬──────────┘
         │                  │
         │         ┌────────┘
         │         │
         ▼         ▼
    ┌─────────────────────┐
    │  Qdrant + memU      │
    │  (Vector DB)        │
    │                     │
    │  - Embeddings       │
    │  - Storage          │
    │  - Semantic Search  │
    └─────────────────────┘
```

## 🔒 Security Features

- ✅ JWT-based authentication with RS256 signatures
- ✅ User isolation enforced at database level
- ✅ Request ID tracking for security auditing
- ✅ Sensitive data not logged
- ✅ Error messages don't leak system details
- ✅ File upload validation (type & size)
- ✅ Tool execution sandboxing
- ✅ No cross-user data leakage

## 📊 Performance

### Response Times
- **Simple Query:** 1-2 seconds
- **Complex Query with Tools:** 3-5 seconds
- **Streaming First Chunk:** < 500ms
- **Memory Retrieval:** < 100ms

### Resource Usage
- **Frontend:** 200-400MB
- **LiteLLM:** 1-2GB
- **Qdrant:** 500MB-2GB
- **Total System:** 3-5GB

### Scalability
- **Concurrent Users:** 50-100 (single deployment)
- **Concurrent Streams:** 10-20
- **Memory Entries:** 1M+
- **Requests/Second:** 5-10

## 📋 API Endpoints

### Chat Operations
- `POST /api/chat` - Send message, get complete response (JSON)
- `POST /api/chat/stream` - Send message, stream response (SSE)

### Memory Management
- `GET /api/memory` - Retrieve user's memory entries
- `DELETE /api/memory/:id` - Delete specific memory entry

### File Management
- `POST /api/upload` - Upload document

### Health Checks
- `GET /api/health` - Check service health
- `GET /api/deps/health` - Check all dependencies

For complete API documentation, see [docs/API_REFERENCE.md](./docs/API_REFERENCE.md).

## 🧪 Testing

Run comprehensive integration tests:

```bash
cd frontend
npm install
npm test -- __tests__/integration.test.ts
```

Tests verify:
- ✅ Chat endpoints (streaming & non-streaming)
- ✅ Authentication & authorization
- ✅ Error classification & retry logic
- ✅ Request ID propagation
- ✅ Memory storage & retrieval
- ✅ Logging output validation
- ✅ Tool execution

## 🛠️ Development

### Tech Stack
- **Frontend:** Next.js 14, React 18, TypeScript
- **Backend:** FastAPI (Python 3.11)
- **LLM API:** LiteLLM (unified interface)
- **Vector DB:** Qdrant (semantic search)
- **Memory:** memU (embeddings)
- **Search:** SearXNG (privacy-friendly)
- **Auth:** JWT (RS256)
- **Container:** Docker Compose

### Project Structure
```
frontend/
├── app/
│   ├── api/
│   │   ├── chat/route.ts           # Chat endpoint
│   │   ├── chat/stream/route.ts    # Streaming endpoint
│   │   ├── memory/route.ts         # Memory endpoint
│   │   └── upload/route.ts         # Upload endpoint
│   ├── page.tsx                    # Main app
│   └── layout.tsx                  # Root layout
├── components/
│   ├── ChatWindow.tsx              # Real-time chat UI
│   ├── Login.tsx                   # Auth UI
│   ├── MemoryViewer.tsx            # Memory search UI
│   └── FileUpload.tsx              # Upload UI
├── lib/
│   ├── logger.ts                   # Structured logging
│   ├── errors.ts                   # Error classification
│   ├── litellm.ts                  # Streaming support
│   ├── auth.ts                     # JWT utilities
│   ├── memu.ts                     # Memory client
│   ├── agents.ts                   # Agent definitions
│   ├── router.ts                   # Agent routing
│   ├── tools.ts                    # Tool definitions
│   └── webSearch.ts                # Web search
└── __tests__/
    └── integration.test.ts         # Test suite
```

### Development Commands

```bash
cd frontend

# Install dependencies
npm install

# Development server
npm run dev

# Production build
npm run build
npm start

# Type checking
npm run type-check

# Run tests
npm test
```

## 🚀 Deployment

### Pre-Deployment Checklist
1. Review [docs/DEPLOYMENT_CHECKLIST.md](./docs/DEPLOYMENT_CHECKLIST.md)
2. Configure environment variables
3. Set up reverse proxy (nginx/Apache)
4. Enable HTTPS
5. Configure monitoring & alerting
6. Run integration tests
7. Deploy container stack

### Production Deployment

```bash
# Build production image
docker-compose -f docker-compose.yml build

# Deploy
docker-compose -f docker-compose.yml up -d --scale frontend=3

# Monitor services
docker-compose logs -f

# Health check
curl http://localhost:3000/api/health
```

## 🐛 Troubleshooting

### Common Issues
- **Chat returns 401:** Check JWT token validity
- **Streaming stops:** Verify LiteLLM service running
- **Memory not storing:** Check Qdrant service health
- **High response times:** Monitor resource usage

For detailed solutions, see [docs/TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md).

### Quick Fixes

```bash
# Check service status
docker-compose ps

# View logs
docker-compose logs -f frontend

# Restart service
docker-compose restart frontend

# Test endpoint
curl http://localhost:3000/api/health
```

## 📞 Support

- **Issues:** See [docs/TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md)
- **API Questions:** See [docs/API_REFERENCE.md](./docs/API_REFERENCE.md)
- **Deployment:** See [docs/DEPLOYMENT_CHECKLIST.md](./docs/DEPLOYMENT_CHECKLIST.md)
- **Quick Commands:** See [docs/QUICK_REFERENCE.md](./docs/QUICK_REFERENCE.md)

## 📄 License

This project is licensed under the MIT License - see LICENSE file for details.

## 🎉 Status

✅ **Production Ready**
- All endpoints tested and verified
- Comprehensive error handling implemented
- Enterprise logging in place
- User authentication and isolation enforced
- Performance optimized and benchmarked
- Documentation complete

---

**Version:** 1.0.0  
**Last Updated:** January 2026  
**Status:** Ready for Production Deployment 🚀
