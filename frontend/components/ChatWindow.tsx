"use client";
import { useState, useCallback, useRef, useEffect } from "react";
import { getAuthHeader } from "@/lib/auth";

interface ChatWindowProps {
  userId: string;
  onMessageSent?: () => void;
}

interface Message {
  role: "user" | "assistant";
  text: string;
  agent?: string;
  requestId?: string;
}

export default function ChatWindow({ userId, onMessageSent }: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [streaming, setStreaming] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages update
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const send = useCallback(async () => {
    if (!input.trim()) return;

    setLoading(true);
    setStreaming(true);
    setError("");

    const userMessage = input;
    setInput("");

    try {
      // Add user message immediately
      setMessages(prev => [
        ...prev,
        { role: "user", text: userMessage, agent: "user" }
      ]);

      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeader()
        },
        body: JSON.stringify({ userId, message: userMessage })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Chat request failed: ${response.status}`);
      }

      if (!response.body) {
        throw new Error("No response body");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullReply = "";
      let currentAgent = "unknown";
      let requestId = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines[lines.length - 1]; // Keep incomplete line

        for (let i = 0; i < lines.length - 1; i++) {
          const line = lines[i].trim();
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));

              if (data.type === "start") {
                currentAgent = data.agent || "unknown";
                requestId = data.requestId || "";
              } else if (data.type === "content") {
                fullReply += data.content || "";
                // Update last message with streaming content
                setMessages(prev => {
                  const lastMsg = prev[prev.length - 1];
                  if (lastMsg.role === "assistant") {
                    return [
                      ...prev.slice(0, -1),
                      { ...lastMsg, text: fullReply }
                    ];
                  }
                  return prev;
                });
              } else if (data.type === "tool_call") {
                // Optionally show tool calls
                console.log("Tool called:", data.name);
              } else if (data.type === "error") {
                throw new Error(data.error || "Stream error");
              } else if (data.type === "complete") {
                // Stream complete
              }
            } catch (parseErr) {
              console.error("Failed to parse SSE data:", parseErr);
            }
          }
        }
      }

      // Add assistant message if not already streaming
      if (fullReply) {
        setMessages(prev => {
          const lastMsg = prev[prev.length - 1];
          if (lastMsg?.role === "assistant") {
            return prev;
          }
          return [
            ...prev,
            {
              role: "assistant",
              text: fullReply,
              agent: currentAgent,
              requestId
            }
          ];
        });
      }

      // Notify parent to refresh memory
      onMessageSent?.();
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setError(errMsg);
      console.error("Error sending message:", err);

      // Remove the last assistant message if it was a failed attempt
      setMessages(prev =>
        prev.filter(m => !(m.role === "assistant" && !m.text))
      );
    } finally {
      setLoading(false);
      setStreaming(false);
    }
  }, [input, userId, onMessageSent]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !loading) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="border rounded p-4 bg-white flex flex-col h-full">
      <h3 className="text-lg font-bold mb-4">
        Chat
        {streaming && <span className="text-sm text-blue-600 ml-2">● Streaming...</span>}
      </h3>

      <div className="border rounded p-3 mb-4 flex-1 overflow-y-auto bg-gray-50">
        {messages.length === 0 ? (
          <div className="text-gray-500 text-sm">Start a conversation...</div>
        ) : (
          <>
            {messages.map((m, i) => (
              <div
                key={i}
                className={`mb-3 p-3 rounded ${
                  m.role === "user"
                    ? "bg-blue-100 ml-8"
                    : "bg-gray-100 mr-8"
                }`}
              >
                <div className="text-xs font-semibold text-gray-600 mb-1 flex justify-between">
                  <span>{m.role === "user" ? "You" : `${m.agent} Agent`}</span>
                  {m.requestId && (
                    <code className="text-gray-500">{m.requestId.substring(0, 8)}</code>
                  )}
                </div>
                <div className="text-sm text-gray-800 whitespace-pre-wrap">{m.text}</div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {error && (
        <div className="text-red-600 text-sm mb-3 p-2 bg-red-50 rounded border border-red-200">
          {error}
        </div>
      )}

      <div className="flex gap-2">
        <textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyPress={handleKeyPress}
          disabled={loading}
          placeholder="Type your message... (Shift+Enter for new line)"
          className="flex-1 px-3 py-2 border rounded text-sm resize-none disabled:bg-gray-100"
          rows={3}
        />
        <button
          onClick={send}
          disabled={loading || !input.trim()}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 font-medium"
        >
          {loading ? "Sending..." : "Send"}
        </button>
      </div>
    </div>
  );
}
