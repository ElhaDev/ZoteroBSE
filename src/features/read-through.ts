import { getBackend } from "../ai";
import { getPrompt } from "../ai/prompts";
import { getPref } from "../prefs";
import { locateQuote, pagesToText, type PageText } from "../pdf/locate";
import { extractPages } from "../pdf/pdfjs";
import { COLORS, TAGS, TAG_AI, createAnnotation, errorMessage, paperTitle } from "./annotations";

/** Refuse papers longer than this rather than silently truncating (~150k tokens). */
const MAX_CHARS = 600_000;

export interface ReadThroughNote {
  quote: string;
  kind: "nuance" | "claim";
  note: string;
}

/** Pull the JSON array out of the model's reply (tolerates code fences and stray prose). */
export function parseNotes(text: string): ReadThroughNote[] {
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end <= start) throw new Error("The AI reply had no list of notes.");
  const raw = JSON.parse(text.slice(start, end + 1));
  if (!Array.isArray(raw)) throw new Error("The AI reply was not a list.");
  return raw
    .filter((n: any) => n && typeof n.quote === "string" && typeof n.note === "string")
    .map((n: any) => ({ quote: n.quote, note: n.note.trim(), kind: n.kind === "claim" ? "claim" : "nuance" }));
}

export function maxNotes(): number {
  const n = Number(getPref<number>("readThrough.maxNotes"));
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), 30) : 5;
}

/** Turn notes into annotations; return the ones whose quote couldn't be found. */
export async function placeNotes(attachment: any, pages: PageText[], notes: ReadThroughNote[]): Promise<{ placed: number; unplaced: ReadThroughNote[] }> {
  let placed = 0;
  const unplaced: ReadThroughNote[] = [];
  for (const n of notes) {
    const loc = locateQuote(pages, n.quote);
    if (!loc) {
      unplaced.push(n);
      continue;
    }
    await createAnnotation(attachment, {
      text: loc.text,
      position: loc.position,
      sortIndex: loc.sortIndex,
      pageLabel: loc.pageLabel,
      color: n.kind === "claim" ? COLORS.claimCheck : COLORS.nuance,
      comment: (n.kind === "claim" ? "⏱ " : "◆ ") + n.note,
      tags: [TAGS.readThrough],
    });
    placed++;
  }
  return { placed, unplaced };
}

function escapeHTML(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

async function saveUnplacedNote(attachment: any, notes: ReadThroughNote[]): Promise<void> {
  const parent = attachment.parentItem ?? attachment;
  const note = new Zotero.Item("note");
  note.libraryID = parent.libraryID;
  note.parentID = parent.id;
  note.setNote(
    "<h2>AI read-through: notes not matched to text</h2><ul>" +
      notes.map((n) => `<li><p><em>“${escapeHTML(n.quote)}”</em></p><p>${escapeHTML(n.note)}</p></li>`).join("") +
      "</ul>",
  );
  note.addTag(TAG_AI);
  note.addTag(TAGS.readThrough);
  await note.saveTx();
}

function pdfAttachmentOf(item: any): Promise<any> | any {
  if (item.isAttachment?.()) return item.isPDFAttachment?.() ? item : null;
  if (item.isRegularItem?.()) {
    return item.getBestAttachment().then((att: any) => (att?.isPDFAttachment?.() ? att : null));
  }
  return null;
}

export async function readThrough(item: any): Promise<void> {
  const attachment = await pdfAttachmentOf(item);
  const title = paperTitle(attachment) ?? item.getDisplayTitle?.() ?? "paper";
  const progress = new Zotero.ProgressWindow({ closeOnClick: true });
  progress.changeHeadline("AI read-through");
  const line = new progress.ItemProgress("chrome://zotero/skin/16/universal/book.svg", `Reading “${title}”…`);
  progress.show();

  try {
    if (!attachment) throw new Error("No PDF attachment found for this item.");
    // Open (or switch to) the PDF so the new annotations show up as they are added
    const reader = (await Zotero.Reader.open(attachment.id))
      ?? Zotero.Reader._readers.find((r: any) => r.itemID === attachment.id);
    if (!reader) throw new Error("Could not open the PDF.");
    const pages = await extractPages(reader);
    const text = pagesToText(pages);
    if (!text.replace(/\[Page [^\]]*\]/g, "").trim()) throw new Error("This PDF has no text layer (scanned?).");
    if (text.length > MAX_CHARS) throw new Error(`This PDF is too long for a read-through (${Math.round(text.length / 1000)}k characters).`);

    const limit = maxNotes();
    const backend = await getBackend();
    const res = await backend.complete({
      system: getPrompt("readThrough").replaceAll("{maxNotes}", String(limit)),
      prompt: `Paper: "${title}"\n\n${text}`,
      webSearch: true,
      maxSearches: limit,
    });
    const notes = parseNotes(res.text).slice(0, limit);
    const { placed, unplaced } = await placeNotes(attachment, pages, notes);
    if (unplaced.length) await saveUnplacedNote(attachment, unplaced);

    line.setProgress(100);
    line.setText(`Added ${placed} note${placed === 1 ? "" : "s"}` + (unplaced.length ? `, ${unplaced.length} in a child note` : ""));
  } catch (e) {
    line.setError();
    line.setText(`AI read-through failed: ${errorMessage(e)}`);
    Zotero.logError(e);
  }
  progress.startCloseTimer(8000);
}
