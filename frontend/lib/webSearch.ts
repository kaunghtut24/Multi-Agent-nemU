import type { Tool } from "./tools";

export const webSearchTool: Tool = {
  name: "web_search",
  description: "Search the web for up-to-date information. Use this to find recent news, facts, or information not in your training data.",
  parameters: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "The search query"
      }
    },
    required: ["query"]
  },
  handler: async ({ query }: { query: string }) => {
    try {
      const res = await fetch(
        `http://searxng:8080/search?q=${encodeURIComponent(query)}&format=json`,
        { method: "GET" }
      );

      if (!res.ok) {
        return {
          error: `Search failed with status ${res.status}`,
          results: []
        };
      }

      const data = await res.json();
      const results = (data.results || []).slice(0, 5).map((r: any) => ({
        title: r.title,
        url: r.url,
        content: r.content
      }));

      return {
        success: true,
        query,
        results,
        count: results.length
      };
    } catch (error) {
      return {
        error: `Web search error: ${String(error)}`,
        results: []
      };
    }
  }
};
