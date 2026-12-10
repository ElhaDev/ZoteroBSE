/* global Zotero, Services */
// Thin loader. All logic lives in content/scripts/zoterobse.js (built from src/).
var ZoteroBSE;

function install() {}

async function startup({ id, version, rootURI }) {
  await Zotero.initializationPromise;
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
