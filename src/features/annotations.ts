import type { Source } from "../ai";

/** Zotero's own annotation palette, so AI notes blend in. */
export const COLORS = {
  claimCheck: "#f19837", // orange
  derivation: "#a28ae5", // purple
  nuance: "#2ea8e5", // blue
} as const;

export const TAG_AI = "zoterobse:ai";
export const TAGS = {
  claimCheck: "zoterobse:claim-check",
  derivation: "zoterobse:derivation",
  readThrough: "zoterobse:read-through",
} as const;

export interface AnnotationDraft {
  type?: "highlight" | "underline";
  text: string;
  position: unknown;
  sortIndex: string;
  pageLabel?: string;
  color: string;
  comment: string;
  tags: string[];
}

export async function createAnnotation(attachment: any, draft: AnnotationDraft): Promise<any> {
  return Zotero.Annotations.saveFromJSON(attachment, {
    key: Zotero.DataObjectUtils.generateKey(),
    type: draft.type ?? "highlight",
    text: draft.text,
    comment: draft.comment,
    color: draft.color,
    pageLabel: draft.pageLabel ?? "",
    sortIndex: draft.sortIndex,
    position: draft.position,
    tags: [TAG_AI, ...draft.tags].map((name) => ({ name })),
  });
}

export async function setComment(item: any, comment: string): Promise<void> {
  item.annotationComment = comment;
  await item.saveTx();
}

export function formatSources(sources: Source[], max = 3): string {
  if (!sources.length) return "";
  return "\nSources: " + sources.slice(0, max).map((s) => s.url).join(" ; ");
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Title of the paper an attachment belongs to. */
export function paperTitle(attachment: any): string | undefined {
  return attachment?.parentItem?.getField("title") || attachment?.getField?.("title") || undefined;
}
