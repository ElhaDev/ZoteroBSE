import { attachToReaderDoc, detachAll } from "./reader-comments";

/** Hook every reader tab (existing and future) so annotation comments render math. */
export function registerLatex(pluginID: string): void {
  Zotero.Reader.registerEventListener(
    "renderToolbar",
    (event: { doc: Document }) => attachToReaderDoc(event.doc),
    pluginID,
  );
  for (const reader of Zotero.Reader._readers ?? []) {
    attachToReaderDoc(reader._iframeWindow?.document);
  }
}

export function unregisterLatex(): void {
  detachAll();
}
