import katex from "katex";

/**
 * Jupyter/Markdown-style math splitting.
 *  - `$$...$$` is display math (may span lines).
 *  - `$...$` is inline math. Like markdown-it-texmath/pandoc: the opening `$`
 *    must not be followed by whitespace, the closing `$` must not be preceded
 *    by whitespace or followed by a digit (so "$5 and $10" stays text).
 *  - `\$` is a literal dollar sign.
 */
export type Segment =
  | { type: "text"; value: string }
  | { type: "inline"; value: string }
  | { type: "display"; value: string };

export function splitMath(input: string): Segment[] {
  const out: Segment[] = [];
  let buf = "";
  let i = 0;
  const pushText = () => {
    if (buf) out.push({ type: "text", value: buf });
    buf = "";
  };
  while (i < input.length) {
    const ch = input[i];
    if (ch === "\\" && input[i + 1] === "$") {
      buf += "$";
      i += 2;
      continue;
    }
    if (ch === "$" && input[i + 1] === "$") {
      const end = findClosing(input, i + 2, "$$");
      if (end !== -1 && input.slice(i + 2, end).trim()) {
        pushText();
        out.push({ type: "display", value: input.slice(i + 2, end).trim() });
        i = end + 2;
        continue;
      }
    } else if (ch === "$" && input[i + 1] && !/\s/.test(input[i + 1])) {
      let end = -1;
      for (let j = i + 1; j < input.length; j++) {
        const c = input[j];
        if (c === "\\") { j++; continue; }
        if (c === "\n" && input[j + 1] === "\n") break; // no paragraph breaks inside inline math
        if (c === "$") {
          if (!/\s/.test(input[j - 1]) && !/\d/.test(input[j + 1] ?? "")) end = j;
          break;
        }
      }
      if (end !== -1) {
        pushText();
        out.push({ type: "inline", value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  pushText();
  return out;
}

function findClosing(s: string, from: number, delim: string): number {
  for (let j = from; j < s.length; j++) {
    if (s[j] === "\\") { j++; continue; }
    if (s.startsWith(delim, j)) return j;
  }
  return -1;
}

export function hasMath(text: string): boolean {
  return splitMath(text).some((s) => s.type !== "text");
}

export function escapeHTML(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function renderTeX(tex: string, displayMode: boolean): string {
  // MathML output renders natively in Zotero's Firefox engine, so no fonts or CSS are needed.
  return katex.renderToString(tex, { displayMode, output: "mathml", throwOnError: false, strict: "ignore" });
}

/** Render text with embedded math to HTML (text is escaped, newlines become <br>). */
export function renderMathText(text: string): string {
  return splitMath(text)
    .map((seg) => {
      if (seg.type === "text") return escapeHTML(seg.value).replace(/\n/g, "<br>");
      if (seg.type === "inline") return renderTeX(seg.value, false);
      return `<div class="zoterobse-math-display">${renderTeX(seg.value, true)}</div>`;
    })
    .join("");
}
