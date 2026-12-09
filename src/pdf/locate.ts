/**
 * Find a quoted passage in pdf.js text content and turn it into a Zotero
 * highlight position. Matching ignores case, spacing, punctuation and
 * hyphenation, because model quotes rarely match the text layer byte-for-byte.
 */
export interface TextItem {
  str: string;
  /** pdf.js transform [a, b, c, d, e, f]; (e, f) is the baseline origin in PDF units */
  transform: number[];
  width: number;
  height: number;
}

export interface PageText {
  pageIndex: number;
  pageLabel?: string;
  /** pdf.js page.view: [x0, y0, x1, y1] */
  view: number[];
  items: TextItem[];
}

export interface Located {
  pageIndex: number;
  pageLabel?: string;
  text: string;
  position: { pageIndex: number; rects: number[][] };
  sortIndex: string;
}

const KEEP = /[\p{L}\p{N}]/u;
const LIGATURES: Record<string, string> = { "ﬁ": "fi", "ﬂ": "fl", "ﬀ": "ff", "ﬃ": "ffi", "ﬄ": "ffl" };

export function normalize(s: string): string {
  let out = "";
  for (const ch of s.toLowerCase()) {
    const lig = LIGATURES[ch];
    if (lig) out += lig;
    else if (KEEP.test(ch)) out += ch;
  }
  return out;
}

interface CharRef { item: number; char: number; pageOffset: number }

function index(page: PageText): { hay: string; refs: CharRef[] } {
  let hay = "";
  const refs: CharRef[] = [];
  let pageOffset = 0;
  page.items.forEach((it, item) => {
    for (let char = 0; char < it.str.length; char++) {
      const ch = it.str[char].toLowerCase();
      const expanded = LIGATURES[ch] ?? (KEEP.test(ch) ? ch : "");
      for (const c of expanded) {
        hay += c;
        refs.push({ item, char, pageOffset });
      }
      pageOffset++;
    }
  });
  return { hay, refs };
}

export function formatSortIndex(pageIndex: number, offset: number, top: number): string {
  return [
    String(pageIndex).slice(0, 5).padStart(5, "0"),
    String(offset).slice(0, 6).padStart(6, "0"),
    String(Math.floor(Math.max(0, top))).slice(0, 5).padStart(5, "0"),
  ].join("|");
}

function rectsFor(page: PageText, from: CharRef, to: CharRef): number[][] {
  const rects: number[][] = [];
  for (let i = from.item; i <= to.item; i++) {
    const it = page.items[i];
    if (!it.str.length || !it.transform) continue;
    const c0 = i === from.item ? from.char : 0;
    const c1 = i === to.item ? to.char + 1 : it.str.length;
    const [, , c, d, e, f] = it.transform;
    const h = it.height || Math.hypot(c, d) || 10;
    const x0 = e + (it.width * c0) / it.str.length;
    const x1 = e + (it.width * c1) / it.str.length;
    const rect = [x0, f - 0.22 * h, x1, f + 0.88 * h];
    // merge with the previous rect when on the same line
    const prev = rects[rects.length - 1];
    if (prev && Math.abs(prev[1] - rect[1]) < h * 0.5) {
      prev[0] = Math.min(prev[0], rect[0]);
      prev[2] = Math.max(prev[2], rect[2]);
      prev[3] = Math.max(prev[3], rect[3]);
    } else {
      rects.push(rect);
    }
  }
  return rects.map((r) => r.map((n) => Math.round(n * 1000) / 1000));
}

function textFor(page: PageText, from: CharRef, to: CharRef): string {
  let s = "";
  for (let i = from.item; i <= to.item; i++) {
    const str = page.items[i].str;
    const part = str.slice(i === from.item ? from.char : 0, i === to.item ? to.char + 1 : str.length);
    s += part;
    if (i !== to.item && !/[\s-]$/.test(part)) s += " ";
  }
  return s.replace(/\s+/g, " ").trim();
}

function find(pages: PageText[], needle: string): Located | null {
  if (needle.length < 8) return null;
  for (const page of pages) {
    const { hay, refs } = index(page);
    const at = hay.indexOf(needle);
    if (at === -1) continue;
    const from = refs[at];
    const to = refs[at + needle.length - 1];
    const rects = rectsFor(page, from, to);
    if (!rects.length) continue;
    const pageHeight = page.view[3] - page.view[1];
    const top = Math.max(...rects.map((r) => r[3]));
    return {
      pageIndex: page.pageIndex,
      pageLabel: page.pageLabel,
      text: textFor(page, from, to),
      position: { pageIndex: page.pageIndex, rects },
      sortIndex: formatSortIndex(page.pageIndex, from.pageOffset, pageHeight - top),
    };
  }
  return null;
}

/**
 * Locate a quote. If the model paraphrased the end (or start), fall back to
 * shrinking prefixes, then suffixes, of at least 16 characters.
 */
export function locateQuote(pages: PageText[], quote: string): Located | null {
  const n = normalize(quote);
  if (!n) return null;
  const exact = find(pages, n);
  if (exact) return exact;
  for (const frac of [0.75, 0.6, 0.45, 0.3]) {
    const len = Math.max(16, Math.floor(n.length * frac));
    if (len >= n.length) continue;
    const hit = find(pages, n.slice(0, len)) ?? find(pages, n.slice(n.length - len));
    if (hit) return hit;
  }
  return null;
}

/** Plain text of the paper with page markers, for the model. */
export function pagesToText(pages: PageText[]): string {
  return pages
    .map((p) => `[Page ${p.pageLabel ?? p.pageIndex + 1}]\n` +
      p.items.map((it) => it.str).join(" ").replace(/\s+/g, " ").trim())
    .join("\n\n");
}
