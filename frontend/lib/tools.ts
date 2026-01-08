import { webSearchTool } from "./webSearch";

export type Tool = {
  name: string;
  description: string;
  parameters: any;
  handler: (args: any) => Promise<any>;
};

export const tools: Tool[] = [
  {
    name: "get_time",
    description: "Get the current server time",
    parameters: {
      type: "object",
      properties: {}
    },
    handler: async () => ({ time: new Date().toISOString() })
  },

  {
    name: "calculator",
    description: "Evaluate a math expression",
    parameters: {
      type: "object",
      properties: {
        expression: { type: "string" }
      },
      required: ["expression"]
    },
    handler: async ({ expression }) => {
      try {
        const result = Function(`"use strict"; return (${expression})`)();
        return { result };
      } catch (error) {
        return { error: String(error) };
      }
    }
  },

  webSearchTool
];
