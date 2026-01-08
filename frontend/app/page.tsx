"use client";
import { useState, useEffect } from "react";
import Login from "@/components/Login";
import ChatWindow from "@/components/ChatWindow";
import MemoryViewer from "@/components/MemoryViewer";
import FileUpload from "@/components/FileUpload";
import { getUsernameFromStorage, clearAuth } from "@/lib/auth";

export default function Page() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState("");
  const [memoryRefresh, setMemoryRefresh] = useState(0);

  useEffect(() => {
    // Check if already logged in
    const stored = getUsernameFromStorage();
    if (stored) {
      setUsername(stored);
      setIsLoggedIn(true);
    }
  }, []);

  function handleLogin(user: string, token: string) {
    setUsername(user);
    setIsLoggedIn(true);
  }

  function handleLogout() {
    clearAuth();
    setIsLoggedIn(false);
    setUsername("");
    setMemoryRefresh(0);
  }

  function handleMessageSent() {
    // Trigger memory viewer refresh
    setMemoryRefresh(prev => prev + 1);
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
        <div className="max-w-md mx-auto mt-20">
          <h1 className="text-3xl font-bold text-center mb-8">Agent Platform</h1>
          <Login onLogin={handleLogin} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold">Agent Platform</h1>
          <div className="flex items-center gap-4">
            <span className="text-gray-700">Welcome, <strong>{username}</strong></span>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Chat Area */}
          <div className="lg:col-span-2">
            <ChatWindow
              userId={username}
              onMessageSent={handleMessageSent}
            />
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Memory Viewer */}
            <MemoryViewer refreshTrigger={memoryRefresh} />

            {/* File Upload */}
            <FileUpload />
          </div>
        </div>
      </div>
    </div>
  );
}