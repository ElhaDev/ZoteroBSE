# ZoteroBSE

A Zotero plugin (Zotero 8–10) that adds:

- **LaTeX in annotation comments.** Write `$...$` or `$$...$$` in a highlight comment or a sticky note and press Shift+Enter, like a Jupyter Markdown cell: only the rendered text and math are shown until you click to edit. The comment is stored as plain text, so nothing is lost on other devices.

- **Check claim status** (clock button in the PDF text-selection popup, next to highlight/underline): Claude searches the web for the current state of the selected claim and leaves an **orange** highlight whose comment summarizes it, with source links.
- **AI derivation** (∂ button in the same popup): leaves a **purple** highlight whose comment derives the selected claim in LaTeX, rendered by the feature above.
- **AI read-through** (right-click a paper → *AI Features → AI read-through*): Claude reads the whole paper ahead of time and adds a few highlights where they matter: **blue** for nuances and hidden assumptions, **orange** for claims whose status it checked on the web. The number of notes per paper is capped (default 5) to control cost.
- **AI Features settings tab** (Zotero → Settings → AI Features): Anthropic API key, model, effort, an editable prompt per AI command, and a developer-only local Claude Code backend for testing.

Zotero's regular note editor already supports math natively (type `$x$` in a note), so this plugin covers the reader annotations that don't.

## Build

Requires Node.js 20+.

```bash
npm install
npm test          # unit tests
npm run build     # -> build/zoterobse-<version>.xpi and build/addon/ (unpacked)
```

## Install

### From the .xpi
Zotero → Tools → Plugins → gear icon → *Install Plugin From File…* → pick `build/zoterobse-<version>.xpi`.

### For development (a separate "developer" Zotero profile)

Use a separate profile so experiments never touch your real library.

1. Quit Zotero, then create a profile:
   ```bash
   /Applications/Zotero.app/Contents/MacOS/zotero -P
   ```
   Click *Create Profile…*, name it `developer`, and in Zotero's settings (Advanced → Files and Folders) point its data directory at a new empty folder.
2. Build once (`npm run build`), then point the profile at the unpacked build instead of installing an `.xpi`. Find the profile folder (Profile Manager shows it, e.g. `~/Library/Application Support/Zotero/Profiles/xxxx.developer`), and create a text file named exactly `zoterobse@elhadev.github.io` inside its `extensions/` folder containing the absolute path to `build/addon`, e.g.
   ```
   /Users/you/code/ZoteroBSE/build/addon
   ```
   Then open `prefs.js` in the profile folder and delete the lines containing `extensions.lastAppBuildId` and `extensions.lastAppVersion` (this makes Zotero rescan extensions).
3. Start the developer profile with the debug console:
   ```bash
   /Applications/Zotero.app/Contents/MacOS/zotero -P developer -jsconsole -purgecaches
   ```
4. After each `npm run build`, restart Zotero (or disable/enable the plugin in Tools → Plugins).

## Using LaTeX in comments

Works like a Markdown cell in a Jupyter notebook:

- Type `$E = mc^2$` for inline math or `$$\int_0^1 f(x)\,dx$$` for display math in a highlight comment or sticky note.
- Press **Shift+Enter** (or click the **▶** button in the comment's bottom-right corner) and the comment shows only the formatted text and math.
- Click the rendered comment to edit the source again. Comments you aren't editing are always shown rendered.
- `\$` gives a literal dollar sign. Currency like `$5 and $10` is left alone.
- To turn rendering off: set `extensions.zoterobse.latex.enabled` to `false` (Settings → Advanced → Config Editor).

## Using the AI buttons

Select text in a PDF. The popup shows an **AI** group with two buttons:

| Button | Result |
|---|---|
| ⏱ Check claim status | Orange highlight. Comment: "⏱ current best result, who, year" + sources. Uses web search. |
| ∂ AI derivation | Purple highlight. Comment: "∂ " + a short LaTeX derivation. |

The highlight appears immediately with a "Checking…" / "Deriving…" placeholder and fills in when Claude answers (usually a few seconds; claim checks take longer because of web search). Errors show up in the same comment. Every AI annotation is tagged `zoterobse:ai` plus `zoterobse:claim-check` or `zoterobse:derivation`, so you can filter or bulk-delete them by tag.

### AI read-through

Right-click one or more papers in the library → **AI Features → AI read-through**. The PDF opens, Claude reads its text, and a progress popup reports how many notes were added. Claude only annotates what it judges important, up to the cap in Settings → AI Features (default 5). If a quoted passage can't be matched to the PDF text, that note goes into a child note instead of being lost. Scanned PDFs without a text layer are not supported.

## AI setup

1. Get an API key at [console.anthropic.com](https://console.anthropic.com) (usage is billed per request by Anthropic).
2. Zotero → Settings → **AI Features** → paste the key → *Save key* → *Test connection*.

The key is stored in Zotero's password manager on your computer. It is never written to the repository or to plain settings.

Defaults: Claude Opus 5.5 at low effort, with terse prompts. Pick Sonnet or Haiku in the same tab to spend less. All prompts are editable there.

### Developer testing without API costs (local Claude Code)

For testing on your own machine with a Claude subscription instead of an API key:

1. Install and log in to [Claude Code](https://claude.com/claude-code) (`claude` in Terminal should work).
2. Settings → AI Features → Backend → *Local Claude Code (developer testing)*.
3. Leave the path empty to auto-detect, or paste the output of `which claude`.

The plugin then runs `claude -p` for each request, with file-editing and shell tools disabled. This is meant for development, not for distribution.

## Compatibility

`manifest.json` declares `strict_max_version: 10.0.*`. Zotero ships major versions often and disables plugins until this is bumped; after checking a new major version works, bump it and release.

## License

MIT
