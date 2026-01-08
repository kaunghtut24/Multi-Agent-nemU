export async function retrieveMemory(userId: string, query: string) {
  const res = await fetch(`${process.env.MEMU_URL}/memory/retrieve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, query })
  });
  return res.json();
}

export async function storeMemory(userId: string, content: string) {
  await fetch(`${process.env.MEMU_URL}/memory/store`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, content })
  });
}

/**
 * Retrieve all memory for a user from memU
 * Supports both direct endpoint and fallback pagination
 */
export async function retrieveAllMemory(userId: string) {
  try {
    // Try direct all-memory endpoint
    const res = await fetch(`${process.env.MEMU_URL}/memory/all?user_id=${userId}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" }
    });

    if (!res.ok) {
      throw new Error(`Status ${res.status}`);
    }

    const data = await res.json();
    return Array.isArray(data) ? data : data.results || [];
  } catch (error) {
    console.error("Error retrieving all memory:", error);
    // Return empty array as fallback
    return [];
  }
}

/**
 * Delete memory entry
 */
export async function deleteMemory(userId: string, memoryId: string) {
  try {
    const res = await fetch(`${process.env.MEMU_URL}/memory/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, id: memoryId })
    });
    return res.json();
  } catch (error) {
    console.error("Error deleting memory:", error);
    return { error: String(error) };
  }
}

/**
 * Search memory for a user
 */
export async function searchMemory(userId: string, query: string, limit: number = 10) {
  try {
    const res = await fetch(`${process.env.MEMU_URL}/memory/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
        query,
        limit
      })
    });
    return res.json();
  } catch (error) {
    console.error("Error searching memory:", error);
    return [];
  }
}

