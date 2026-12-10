import { attachToReaderDoc, detachAll } from "./reader-comments";

let scanTimer: ReturnType<typeof setInterval> | undefined;

function scanReaders(): void {
  for (const reader of Zotero.Reader._readers ?? []) {
    try {
      attachToReaderDoc(reader._iframeWindow?.document);
    } catch (e) {
      Zotero.logError(e);
    }
  }
}

/** Hook every reader tab (existing and future) so annotation comments render math. */
export function registerLatex(pluginID: string): void {
  const attach = (event: { doc: Document }) => {
    try {
      attachToReaderDoc(event.doc);
    } catch (e) {
      Zotero.logError(e);
    }
  };
  Zotero.Reader.registerEventListener("renderToolbar", attach, pluginID);
  Zotero.Reader.registerEventListener("renderSidebarAnnotationHeader", attach, pluginID);
  // Safety net for reader tabs whose events we missed (e.g. opened before the plugin loaded)
  const { setInterval } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
  scanReaders();
  scanTimer = setInterval(scanReaders, 2000);
}

export function unregisterLatex(): void {
  if (scanTimer !== undefined) {
    const { clearInterval } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
    clearInterval(scanTimer);
    scanTimer = undefined;
  }
  detachAll();
}
