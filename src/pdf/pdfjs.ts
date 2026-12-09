import type { PageText } from "./locate";

/**
 * Read the text layer of the PDF open in a Zotero reader tab via pdf.js.
 * Uses reader internals (no public API exists); guarded with clear errors.
 */
async function pdfDocument(reader: any, timeoutMs = 30_000): Promise<any> {
  const start = Date.now();
  await reader._initPromise;
  while (Date.now() - start < timeoutMs) {
    const doc = reader._internalReader?._primaryView?._iframeWindow?.PDFViewerApplication?.pdfDocument;
    if (doc) return doc;
    await Zotero.Promise.delay(250);
  }
  throw new Error("Timed out waiting for the PDF to load in the reader.");
}

export async function extractPages(reader: any): Promise<PageText[]> {
  const doc = await pdfDocument(reader);
  let labels: string[] | null = null;
  try {
    labels = await doc.getPageLabels();
  } catch {
    // no page labels
  }
  const pages: PageText[] = [];
  for (let i = 0; i < doc.numPages; i++) {
    const page = await doc.getPage(i + 1);
    const content = await page.getTextContent();
    // Copy out of the reader's scope into plain objects
    const items = Array.from(content.items as any[])
      .filter((it: any) => typeof it.str === "string")
      .map((it: any) => ({
        str: String(it.str),
        transform: Array.from(it.transform as number[]).map(Number),
        width: Number(it.width),
        height: Number(it.height),
      }));
    pages.push({
      pageIndex: i,
      pageLabel: labels?.[i] ?? String(i + 1),
      view: Array.from(page.view as number[]).map(Number),
      items,
    });
  }
  return pages;
}
