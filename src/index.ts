import { registerLatex, unregisterLatex } from "./latex";
import { status as latexStatus } from "./latex/reader-comments";

interface StartupInfo {
  id: string;
  version: string;
  rootURI: string;
}

const addon = {
  id: "",
  version: "",
  rootURI: "",
  latexStatus,

  async startup(info: StartupInfo) {
    Object.assign(this, info);
    Zotero.ZoteroBSE = this;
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
    delete Zotero.ZoteroBSE;
  },
};

export default addon;
