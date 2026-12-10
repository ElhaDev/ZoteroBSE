/* global Zotero, Services */
// Thin loader. All logic lives in content/scripts/zoterobse.js (built from src/).
var ZoteroBSE;

function install() {}

// Web globals the bundled Anthropic SDK expects; see src/globals.ts.
function ensureGlobals() {
  const names = ["fetch", "Headers", "Request", "Response", "AbortController", "AbortSignal",
    "ReadableStream", "TextEncoder", "TextDecoder", "URL", "URLSearchParams", "FormData",
    "Blob", "File", "crypto", "atob", "btoa", "DOMParser"];
  for (const name of names) {
    if (typeof globalThis[name] !== "undefined") continue;
    try {
      Components.utils.importGlobalProperties([name]);
    }
    catch (e) {}
  }
  if (typeof globalThis.setTimeout === "undefined") {
    const timers = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
    Object.assign(globalThis, {
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout,
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
    });
  }
}

async function startup({ id, version, rootURI }) {
  await Zotero.initializationPromise;
  ensureGlobals();
  Services.scriptloader.loadSubScript(rootURI + "content/scripts/zoterobse.js");
  await ZoteroBSE.startup({ id, version, rootURI });
}

function onMainWindowLoad({ window }) {
  ZoteroBSE?.onMainWindowLoad(window);
}

function onMainWindowUnload({ window }) {
  ZoteroBSE?.onMainWindowUnload(window);
}

function shutdown() {
  ZoteroBSE?.shutdown();
  ZoteroBSE = undefined;
}

function uninstall() {}
