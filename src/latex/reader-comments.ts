import { getPref } from "../prefs";
import { hasMath, renderMathText } from "./math";

/**
 * Jupyter-style math in reader annotation comments (highlight/underline
 * comments in the sidebar and annotation popups, and sticky notes).
 *
 * Each comment that contains math is either:
 *  - rendered: only the formatted text + math is shown (the default), or
 *  - editing: only the raw source is shown, plus a small ▶ run button
 *    in the bottom-right corner (like a notebook cell).
 * Click a rendered comment to edit it; press Shift+Enter or click ▶ to
 * render it again. The stored comment stays plain text.
 *
 * Reader DOM (zotero/reader): `.comment > ... .editor(.read-only) > .content#<annotationID>`
 */
const PREVIEW_CLASS = "zoterobse-math-preview";
const RENDERED_CLASS = "zoterobse-rendered";
const BUTTON_CLASS = "zoterobse-render-btn";
const STYLE_ID = "zoterobse-math-style";

const CSS = `
.comment.${RENDERED_CLASS} .editor { display: none !important; }
.comment:not(.${RENDERED_CLASS}) > .${PREVIEW_CLASS} { display: none; }
.${PREVIEW_CLASS} { overflow-x: auto; overflow-y: hidden; line-height: 1.5; cursor: text; word-wrap: break-word; }
.${PREVIEW_CLASS} .zoterobse-math-display { text-align: center; margin: 4px 0; }
.${PREVIEW_CLASS} math { font-size: 1.1em; }
.comment.${RENDERED_CLASS} > .${BUTTON_CLASS} { display: none; }
/* Notebook-style run button in the bottom-right corner of the comment */
.comment:has(> .${BUTTON_CLASS}) { position: relative; }
.comment:has(> .${BUTTON_CLASS}) .editor .content { padding-right: 24px; }
.${BUTTON_CLASS} {
  position: absolute; right: 4px; bottom: 4px; z-index: 1;
  width: 20px; height: 20px; padding: 0; border: none; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: rgba(127,127,127,.18); color: inherit; opacity: .7; cursor: pointer;
}
.${BUTTON_CLASS}:hover { opacity: 1; background: rgba(127,127,127,.32); }
.${BUTTON_CLASS} svg { width: 10px; height: 10px; margin-left: 2px; fill: currentColor; }
`;

const attached = new Map<Document, MutationObserver>();
const cache = new Map<string, string>();
const cleanups = new Map<Document, () => void>();

// Editing state lives on each .comment element (the sidebar and a popup can show
// the same annotation at once), as the time editing started.
const EDITING_ATTR = "data-zoterobse-editing";
function startEditing(comment: Element): void {
  comment.setAttribute(EDITING_ATTR, String(Date.now()));
}
function stopEditing(comment: Element): void {
  comment.removeAttribute(EDITING_ATTR);
}

function render(text: string): string {
  let html = cache.get(text);
  if (html === undefined) {
    html = renderMathText(text);
    if (cache.size > 500) cache.clear();
    cache.set(text, html);
  }
  return html;
}

const BLOCK_TAGS = new Set(["P", "DIV", "LI", "PRE", "BLOCKQUOTE", "H1", "H2", "H3", "H4", "H5", "H6"]);

/**
 * Plain text of a comment editor, keeping its line breaks. We can't use
 * innerText: while a comment is rendered its editor is hidden, and innerText
 * of a hidden element drops all line breaks. Each block (<p>, <div>) is one
 * line and each <br> a line break, as in the reader's comment editor.
 */
export function commentText(content: Element): string {
  let out = "";
  const walk = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3) {
        out += child.nodeValue ?? "";
      } else if (child.nodeType === 1) {
        const tag = (child as Element).tagName.toUpperCase();
        if (tag === "BR") {
          out += "\n";
          continue;
        }
        const block = BLOCK_TAGS.has(tag);
        if (block && out && !out.endsWith("\n")) out += "\n";
        walk(child);
        // an empty block (<p><br></p>) is a blank line: its <br> already added the newline
        if (block && !out.endsWith("\n")) out += "\n";
      }
    }
  };
  walk(content);
  return out.replace(/\u00a0/g, " ").replace(/\n$/, "");
}

export function updateComments(doc: Document): void {
  const enabled = getPref<boolean>("latex.enabled") !== false;
  for (const comment of Array.from(doc.querySelectorAll(".comment"))) {
    const content = comment.querySelector(".editor .content");
    const editor = comment.querySelector(".editor");
    let preview = comment.querySelector(`:scope > .${PREVIEW_CLASS}`) as HTMLElement | null;
    let button = comment.querySelector(`:scope > .${BUTTON_CLASS}`) as HTMLElement | null;
    const text = content ? commentText(content) : "";
    if (!enabled || !content || !hasMath(text)) {
      preview?.remove();
      button?.remove();
      comment.classList.remove(RENDERED_CLASS);
      continue;
    }
    const readOnly = editor?.classList.contains("read-only");
    // A comment that can't be edited right now (e.g. unselected in the sidebar) is
    // always rendered. Allow a moment for the reader to make it editable after a click.
    const since = Number(comment.getAttribute(EDITING_ATTR) || 0);
    if (readOnly && since && Date.now() - since > 800) stopEditing(comment);
    const isEditing = comment.hasAttribute(EDITING_ATTR) && !readOnly;

    if (!preview) {
      preview = doc.createElement("div");
      preview.className = PREVIEW_CLASS;
      preview.title = "Click to edit";
      comment.appendChild(preview);
    }
    if (preview.dataset.source !== text) {
      preview.innerHTML = render(text);
      preview.dataset.source = text;
    }
    if (!readOnly && !button) {
      button = doc.createElement("button");
      button.className = BUTTON_CLASS;
      button.innerHTML = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 0.5v9l8-4.5z"/></svg>';
      button.title = "Render LaTeX (Shift+Enter)";
      button.setAttribute("aria-label", "Render LaTeX");
      comment.appendChild(button);
    } else if (readOnly) {
      button?.remove();
    }
    comment.classList.toggle(RENDERED_CLASS, !isEditing);
  }
}

function focusEnd(el: HTMLElement): void {
  el.focus();
  const sel = el.ownerDocument.getSelection();
  if (!sel) return;
  const range = el.ownerDocument.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

/** Event handlers (delegated on the reader document). */
function installHandlers(doc: Document): () => void {
  const win = doc.defaultView!;
  // Click a rendered comment: switch it to editing and put the cursor in the source.
  const onClick = (e: Event) => {
    const target = e.target as Element;
    const button = target.closest?.(`.${BUTTON_CLASS}`);
    if (button) {
      e.preventDefault();
      e.stopPropagation();
      const comment = button.closest(".comment")!;
      stopEditing(comment);
      (comment.querySelector(".editor .content") as HTMLElement | null)?.blur();
      updateComments(doc);
      return;
    }
    const preview = target.closest?.(`.${PREVIEW_CLASS}`);
    if (!preview) return;
    const comment = preview.closest(".comment")!;
    startEditing(comment);
    // Let the reader make the editor editable (it does so on click), then focus it.
    let tries = 0;
    const tryFocus = () => {
      updateComments(doc);
      const content = comment.querySelector(".editor .content") as HTMLElement | null;
      if (content?.isContentEditable) focusEnd(content);
      else if (++tries < 10) win.setTimeout(tryFocus, 50);
    };
    win.setTimeout(tryFocus, 0);
  };
  // Shift+Enter in a comment with math renders it (like running a notebook cell).
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || !e.shiftKey) return;
    const content = (e.target as Element).closest?.(".comment .editor .content") as HTMLElement | null;
    if (!content || !hasMath(commentText(content))) return;
    e.preventDefault();
    e.stopPropagation();
    stopEditing(content.closest(".comment")!);
    content.blur();
    updateComments(doc);
  };
  doc.addEventListener("click", onClick, true);
  doc.addEventListener("keydown", onKeyDown, true);
  return () => {
    doc.removeEventListener("click", onClick, true);
    doc.removeEventListener("keydown", onKeyDown, true);
  };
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
  cleanups.set(doc, installHandlers(doc));
  win?.addEventListener("unload", () => {
    observer.disconnect();
    attached.delete(doc);
    cleanups.delete(doc);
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
  cleanups.get(doc)?.();
  cleanups.delete(doc);
  for (const el of Array.from(doc.querySelectorAll(`[${EDITING_ATTR}]`))) el.removeAttribute(EDITING_ATTR);
  doc.getElementById(STYLE_ID)?.remove();
  for (const el of Array.from(doc.querySelectorAll(`.${PREVIEW_CLASS}`))) el.remove();
  for (const el of Array.from(doc.querySelectorAll(`.${BUTTON_CLASS}`))) el.remove();
  for (const el of Array.from(doc.querySelectorAll(`.${RENDERED_CLASS}`))) el.classList.remove(RENDERED_CLASS);
}
