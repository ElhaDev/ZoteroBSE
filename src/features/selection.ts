import { contextMessage, getBackend } from "../ai";
import { xray } from "../latex/reader-comments";
import { getPrompt } from "../ai/prompts";
import {
  COLORS, TAGS, createAnnotation, errorMessage, formatSources, paperTitle, setComment,
} from "./annotations";

/**
 * Adds two buttons to the reader's text-selection popup (next to
 * highlight/underline): "Check claim status" (clock) and "AI derivation".
 */
const CLOCK_ICON =
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round">' +
  '<circle cx="8" cy="8" r="6.3"/><path d="M8 4.2V8l2.6 1.6"/></svg>';
const DERIVE_ICON =
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">' +
  '<text x="0.5" y="13" font-size="12.5" font-family="serif" font-style="italic">∂</text>' +
  '<path d="M12.5 1.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"/></svg>';

const STYLE_ID = "zoterobse-selection-style";
const CSS = `
.zoterobse-ai-actions { display: flex; gap: 2px; justify-content: center; align-items: center; }
.zoterobse-ai-actions button { display: inline-flex; align-items: center; justify-content: center; }
.zoterobse-ai-actions .zoterobse-ai-label { font-size: 10px; opacity: .6; margin-right: 4px; }
`;

type Command = "claimCheck" | "derivation";

const COMMANDS: Record<Command, { title: string; icon: string; placeholder: string; prefix: string; label: string; webSearch: boolean }> = {
  claimCheck: {
    title: "AI Features: Check claim status",
    icon: CLOCK_ICON,
    placeholder: "⏱ Checking current status…",
    prefix: "⏱ ",
    label: "Claim",
    webSearch: true,
  },
  derivation: {
    title: "AI Features: AI derivation",
    icon: DERIVE_ICON,
    placeholder: "∂ Deriving…",
    prefix: "∂ ",
    label: "Claim to derive",
    webSearch: false,
  },
};

export function registerSelectionPopup(pluginID: string): void {
  Zotero.Reader.registerEventListener(
    "renderTextSelectionPopup",
    (event: any) => {
      const { reader, params, append } = event;
      // Unwaive so our click handlers can run (see xray() in reader-comments)
      const doc: Document = xray(event.doc);
      if (!doc.getElementById(STYLE_ID)) {
        const style = doc.createElement("style");
        style.id = STYLE_ID;
        style.textContent = CSS;
        (doc.head || doc.documentElement).appendChild(style);
      }
      // Copy the selection out of the reader's scope right away
      const selection = JSON.parse(JSON.stringify(params.annotation));
      const row = doc.createElement("div");
      row.className = "zoterobse-ai-actions";
      const label = doc.createElement("span");
      label.className = "zoterobse-ai-label";
      label.textContent = "AI";
      row.append(label);
      for (const cmd of Object.keys(COMMANDS) as Command[]) {
        const btn = doc.createElement("button");
        btn.className = "toolbar-button zoterobse-ai-button";
        btn.title = COMMANDS[cmd].title;
        btn.setAttribute("aria-label", COMMANDS[cmd].title);
        btn.innerHTML = COMMANDS[cmd].icon;
        btn.addEventListener("click", () => {
          runCommand(cmd, reader, selection).catch((e) => Zotero.logError(e));
        });
        row.append(btn);
      }
      append(row);
    },
    pluginID,
  );
}

export async function runCommand(cmd: Command, reader: any, selection: any): Promise<void> {
  const spec = COMMANDS[cmd];
  const attachment = Zotero.Items.get(reader.itemID);
  if (!selection?.text?.trim()) return;

  // Leave a visible placeholder immediately; fill it in when Claude answers.
  const item = await createAnnotation(attachment, {
    text: selection.text,
    position: selection.position,
    sortIndex: selection.sortIndex,
    pageLabel: selection.pageLabel,
    color: COLORS[cmd],
    comment: spec.placeholder,
    tags: [TAGS[cmd]],
  });
  try {
    reader._internalReader?._primaryView?.clearSelection?.();
  } catch {
    // popup closes on its own when the selection changes
  }

  try {
    const backend = await getBackend();
    const res = await backend.complete({
      system: getPrompt(cmd),
      prompt: contextMessage(paperTitle(attachment), spec.label, selection.text),
      webSearch: spec.webSearch,
    });
    await setComment(item, spec.prefix + res.text + (spec.webSearch ? formatSources(res.sources) : ""));
  } catch (e) {
    await setComment(item, `${spec.prefix}AI Features error: ${errorMessage(e)}`);
  }
}
