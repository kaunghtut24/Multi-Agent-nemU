"use client";
import { useEffect, useState } from "react";
import { getAuthHeader } from "@/lib/auth";

interface MemoryEntry {
  id?: string;
  content: string;
  timestamp?: string;
  [key: string]: any;
}

interface MemoryViewerProps {
  refreshTrigger?: number;
}

export default function MemoryViewer({ refreshTrigger = 0 }: MemoryViewerProps) {
  const [mem, setMem] = useState<MemoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredMem, setFilteredMem] = useState<MemoryEntry[]>([]);

  useEffect(() => {
    loadMemory();
  }, [refreshTrigger]);

  useEffect(() => {
    // Filter memory based on search query
    if (searchQuery.trim()) {
      const lowerQuery = searchQuery.toLowerCase();
      setFilteredMem(
        mem.filter(m =>
          m.content.toLowerCase().includes(lowerQuery)
        )
      );
    } else {
      setFilteredMem(mem);
    }
  }, [searchQuery, mem]);

  async function loadMemory() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/memory", {
        headers: getAuthHeader()
      });

      if (!response.ok) {
        throw new Error(`Failed to load memory: ${response.status}`);
      }

      const data = await response.json();
      setMem(Array.isArray(data.memory) ? data.memory : []);
    } catch (err) {
      setError(`Error loading memory: ${String(err)}`);
      console.error("Memory load error:", err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="border p-4 rounded bg-gray-50">
        <h3 className="text-lg font-bold mb-4">Memory</h3>
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className="border p-4 rounded bg-gray-50">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold">Memory ({filteredMem.length})</h3>
        <button
          onClick={loadMemory}
          className="px-2 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Refresh
        </button>
      </div>

      {error && <div className="text-red-600 text-sm mb-3">{error}</div>}

      <input
        type="text"
        placeholder="Search memory..."
        value={searchQuery}
        onChange={e => setSearchQuery(e.target.value)}
        className="w-full px-3 py-2 border rounded mb-3 text-sm"
      />

      <div className="space-y-2 max-h-96 overflow-y-auto">
        {filteredMem.length === 0 ? (
          <div className="text-gray-500 text-sm">No memory entries</div>
        ) : (
          filteredMem.map((m, i) => (
            <div
              key={i}
              className="text-sm border-l-4 border-blue-500 bg-white p-2 rounded hover:bg-blue-50"
            >
              <div className="font-mono text-xs text-gray-600 mb-1">
                {m.timestamp || `Entry ${i + 1}`}
              </div>
              <div className="text-gray-800">{m.content}</div>
            </div>
          ))
        )}
      </div>

      <div className="text-xs text-gray-500 mt-3">
        {filteredMem.length} of {mem.length} entries
      </div>
    </div>
  );
}
