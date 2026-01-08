# Quick Reference Card

## 🚀 Essential Commands

### Starting & Stopping Services

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# View running services
docker-compose ps

# View logs for specific service
docker-compose logs -f frontend
docker-compose logs -f litellm
docker-compose logs -f auth
docker-compose logs -f memu
docker-compose logs -f qdrant

# Restart a service
docker-compose restart frontend

# View last 100 lines of logs
docker-compose logs --tail 100
```

---

## 🔑 Authentication

### Get Token
```bash
curl -X POST http://localhost:9000/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "your-username",
    "password": "your-password"
  }'

# Save token
TOKEN=$(curl -s -X POST http://localhost:9000/login \
  -H "Content-Type: application/json" \
  -d '{"username":"user","password":"pass"}' \
  | jq -r '.token')
```

### Decode Token
```bash
# View token contents (requires jq)
echo $TOKEN | cut -d'.' -f2 | base64 -D | jq .
```

---

## 💬 Chat Endpoints

### Traditional Chat (JSON Response)
```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "message": "Your question here"
  }' | jq .
```

### Streaming Chat (SSE)
```bash
curl -N http://localhost:3000/api/chat/stream \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "message": "Your question here"
  }'

# With saved output
curl -N http://localhost:3000/api/chat/stream \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"test","message":"Hello"}' \
  > stream_output.txt
```

---

## 🧠 Memory Endpoints

### Get All Memory
```bash
curl http://localhost:3000/api/memory \
  -H "Authorization: Bearer $TOKEN" | jq .
```

### Search Memory
```bash
curl "http://localhost:3000/api/memory?q=python&limit=20" \
  -H "Authorization: Bearer $TOKEN" | jq .
```

### Paginate Memory
```bash
# Get items 20-30
curl "http://localhost:3000/api/memory?limit=10&offset=20" \
  -H "Authorization: Bearer $TOKEN" | jq .
```

### Delete Memory Entry
```bash
curl -X DELETE http://localhost:3000/api/memory/memory-id \
  -H "Authorization: Bearer $TOKEN"
```

---

## 📁 File Operations

### Upload File
```bash
curl -X POST http://localhost:3000/api/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/file.pdf"
```

### Check Upload Limits
```bash
# Max file size: 10MB
# Allowed types: .pdf, .txt, .json, .md
```

---

## 🏥 Health Checks

### Service Health
```bash
# Frontend
curl http://localhost:3000/api/health

# Auth service
curl http://localhost:9000/health

# LiteLLM
curl http://localhost:4000/health

# Qdrant
curl http://localhost:6333/readiness

# memU
curl http://localhost:8000/health
```

### Dependency Health
```bash
curl http://localhost:3000/api/deps/health | jq .
```

### Docker Status
```bash
docker ps -a
docker stats
```

---

## 📊 Database Operations

### Qdrant Collections
```bash
# List collections
curl http://localhost:6333/collections

# Get collection info
curl http://localhost:6333/collections/memories

# Count points in collection
curl http://localhost:6333/collections/memories/points/count

# Delete collection (WARNING: data loss!)
curl -X DELETE http://localhost:6333/collections/memories
```

### Backup Qdrant
```bash
# Create backup
docker exec qdrant tar czf /tmp/qdrant-backup.tar.gz /qdrant/storage

# Copy backup out
docker cp qdrant:/tmp/qdrant-backup.tar.gz ./qdrant-backup.tar.gz

# Restore (stop services first)
docker cp ./qdrant-backup.tar.gz qdrant:/tmp/
docker exec qdrant tar xzf /tmp/qdrant-backup.tar.gz -C /
```

---

## 🔍 Debugging

### View Logs with Timestamp
```bash
# Show timestamps
docker-compose logs --timestamps frontend | tail -50

# Follow errors only
docker-compose logs -f frontend | grep -i error
```

### Filter by Request ID
```bash
# Extract request ID from response
REQUEST_ID=$(curl -s -X POST http://localhost:3000/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"test","message":"hello"}' \
  | jq -r '.requestId')

# View all logs for this request
docker-compose logs | grep "$REQUEST_ID"
```

### Test Specific Endpoint
```bash
# Verbose output with headers
curl -v http://localhost:3000/api/health

# Show response time
curl -w "\nTotal time: %{time_total}s\n" http://localhost:3000/api/health

# Show all headers
curl -i http://localhost:3000/api/memory \
  -H "Authorization: Bearer $TOKEN"
```

### Test Streaming Manually
```bash
# Follow SSE stream
curl -N -X POST http://localhost:3000/api/chat/stream \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"test","message":"hello"}' \
  -v

# Parse SSE output
curl -N http://localhost:3000/api/chat/stream \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"test","message":"hello"}' | \
  grep "^data:" | cut -d' ' -f2 | jq .
```

---

## 🧹 Maintenance

### Clear Logs
```bash
# Docker logs
docker-compose logs --no-log-prefix -f | wc -l

# Clear old logs (30+ days)
find /var/lib/docker/containers -name "*.log" -mtime +30 -delete
```

### Cleanup Docker
```bash
# Remove unused containers
docker container prune -f

# Remove unused images
docker image prune -f

# Remove unused volumes
docker volume prune -f

# Full cleanup (removes everything)
docker system prune -a --volumes
```

### Database Maintenance
```bash
# Qdrant - optimize
curl -X POST http://localhost:6333/collections/memories/optimization

# Check Qdrant size
docker exec qdrant du -sh /qdrant/storage

# Check Qdrant performance
curl http://localhost:6333/collections/memories/stats
```

---

## 🐛 Common Fixes

### "Connection refused" Error
```bash
# Check if service is running
docker-compose ps

# Restart service
docker-compose restart frontend

# Check logs
docker-compose logs frontend
```

### "Invalid token" Error
```bash
# Get new token
TOKEN=$(curl -s -X POST http://localhost:9000/login \
  -H "Content-Type: application/json" \
  -d '{"username":"user","password":"pass"}' \
  | jq -r '.token')

# Verify token
echo $TOKEN | cut -d'.' -f2 | base64 -D | jq .
```

### High Memory Usage
```bash
# Check memory per service
docker stats --no-stream

# Restart memory-heavy service
docker-compose restart litellm

# Clear Qdrant old data
curl -X POST http://localhost:6333/collections/memories/compact
```

### Slow Responses
```bash
# Check LiteLLM
curl -w "Total time: %{time_total}s\n" http://localhost:4000/health

# Check Qdrant
curl -w "Total time: %{time_total}s\n" http://localhost:6333/readiness

# Check database size
docker exec qdrant du -sh /qdrant/storage

# Optimize if large
curl -X POST http://localhost:6333/collections/memories/optimization
```

---

## 📈 Monitoring

### Real-time Resource Usage
```bash
# Update every 5 seconds
docker stats --no-stream

# Specific service
docker stats --no-stream frontend

# Save to file
docker stats --no-stream > resources.txt
```

### Check Disk Space
```bash
# Overall usage
df -h

# Docker volumes
du -sh /var/lib/docker/volumes/*/

# Specific service data
docker exec qdrant du -sh /qdrant/storage
```

### Network Connectivity
```bash
# Ping service
docker-compose exec frontend ping litellm

# Check ports
netstat -tlnp | grep docker

# Test connectivity
curl -v telnet://localhost:4000
```

---

## 🚀 Performance Testing

### Load Testing with Apache Bench
```bash
# Simple load test (100 requests, 10 concurrent)
ab -n 100 -c 10 http://localhost:3000/api/health

# With custom header
ab -n 100 -c 10 -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/memory
```

### Load Testing with Wrk
```bash
# Install: https://github.com/wg/wrk

# Run 30s test with 4 threads, 100 connections
wrk -t4 -c100 -d30s http://localhost:3000/api/health

# With custom header
wrk -t4 -c100 -d30s -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/memory
```

### Streaming Load Test
```bash
# Test concurrent streaming requests
for i in {1..10}; do
  curl -N http://localhost:3000/api/chat/stream \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"userId":"test","message":"hello"}' > /dev/null &
done

wait
```

---

## 📝 Environment Variables

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:3000
JWT_SECRET=your-secret-key-here
LITELLM_URL=http://litellm:4000
MEMU_URL=http://memu:8000
```

### View Current Config
```bash
cat frontend/.env.local

# Or check in running container
docker-compose exec frontend sh -c 'echo NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL'
```

---

## 🔐 Security

### Check for Exposed Secrets
```bash
# Search for passwords/tokens in code
grep -r "password\|secret\|token" frontend/lib/ | grep -v ".env"

# In git history
git log -p | grep -i password
```

### Validate JWT
```bash
# Decode and validate
echo $TOKEN | cut -d'.' -f2 | base64 -D | jq .

# Check expiration (exp field should be > current timestamp)
echo $TOKEN | cut -d'.' -f2 | base64 -D | jq '.exp'
date +%s  # Compare with current time
```

---

## 📚 Useful Tools

### JSON Processing (jq)
```bash
# Format JSON
curl ... | jq .

# Extract field
curl ... | jq '.reply'

# Filter array
curl ... | jq '.entries[] | select(.id == "memory-1")'

# Pretty print
jq '.' response.json
```

### Pretty Print API Response
```bash
curl -s http://localhost:3000/api/memory \
  -H "Authorization: Bearer $TOKEN" | jq .
```

### Save Response to File
```bash
curl -o response.json http://localhost:3000/api/memory \
  -H "Authorization: Bearer $TOKEN"

cat response.json | jq .
```

---

## ⏱️ Quick Test Sequence

Run this to quickly verify all systems working:

```bash
#!/bin/bash

echo "1. Testing login..."
TOKEN=$(curl -s -X POST http://localhost:9000/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"testpass"}' \
  | jq -r '.token')

if [ "$TOKEN" == "null" ]; then
  echo "❌ Login failed"
  exit 1
fi

echo "✅ Login successful"

echo "2. Testing chat endpoint..."
RESPONSE=$(curl -s -X POST http://localhost:3000/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"test","message":"hello"}')

if echo "$RESPONSE" | jq . > /dev/null 2>&1; then
  echo "✅ Chat endpoint working"
else
  echo "❌ Chat endpoint failed"
  echo "$RESPONSE"
fi

echo "3. Testing memory endpoint..."
MEMORY=$(curl -s http://localhost:3000/api/memory \
  -H "Authorization: Bearer $TOKEN")

if echo "$MEMORY" | jq . > /dev/null 2>&1; then
  echo "✅ Memory endpoint working"
else
  echo "❌ Memory endpoint failed"
fi

echo "4. Testing health checks..."
if curl -s http://localhost:3000/api/health | grep -q "ok"; then
  echo "✅ Frontend healthy"
fi

if curl -s http://localhost:6333/readiness | grep -q "true"; then
  echo "✅ Qdrant healthy"
fi

echo "All tests completed!"
```

---

**Last Updated:** 2024-01-09  
**Quick Reference Version:** 1.0.0  
**Status:** Ready for Daily Use ✅
