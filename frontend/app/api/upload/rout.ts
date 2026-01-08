import { embedAndStore } from "@/lib/embeddings";
import { getUserFromRequest } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const userId = getUserFromRequest(req);
    if (!userId) {
      return Response.json(
        { error: "Unauthorized: No valid JWT token" },
        { status: 401 }
      );
    }

    const form = await req.formData();
    const file = form.get("file") as File;

    if (!file) {
      return Response.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size > 10 * 1024 * 1024) {
      return Response.json(
        { error: "File too large (max 10MB)" },
        { status: 400 }
      );
    }

    const text = await file.text();
    await embedAndStore(text);

    return Response.json({
      status: "ok",
      fileName: file.name,
      userId
    });
  } catch (error) {
    return Response.json({ error: String(error) }, { status: 500 });
  }
}
