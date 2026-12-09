import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseNotes, placeNotes } from "../src/features/read-through";
import type { PageText } from "../src/pdf/locate";

// A reply as Claude would write it for the read-through prompt
const reply = `Here are the notes:
\`\`\`json
[
  {"quote": "fidelity of 99.7% on transmon qubits", "kind": "claim", "note": "Superseded: $F\\\\approx 99.99\\\\%$ (2025). https://arxiv.org/abs/2500.00001"},
  {"quote": "We assume Markovian noise throughout", "kind": "nuance", "note": "Ignores $1/f$ noise, which dominates at low frequency."},
  {"quote": "this sentence is not in the paper", "kind": "nuance", "note": "Unplaceable."}
]
\`\`\``;

const pages: PageText[] = [
  { pageIndex: 0, view: [0, 0, 612, 792], items: [{ str: "Gates reach a fidelity of 99.7% on transmon qubits.", transform: [12, 0, 0, 12, 72, 700], width: 300, height: 12 }] },
  { pageIndex: 1, view: [0, 0, 612, 792], items: [{ str: "We assume Markovian noise throughout.", transform: [12, 0, 0, 12, 72, 500], width: 222, height: 12 }] },
];

let saved: any[];
beforeEach(() => {
  saved = [];
  (globalThis as any).Zotero = {
    DataObjectUtils: { generateKey: () => "KEY12345" },
    Annotations: { saveFromJSON: vi.fn(async (_a: any, json: any) => saved.push(json)) },
  };
});

describe("read-through", () => {
  it("parses the JSON list from a fenced reply", () => {
    const notes = parseNotes(reply);
    expect(notes).toHaveLength(3);
    expect(notes[0].kind).toBe("claim");
    expect(notes[1].note).toContain("$1/f$");
  });

  it("rejects replies without a list", () => {
    expect(() => parseNotes("Sorry, I can't.")).toThrow(/no list/);
  });

  it("places matched notes as colored highlights and reports the rest", async () => {
    const { placed, unplaced } = await placeNotes({ id: 1 }, pages, parseNotes(reply));
    expect(placed).toBe(2);
    expect(unplaced.map((n) => n.note)).toEqual(["Unplaceable."]);
    expect(saved[0].color).toBe("#f19837");
    expect(saved[0].comment.startsWith("⏱ Superseded")).toBe(true);
    expect(saved[1].color).toBe("#2ea8e5");
    expect(saved[1].position.pageIndex).toBe(1);
    expect(saved[1].tags.map((t: any) => t.name)).toEqual(["zoterobse:ai", "zoterobse:read-through"]);
  });
});
