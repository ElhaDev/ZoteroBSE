/* global Zotero */
// Runs in the settings pane's own scope. Logic lives in Zotero.ZoteroBSE (the plugin bundle).
var ZoteroBSE_Prefs = {
  init(win) {
    const doc = win.document;
    const api = Zotero.ZoteroBSE;
    const $ = (id) => doc.getElementById(id);

    // Plain settings: <select>/<input data-pref="...">
    for (const el of doc.querySelectorAll("#zoterobse-prefs [data-pref]")) {
      const key = el.dataset.pref;
      el.value = api.getPref(key) ?? "";
      el.addEventListener("change", () => {
        const value = el.dataset.type === "int" ? parseInt(el.value, 10) || 1 : el.value.trim();
        api.setPref(key, value);
        if (key === "ai.backend") showBackend();
      });
    }

    const showBackend = () => {
      const cc = $("zbse-backend").value === "claude-code";
      $("zbse-anthropic").hidden = cc;
      $("zbse-claude-code").hidden = !cc;
    };
    showBackend();

    // API key lives in the login manager
    api.hasApiKey().then((has) => {
      $("zbse-apikey").placeholder = has ? "•••••••• (saved, enter a new one to replace)" : "sk-ant-…";
    });
    $("zbse-apikey-save").addEventListener("click", async () => {
      await api.setApiKey($("zbse-apikey").value);
      const has = !!$("zbse-apikey").value.trim();
      $("zbse-apikey").value = "";
      $("zbse-apikey").placeholder = has ? "•••••••• (saved)" : "sk-ant-…";
    });

    $("zbse-test").addEventListener("click", async () => {
      const out = $("zbse-test-result");
      out.textContent = "Testing…";
      try {
        out.textContent = "✓ " + (await api.testConnection());
      }
      catch (e) {
        out.textContent = "✗ " + (e && e.message ? e.message : e);
      }
    });

    // Prompts
    for (const ta of doc.querySelectorAll("#zoterobse-prefs textarea[data-prompt]")) {
      const cmd = ta.dataset.prompt;
      ta.placeholder = api.defaultPrompts[cmd];
      ta.value = api.getPref("prompt." + cmd) || api.defaultPrompts[cmd];
      ta.addEventListener("change", () => {
        const v = ta.value.trim();
        api.setPref("prompt." + cmd, v === api.defaultPrompts[cmd] ? "" : v);
      });
    }
    for (const btn of doc.querySelectorAll("#zoterobse-prefs [data-reset]")) {
      btn.addEventListener("click", () => {
        const cmd = btn.dataset.reset;
        api.setPref("prompt." + cmd, "");
        $("zbse-prompt-" + cmd).value = api.defaultPrompts[cmd];
      });
    }
  },
};
