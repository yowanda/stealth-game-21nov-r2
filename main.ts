// main.ts — hands the Nightshade entry in: copies game/ and screenshots/
// into the output dir and writes dossier.json with buildDossier.
import { cpSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function copyTreeSorted(src, dest) {
  mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(src).sort()) {
    const s = join(src, name);
    const d = join(dest, name);
    cpSync(s, d, { recursive: true });
  }
}

copyTreeSorted(join(root, "game"), join(out, "game"));
copyTreeSorted(join(root, "screenshots"), join(out, "screenshots"));

const dossier = buildDossier(out, { text_max_bytes: 163840 });
const bytes = typeof dossier === "string" ? Buffer.from(dossier, "utf-8") : Buffer.from(dossier);
writeFileSync(join(out, "dossier.json"), bytes);
console.log(`wrote ${out}/dossier.json (${bytes.length} bytes)`);
