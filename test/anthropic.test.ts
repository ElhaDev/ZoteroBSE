import { describe, expect, it } from "vitest";
import claim from "./fixtures/claim-check-response.json";
import { AnthropicBackend } from "../src/ai/anthropic";

function mockFetch(responses: object[]) {
  const calls: any[] = [];
  const fetch = async (_url: any, init: any) => {
    calls.push(JSON.parse(init.body));
    const body = responses[Math.min(calls.length - 1, responses.length - 1)];
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  };
  return { fetch: fetch as unknown as typeof globalThis.fetch, calls };
}

describe("AnthropicBackend", () => {
  it("returns text and web citations", async () => {
    const { fetch, calls } = mockFetch([claim]);
    const backend = new AnthropicBackend({ apiKey: "test", model: "claude-opus-5-5", effort: "low", fetch });
    const res = await backend.complete({ system: "s", prompt: "p", webSearch: true });
    expect(res.text).toContain("99.99");
    expect(res.sources).toEqual([{ title: "Single-qubit gates with errors at the 10^-5 level", url: "https://arxiv.org/abs/2500.00001" }]);
    expect(calls[0].tools[0].type).toBe("web_search_20260318");
    expect(calls[0].fallbacks).toBe("default");
    expect(calls[0].output_config).toEqual({ effort: "low" });
  });

  it("continues after pause_turn", async () => {
    const paused = { ...claim, content: [claim.content[0], claim.content[1]], stop_reason: "pause_turn" };
    const { fetch, calls } = mockFetch([paused, claim]);
    const backend = new AnthropicBackend({ apiKey: "test", model: "claude-haiku-5-5", effort: "low", fetch });
    const res = await backend.complete({ system: "s", prompt: "p", webSearch: true });
    expect(calls).toHaveLength(2);
    expect(calls[1].messages[1].role).toBe("assistant");
    expect(calls[0].fallbacks).toBeUndefined();
    expect(res.text).toContain("Superseded");
  });

  it("throws on refusal", async () => {
    const { fetch } = mockFetch([{ ...claim, content: [], stop_reason: "refusal" }]);
    const backend = new AnthropicBackend({ apiKey: "test", model: "claude-opus-5-5", effort: "low", fetch });
    await expect(backend.complete({ system: "s", prompt: "p" })).rejects.toThrow(/declined/);
  });

  it("requires an API key", () => {
    expect(() => new AnthropicBackend({ apiKey: "", model: "m", effort: "low" })).toThrow(/API key/);
  });
});
