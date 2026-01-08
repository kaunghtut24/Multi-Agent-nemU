# Production Deployment Checklist

## Pre-Deployment Verification

### Infrastructure & Services
- [ ] Docker Compose services all healthy:
  ```bash
  docker-compose ps
  # All should show "Up"
  ```
- [ ] LiteLLM service running on port 4000
  ```bash
  curl http://localhost:4000/health
  ```
- [ ] memU service running on port 8000
  ```bash
  curl http://localhost:8000/health
  ```
- [ ] Qdrant vector DB running on port 6333
  ```bash
  curl http://localhost:6333/readiness
  ```
- [ ] Auth service running on port 9000
  ```bash
  curl http://localhost:9000/health
  ```
- [ ] SearXNG search running on port 8080
  ```bash
  curl http://localhost:8080/
  ```

### Environment Configuration
- [ ] `.env.local` configured with:
  - `NEXT_PUBLIC_API_URL` (backend URL)
  - `JWT_SECRET` (from auth service)
  - `LITELLM_URL` (LiteLLM endpoint)
  - `MEMU_URL` (memU/Qdrant endpoint)
  - All values are production-ready (no `localhost`)
- [ ] Database volumes persist:
  ```bash
  docker volume ls | grep qdrant
  ```
- [ ] Log files accessible and writable
- [ ] File upload directories have sufficient space

### Frontend Build
- [ ] Production build succeeds:
  ```bash
  npm run build
  # No errors or warnings
  ```
- [ ] Build output verified:
  ```bash
  npm run build
  ls -la .next/
  ```
- [ ] Dependencies up to date:
  ```bash
  npm audit
  # Zero critical vulnerabilities (or documented exceptions)
  ```

### API Endpoints
- [ ] **POST /api/chat** - Non-streaming chat
  ```bash
  curl -X POST http://localhost:3000/api/chat \
    -H "Authorization: Bearer <token>" \
    -H "Content-Type: application/json" \
    -d '{"userId":"test","message":"hello"}'
  ```
  - Returns valid JSON with `reply`, `agent`, `requestId`
  - Request ID format matches: `^\d+-[a-z0-9]+$`
  - Duration included in response

- [ ] **POST /api/chat/stream** - Streaming chat
  ```bash
  curl -N -X POST http://localhost:3000/api/chat/stream \
    -H "Authorization: Bearer <token>" \
    -H "Content-Type: application/json" \
    -d '{"userId":"test","message":"hello"}'
  ```
  - Returns valid SSE stream
  - Content-Type header: `text/event-stream`
  - All events have valid JSON
  - Stream ends with `complete` event

- [ ] **GET /api/memory** - Retrieve memory
  ```bash
  curl http://localhost:3000/api/memory \
    -H "Authorization: Bearer <token>"
  ```
  - Returns user's memory entries
  - Includes entry count and timestamps

- [ ] **GET /api/upload** - File upload endpoint exists
  ```bash
  curl http://localhost:3000/api/upload
  ```

### Authentication
- [ ] Login endpoint works:
  ```bash
  curl -X POST http://localhost:9000/login \
    -H "Content-Type: application/json" \
    -d '{"username":"testuser","password":"testpass"}'
  ```
  - Returns valid JWT token
  - Token can be decoded (check payload)

- [ ] JWT validation on all protected endpoints
  - Without token: returns 401
  - With invalid token: returns 401
  - With valid token: returns 200

- [ ] User isolation verified:
  ```bash
  # Login as user1, get memory
  # Login as user2, verify user1's memory not visible
  ```

### Logging & Monitoring
- [ ] Logger initialization working:
  ```typescript
  import { Logger } from "@/lib/logger";
  Logger.info("Test log");
  ```
- [ ] Request IDs generated uniquely:
  ```bash
  # Make 5 requests, verify 5 different request IDs in responses
  ```
- [ ] Log levels respected (no DEBUG in production):
  ```bash
  # Verify DEBUG logs are filtered in prod
  ```
- [ ] Error classification working:
  - Validation errors → 400
  - Auth errors → 401
  - Rate limit → 429
  - Server errors → 500

### Error Handling
- [ ] Missing required fields rejected:
  ```bash
  curl -X POST http://localhost:3000/api/chat \
    -H "Authorization: Bearer <token>" \
    -H "Content-Type: application/json" \
    -d '{"userId":"test"}'
  # Should return 400 VALIDATION_ERROR
  ```

- [ ] Invalid tokens rejected:
  ```bash
  curl http://localhost:3000/api/memory \
    -H "Authorization: Bearer invalid"
  # Should return 401 AUTH_ERROR
  ```

- [ ] Tool errors handled gracefully
  - Request completes despite tool failure
  - Error logged with requestId
  - User sees partial results

- [ ] LiteLLM failures handled
  - Connection error → NETWORK_ERROR, retryable
  - Rate limit → LLM_RATE_LIMIT, retryable with Retry-After
  - Timeout → LLM_TIMEOUT, retryable with backoff

### Database & Memory
- [ ] Memory storage working:
  ```bash
  # Send chat message, verify stored in Qdrant
  # Query /api/memory endpoint, message appears
  ```

- [ ] Vector embeddings generated:
  ```bash
  # Check Qdrant has points (memory entries)
  curl http://localhost:6333/collections
  ```

- [ ] Memory isolation verified:
  - User1's messages not visible to User2
  - Search only returns user's own memories
  - Cross-user data leakage impossible

### Tools & Agents
- [ ] Web search tool available:
  ```bash
  # Message: "Search for latest AI news"
  # Verify search tool is called
  ```

- [ ] Agent routing working:
  ```bash
  # "Debug this code" → researcher agent
  # "Write a function" → coder agent
  # "Plan my project" → planner agent
  ```

- [ ] Tool iteration limits enforced:
  - Max 5 tool calls per request
  - Request completes after 5 iterations
  - User informed of limitation

## Load Testing

- [ ] Concurrent requests handled:
  ```bash
  # Apache Bench or similar
  ab -n 100 -c 10 http://localhost:3000/api/chat
  ```
  - No connection errors
  - Response time acceptable (< 5s per request)
  - Memory usage stable

- [ ] Streaming under load:
  ```bash
  # 10 concurrent streaming requests
  # All complete without errors
  # Server remains responsive
  ```

- [ ] Memory doesn't leak:
  - Monitor container memory usage over 1 hour
  - Should remain stable
  - No unbounded growth

## Security Checklist

- [ ] HTTPS enforced in production (reverse proxy)
- [ ] JWT secrets strong (32+ characters):
  ```bash
  echo -n "your-secret" | wc -c
  # Should be >= 32
  ```
- [ ] CORS configured properly
  - Allowed origins: production domain only
  - Methods: POST, GET, OPTIONS
  - No wild cards (*)
- [ ] Rate limiting implemented:
  - /login endpoint (prevent brute force)
  - /api/chat endpoint (prevent spam)
  - Tool calling (prevent resource exhaustion)
- [ ] File upload validation:
  - Size limits enforced
  - File type validation
  - Malicious file detection
- [ ] Secrets not in code:
  ```bash
  grep -r "password\|secret\|token" frontend/lib/*.ts | grep -v ".env"
  # Should return only reference documentation
  ```

## Monitoring Setup

- [ ] Logging infrastructure ready:
  - [ ] Log aggregation service configured
  - [ ] Log rotation set up (prevent disk fill)
  - [ ] Error alerts configured
  - [ ] Performance metrics tracking

- [ ] Health checks configured:
  ```bash
  # GET /api/health should return 200
  # All dependencies accessible
  ```

- [ ] Metrics collection enabled:
  - [ ] Request duration tracking
  - [ ] Error rate monitoring
  - [ ] Tool execution metrics
  - [ ] Memory storage metrics
  - [ ] Agent routing metrics

- [ ] Alerting rules set:
  - [ ] High error rate (> 5%)
  - [ ] Response time degradation (> 5s avg)
  - [ ] Service health check failures
  - [ ] Memory alerts (> 80% usage)
  - [ ] Disk space alerts (> 85% usage)

## Rollback Plan

- [ ] Previous version container image saved
- [ ] Database backup strategy:
  ```bash
  # Regular backups of Qdrant volume
  docker run --rm -v qdrant_data:/data -v $(pwd):/backup \
    ubuntu tar czf /backup/qdrant-backup.tar.gz /data
  ```
- [ ] Rollback procedure documented
- [ ] Zero-downtime deployment strategy (if applicable)

## Documentation & Handoff

- [ ] API documentation complete:
  - All endpoints documented
  - Error responses documented
  - Examples provided for each endpoint
- [ ] Environment variables documented:
  - All required variables listed
  - Default values specified
  - Constraints noted (length, format, etc.)
- [ ] Deployment guide written:
  - Prerequisites listed
  - Step-by-step deployment instructions
  - Troubleshooting guide included
- [ ] Team trained on:
  - Monitoring dashboard
  - Alerting system
  - Rollback procedures
  - Common issues and fixes

## Post-Deployment Verification

✅ **24-Hour Stability Check**
- [ ] No unexpected errors in logs
- [ ] Response times stable (no degradation)
- [ ] All endpoints responding normally
- [ ] Memory/CPU usage as expected
- [ ] User reports (any issues?)

✅ **1-Week Monitoring**
- [ ] Performance metrics collected and reviewed
- [ ] No data loss or corruption
- [ ] User adoption metrics tracked
- [ ] Feedback incorporated
- [ ] Any critical issues resolved

✅ **Monthly Review**
- [ ] Performance baseline established
- [ ] Cost optimization opportunities identified
- [ ] Security audit completed
- [ ] Capacity planning for next quarter
- [ ] User feedback review

## Useful Commands

### Service Health
```bash
# Check all services
docker-compose ps

# View service logs
docker-compose logs -f frontend
docker-compose logs -f litellm
docker-compose logs -f auth
docker-compose logs -f memu

# Restart specific service
docker-compose restart frontend
```

### Database Operations
```bash
# Backup Qdrant
docker exec qdrant tar czf /tmp/backup.tar.gz /qdrant/storage

# View Qdrant collections
curl http://localhost:6333/collections

# Clear all memory (WARNING: data loss!)
curl -X DELETE http://localhost:6333/collections/memories
```

### Monitoring
```bash
# Memory usage
docker stats

# Disk usage
df -h /var/lib/docker/volumes/

# Network connections
netstat -tlnp | grep docker

# Process logs
tail -f /var/log/app/app.log
```

## Support Contact

- **Frontend Issues:** DevOps Team
- **LiteLLM Issues:** ML/API Team
- **Auth Issues:** Security Team
- **Qdrant Issues:** Data Team
- **General Issues:** Platform Lead

---

**Last Updated:** 2024-01-09  
**Deployment Version:** 1.0.0  
**Status:** Ready for Production ✅
