import { getBackend } from "./ai";
import { DEFAULT_PROMPTS } from "./ai/prompts";
import { getApiKey, setApiKey } from "./ai/secrets";
import { registerItemMenu } from "./features/item-menu";
import { registerSelectionPopup } from "./features/selection";
import { registerLatex, unregisterLatex } from "./latex";
import { status as latexStatus } from "./latex/reader-comments";
import { getPref, setPref } from "./prefs";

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

  // Used by the settings pane (content/preferences.js)
  getPref,
  setPref,
  defaultPrompts: DEFAULT_PROMPTS,
  setApiKey,
  async hasApiKey() {
    return !!(await getApiKey());
  },
  async testConnection(): Promise<string> {
    const backend = await getBackend();
    const res = await backend.complete({ system: "Reply with exactly: OK", prompt: "ping", maxTokens: 2000 });
    return `${backend.name} replied "${res.text.slice(0, 40)}"`;
  },

  async startup(info: StartupInfo) {
    Object.assign(this, info);
    Zotero.ZoteroBSE = this;
    registerLatex(this.id);
    registerSelectionPopup(this.id);
    registerItemMenu(this.id);
    await Zotero.PreferencePanes.register({
      pluginID: this.id,
      id: "zoterobse-prefs",
      label: "AI Features",
      image: this.rootURI + "content/icons/icon.svg",
      src: this.rootURI + "content/preferences.xhtml",
      scripts: [this.rootURI + "content/preferences.js"],
    });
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
