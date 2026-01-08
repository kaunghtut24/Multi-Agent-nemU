/**
 * Integration tests for streaming chat, logging, and error handling
 * Run with: npm test -- integration.test.ts
 */

import { describe, it, expect, beforeAll, afterAll } from "@jest/globals";

const BASE_URL = "http://localhost:3000";
const TEST_USER = "test-user-integration";
let authToken: string;

describe("Integration Tests: Streaming, Logging, Error Handling", () => {
  beforeAll(async () => {
    // Get auth token
    const authRes = await fetch("http://localhost:9000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: TEST_USER, password: "test-pass-123" })
    });

    if (!authRes.ok) {
      throw new Error("Failed to authenticate");
    }

    const authData = await authRes.json();
    authToken = authData.token;
  });

  describe("POST /api/chat - Non-Streaming (Fallback)", () => {
    it("should return complete response with requestId", async () => {
      const res = await fetch(`${BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          userId: TEST_USER,
          message: "What is 2+2?"
        })
      });

      expect(res.ok).toBe(true);
      const data = await res.json();

      // Validate response structure
      expect(data).toHaveProperty("reply");
      expect(data).toHaveProperty("agent");
      expect(data).toHaveProperty("requestId");
      expect(data.requestId).toMatch(/^\d+-[a-z0-9]+$/); // Format: timestamp-hash

      // Verify response headers include request ID
      expect(res.headers.get("X-Request-ID")).toBe(data.requestId);
    });

    it("should include duration in response", async () => {
      const res = await fetch(`${BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          userId: TEST_USER,
          message: "Hello"
        })
      });

      const data = await res.json();
      expect(data).toHaveProperty("duration");
      expect(typeof data.duration).toBe("number");
      expect(data.duration).toBeGreaterThan(0);
    });

    it("should validate required fields", async () => {
      const res = await fetch(`${BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          userId: TEST_USER,
          // missing message
        })
      });

      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data).toHaveProperty("error");
      expect(data).toHaveProperty("type");
      expect(data.type).toBe("VALIDATION_ERROR");
    });
  });

  describe("POST /api/chat/stream - Streaming", () => {
    it("should return Server-Sent Events stream", async () => {
      const res = await fetch(`${BASE_URL}/api/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          userId: TEST_USER,
          message: "Tell me a short fact"
        })
      });

      expect(res.ok).toBe(true);
      expect(res.headers.get("Content-Type")).toBe("text/event-stream");
      expect(res.headers.get("Cache-Control")).toBe("no-cache");

      // Parse SSE events
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      const events: any[] = [];
      let buffer = "";

      const readStream = async () => {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines[lines.length - 1];

          for (let i = 0; i < lines.length - 1; i++) {
            const line = lines[i].trim();
            if (line.startsWith("data: ")) {
              const event = JSON.parse(line.slice(6));
              events.push(event);
            }
          }
        }
      };

      await readStream();

      // Validate event stream structure
      expect(events.length).toBeGreaterThan(0);

      // Should have start event
      const startEvent = events.find((e: any) => e.type === "start");
      expect(startEvent).toBeDefined();
      expect(startEvent.agent).toBeTruthy();

      // Should have content events
      const contentEvents = events.filter((e: any) => e.type === "content");
      expect(contentEvents.length).toBeGreaterThan(0);

      // Should have complete event
      const completeEvent = events.find((e: any) => e.type === "complete");
      expect(completeEvent).toBeDefined();
      expect(completeEvent.requestId).toBeTruthy();

      // All events should have requestId
      events.forEach((event: any) => {
        if (event.type !== "complete") {
          expect(event.requestId).toBeTruthy();
        }
      });
    });

    it("should stream real-time content updates", async () => {
      const res = await fetch(`${BASE_URL}/api/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          userId: TEST_USER,
          message: "Generate a list of 3 items"
        })
      });

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      const contentChunks: string[] = [];
      let buffer = "";

      const readStream = async () => {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines[lines.length - 1];

          for (let i = 0; i < lines.length - 1; i++) {
            const line = lines[i].trim();
            if (line.startsWith("data: ")) {
              const event = JSON.parse(line.slice(6));
              if (event.type === "content" && event.content) {
                contentChunks.push(event.content);
              }
            }
          }
        }
      };

      await readStream();

      // Verify content streamed in parts
      expect(contentChunks.length).toBeGreaterThan(0);
      const fullContent = contentChunks.join("");
      expect(fullContent.length).toBeGreaterThan(0);
    });
  });

  describe("Error Classification & Handling", () => {
    it("should classify auth errors correctly", async () => {
      const res = await fetch(`${BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer invalid-token"
        },
        body: JSON.stringify({
          userId: TEST_USER,
          message: "Hello"
        })
      });

      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.type).toBe("AUTH_ERROR");
      expect(data).toHaveProperty("requestId");
    });

    it("should return proper error types", async () => {
      const res = await fetch(`${BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          userId: TEST_USER,
          message: "" // Empty message
        })
      });

      const data = await res.json();
      const validTypes = [
        "VALIDATION_ERROR",
        "AUTH_ERROR",
        "LLM_ERROR",
        "LLM_RATE_LIMIT",
        "NETWORK_ERROR",
        "DATABASE_ERROR"
      ];
      expect(validTypes).toContain(data.type);
    });

    it("should include recovery context in error responses", async () => {
      const res = await fetch(`${BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          userId: TEST_USER,
          message: "test"
        })
      });

      if (!res.ok) {
        const data = await res.json();
        // Should have context for retry logic
        if (data.context) {
          expect(data.context).toHaveProperty("retryAfter");
        }
      }
    });
  });

  describe("Logging Output Validation", () => {
    it("should generate valid request IDs", async () => {
      const ids = new Set<string>();
      const requests = [];

      for (let i = 0; i < 5; i++) {
        const res = await fetch(`${BASE_URL}/api/chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({
            userId: TEST_USER,
            message: `Test ${i}`
          })
        });

        const data = await res.json();
        ids.add(data.requestId);
        requests.push(data.requestId);
      }

      // All IDs should be unique
      expect(ids.size).toBe(5);

      // All IDs should match format
      requests.forEach((id: string) => {
        expect(id).toMatch(/^\d+-[a-z0-9]{6,}$/);
      });
    });

    it("should propagate request IDs through streaming", async () => {
      const initialRes = await fetch(`${BASE_URL}/api/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          userId: TEST_USER,
          message: "Test stream ID propagation"
        })
      });

      const requestIdHeader = initialRes.headers.get("X-Request-ID");
      expect(requestIdHeader).toBeTruthy();

      const reader = initialRes.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let eventRequestIds: Set<string> = new Set();

      const readStream = async () => {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines[lines.length - 1];

          for (let i = 0; i < lines.length - 1; i++) {
            const line = lines[i].trim();
            if (line.startsWith("data: ")) {
              const event = JSON.parse(line.slice(6));
              if (event.requestId) {
                eventRequestIds.add(event.requestId);
              }
            }
          }
        }
      };

      await readStream();

      // All events should have same request ID
      expect(eventRequestIds.size).toBeLessThanOrEqual(1);
      if (eventRequestIds.size === 1) {
        const eventId = Array.from(eventRequestIds)[0];
        expect(eventId).toBe(requestIdHeader);
      }
    });
  });

  describe("Memory Integration", () => {
    it("should store messages in memory after chat", async () => {
      const messageId = `test-${Date.now()}`;

      // Send chat message
      await fetch(`${BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          userId: TEST_USER,
          message: messageId
        })
      });

      // Wait for async storage
      await new Promise(resolve => setTimeout(resolve, 500));

      // Check memory
      const memRes = await fetch(`${BASE_URL}/api/memory`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      });

      const memData = await memRes.json();
      const foundEntry = memData.entries?.some((e: any) =>
        e.content.includes(messageId)
      );

      expect(foundEntry).toBe(true);
    });
  });
});
