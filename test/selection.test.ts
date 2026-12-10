import { beforeEach, describe, expect, it, vi } from "vitest";

const complete = vi.fn();
vi.mock("../src/ai", () => ({
  getBackend: async () => ({ name: "mock", complete }),
  contextMessage: (t: string, l: string, x: string) => `Paper: "${t}"\n${l}: "${x}"`,
}));

import { runCommand } from "../src/features/selection";

let saved: any[];
beforeEach(() => {
  saved = [];
  complete.mockReset();
  (globalThis as any).Zotero = {
    Prefs: { get: () => "" },
    DataObjectUtils: { generateKey: () => "ABCD1234" },
    Items: { get: () => ({ parentItem: { getField: () => "Transmon paper" } }) },
    Annotations: {
      saveFromJSON: async (_att: any, json: any) => {
        const item = { json, annotationComment: json.comment, saveTx: vi.fn(async () => {}) };
        saved.push(item);
        return item;
      },
    },
  };
});

const selection = { text: "single-qubit gate fidelity of 99.7%", position: { pageIndex: 2, rects: [[1, 2, 3, 4]] }, sortIndex: "00002|000100|00300", pageLabel: "3" };

describe("selection commands", () => {
  it("claim check leaves an orange tagged highlight with the status and sources", async () => {
    complete.mockResolvedValue({ text: "Now 99.99% (Lab X, 2025).", sources: [{ title: "t", url: "https://arxiv.org/abs/1" }] });
    await runCommand("claimCheck", { itemID: 1 }, selection);
    const [item] = saved;
    expect(item.json.color).toBe("#f19837");
    expect(item.json.type).toBe("highlight");
    expect(item.json.tags.map((t: any) => t.name)).toEqual(["zoterobse:ai", "zoterobse:claim-check"]);
    expect(item.json.position).toEqual(selection.position);
    expect(item.annotationComment).toBe("⏱ Now 99.99% (Lab X, 2025).\nSources: https://arxiv.org/abs/1");
    expect(complete.mock.calls[0][0].webSearch).toBe(true);
    expect(complete.mock.calls[0][0].prompt).toContain("Transmon paper");
  });

  it("derivation writes math without web search", async () => {
    complete.mockResolvedValue({ text: "$$F = 1 - \\epsilon$$", sources: [] });
    await runCommand("derivation", { itemID: 1 }, selection);
    expect(saved[0].json.color).toBe("#a28ae5");
    expect(saved[0].annotationComment).toBe("∂ $$F = 1 - \\epsilon$$");
    expect(complete.mock.calls[0][0].webSearch).toBe(false);
  });

  it("puts errors in the comment", async () => {
    complete.mockRejectedValue(new Error("No Anthropic API key."));
    await runCommand("claimCheck", { itemID: 1 }, selection);
    expect(saved[0].annotationComment).toBe("⏱ AI Features error: No Anthropic API key.");
  });
});
