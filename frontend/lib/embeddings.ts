export async function embedAndStore(text: string) {
  const chunks = text.match(/.{1,800}/g) || [];

  for (const chunk of chunks) {
    try {
      const embRes = await fetch(`${process.env.LITELLM_URL}/embeddings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer x"
        },
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input: chunk
        })
      });

      if (!embRes.ok) {
        console.error(`Embedding failed: ${embRes.status}`);
        continue;
      }

      const embedding = (await embRes.json()).data[0].embedding;

      await fetch(`${process.env.MEMU_URL}/memory/store`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "docs",
          content: chunk,
          embedding,
          metadata: { source: "upload" }
        })
      });
    } catch (error) {
      console.error(`Error processing chunk: ${error}`);
    }
  }
}
