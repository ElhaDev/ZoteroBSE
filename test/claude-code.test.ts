import { describe, expect, it } from "vitest";
import { parseClaudeCodeOutput } from "../src/ai/claude-code";

describe("parseClaudeCodeOutput", () => {
  it("reads the result and extracts source URLs", () => {
    const out = JSON.stringify({
      type: "result", subtype: "success", is_error: false,
      result: "Still stands as of 2026 (https://arxiv.org/abs/2601.00001).",
    });
    const res = parseClaudeCodeOutput(out + "\n");
    expect(res.text).toMatch(/^Still stands/);
    expect(res.sources).toEqual([{ title: "https://arxiv.org/abs/2601.00001", url: "https://arxiv.org/abs/2601.00001" }]);
  });

  it("raises on CLI errors", () => {
    expect(() => parseClaudeCodeOutput(JSON.stringify({ type: "result", is_error: true, result: "Not logged in" }))).toThrow(/Not logged in/);
    expect(() => parseClaudeCodeOutput("garbage")).toThrow(/unexpected/);
  });
});
