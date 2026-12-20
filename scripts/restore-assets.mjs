// Visszaállítja a base64-kódolt .webp képeket a repóban.
// Használat: node scripts/restore-assets.mjs
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
let restored = 0;

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      walk(path);
    } else if (name.endsWith(".b64")) {
      const target = path.slice(0, -".b64".length);
      const data = Buffer.from(readFileSync(path, "utf8"), "base64");
      writeFileSync(target, data);
      console.log(`visszaállítva: ${target.slice(root.length)} (${data.length} bájt)`);
      restored++;
    }
  }
}

walk(root);
console.log(`Összesen ${restored} kép visszaállítva.`);
