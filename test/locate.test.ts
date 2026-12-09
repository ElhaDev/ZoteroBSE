import { describe, expect, it } from "vitest";
import { formatSortIndex, locateQuote, normalize, pagesToText, type PageText } from "../src/pdf/locate";

// Two lines of text as pdf.js would report them (12pt font, baseline at y=700 and y=686)
const page: PageText = {
  pageIndex: 0,
  pageLabel: "1",
  view: [0, 0, 612, 792],
  items: [
    { str: "Single-qubit gates reach a fideli-", transform: [12, 0, 0, 12, 72, 700], width: 204, height: 12 },
    { str: "ty of 99.7% on transmon qubits.", transform: [12, 0, 0, 12, 72, 686], width: 186, height: 12 },
  ],
};
const page2: PageText = {
  pageIndex: 1,
  pageLabel: "2",
  view: [0, 0, 612, 792],
  items: [{ str: "We assume Markovian noise throughout.", transform: [12, 0, 0, 12, 100, 500], width: 222, height: 12 }],
};

describe("locateQuote", () => {
  it("finds a quote across a hyphenated line break", () => {
    const loc = locateQuote([page, page2], "fidelity of 99.7% on transmon");
    expect(loc).not.toBeNull();
    expect(loc!.pageIndex).toBe(0);
    expect(loc!.position.rects).toHaveLength(2); // spans two lines
    const [first, second] = loc!.position.rects;
    expect(first[1]).toBeGreaterThan(second[1]); // first line is higher on the page
    expect(first[2]).toBeCloseTo(72 + 204, 0); // ends at the end of line 1
    expect(loc!.text).toBe("fideli-ty of 99.7% on transmon");
    expect(loc!.sortIndex.startsWith("00000|")).toBe(true);
  });

  it("finds quotes on later pages and ignores punctuation/case", () => {
    const loc = locateQuote([page, page2], "we assume MARKOVIAN noise");
    expect(loc!.pageIndex).toBe(1);
    expect(loc!.pageLabel).toBe("2");
    expect(loc!.position.rects[0][0]).toBe(100);
  });

  it("falls back to half of a partly wrong quote", () => {
    const loc = locateQuote([page, page2], "We assume Markovian noise everywhere in this hypothetical sentence");
    expect(loc?.pageIndex).toBe(1);
  });

  it("returns null when nothing matches", () => {
    expect(locateQuote([page, page2], "completely unrelated text about cats")).toBeNull();
  });
});

describe("helpers", () => {
  it("normalizes ligatures and punctuation", () => {
    expect(normalize("Eﬃcient, “fast” α-decay")).toBe("efficientfastαdecay");
  });
  it("formats sort index like the Zotero reader", () => {
    expect(formatSortIndex(3, 120, 85.7)).toBe("00003|000120|00085");
  });
  it("renders page text with markers", () => {
    expect(pagesToText([page2])).toBe("[Page 2]\nWe assume Markovian noise throughout.");
  });
});
