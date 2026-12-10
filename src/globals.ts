/**
 * Zotero runs plugin code in a privileged sandbox that lacks some web globals
 * the Anthropic SDK expects (fetch, Headers, AbortController, ...). Import them
 * from the platform, or borrow them from the main window as a fallback.
 * bootstrap.js runs the same logic before loading the bundle.
 */
const NAMES = [
  "fetch", "Headers", "Request", "Response", "AbortController", "AbortSignal",
  "ReadableStream", "TextEncoder", "TextDecoder", "URL", "URLSearchParams",
  "FormData", "Blob", "File", "crypto", "atob", "btoa", "DOMParser",
];
const BIND = new Set(["fetch", "atob", "btoa"]);

export function ensureGlobals(): void {
  const g = globalThis as any;
  for (const name of NAMES) {
    if (typeof g[name] !== "undefined") continue;
    try {
      (Components as any).utils.importGlobalProperties([name]);
    } catch {
      // not importable in this sandbox
    }
    if (typeof g[name] !== "undefined") continue;
    try {
      const win = Zotero.getMainWindow();
      const value = win?.[name];
      if (value !== undefined) g[name] = BIND.has(name) ? value.bind(win) : value;
    } catch {
      // no window yet
    }
  }
  if (typeof g.setTimeout === "undefined") {
    const timers = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
    g.setTimeout = timers.setTimeout;
    g.clearTimeout = timers.clearTimeout;
    g.setInterval = timers.setInterval;
    g.clearInterval = timers.clearInterval;
  }
}
