// Builds build/addon (unpacked) and build/zoterobse-<version>.xpi
import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "build", "addon");
const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));

await rm(path.join(root, "build"), { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(path.join(root, "addon"), out, { recursive: true });

// Keep manifest version in sync with package.json
const manifestPath = path.join(out, "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.version = pkg.version;
await writeFile(manifestPath, JSON.stringify(manifest, null, 2));

await build({
  entryPoints: [path.join(root, "src", "index.ts")],
  bundle: true,
  format: "iife",
  globalName: "ZoteroBSE",
  target: "firefox115",
  outfile: path.join(out, "content", "scripts", "zoterobse.js"),
  // The iife assigns `var ZoteroBSE = ...` in the bootstrap scope; expose the default export.
  footer: { js: "ZoteroBSE = ZoteroBSE.default;" },
  logLevel: "info",
});

async function addDir(zip, dir, rel = "") {
  for (const name of await readdir(dir)) {
    const full = path.join(dir, name);
    const r = rel ? `${rel}/${name}` : name;
    if ((await stat(full)).isDirectory()) await addDir(zip, full, r);
    else zip.file(r, await readFile(full));
  }
}
const zip = new JSZip();
await addDir(zip, out);
const xpi = path.join(root, "build", `zoterobse-${pkg.version}.xpi`);
await writeFile(xpi, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
console.log("Built", path.relative(root, xpi));
