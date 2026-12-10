import Anthropic from "@anthropic-ai/sdk";
import type { AIBackend, AIRequest, AIResult, Source } from "./types";
import { AIError } from "./types";

/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const FALLBACK_MODELS = new Set([
  "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1",
]);

export interface AnthropicOptions {
  apiKey: string;
  model: string;
  effort: "low" | "medium" | "high" | "xhigh" | "max";
  fetch?: typeof globalThis.fetch;
}

export class AnthropicBackend implements AIBackend {
  readonly name = "Anthropic API";
  private client: Anthropic;

  constructor(private opts: AnthropicOptions) {
    if (!opts.apiKey) throw new AIError("No Anthropic API key. Add one in Settings → AI Features.");
    this.client = new Anthropic({
      apiKey: opts.apiKey,
      // Zotero looks like a browser to the SDK. The key belongs to the local user and is
      // never shipped to anyone else, so this is safe here.
      dangerouslyAllowBrowser: true,
      ...(opts.fetch ? { fetch: opts.fetch } : {}),
    });
  }

  async complete(req: AIRequest): Promise<AIResult> {
    const { model, effort } = this.opts;
    const tools: Anthropic.Beta.BetaToolUnion[] = req.webSearch
      ? [{ type: "web_search_20260318", name: "web_search", max_uses: req.maxSearches ?? 3 }]
      : [];
    const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: req.prompt }];
    const useFallback = FALLBACK_MODELS.has(model);

    let text = "";
    const sources: Source[] = [];
    // Server tools (web search) can pause a long turn; resend to let it continue.
    for (let round = 0; round < 4; round++) {
      const response = await this.client.beta.messages.create(
        {
          model,
          max_tokens: req.maxTokens ?? 16000,
          system: req.system,
          messages,
          output_config: { effort },
          ...(tools.length ? { tools } : {}),
          ...(useFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
        },
        { signal: req.signal },
      );

      if (response.stop_reason === "refusal") {
        throw new AIError("Claude declined this request.");
      }
      for (const block of response.content) {
        if (block.type !== "text") continue;
        text += block.text;
        for (const c of block.citations ?? []) {
          if (c.type === "web_search_result_location" && !sources.some((s) => s.url === c.url)) {
            sources.push({ title: c.title ?? c.url, url: c.url });
          }
        }
      }
      if (response.stop_reason !== "pause_turn") break;
      messages.push({ role: "assistant", content: response.content as Anthropic.Beta.BetaContentBlockParam[] });
    }
    return { text: text.trim(), sources };
  }
}
