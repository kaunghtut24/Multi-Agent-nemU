# System Architecture & Data Flow

## Complete System Diagram

```
┌────────────────────────────────────────────────────────────────────┐
│                         AGENT PLATFORM                              │
└────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                      FRONTEND (Next.js 3000)                      │
│                                                                    │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                   AUTHENTICATION LAYER                       │ │
│  │                                                              │ │
│  │  ┌──────────────┐                    ┌────────────────────┐ │ │
│  │  │  Login.tsx   │ ──POST─────────▶   │  Auth (9000)       │ │ │
│  │  │              │    /login          │  FastAPI           │ │ │
│  │  │  username    │                    │  JWT Issuer        │ │ │
│  │  └──────────────┘                    └────────┬───────────┘ │ │
│  │         ▲                                     │              │ │
│  │         │                          ┌──────────▼──────────┐   │ │
│  │         └──────────────────────────│ JWT Token          │   │ │
│  │              Token Response        │ (7 day expiry)     │   │ │
│  │                                    │ Stored: localStorage│   │ │
│  │                                    └────────────────────┘   │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                    │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                   AUTHENTICATED REQUESTS                     │ │
│  │                                                              │ │
│  │  Every API call includes:                                   │ │
│  │  Headers: { Authorization: "Bearer <JWT_TOKEN>" }           │ │
│  │                                                              │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │ │
│  │  │ ChatWindow   │  │MemoryViewer  │  │ FileUpload       │  │ │
│  │  │              │  │              │  │                  │  │ │
│  │  │ /api/chat    │  │ /api/memory  │  │ /api/upload      │  │ │
│  │  │ (Bearer)     │  │ (Bearer)     │  │ (Bearer)         │  │ │
│  │  └──────────────┘  └──────────────┘  └──────────────────┘  │ │
│  │         │                │                    │             │ │
│  └─────────┼────────────────┼────────────────────┼─────────────┘ │
│            │                │                    │                │
└────────────┼────────────────┼────────────────────┼────────────────┘
             │                │                    │
             ▼                ▼                    ▼
    ┌────────────────────────────────────────────────────────────┐
    │              BACKEND API ROUTES (Next.js)                  │
    │                                                             │
    │  All routes verify JWT and extract userId                 │
    │  All operations namespaced by userId                       │
    │                                                             │
    │  /api/chat ────┬──────────────────────────────────────┐    │
    │                │                                        │    │
    │  /api/memory ──┼─────── JWT Verification ──────────┐   │    │
    │                │         Extract userId  │   │    │ │    │
    │  /api/upload ──┘         Namespace ops   │   │    │ │    │
    │                                          │   │    │ │    │
    └──────────────────────────────────────────┼─┬─┼────┼─────┘
                                               │ │ │    │
                       ┌───────────────────────┘ │ │    │
                       │                        │ │    │
                       ▼                        ▼ ▼    ▼
    ┌──────────────────────────────────────────────────────────┐
    │              BACKEND SERVICES                            │
    │                                                           │
    │  ┌──────────────────────────────────────────────────┐    │
    │  │           LiteLLM API (4000)                     │    │
    │  │                                                   │    │
    │  │  • Chat completions                             │    │
    │  │  • Tool calling                                 │    │
    │  │  • Embedding generation                         │    │
    │  │  • Model: gpt-3.5-turbo (configurable)          │    │
    │  └──────────────────────────────────────────────────┘    │
    │                       ▲                                    │
    │                       │ LLM calls                          │
    │                       │                                    │
    │  ┌──────────────────────────────────────────────────┐    │
    │  │           memU (8000)                            │    │
    │  │           Memory Management + Retrieval          │    │
    │  │                                                   │    │
    │  │  Per-user endpoints:                            │    │
    │  │  • /memory/store (save with user_id)            │    │
    │  │  • /memory/retrieve (query vector search)        │    │
    │  │  • /memory/all (get user's memory)              │    │
    │  │  • /memory/search (full-text search)             │    │
    │  │                                                   │    │
    │  │  Backend: VECTOR_DB=qdrant                       │    │
    │  └──────────────────────────────────────────────────┘    │
    │                       ▲                                    │
    │                       │ Vector                            │
    │                       │ operations                        │
    │  ┌──────────────────────────────────────────────────┐    │
    │  │           Qdrant (6333)                          │    │
    │  │           Vector Database                        │    │
    │  │                                                   │    │
    │  │  • Stores embeddings per user                    │    │
    │  │  • Semantic similarity search                    │    │
    │  │  • Namespace: user_id                            │    │
    │  │  • Persistent volume: qdrant_storage             │    │
    │  └──────────────────────────────────────────────────┘    │
    │                                                           │
    │  ┌──────────────────────────────────────────────────┐    │
    │  │           SearXNG (8080)                         │    │
    │  │           Web Search Engine                      │    │
    │  │                                                   │    │
    │  │  • Privacy-friendly search                       │    │
    │  │  • Called via web_search tool                    │    │
    │  │  • Returns top 5 results                         │    │
    │  └──────────────────────────────────────────────────┘    │
    │                                                           │
    └──────────────────────────────────────────────────────────┘
```

---

## Authentication & User Isolation Flow

```
STEP 1: LOGIN
──────────────────────────────────────────────────────────────
┌──────────────┐                              ┌────────────┐
│  User: alice │                              │ Auth (9000)│
│              │                              │            │
│ Login.tsx    │ ──POST /login───────────────▶│ /login     │
│              │   {"username": "alice"}      │            │
│              │                              │ JWT encode │
│              │◀─── {token, expires_in}─────│            │
└──────────────┘                              └────────────┘
       │
       │ localStorage.setItem("token", d.token)
       │ localStorage.setItem("username", "alice")
       ▼
  ┌─────────────────────────┐
  │  Client State           │
  │  ├─ token (JWT)        │
  │  └─ username: alice    │
  └─────────────────────────┘


STEP 2: AUTHENTICATED API CALL
──────────────────────────────────────────────────────────────
┌──────────────┐           Request              ┌──────────────────┐
│ ChatWindow   │                                │  /api/chat route │
│              │                                │                  │
│ Send message │ ──POST ──────────────────────▶ │ Extract JWT      │
│              │  Headers: {                    │                  │
│              │    Authorization:              │ jwt.verify(token)│
│              │    "Bearer eyJ0eXA..."        │                  │
│              │  }                             │ userId = "alice" │
│              │  Body: {userId, message}      │                  │
│              │                                │ Namespace all    │
│              │                                │ operations       │
│              │◀─────────────────────────────  │ by userId        │
│              │  {reply, agent: "researcher"}  │                  │
└──────────────┘                                └──────────────────┘
                                                      │
                    ┌─────────────────────────────────┼─────────────┐
                    │                                 │             │
                    ▼                                 ▼             ▼
            ┌──────────────────┐      ┌─────────────────────┐  ┌──────────┐
            │ retrieveMemory   │      │ callLLM             │  │ storeMemory
            │ (alice, query)   │      │ (with router)       │  │ (alice, ...)
            └────────┬─────────┘      └──────────┬──────────┘  └──────────┘
                     │                          │
                     ▼                          ▼
            ┌──────────────────┐    ┌──────────────────────┐
            │ memU retrieve    │    │ routeAgent(message)  │
            │ user_id: alice   │    │ ──▶ "researcher"     │
            │ query: <query>   │    │                      │
            └────────┬─────────┘    │ agents[researcher].  │
                     │              │ system = "You are..." │
                     ▼              └──────────┬───────────┘
            ┌──────────────────┐              │
            │ Qdrant search    │              ▼
            │ Namespace: alice │    ┌──────────────────────┐
            │ Find similar     │    │ LiteLLM API          │
            │ vectors          │    │ /chat/completions    │
            └──────────────────┘    │ model: gpt-3.5-turbo │
                                    │ messages: [          │
                                    │   system_prompt,     │
                                    │   memory_context,    │
                                    │   user_message       │
                                    │ ]                    │
                                    │ tools: [web_search...│
                                    └──────────────────────┘


STEP 3: TOOL EXECUTION (Tool Loop)
──────────────────────────────────────────────────────────────
LLM chooses tool_calls: "web_search" ──────┐
                                           │
                    ┌──────────────────────▼──────────────┐
                    │  Tool Execution (Backend)          │
                    │                                    │
                    │  tool = tools.find(t =>            │
                    │    t.name == "web_search"          │
                    │  )                                 │
                    │                                    │
                    │  result = await tool.handler({     │
                    │    query: "AI news"                │
                    │  })                                │
                    │                                    │
                    │  ──▶ http://searxng:8080/search   │
                    │      returns: [results]            │
                    └──────────────────┬─────────────────┘
                                       │
                    ┌──────────────────▼──────────────┐
                    │  Continue LLM Loop               │
                    │                                │
                    │  messages.push({               │
                    │    role: "tool",               │
                    │    tool_call_id: ...,          │
                    │    content: JSON(result)       │
                    │  })                            │
                    │                                │
                    │  response = await callLLM()    │
                    └────────────────────────────────┘


STEP 4: MEMORY VIEWER
──────────────────────────────────────────────────────────────
┌──────────────────┐           ┌────────────────────────────┐
│ MemoryViewer.tsx │           │ /api/memory route          │
│                  │           │                            │
│ useEffect(() => {│ ──────▶   │ userId = getUserFromRequest│
│   fetch(         │  Bearer   │ Verify JWT                 │
│   '/api/memory'  │           │                            │
│ )                │           │ retrieveAllMemory(         │
│ })               │           │   userId: "alice"          │
│                  │           │ )                          │
│                  │           │                            │
│ <search>         │           │ memU /memory/all?          │
│ Real-time        │           │ user_id=alice              │
│ filtering        │           │                            │
│                  │◀──────────│ {memory: [...]}            │
│                  │           │                            │
│ ┌──────────────┐ │           └────────────────────────────┘
│ │Entry 1...    │ │
│ │Entry 2...    │ │
│ │Entry 3...    │ │
│ └──────────────┘ │
└──────────────────┘


USER ISOLATION - TWO USERS, SEPARATE DATA
──────────────────────────────────────────────────────────────

USER: alice (token: jwt_alice)
├── POST /api/chat
│   Header: Authorization: Bearer jwt_alice
│   Backend extracts: userId = "alice"
│   ├── retrieveMemory("alice", query)
│   │   └─ Qdrant: WHERE namespace=alice
│   ├── storeMemory("alice", content)
│   │   └─ Qdrant: INSERT namespace=alice
│   └── Response includes: userId: "alice"
├── Memory entries: 42 (only alice's)
└── Documents: research.pdf, notes.txt

USER: bob (token: jwt_bob)
├── POST /api/chat
│   Header: Authorization: Bearer jwt_bob
│   Backend extracts: userId = "bob"
│   ├── retrieveMemory("bob", query)
│   │   └─ Qdrant: WHERE namespace=bob
│   ├── storeMemory("bob", content)
│   │   └─ Qdrant: INSERT namespace=bob
│   └── Response includes: userId: "bob"
├── Memory entries: 8 (only bob's)
└── Documents: project.pdf

➜ alice cannot see bob's memory
➜ bob cannot see alice's memory
➜ Complete data isolation
```

---

## Request Flow Example

```
USER ACTION: alice sends "Search for latest AI news"
═════════════════════════════════════════════════════

┌─────────────────────────────────────────────────────────────────┐
│ FRONTEND                                                        │
│ ChatWindow receives: "Search for latest AI news"                │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
        fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer eyJ0eXAiOi...' ◀─ From localStorage
          },
          body: JSON.stringify({
            userId: 'alice',
            message: 'Search for latest AI news'
          })
        })
                         │
                         ▼ (Network)
┌─────────────────────────────────────────────────────────────────┐
│ BACKEND - /api/chat/route.ts                                    │
│                                                                  │
│ 1. Extract JWT from Authorization header                        │
│    const token = auth.split(' ')[1]                             │
│    const payload = jwt.verify(token, JWT_SECRET)                │
│    const userId = payload.sub ──▶ "alice" ✓                     │
│                                                                  │
│ 2. Parse request body                                           │
│    const { userId: bodyUserId, message } = req.json()           │
│    Use token userId: finalUserId = "alice"                      │
│                                                                  │
│ 3. Route to agent                                               │
│    const agentKey = routeAgent(message)                         │
│    ──▶ matches /search|find|latest/i                            │
│    ──▶ agentKey = "researcher" ✓                                │
│    const systemPrompt = agents.researcher.system                │
│                                                                  │
│ 4. Retrieve memory (scoped to alice)                            │
│    const memory = await retrieveMemory("alice", message)        │
│    ──▶ POST http://memU:8000/memory/retrieve                    │
│    ──▶ {user_id: "alice", query: "Search for latest..."}       │
│    ──▶ Returns vector-similar memories for alice                │
│                                                                  │
│ 5. Prepare messages for LLM                                     │
│    messages = [                                                 │
│      {role: "system", content: "You are a research agent..."},  │
│      ...memory.map(m => ({role: "system", content: m.content})),│
│      {role: "user", content: "Search for latest AI news"}       │
│    ]                                                             │
│                                                                  │
│ 6. Call LLM                                                     │
│    const response = await fetch(                                │
│      'http://litellm:4000/chat/completions',                    │
│      {                                                          │
│        model: 'gpt-3.5-turbo',                                  │
│        messages: [...],                                         │
│        tools: [                                                 │
│          {type: 'function', function: webSearchTool},           │
│          {type: 'function', function: calculator},              │
│          {type: 'function', function: get_time}                 │
│        ]                                                        │
│      }                                                          │
│    )                                                            │
│                                                                  │
│ 7. LLM response decides to use web_search tool                  │
│    finish_reason: "tool_calls"                                  │
│    tool_calls: [{function: {name: "web_search", ...}}]         │
│                                                                  │
│ 8. Execute tool                                                 │
│    const tool = tools.find(t => t.name === "web_search")        │
│    const result = await tool.handler({                          │
│      query: "latest AI news 2026"                               │
│    })                                                           │
│    ──▶ fetch('http://searxng:8080/search?q=...')               │
│    ──▶ Returns: [{title, url, content}, ...]                    │
│                                                                  │
│ 9. Continue LLM loop with tool result                           │
│    messages.push({role: 'tool', tool_call_id: ..., content: ...})│
│    response = await callLLM(messages) ◀─ LLM reasons with data  │
│                                                                  │
│ 10. LLM produces final reply                                    │
│    reply = response.choices[0].message.content                  │
│    ──▶ "Based on current web search, here are the latest AI..." │
│                                                                  │
│ 11. Store memory (scoped to alice)                              │
│    await storeMemory("alice", `User: ${message}`)               │
│    await storeMemory("alice", `Assistant: ${reply}`)            │
│    ──▶ POST http://memU:8000/memory/store                       │
│    ──▶ {user_id: "alice", content: "..."}                       │
│    ──▶ memU generates embedding → stores in Qdrant              │
│    ──▶ Qdrant stores with namespace: "alice"                    │
│                                                                  │
│ 12. Return response                                             │
│    Response.json({                                              │
│      reply: "Based on current web search...",                   │
│      agent: "researcher",                                       │
│      userId: "alice"                                            │
│    })                                                           │
└────────────────────────────────────────────────────────────────┘
                         │
                         ▼ (Network)
┌─────────────────────────────────────────────────────────────────┐
│ FRONTEND - ChatWindow updates                                   │
│                                                                  │
│ setMessages([                                                   │
│   ...messages,                                                  │
│   {role: 'user', text: 'Search for...', agent: 'user'},         │
│   {role: 'assistant', text: 'Based on current...', agent: 'researcher'} │
│ ])                                                              │
│                                                                  │
│ Memory viewer automatically refreshes and shows new entries     │
│ (if onMessageSent callback triggered)                           │
└─────────────────────────────────────────────────────────────────┘
```

---

## Data Model

```
Qdrant (Vector Database)
═══════════════════════════════════════════

Collection: "memories"

Point Entry:
{
  id: 12345,
  vector: [0.123, 0.456, ..., 0.789],  ◀─ 1536-dim embedding
  payload: {
    user_id: "alice",                   ◀─ User isolation key
    content: "User: Search for...",
    role: "system|user|assistant",
    timestamp: "2026-01-08T10:30:00Z",
    source: "chat|upload|memory",
    metadata: {
      agent: "researcher",
      tool_used: "web_search",
      ...
    }
  }
}

Query Example:
──────────────
POST /search
{
  query_vector: [0.111, 0.222, ..., 0.888],
  query_filter: {
    must: [
      {field: "payload.user_id", match: {value: "alice"}}  ◀─ Filter
    ]
  },
  limit: 10,
  search_params: {
    hnsw_ef: 128
  }
}

Response:
─────────
{
  result: [
    {
      id: 12345,
      score: 0.92,  ◀─ Similarity score
      payload: {...}
    },
    ...
  ]
}


memU
════════════════════════════════════════════

Endpoints:

/memory/store
├─ Input: {user_id, content, embedding?, metadata?}
├─ Action: Embed content (if needed), store in Qdrant
└─ Namespace: All entries tagged with user_id

/memory/retrieve
├─ Input: {user_id, query, limit?}
├─ Action: Embed query, search Qdrant (filtered by user_id)
└─ Returns: Similar memories

/memory/all
├─ Input: {user_id}
├─ Action: Retrieve all Qdrant entries for user_id
└─ Returns: All user memory


JWT Token Payload
════════════════════════════════════════════

{
  "sub": "alice",          ◀─ Subject (username)
  "exp": 1704787200,       ◀─ Expiration (7 days)
  "iat": 1704182400,       ◀─ Issued at
  "alg": "HS256"
}

Encoded:
─────────
eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.
eyJzdWIiOiJhbGljZSIsImV4cCI6MTcwNDc4NzIwMCwiaWF0IjoxNzA0MTgyNDAwfQ.
[signature]

Backend Verification:
─────────────────────
jwt.verify(token, JWT_SECRET, {algorithms: ["HS256"]})
  ├─ Verify signature
  ├─ Check exp > now
  ├─ Extract payload
  └─ Return: {sub: "alice", ...}
```

---

## Summary

The architecture provides:

1. **Authentication**: JWT-based, stateless
2. **Authorization**: User extraction from token
3. **Isolation**: All operations scoped by user_id
4. **Storage**: Vector DB (Qdrant) with user namespacing
5. **Scalability**: Stateless frontend, shared backends
6. **Security**: Token verification on every endpoint
7. **Separation**: Each user's data completely isolated

