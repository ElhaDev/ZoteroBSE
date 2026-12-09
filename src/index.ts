import { registerLatex, unregisterLatex } from "./latex";

interface StartupInfo {
  id: string;
  version: string;
  rootURI: string;
}

const addon = {
  id: "",
  version: "",
  rootURI: "",

  async startup(info: StartupInfo) {
    Object.assign(this, info);
    registerLatex(this.id);
    for (const win of Zotero.getMainWindows()) this.onMainWindowLoad(win);
    Zotero.debug(`[ZoteroBSE] started ${this.version}`);
  },

  onMainWindowLoad(win: any) {
    win.MozXULElement?.insertFTLIfNeeded("zoterobse.ftl");
  },

  onMainWindowUnload(win: any) {
    win.document.querySelector('[href="zoterobse.ftl"]')?.remove();
  },

  shutdown() {
    unregisterLatex();
    for (const win of Zotero.getMainWindows()) this.onMainWindowUnload(win);
  },
};

export default addon;
