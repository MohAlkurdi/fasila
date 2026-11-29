import { $, clamp, lerp, REDUCED, PREVIEW, FAMS, fam, stack, cap1, chips, famItems, rig, WEIGHTS } from "./shared.js";
/* =====================================================================
   HERO: real outlines from the fonts, interpolated in the browser.
   Each family has two variation regions, so any weight is exact:
   P = P_default + max(0,-n)(P_min - P_default) + max(0,n)(P_max - P_default), n after avar.
   ===================================================================== */
const HERO = { word: "fasila", t: 0, w: 400, points: true, edits: {}, D: null, playing: false, intro: 1 };
const WORDS = [{ label: "Fasila", value: "fasila" }, { label: "فاصلة", value: "ar" }, { label: "⃁120", value: "riyal" }];
const NS = "http://www.w3.org/2000/svg";
const K = 96; // resampled points per contour, for morphing between families
let LM = 1150, RM = 250; const TOP = 2020, BOT = 640; // viewBox margins in font units

function normWeight(fd, w) {
  w = clamp(w, fd.min, fd.max);
  let n = w < fd.def ? (w - fd.def) / (fd.def - fd.min) : w > fd.def ? (w - fd.def) / (fd.max - fd.def) : 0;
  const a = fd.avar;
  if (a.length) for (let i = 1; i < a.length; i++) if (n <= a[i][0]) { const [x0, y0] = a[i - 1], [x1, y1] = a[i]; n = y0 + (n - x0) * (y1 - y0) / (x1 - x0); break; }
  return n;
}
const mix3 = (d, lo, hi, n) => n < 0 ? d + -n * (lo - d) : d + n * (hi - d);
function wordAt(fk, word, w) {
  const fd = HERO.D[fk], W = fd.words[word], n = normWeight(fd, w);
  const [P0, Pm, PM] = W.pts;
  const cs = P0.map((c, ci) => { const out = new Float64Array(c.length); for (let i = 0; i < c.length; i++) out[i] = mix3(c[i], Pm[ci][i], PM[ci][i], n); return out; });
  const adv = mix3(W.adv[0], W.adv[1], W.adv[2], n);
  const bx = W.bx[0].map((v, i) => mix3(v, W.bx[1][i], W.bx[2][i], n));
  return { cs, flags: W.flags, adv, bx, gstart: W.gstart, fd, n };
}
function maxAdv(word) {
  let m = 0;
  for (const f of FAMS) { const W = HERO.D[f.k].words[word]; m = Math.max(m, ...W.adv); }
  return m;
}
// walk a contour of explicit TrueType points, calling seg(kind, p0, c, p1)
function walk(c, fl, seg) {
  const n = fl.length; let k = fl.indexOf(1); if (k < 0) return;
  let prev = [c[2 * k], c[2 * k + 1]], off = null;
  seg("M", prev);
  for (let j = 1; j <= n; j++) {
    const i = (k + j) % n, p = [c[2 * i], c[2 * i + 1]];
    if (fl[i]) { if (off) seg("Q", prev, off, p); else seg("L", prev, null, p); prev = p; off = null; }
    else off = p;
  }
}
function pathOf(cs, flags, dx) {
  let d = "";
  cs.forEach((c, ci) => {
    walk(c, flags[ci], (k, a, b, p) => {
      if (k === "M") d += `M${(a[0] + dx).toFixed(1)} ${a[1].toFixed(1)}`;
      else if (k === "L") d += `L${(p[0] + dx).toFixed(1)} ${p[1].toFixed(1)}`;
      else d += `Q${(b[0] + dx).toFixed(1)} ${b[1].toFixed(1)} ${(p[0] + dx).toFixed(1)} ${p[1].toFixed(1)}`;
    });
    d += "Z";
  });
  return d;
}
function flatten(c, fl) {
  const pts = [];
  walk(c, fl, (k, a, b, p) => {
    if (k === "M") pts.push(a);
    else if (k === "L") pts.push(p);
    else for (let s = 1; s <= 8; s++) { const t = s / 8, u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * b[0] + t * t * p[0], u * u * a[1] + 2 * u * t * b[1] + t * t * p[1]]); }
  });
  if (pts.length > 1) { const l = pts[pts.length - 1]; if (Math.abs(l[0] - pts[0][0]) < .01 && Math.abs(l[1] - pts[0][1]) < .01) pts.pop(); }
  return pts;
}
function resample(poly) {
  const n = poly.length, cum = [0];
  for (let i = 1; i <= n; i++) { const a = poly[i - 1], b = poly[i % n]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum[n] || 1, out = []; let j = 0;
  for (let s = 0; s < K; s++) {
    const d = s * L / K;
    while (j < n - 1 && cum[j + 1] < d) j++;
    const a = poly[j], b = poly[(j + 1) % n], seg = cum[j + 1] - cum[j] || 1, t = (d - cum[j]) / seg;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}
function rs(word, fk, w, dx) {
  const W = wordAt(fk, word, w);
  return W.cs.map((c, ci) => resample(flatten(c, W.flags[ci])).map(([x, y]) => [x + dx, y]));
}
const centroid = (r) => r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length], [0, 0]);
const areaOf = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const MATCH = {};
function matchFor(word, fa, fb) {
  const key = `${word}|${fa}|${fb}`; if (MATCH[key]) return MATCH[key];
  const ox = (f) => (VB.W - HERO.D[f].words[word].adv[0]) / 2;
  const A = rs(word, fa, 400, ox(fa)), B = rs(word, fb, 400, ox(fb));
  const ca = A.map(centroid), cb = B.map(centroid), aa = A.map(areaOf), ab = B.map(areaOf);
  const ga = HERO.D[fa].words[word].gstart.concat(A.length), gb = HERO.D[fb].words[word].gstart.concat(B.length);
  const pairs = [];
  for (let g = 0; g < ga.length - 1; g++) { // match contours only within the same glyph
    const ia = [], ib = [];
    for (let i = ga[g]; i < ga[g + 1]; i++) ia.push(i);
    for (let j = gb[g]; j < gb[g + 1]; j++) ib.push(j);
    const used = new Set();
    ia.sort((i, j) => Math.abs(aa[j]) - Math.abs(aa[i])).forEach((i) => {
      let best = -1, bd = Infinity;
      ib.forEach((j) => {
        if (used.has(j) || Math.sign(aa[i]) !== Math.sign(ab[j])) return; // never pair a counter with a body
        const d = Math.hypot(ca[i][0] - cb[j][0], ca[i][1] - cb[j][1]) + Math.abs(Math.sqrt(Math.abs(aa[i])) - Math.sqrt(Math.abs(ab[j])));
        if (d < bd) { bd = d; best = j; }
      });
      if (best >= 0) { used.add(best); pairs.push([i, best]); } else pairs.push([i, -1]);
    });
    ib.forEach((j) => { if (!used.has(j)) pairs.push([-1, j]); });
  }
  // rotate each B contour so its points line up with A's
  const shifts = pairs.map(([i, j]) => {
    if (i < 0 || j < 0) return 0;
    let bs = 0, bd = Infinity;
    for (let s = 0; s < K; s += 1) { let d = 0; for (let q = 0; q < K; q += 4) { const p = A[i][q], r = B[j][(q + s) % K]; d += (p[0] - r[0]) ** 2 + (p[1] - r[1]) ** 2; } if (d < bd) { bd = d; bs = s; } }
    return bs;
  });
  return (MATCH[key] = { pairs, shifts });
}

const VB = { W: 0, x0: 0, y0: 0, w: 0, h: 0 };
const svg = $("svgH"), lblBox = $("lblH"), stageH = $("stageH");
const G = {};
["grid", "metrics", "bounds", "fill", "outline", "handles", "offs", "ons", "dots", "dim"].forEach((k) => { G[k] = document.createElementNS(NS, "path"); });
function setupSvg() {
  const flip = document.createElementNS(NS, "g"); flip.setAttribute("transform", "scale(1,-1)"); flip.id = "flipG";
  G.metrics.setAttribute("stroke", "var(--blue)"); G.metrics.setAttribute("stroke-opacity", ".55");
  G.bounds.setAttribute("stroke", "var(--blue)"); G.bounds.setAttribute("stroke-opacity", ".4"); G.bounds.setAttribute("stroke-dasharray", "5 5");
  G.fill.setAttribute("fill", "var(--fill)"); G.fill.setAttribute("fill-rule", "nonzero");
  G.outline.setAttribute("fill", "none"); G.outline.setAttribute("stroke", "var(--red)"); G.outline.setAttribute("stroke-width", "1.6"); G.outline.setAttribute("pathLength", "1");
  G.handles.setAttribute("stroke", "var(--blue)"); G.handles.setAttribute("stroke-opacity", ".8");
  G.offs.setAttribute("fill", "var(--bg)"); G.offs.setAttribute("stroke", "var(--blue)"); G.offs.setAttribute("stroke-width", "1.3");
  G.ons.setAttribute("fill", "var(--blue)");
  G.dots.setAttribute("fill", "var(--blue)"); G.dots.setAttribute("fill-opacity", ".7");
  G.dim.setAttribute("stroke", "var(--blue)");
  ["metrics", "bounds", "handles", "dim"].forEach((k) => { G[k].setAttribute("fill", "none"); G[k].setAttribute("vector-effect", "non-scaling-stroke"); G[k].setAttribute("stroke-width", "1"); });
  G.outline.setAttribute("vector-effect", "non-scaling-stroke"); G.offs.setAttribute("vector-effect", "non-scaling-stroke");
  ["metrics", "bounds", "fill", "outline", "handles", "dots", "offs", "ons", "dim"].forEach((k) => flip.appendChild(G[k]));
  svg.appendChild(flip);
}
function layoutVB() {
  const narrow = stageH.clientWidth < 640; LM = narrow ? 120 : 1150; RM = narrow ? 120 : 250;
  VB.W = Math.max(maxAdv(HERO.word), 3800);
  VB.x0 = -LM; VB.w = VB.W + LM + RM; VB.y0 = -TOP; VB.h = TOP + BOT;
  svg.setAttribute("viewBox", `${VB.x0} ${VB.y0} ${VB.w} ${VB.h}`);
}
let upp = 10; // font units per CSS pixel
function measure() { const r = svg.getBoundingClientRect(); upp = VB.w / Math.max(1, r.width); }
const pctX = (x) => ((x - VB.x0) / VB.w * 100).toFixed(3) + "%";
const pctY = (y) => ((-y - VB.y0) / VB.h * 100).toFixed(3) + "%";
function label(cls, x, y, text) { const s = document.createElement("span"); s.className = "lbl " + cls; s.style.left = pctX(x); s.style.top = pctY(y); s.textContent = text; lblBox.appendChild(s); }

function stemOf(cs, flags, gi0, gi1, y) {
  const xs = [];
  for (let ci = gi0; ci < gi1; ci++) {
    const p = flatten(cs[ci], flags[ci]);
    p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); });
  }
  xs.sort((a, b) => a - b);
  return xs.length >= 2 ? [xs[0], xs[1]] : null;
}

function render() {
  const t = HERO.t, a = Math.floor(t + 1e-6), b = Math.min(4, a + 1), f = t - a;
  const resting = f < 1e-3 || a === 4;
  const fa = FAMS[a], fb = FAMS[b];
  const word = HERO.word;
  const wa = Math.min(HERO.w, fa.max), wb = Math.min(HERO.w, fb.max);
  const A = wordAt(fa.k, word, wa), B = resting ? A : wordAt(fb.k, word, wb);
  const dxA = (VB.W - A.adv) / 2, dxB = (VB.W - B.adv) / 2;
  const ext = (k) => lerp(A.fd.ext[k], B.fd.ext[k], resting ? 0 : f);
  // metric lines
  const lines = [["ascender", "Ascender"], ["cap", "Cap height"], ["xh", "x-height"], [null, "Baseline"], ["desc", "Descender"]];
  let m = "";
  lblBox.textContent = "";
  let prevY = Infinity;
  const gap = 17 * upp;
  lines.map(([k, name]) => [k ? Math.round(ext(k)) : 0, name]).sort((p, q) => q[0] - p[0]).forEach(([y, name]) => {
    m += `M${VB.x0} ${y}H${VB.x0 + VB.w}`;
    const ly = Math.min(y, prevY - gap); prevY = ly;
    label("", VB.x0 + 60, ly, `${y}  ${name}`);
  });
  G.metrics.setAttribute("d", m);
  // glyph boundaries with advance widths
  let bd = "";
  const bx = A.bx.map((v, i) => lerp(v + dxA, B.bx[i] + dxB, resting ? 0 : f));
  bx.forEach((x) => { bd += `M${x.toFixed(1)} ${-BOT + 80}V${TOP - 140}`; });
  G.bounds.setAttribute("d", bd);
  for (let i = 0; i < bx.length - 1; i++) label("top", bx[i], TOP - 200, Math.round(bx[i + 1] - bx[i]));

  const showPts = HERO.points && HERO.intro >= 1;
  if (resting) {
    const ek = `${word}|${a}`, ed = HERO.edits[ek] || {};
    const cs = A.cs.map((c, ci) => { const o = c.slice(); for (const k in ed) { const [cc, pi] = k.split(",").map(Number); if (cc === ci) { o[2 * pi] += ed[k][0]; o[2 * pi + 1] += ed[k][1]; } } return o; });
    HERO.cur = { cs, flags: A.flags, dx: dxA, fi: a };
    const d = pathOf(cs, A.flags, dxA);
    G.fill.setAttribute("d", d); G.outline.setAttribute("d", d); G.dots.setAttribute("d", "");
    let hs = "", ons = "", offs = "";
    const pk = stageH.clientWidth < 640 ? .5 : 1, s = 3.4 * upp * pk, r = 3 * upp * pk;
    if (showPts) cs.forEach((c, ci) => {
      const fl = A.flags[ci], n = fl.length;
      for (let i = 0; i < n; i++) {
        const x = c[2 * i] + dxA, y = c[2 * i + 1];
        if (fl[i]) ons += `M${(x - s).toFixed(1)} ${(y - s).toFixed(1)}h${(2 * s).toFixed(1)}v${(2 * s).toFixed(1)}h${(-2 * s).toFixed(1)}z`;
        else {
          offs += `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`;
          const p = (i - 1 + n) % n, q = (i + 1) % n;
          hs += `M${(c[2 * p] + dxA).toFixed(1)} ${c[2 * p + 1].toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}L${(c[2 * q] + dxA).toFixed(1)} ${c[2 * q + 1].toFixed(1)}`;
        }
      }
    });
    G.handles.setAttribute("d", hs); G.ons.setAttribute("d", ons); G.offs.setAttribute("d", offs);
    // stem callout on the first glyph
    let dim = "";
    if (word !== "ar" && showPts) {
      const y = word === "riyal" ? A.fd.ext.cap * .86 : A.fd.ext.cap * .32;
      const st = stemOf(cs, A.flags, A.gstart[0], A.gstart[1] ?? cs.length, y);
      if (st) { const [x0, x1] = st; dim = `M${x0 + dxA} ${y}H${x1 + dxA}M${x0 + dxA} ${y - 40}v80M${x1 + dxA} ${y - 40}v80`; label("dim", x1 + dxA + 30, y, Math.round(x1 - x0)); }
    }
    G.dim.setAttribute("d", dim);
    const npts = A.flags.reduce((s, c) => s + c.length, 0);
    $("roL").innerHTML = `<b>${fa.name}</b> · wght ${wa} · ${A.bx.length - 1} glyphs · ${A.cs.length} contours · ${npts} points`;
  } else {
    HERO.cur = null;
    const M = matchFor(word, fa.k, fb.k);
    const RA = rs(word, fa.k, wa, dxA), RB = rs(word, fb.k, wb, dxB);
    let d = "", dots = "";
    const rr = 1.8 * upp;
    M.pairs.forEach(([i, j], pi) => {
      const pa = i >= 0 ? RA[i] : null, pb = j >= 0 ? RB[j] : null;
      const ca = pa ? null : centroid(pb), cb = pb ? null : centroid(pa), sh = M.shifts[pi];
      for (let q = 0; q < K; q++) {
        const p = pa ? pa[q] : ca, r2 = pb ? pb[(q + sh) % K] : cb;
        const x = lerp(p[0], r2[0], f), y = lerp(p[1], r2[1], f);
        d += (q ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
        if (showPts && q % 3 === 0) dots += `M${(x - rr).toFixed(1)} ${y.toFixed(1)}a${rr.toFixed(1)} ${rr.toFixed(1)} 0 1 0 ${(2 * rr).toFixed(1)} 0a${rr.toFixed(1)} ${rr.toFixed(1)} 0 1 0 ${(-2 * rr).toFixed(1)} 0`;
      }
      d += "Z";
    });
    G.fill.setAttribute("d", d); G.outline.setAttribute("d", d); G.dots.setAttribute("d", dots);
    ["handles", "ons", "offs", "dim"].forEach((k) => G[k].setAttribute("d", ""));
    $("roL").innerHTML = `<b>${fa.name}</b> → <b>${fb.name}</b> ${Math.round(f * 100)}% · wght ${HERO.w} · morphing ${M.pairs.length} contours`;
  }
  $("hReset").hidden = !Object.keys(HERO.edits).length;
  $("hNote").textContent = word === "ar" ? "The Arabic keeps one design across the families and changes only its scale, to match each x-height." : word === "riyal" ? "The Riyal sign is in every family. Drag the weight to watch it thicken, then widen above Regular." : "";
}
let raf = 0;
const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); };

function syncControls() {
  $("hFam").value = HERO.t; $("hW").value = HERO.w; $("hWo").textContent = Math.round(HERO.w);
  const near = Math.round(HERO.t);
  ticks.forEach((b, i) => b.setAttribute("aria-pressed", String(Math.abs(HERO.t - i) < .001 && i === near)));
}
let ticks = [];
function animateTo(target, ms = 420) {
  const from = HERO.t, t0 = performance.now();
  if (REDUCED) { HERO.t = target; syncControls(); schedule(); return; }
  const step = (now) => { const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3); HERO.t = lerp(from, target, e); syncControls(); render(); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function initHero(D) {
  HERO.D = D;
  // self-check: the browser's interpolation against HarfBuzz at wght 650
  for (const f of FAMS) for (const w of ["fasila", "ar", "riyal"]) {
    const got = wordAt(f.k, w, 650).adv, want = D[f.k].check650[w];
    console.assert(Math.abs(got - want) <= 3, `interp ${f.k} ${w}: ${got.toFixed(1)} vs ${want}`);
    if (Math.abs(got - want) > 3) console.error("interp mismatch", f.k, w, got, want);
  }
  setupSvg();
  chips($("hWord"), WORDS, "fasila", (v) => { HERO.word = v; HERO.edits = {}; layoutVB(); measure(); schedule(); });
  ticks = FAMS.map((f, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = cap1(f.k); b.addEventListener("click", () => animateTo(i)); $("hTicks").appendChild(b); return b; });
  const famIn = $("hFam");
  famIn.addEventListener("input", () => { HERO.touched = true; HERO.t = +famIn.value; syncControls(); schedule(); });
  famIn.addEventListener("change", () => animateTo(Math.round(+famIn.value), 260));
  $("hW").addEventListener("input", () => { HERO.touched = true; HERO.w = +$("hW").value; $("hWo").textContent = HERO.w; schedule(); });
  $("hPts").addEventListener("change", () => { HERO.points = $("hPts").checked; schedule(); });
  $("hReset").addEventListener("click", () => { HERO.edits = {}; schedule(); });
  $("hPlay").addEventListener("click", togglePlay);
  addEventListener("resize", () => { layoutVB(); measure(); schedule(); });
  layoutVB(); measure(); syncControls(); render();
  if (PREVIEW && PREVIEW.hero) { Object.assign(HERO, PREVIEW.hero); layoutVB(); measure(); syncControls(); render(); return; }
  intro();
}
// one-time intro: draw the outline, then sweep the weight
function intro() {
  if (REDUCED) return;
  HERO.intro = 0; render();
  G.outline.removeAttribute("vector-effect"); G.outline.setAttribute("stroke-width", (1.6 * upp).toFixed(2));
  G.outline.style.strokeDasharray = "1"; G.outline.style.strokeDashoffset = "1"; G.fill.style.opacity = "0";
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / 1400), e = 1 - Math.pow(1 - p, 3);
    G.outline.style.strokeDashoffset = String(1 - e); G.fill.style.opacity = String(Math.max(0, (p - .5) * 2));
    if (p < 1) return requestAnimationFrame(step);
    G.outline.style.strokeDasharray = ""; G.outline.style.strokeDashoffset = ""; G.fill.style.opacity = "";
    G.outline.setAttribute("vector-effect", "non-scaling-stroke"); G.outline.setAttribute("stroke-width", "1.6");
    HERO.intro = 1; render();
    const s0 = performance.now();
    const sweep = (now2) => {
      if (HERO.playing || HERO.touched) return;
      const q = Math.min(1, (now2 - s0) / 2600);
      HERO.w = Math.round(400 + 500 * Math.sin(q * Math.PI * 2) * (q < .5 ? 1 : .6));
      if (q >= 1) HERO.w = 400;
      syncControls(); render();
      if (q < 1) requestAnimationFrame(sweep);
    };
    setTimeout(() => requestAnimationFrame(sweep), 250);
  };
  requestAnimationFrame(step);
}
function togglePlay() {
  HERO.playing = !HERO.playing; $("hPlay").textContent = HERO.playing ? "Stop" : "Play";
  if (!HERO.playing) { animateTo(Math.round(HERO.t)); return; }
  const t0 = performance.now(), t00 = HERO.t;
  const step = (now) => {
    if (!HERO.playing) return;
    const p = ((now - t0) / 14000) % 1;
    HERO.t = REDUCED ? Math.round(2 - 2 * Math.cos(2 * Math.PI * p)) : 2 - 2 * Math.cos(2 * Math.PI * p);
    HERO.w = Math.round(500 - 400 * Math.cos(4 * Math.PI * p));
    syncControls(); render();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// dragging points
(() => {
  let drag = null;
  const toFont = (e) => { const g = $("flipG"); const m = g.getScreenCTM().inverse(); const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y]; };
  const nearest = (e) => {
    if (!HERO.cur || !HERO.points) return null;
    const [x, y] = toFont(e); let best = null, bd = 12 * upp;
    HERO.cur.cs.forEach((c, ci) => { for (let i = 0; i < c.length / 2; i++) { const d = Math.hypot(c[2 * i] + HERO.cur.dx - x, c[2 * i + 1] - y); if (d < bd) { bd = d; best = { ci, i, x: c[2 * i], y: c[2 * i + 1] }; } } });
    return best;
  };
  stageH.addEventListener("pointermove", (e) => {
    if (drag) {
      const [x, y] = toFont(e), key = `${HERO.word}|${HERO.cur.fi}`;
      const ed = (HERO.edits[key] = HERO.edits[key] || {});
      const k = `${drag.ci},${drag.i}`;
      ed[k] = [x - drag.x0 + drag.e0[0], y - drag.y0 + drag.e0[1]];
      $("roR").textContent = `x ${Math.round(drag.px + x - drag.x0)} · y ${Math.round(drag.py + y - drag.y0)}`;
      schedule(); return;
    }
    const n = nearest(e);
    stageH.classList.toggle("near", !!n);
    $("roR").textContent = n ? `x ${Math.round(n.x)} · y ${Math.round(n.y)}` : "drag any point";
  });
  stageH.addEventListener("pointerdown", (e) => {
    const n = nearest(e); if (!n) return;
    e.preventDefault(); HERO.touched = true;
    const [x, y] = toFont(e), key = `${HERO.word}|${HERO.cur.fi}`, k = `${n.ci},${n.i}`;
    const e0 = (HERO.edits[key] && HERO.edits[key][k]) || [0, 0];
    drag = { ci: n.ci, i: n.i, x0: x, y0: y, e0, px: n.x, py: n.y };
    stageH.setPointerCapture(e.pointerId); stageH.classList.add("dragging");
  });
  const end = () => { drag = null; stageH.classList.remove("dragging"); };
  stageH.addEventListener("pointerup", end); stageH.addEventListener("pointercancel", end);
  // touch: only block scrolling when the touch starts on a point
  stageH.addEventListener("touchstart", (e) => { const t = e.touches[0]; if (nearest(t)) e.preventDefault(); }, { passive: false });
})();


export function startHero() {
  (window.__OUTLINES ? Promise.resolve(window.__OUTLINES) : fetch(new URL("outlines.json", document.baseURI)).then((r) => r.json()))
    .then(initHero)
    .catch((e) => { console.error("outlines", e); $("hNote").textContent = "The outline viewer could not load its data."; });
}
