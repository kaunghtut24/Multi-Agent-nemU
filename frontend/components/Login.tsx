"use client";
import { useState } from "react";

interface LoginProps {
  onLogin: (username: string, token: string) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [user, setUser] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function login() {
    if (!user.trim()) {
      setError("Please enter a username");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const r = await fetch("http://localhost:9000/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user })
      });

      if (!r.ok) {
        throw new Error(`Login failed: ${r.status}`);
      }

      const d = await r.json();
      localStorage.setItem("token", d.token);
      localStorage.setItem("username", d.username);
      onLogin(d.username, d.token);
    } catch (err) {
      setError(`Login error: ${String(err)}`);
      console.error("Login failed:", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="border p-4 rounded bg-gray-50">
      <h2 className="text-lg font-bold mb-4">Login</h2>
      <div className="space-y-3">
        <input
          type="text"
          placeholder="Username"
          value={user}
          onChange={e => setUser(e.target.value)}
          onKeyPress={e => e.key === "Enter" && login()}
          disabled={loading}
          className="w-full px-3 py-2 border rounded"
        />
        {error && <div className="text-red-600 text-sm">{error}</div>}
        <button
          onClick={login}
          disabled={loading}
          className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400"
        >
          {loading ? "Logging in..." : "Login"}
        </button>
      </div>
    </div>
  );
}
