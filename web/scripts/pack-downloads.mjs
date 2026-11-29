// After `astro build`: copy the fonts into dist/downloads/ and pack them as Fasila.zip (uses the system `zip`).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const FONTS = path.resolve("../fonts"), OUT = path.resolve("dist/downloads");
const stage = path.join(OUT, "Fasila");
fs.rmSync(OUT, { recursive: true, force: true });
for (const [dir, ext] of [["ttf", ".ttf"], ["webfonts", ".woff2"]]) {
  fs.mkdirSync(path.join(stage, dir), { recursive: true });
  for (const f of fs.readdirSync(FONTS).filter((x) => x.endsWith(ext))) fs.copyFileSync(path.join(FONTS, f), path.join(stage, dir, f));
}
fs.copyFileSync(path.join(FONTS, "OFL.txt"), path.join(stage, "OFL.txt"));
execFileSync("zip", ["-qr9X", "Fasila.zip", "Fasila"], { cwd: OUT });
fs.cpSync(path.join(stage, "ttf"), path.join(OUT, "ttf"), { recursive: true }); // single files for the per-family links
fs.rmSync(stage, { recursive: true });
const n = fs.readdirSync(path.join(OUT, "ttf")).length;
if (n !== 10) throw new Error(`expected 10 TTF files, found ${n}`);
console.log(`downloads: Fasila.zip ${(fs.statSync(path.join(OUT, "Fasila.zip")).size / 1048576).toFixed(1)} MB + ${n} TTF`);
