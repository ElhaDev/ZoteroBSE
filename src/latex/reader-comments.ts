import { getPref } from "../prefs";
import { hasMath, renderMathText } from "./math";

/**
 * Renders $...$ / $$...$$ in reader annotation comments (highlight/underline
 * comments in the sidebar, and sticky-note popups). The stored comment stays
 * plain text; we only add a rendered preview next to the editor.
 *
 * Reader DOM (zotero/reader): `.comment > ... .editor(.read-only) > .content`
 */
const PREVIEW_CLASS = "zoterobse-math-preview";
const HAS_MATH_CLASS = "zoterobse-has-math";
const HIDE_CLASS = "zoterobse-hide-source";
const STYLE_ID = "zoterobse-math-style";

const CSS = `
.${PREVIEW_CLASS} { padding: 2px 0; overflow-x: auto; overflow-y: hidden; line-height: 1.5; cursor: inherit; }
.${PREVIEW_CLASS} .zoterobse-math-display { text-align: center; margin: 4px 0; }
.${PREVIEW_CLASS} math { font-size: 1.1em; }
.comment.${HAS_MATH_CLASS} .editor:not(.read-only) ~ .${PREVIEW_CLASS},
.comment.${HAS_MATH_CLASS} .${PREVIEW_CLASS} { border-top: 1px dashed rgba(127,127,127,.35); margin-top: 2px; }
.comment.${HAS_MATH_CLASS}.${HIDE_CLASS} .editor.read-only { display: none; }
.comment.${HAS_MATH_CLASS}.${HIDE_CLASS}:has(.editor.read-only) .${PREVIEW_CLASS} { border-top: none; margin-top: 0; }
`;

const attached = new Map<Document, MutationObserver>();
const cache = new Map<string, string>();

function render(text: string): string {
  let html = cache.get(text);
  if (html === undefined) {
    html = renderMathText(text);
    if (cache.size > 500) cache.clear();
    cache.set(text, html);
  }
  return html;
}

function commentText(content: Element): string {
  // innerText keeps line breaks from <br>/<p> in rich-text comments
  return ((content as HTMLElement).innerText ?? content.textContent ?? "").replace(/ /g, " ");
}

export function updateComments(doc: Document): void {
  const enabled = getPref<boolean>("latex.enabled") !== false;
  const hideSource = getPref<boolean>("latex.hideSourceWhenNotEditing") !== false;
  for (const comment of Array.from(doc.querySelectorAll(".comment"))) {
    const content = comment.querySelector(".editor .content");
    let preview = comment.querySelector(`:scope > .${PREVIEW_CLASS}`) as HTMLElement | null;
    const text = content ? commentText(content) : "";
    if (!enabled || !content || !hasMath(text)) {
      preview?.remove();
      comment.classList.remove(HAS_MATH_CLASS, HIDE_CLASS);
      continue;
    }
    if (!preview) {
      preview = doc.createElement("div");
      preview.className = PREVIEW_CLASS;
      comment.appendChild(preview);
    }
    if (preview.dataset.source !== text) {
      preview.innerHTML = render(text);
      preview.dataset.source = text;
    }
    comment.classList.add(HAS_MATH_CLASS);
    comment.classList.toggle(HIDE_CLASS, hideSource);
  }
}

/**
 * Reader events hand us the reader document with Xray vision waived (it comes
 * from `event.detail.wrappedJSObject`). Callbacks we pass to a waived object
 * (MutationObserver, setTimeout, addEventListener) are invoked from the
 * reader's content compartment, which may not call privileged functions, so
 * they silently never run. Re-enable Xrays before touching the document.
 */
export function xray<T>(obj: T): T {
  try {
    return Components.utils.unwaiveXrays(obj);
  } catch {
    return obj;
  }
}

export function attachToReaderDoc(rawDoc: Document | null | undefined): void {
  const doc = rawDoc ? xray(rawDoc) : rawDoc;
  if (!doc || attached.has(doc) || !doc.documentElement) return;
  Zotero.debug("[ZoteroBSE] LaTeX: attached to reader document");

  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(style);
  }

  const win = doc.defaultView;
  let scheduled = false;
  const schedule = () => {
    if (scheduled || !win) return;
    scheduled = true;
    win.setTimeout(() => {
      scheduled = false;
      try {
        updateComments(doc);
      } catch (e) {
        Zotero.logError(e);
      }
    }, 120);
  };
  const observer = new (win as any).MutationObserver((mutations: MutationRecord[]) => {
    // Ignore mutations we caused inside our own preview elements
    if (mutations.every((m) => (m.target as Element).closest?.(`.${PREVIEW_CLASS}`) ||
      (m.target.parentElement?.closest?.(`.${PREVIEW_CLASS}`)))) return;
    schedule();
  });
  observer.observe(doc.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class"] });
  attached.set(doc, observer);
  win?.addEventListener("unload", () => {
    observer.disconnect();
    attached.delete(doc);
  }, { once: true });
  schedule();
}

export function detachAll(): void {
  for (const [doc, observer] of attached) {
    observer.disconnect();
    try {
      detachFromReaderDoc(doc);
    } catch {
      // document may already be dead
    }
  }
  attached.clear();
}

export function refreshAll(): void {
  for (const doc of attached.keys()) updateComments(doc);
}

/** For troubleshooting from Tools → Developer → Run JavaScript. */
export function status(): object {
  const docs = Array.from(attached.keys());
  return {
    attachedReaders: docs.length,
    comments: docs.reduce((n, d) => n + d.querySelectorAll(".comment .editor .content").length, 0),
    previews: docs.reduce((n, d) => n + d.querySelectorAll(`.${PREVIEW_CLASS}`).length, 0),
  };
}

function detachFromReaderDoc(doc: Document): void {
  doc.getElementById(STYLE_ID)?.remove();
  for (const el of Array.from(doc.querySelectorAll(`.${PREVIEW_CLASS}`))) el.remove();
  for (const el of Array.from(doc.querySelectorAll(`.${HAS_MATH_CLASS}`))) el.classList.remove(HAS_MATH_CLASS, HIDE_CLASS);
}
