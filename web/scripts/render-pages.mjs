// Screenshot every side of /sheets/ (from dist/) into public/pages/NN.jpg, the textures of the 3D book,
// and the share card into public/og.png.
// usage: npm run build && node scripts/render-pages.mjs && npm run build
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const DIST = path.resolve("dist"), OUT = path.resolve("public/pages"), BASE = "/fasila"; // astro.config base
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".json": "application/json", ".jpg": "image/jpeg" };
const server = http.createServer((req, res) => {
  let f = path.join(DIST, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(BASE, ""));
  if (!f.startsWith(DIST)) return res.writeHead(403).end();
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1800 }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => { console.error(e); process.exitCode = 1; });
await page.goto(`http://127.0.0.1:${port}${BASE}/sheets/`, { waitUntil: "networkidle" });
const state = await page.waitForFunction(() => window.__sheets, null, { timeout: 30000 }).then((h) => h.jsonValue());
if (state.missing.length) throw new Error(`fonts did not load: ${state.missing.join(", ")}`);
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith(".jpg")) fs.unlinkSync(path.join(OUT, f));
const sides = await page.locator(".side").all();
for (const s of sides) {
  const n = String(await s.getAttribute("data-n")).padStart(2, "0");
  if (n === "og") { await s.screenshot({ path: path.join(OUT, "../og.png") }); continue; } // social share card
  await s.screenshot({ path: path.join(OUT, `${n}.jpg`), type: "jpeg", quality: 88 });
}
console.log(`${sides.length} sides → ${OUT}`);
await browser.close();
server.close();
