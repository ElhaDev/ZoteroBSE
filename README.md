# ZoteroBSE

A Zotero plugin (Zotero 8–10) that adds:

- **LaTeX in annotation comments.** Write `$...$` or `$$...$$` in a highlight comment or a sticky note and press Shift+Enter, like a Jupyter Markdown cell: only the rendered text and math are shown until you click to edit. The comment is stored as plain text, so nothing is lost on other devices.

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

## Compatibility

`manifest.json` declares `strict_max_version: 10.0.*`. Zotero ships major versions often and disables plugins until this is bumped; after checking a new major version works, bump it and release.

## License

MIT
