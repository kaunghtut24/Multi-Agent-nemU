"use client";
import { useState } from "react";
import { getAuthHeader } from "@/lib/auth";

export default function FileUpload() {
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function upload(file: File) {
    if (!file) return;

    const form = new FormData();
    form.append("file", file);

    setLoading(true);
    setStatus("Uploading...");
    setError("");

    try {
      const r = await fetch("/api/upload", {
        method: "POST",
        headers: getAuthHeader(),
        body: form
      });

      if (!r.ok) {
        const errData = await r.json().catch(() => ({}));
        throw new Error(errData.error || `Upload failed: ${r.status}`);
      }

      setStatus("✓ Indexed successfully");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      const errMsg = String(err);
      setError(errMsg);
      console.error("Upload error:", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="border p-4 rounded bg-gray-50">
      <h3 className="text-lg font-bold mb-3">Upload Document</h3>
      <input
        type="file"
        onChange={e => e.target.files && upload(e.target.files[0])}
        disabled={loading}
        className="w-full px-3 py-2 border rounded text-sm"
      />
      {status && <div className="text-green-600 text-sm mt-2">{status}</div>}
      {error && <div className="text-red-600 text-sm mt-2">{error}</div>}
    </div>
  );
}
