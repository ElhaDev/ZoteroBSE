import { ensureGlobals } from "../globals";
import { getPref } from "../prefs";
import { AnthropicBackend } from "./anthropic";
import { ClaudeCodeBackend } from "./claude-code";
import { getApiKey } from "./secrets";
import type { AIBackend } from "./types";

export * from "./types";

/** Build the backend chosen in Settings → AI Features. */
export async function getBackend(): Promise<AIBackend> {
  if (getPref<string>("ai.backend") === "claude-code") {
    return new ClaudeCodeBackend({
      path: getPref<string>("claudeCode.path") || undefined,
      model: getPref<string>("claudeCode.model") || undefined,
    });
  }
  ensureGlobals();
  return new AnthropicBackend({
    apiKey: await getApiKey(),
    model: getPref<string>("ai.model") || "claude-opus-5-5",
    effort: (getPref<string>("ai.effort") || "low") as any,
  });
}

/** Wrap a selected text and paper title into the user message. */
export function contextMessage(title: string | undefined, label: string, text: string): string {
  return `${title ? `Paper: "${title}"\n` : ""}${label}: "${text.trim()}"`;
}
