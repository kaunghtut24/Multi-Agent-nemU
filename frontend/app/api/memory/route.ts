import { retrieveAllMemory } from "@/lib/memu";
import { requireAuth } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const userId = requireAuth(req);
    const data = await retrieveAllMemory(userId);
    
    return Response.json({
      userId,
      count: Array.isArray(data) ? data.length : 0,
      memory: data
    });
  } catch (error) {
    return Response.json(
      { error: String(error) },
      { status: 401 }
    );
  }
}
