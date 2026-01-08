import { embedAndStore } from "@/lib/embeddings";

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File;

    if (!file) {
      return Response.json({ error: "No file provided" }, { status: 400 });
    }

    const text = await file.text();
    await embedAndStore(text);

    return Response.json({ status: "ok" });
  } catch (error) {
    return Response.json({ error: String(error) }, { status: 500 });
  }
}
