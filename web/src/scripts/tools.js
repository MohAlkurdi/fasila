import { $, clamp, lerp, REDUCED, PREVIEW, FAMS, fam, stack, cap1, chips, famItems, rig, WEIGHTS } from "./shared.js";
/* =====================================================================
   RIYAL, FEATURES, TERMINAL, GLYPHS, TESTER
   ===================================================================== */
function initRiyal() {
  const strip = $("rStrip");
  strip.innerHTML = WEIGHTS.map(([w]) => `<div><b style="font-weight:${w}">⃁</b><span>${w}</span></div>`).join("");
  rig($("rBox"), "r", { famEl: $("rFam"), wEl: $("rW"), wOut: $("rWo"), itEl: $("rIt"), onApply: (f) => {
    strip.querySelectorAll("b").forEach((b, i) => { b.style.fontWeight = Math.min(WEIGHTS[i][0], f.max); });
    strip.querySelectorAll("span").forEach((s, i) => { s.textContent = Math.min(WEIGHTS[i][0], f.max); });
  } });
}
function initFeatures() {
  const FEATS = [
    { n: "Tabular figures", t: "tnum", html: '<div class="demo col"><span>1:07:42</span><span>0:11:08</span><span>12:59:01</span><span>4:44:10</span></div>' },
    { n: "Slashed zero", t: "zero", html: '<div class="demo">Ticket 0O-1001</div>' },
    { n: "Single-storey a", t: "cv11", html: '<div class="demo">Data analytics</div>' },
    { n: "Plain I and l", t: ["cv08", "cv05"], html: '<div class="demo">Illinois · Il1 · all</div>' },
    { n: "Curved digits", t: "ss01", html: '<div class="demo">0123456789</div>' },
    { n: "Fractions", t: "frac", html: '<div class="demo">1/2 · 3/4 · 7/8</div>' },
    { n: "Case forms", t: "case", html: '<div class="demo">(+966) [FASILA] — A·Z</div>' },
    { n: "Small capitals", t: "smcp", html: '<div class="demo">Fasila Type Specimen</div>' },
    { n: "Code ligatures", t: "dlig", mono: true, html: '<div class="demo code">a => b != c -> d >= e</div>' },
  ];
  const box = $("feats");
  FEATS.forEach((f) => {
    const ff = [].concat(f.t).map((t) => `"${t}" 1`).join(", ");
    const card = document.createElement("div"); card.className = "feat";
    card.innerHTML = `<div class="top"><div><div class="name">${f.n}</div><div class="tag">${ff}${f.mono ? " · Mono" : ""}</div></div><button class="toggle" type="button" aria-pressed="false" aria-label="${f.n}">Off</button></div>${f.html}`;
    const demo = card.querySelector(".demo"), btn = card.querySelector(".toggle");
    const set = (on) => { btn.setAttribute("aria-pressed", String(on)); btn.textContent = on ? "On" : "Off"; demo.style.fontFeatureSettings = on ? ff : (f.t === "tnum" ? '"pnum" 1' : "normal"); };
    btn.addEventListener("click", () => set(btn.getAttribute("aria-pressed") !== "true"));
    set(true); box.appendChild(card);
  });
}
function initTerminal() {
  const SPIN = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏", term = $("termPre");
  const rows = [["Fasila Sans     ", "100–900 ", "309KB", "✔", "g"], ["Fasila Round    ", "100–900 ", "352KB", "✔", "g"], ["Fasila Text     ", "100–900 ", "312KB", "✔", "g"], ["Fasila Mono     ", "100–700 ", "343KB", "✔", "g"]];
  const IN = 42, boxLine = (plain, html) => "│ " + html + " ".repeat(Math.max(0, IN - 1 - [...plain].length)) + "│";
  const draw = (i) => {
    const title = "─ Build · upright ";
    const body = rows.map(([n, d, t, s, c]) => boxLine(`⏺ ${n}  ${d}  ${t}  ${s}`, `<span class="a">⏺</span> ${n}  ${d}  ${t}  <span class="${c}">${s}</span>`)).join("\n");
    const sum = "⎿ 4 of 5 families · ⃁ in each";
    term.innerHTML = `<span class="d">$</span> fasila build --upright\n╭${title}${"─".repeat(IN - [...title].length)}╮\n${body}\n├${"─".repeat(IN)}┤\n${boxLine(sum, `<span class="d">⎿</span>${sum.slice(1)}`)}\n╰${"─".repeat(IN)}╯\n<span class="g">${SPIN[i % SPIN.length]}</span> syncing WhatsApp inbox <span class="d">████████████░░░░ 75%</span>\n<span class="y">✻</span> tip: <span class="d">fasila calls --week --csv</span>`;
  };
  let tick = 0; draw(0);
  if (!REDUCED) setInterval(() => draw(++tick), 90);
  const tW = $("tW"); tW.addEventListener("input", () => { $("tWo").textContent = tW.value; term.style.setProperty("--t-w", tW.value); });
}
function initGlyphs() {
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i));
  const SETS = {
    Arabic: [..."ابتثجحخدذرزسشصضطظعغفقكلمنهوي", ..."ءآأإؤئةى", ..."پچژگکی", ...range(0x660, 0x669), ..."،؛؟", "ﷺ", "﷼", "⃁"],
    Latin: [...range(0x41, 0x5a), ...range(0x61, 0x7a), ..."ÀÁÂÄÇÉÈÊÑÖÜßàáâäçéèêñöüœæ"],
    Greek: [..."ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ", ..."αβγδεζηθικλμνξοπρσςτυφχψω", ..."άέήίόύώΐΰϊϋ"],
    Cyrillic: [...range(0x410, 0x44f), ..."ЁЂЃЄЅІЇЈЉЊЋЌЎЏёђѓєѕіїјљњћќўџҐґ"],
    Figures: [...range(0x30, 0x39), ..."⃁$€£¥%‰+−×÷=≠≤≥±→←↑↓#@&*§¶©®™½¼¾"],
  };
  const NAMES = { "⃁": "Saudi Riyal sign", "﷼": "Rial sign (old ligature)", "ﷺ": "Arabic ligature sallallahou alayhe wasallam" };
  const grid = $("grid"); let set = "Arabic", sel = 0;
  const show = (ch) => { $("gBig").textContent = ch; const cp = ch.codePointAt(0); $("gCp").textContent = "U+" + cp.toString(16).toUpperCase().padStart(4, "0"); $("gNm").textContent = NAMES[ch] || (cp >= 0x600 && cp <= 0x6ff ? "Arabic" : cp < 0x250 ? "Latin" : cp >= 0x370 && cp < 0x400 ? "Greek" : cp >= 0x400 && cp < 0x530 ? "Cyrillic" : "Symbol"); };
  const pick = (i, focus) => { const items = grid.children; if (!items.length) return; sel = clamp(i, 0, items.length - 1); [...items].forEach((b, j) => { b.setAttribute("aria-selected", String(j === sel)); b.tabIndex = j === sel ? 0 : -1; }); if (focus) items[sel].focus(); show(SETS[set][sel]); };
  const renderGrid = () => { grid.innerHTML = ""; SETS[set].forEach((ch, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = ch; b.setAttribute("role", "option"); b.addEventListener("click", () => pick(i, true)); grid.appendChild(b); }); pick(sel, false); };
  grid.addEventListener("keydown", (e) => {
    const cols = Math.max(1, Math.round(grid.clientWidth / grid.children[0].clientWidth));
    const m = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (m) { e.preventDefault(); pick(sel + m, true); }
    if (e.key === "Home") { e.preventDefault(); pick(0, true); } if (e.key === "End") { e.preventDefault(); pick(grid.children.length - 1, true); }
  });
  chips($("gSet"), Object.keys(SETS).map((k) => ({ label: k, value: k })), "Arabic", (k) => { set = k; sel = k === "Arabic" ? SETS.Arabic.length - 1 : 0; renderGrid(); });
  rig($("gBox"), "g", { famEl: $("gFam"), wEl: $("gW"), wOut: $("gWo"), itEl: $("gIt") });
  $("gCopy").addEventListener("click", async (e) => {
    const ch = $("gBig").textContent, b = e.currentTarget;
    try { await navigator.clipboard.writeText(ch); b.textContent = "Copied"; } catch { const r = document.createRange(); r.selectNodeContents($("gBig")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = "Selected"; }
    setTimeout(() => (b.textContent = "Copy"), 1200);
  });
}
function initTester() {
  const PRE = {
    "Arabic UI": { t: "مرحباً بك. لديك ٣ رسائل جديدة و١٢ مهمة هذا الأسبوع. رصيدك ⃁ ٢٤٠", s: 44, w: 500, f: "sans" },
    "English UI": { t: "Welcome back. You have 3 new messages and 12 tasks this week. Balance ⃁ 240.00", s: 44, w: 500, f: "sans" },
    Prose: { t: "الفاصلة علامة صغيرة، لكنها تمنح الجملة فرصة لتتنفس. Fasila is Arabic for comma: the small mark that lets a sentence breathe.", s: 26, w: 400, f: "text" },
    Code: { t: "const total = items.reduce((s, i) => s + i.price, 0); // ⃁ 2,054.25", s: 26, w: 400, f: "mono" },
  };
  const tester = $("tester"), pS = $("pS"), pW = $("pW"), pIt = $("pIt"); let pf = fam("sans");
  const apply = () => { const w = Math.min(+pW.value, pf.max); $("pSo").textContent = pS.value; $("pWo").textContent = w; tester.style.setProperty("--t2-s", pS.value + "px"); tester.style.setProperty("--t2-w", w); tester.style.setProperty("--t2-fam", stack(pf)); tester.style.setProperty("--t2-st", pIt.checked ? "italic" : "normal"); };
  const famBtns = chips($("pFam"), famItems, "sans", (k) => { pf = fam(k); pW.max = pf.max; apply(); });
  chips($("pPre"), Object.keys(PRE).map((k) => ({ label: k, value: k })), "Arabic UI", (k) => { const p = PRE[k]; tester.textContent = p.t; pS.value = p.s; pW.value = p.w; famBtns.find((b) => b.dataset.v === p.f).click(); apply(); });
  [pS, pW].forEach((el) => el.addEventListener("input", apply)); pIt.addEventListener("change", apply);
}


export { initRiyal, initFeatures, initTerminal, initGlyphs, initTester };
