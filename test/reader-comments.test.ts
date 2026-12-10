// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { updateComments } from "../src/latex/reader-comments";

function comment(text: string, readOnly: boolean): HTMLElement {
  const c = document.createElement("div");
  c.className = "comment";
  c.innerHTML = `<div class="editor${readOnly ? " read-only" : ""}"><div class="content" id="ANN1"></div></div>`;
  c.querySelector(".content")!.textContent = text;
  document.body.appendChild(c);
  return c;
}

beforeEach(() => {
  document.body.innerHTML = "";
  (globalThis as any).Zotero = { Prefs: { get: () => true } };
});

describe("Jupyter-style comment rendering", () => {
  it("shows only the rendered version by default", () => {
    const c = comment("Energy $E=mc^2$", true);
    updateComments(document);
    expect(c.classList.contains("zoterobse-rendered")).toBe(true);
    expect(c.querySelector(".zoterobse-math-preview")!.innerHTML).toContain("<math");
    expect(c.querySelector(".zoterobse-render-btn")).toBeNull(); // read-only: no button
  });

  it("shows only the source plus a run button while editing", () => {
    const c = comment("Energy $E=mc^2$", false);
    c.setAttribute("data-zoterobse-editing", String(Date.now()));
    updateComments(document);
    expect(c.classList.contains("zoterobse-rendered")).toBe(false);
    const btn = c.querySelector(".zoterobse-render-btn")!;
    expect(btn.getAttribute("aria-label")).toBe("Render LaTeX");
    expect(btn.querySelector("svg")).not.toBeNull();
    expect(c.lastElementChild).toBe(btn); // sits after the editor, positioned bottom-right
  });

  it("returns to rendered when the comment becomes read-only again", () => {
    const c = comment("$x$", true);
    c.setAttribute("data-zoterobse-editing", String(Date.now() - 5000));
    updateComments(document);
    expect(c.classList.contains("zoterobse-rendered")).toBe(true);
    expect(c.hasAttribute("data-zoterobse-editing")).toBe(false);
  });

  it("leaves comments without math alone", () => {
    const c = comment("costs $5 and $10", true);
    updateComments(document);
    expect(c.classList.contains("zoterobse-rendered")).toBe(false);
    expect(c.querySelector(".zoterobse-math-preview")).toBeNull();
  });
});
