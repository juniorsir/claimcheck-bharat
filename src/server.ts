/**
 * Tiny static server for the built UI — no dependencies.
 * Serves public/ (the glassy white UI) on http://localhost:4173 by default.
 * `npm run build` first, then `npm start`.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PUBLIC_DIR = resolve(join(fileURLToPath(new URL(".", import.meta.url)), "..", "..", "public"));
const PORT = Number(process.env.PORT ?? 4173);

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

const server = createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
    const rel = normalize(urlPath === "/" ? "index.html" : urlPath.replace(/^\//, ""));
    const filePath = join(PUBLIC_DIR, rel);
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    const body = await readFile(filePath);
    res.writeHead(200, { "Content-Type": CONTENT_TYPES[extname(filePath)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found — run `npm run build` first.");
  }
});

server.listen(PORT, () => {
  console.log(`ClaimCheck Bharat UI: http://localhost:${PORT}`);
  console.log(`Serving: ${PUBLIC_DIR}`);
});
