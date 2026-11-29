// Turn exported TrueType outlines (font units, y up) into page-space SVG: path data plus the Bézier points.
import SPEC from "./specimen.json";

export const UPM = 2048;

// Place glyph `key` with its baseline origin at (x, y) page px, `size` px per em.
export function glyph(key, x, y, size) {
  const g = SPEC[key], s = size / UPM;
  const cs = g.c.map((c) => c.map(([px, py, on]) => [x + px * s, y - py * s, on]));
  return { cs, adv: g.adv * s, d: pathD(cs), ...marks(cs) };
}

// Size that makes glyph `key` exactly `w` px wide (by advance).
export const fitSize = (key, w) => (w / SPEC[key].adv) * UPM;

const f = (n) => Math.round(n * 10) / 10;

// Every off-curve point sits between two on-curve points (export_outlines makes implied points explicit).
export function pathD(cs) {
  let d = "";
  for (const c of cs) {
    const n = c.length;
    d += `M${f(c[0][0])} ${f(c[0][1])}`;
    for (let i = 1; i <= n; i++) {
      const p = c[i % n];
      if (p[2]) { if (i < n || !c[0][2]) d += `L${f(p[0])} ${f(p[1])}`; continue; }
      const q = c[(i + 1) % n];
      d += `Q${f(p[0])} ${f(p[1])} ${f(q[0])} ${f(q[1])}`;
      i++;
    }
    d += "Z";
  }
  return d;
}

export function marks(cs) {
  const on = [], off = [], handles = [];
  for (const c of cs) {
    c.forEach((p, i) => {
      if (p[2]) { on.push(p); return; }
      off.push(p);
      const a = c[(i - 1 + c.length) % c.length], b = c[(i + 1) % c.length];
      handles.push([a[0], a[1], p[0], p[1]], [p[0], p[1], b[0], b[1]]);
    });
  }
  return { on, off, handles };
}
