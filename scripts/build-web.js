/**
 * Build step 2 (after `tsc`): copy the compiled ESM output into public/app/
 * so public/index.html can load it as ES modules in the browser.
 * Run via `npm run build` — never by hand.
 */
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(join(fileURLToPath(new URL(".", import.meta.url)), ".."));
const distSrc = join(root, "dist", "src");
const target = join(root, "public", "app");

if (!existsSync(distSrc)) {
  console.error("dist/src/ not found — run `tsc -p tsconfig.json` first.");
  process.exit(1);
}
mkdirSync(join(root, "public"), { recursive: true });
cpSync(distSrc, target, { recursive: true, force: true });
console.log(`Web bundle copied: dist/src/ -> public/app/ (entry: public/app/ui/app.js)`);
