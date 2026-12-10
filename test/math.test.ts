import { describe, expect, it } from "vitest";
import { hasMath, renderMathText, splitMath } from "../src/latex/math";

describe("splitMath", () => {
  it("splits inline and display math like Jupyter", () => {
    expect(splitMath("Energy $E=mc^2$ and $$\\int_0^1 x\\,dx$$ done")).toEqual([
      { type: "text", value: "Energy " },
      { type: "inline", value: "E=mc^2" },
      { type: "text", value: " and " },
      { type: "display", value: "\\int_0^1 x\\,dx" },
      { type: "text", value: " done" },
    ]);
  });

  it("leaves currency alone", () => {
    expect(hasMath("costs $5 and $10")).toBe(false);
    expect(hasMath("prices: $5, $10 and $20")).toBe(false);
  });

  it("supports escaped dollars", () => {
    expect(splitMath("price \\$5")).toEqual([{ type: "text", value: "price $5" }]);
  });

  it("allows multi-line display math", () => {
    const segs = splitMath("$$\na+b\n$$");
    expect(segs).toEqual([{ type: "display", value: "a+b" }]);
  });

  it("allows spaces inside inline math, like Jupyter", () => {
    expect(splitMath("$ \\int_0^1 x\\,dx $")).toEqual([{ type: "inline", value: "\\int_0^1 x\\,dx" }]);
    expect(splitMath("$\\int_{-\\infty}^{\\infty}e^{-x^2} = \\sqrt{\\pi}$")[0].type).toBe("inline");
  });

  it("does not match an unclosed dollar", () => {
    expect(hasMath("just $x")).toBe(false);
  });
});

describe("renderMathText", () => {
  it("renders MathML and escapes text", () => {
    const html = renderMathText("<b> $x^2$");
    expect(html.startsWith("&lt;b&gt; ")).toBe(true);
    expect(html).toContain("<math");
  });

  it("does not throw on bad TeX", () => {
    expect(() => renderMathText("$\\frac{$")).not.toThrow();
  });
});
