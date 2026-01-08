import type { AgentKey } from "./agents";

export function routeAgent(input: string): AgentKey {
  const lowerInput = input.toLowerCase();

  // Route to researcher for search/lookup queries
  if (/search|find|latest|news|who is|what is|lookup|research|recent|current/i.test(lowerInput)) {
    return "researcher";
  }

  // Route to coder for code-related queries
  if (/code|bug|error|stack trace|typescript|python|javascript|debug|fix|implement|function|class|method/i.test(lowerInput)) {
    return "coder";
  }

  // Default to planner for general tasks and planning
  return "planner";
}

