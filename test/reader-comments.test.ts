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

import { commentText } from "../src/latex/reader-comments";

describe("commentText", () => {
  const el = (html: string) => {
    const d = document.createElement("div");
    d.innerHTML = html;
    return d;
  };

  it("keeps lines and blank lines from paragraphs", () => {
    expect(commentText(el("<p>bla bakfa</p><p><br></p><p>afjbkfb</p><p><br></p><p><br></p><p>$e^{-x^2}$</p>")))
      .toBe("bla bakfa\n\nafjbkfb\n\n\n$e^{-x^2}$");
  });

  it("keeps <br> line breaks and plain text", () => {
    expect(commentText(el("first<br>second<br><br>third"))).toBe("first\nsecond\n\nthird");
    expect(commentText(el("just text"))).toBe("just text");
  });

  it("handles divs and inline formatting", () => {
    expect(commentText(el("<div>a <b>bold</b> $x$</div><div>next</div>"))).toBe("a bold $x$\nnext");
  });
});

describe("rendered output keeps line breaks", () => {
  it("renders each line on its own line", () => {
    const c = document.createElement("div");
    c.className = "comment";
    c.innerHTML = '<div class="editor read-only"><div class="content" id="A"><p>bla</p><p><br></p><p>but wait</p><p>$e^{-x^2}$</p></div></div>';
    document.body.appendChild(c);
    updateComments(document);
    const html = c.querySelector(".zoterobse-math-preview")!.innerHTML;
    expect(html.startsWith("bla<br><br>but wait<br>")).toBe(true);
    expect(html).toContain("<math");
  });
});
