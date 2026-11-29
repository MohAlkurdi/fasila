// Helpers shared by the page's scripts.
import { FAMS, WEIGHTS, cap1, stack } from "../data/type.js";
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const PREVIEW = window.__PREVIEW || null;

const fam = (k) => FAMS.find((f) => f.k === k);

/* ---------- shared UI helpers ---------- */
function chips(el, items, initial, onPick) {
  el.setAttribute("role", "group");
  const btns = items.map((it) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.textContent = it.label; b.dataset.v = it.value;
    b.addEventListener("click", () => { btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b))); onPick(it.value); });
    el.appendChild(b); return b;
  });
  btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(initial))));
  onPick(initial);
  return btns;
}
const famItems = FAMS.map((f) => ({ label: cap1(f.k), value: f.k }));
function rig(target, prefix, { famEl, wEl, wOut, itEl, onApply }) {
  let f = fam("sans");
  const apply = () => {
    const w = Math.min(+wEl.value, f.max);
    wOut.textContent = w;
    target.style.setProperty(`--${prefix}-w`, w);
    target.style.setProperty(`--${prefix}-fam`, stack(f));
    target.style.setProperty(`--${prefix}-st`, itEl && itEl.checked ? "italic" : "normal");
    onApply && onApply(f, w);
  };
  if (famEl) chips(famEl, famItems, "sans", (k) => { f = fam(k); wEl.max = f.max; apply(); });
  wEl.addEventListener("input", apply);
  if (itEl) itEl.addEventListener("change", apply);
  apply();
}


export { $, clamp, lerp, REDUCED, PREVIEW, FAMS, fam, stack, cap1, chips, famItems, rig, WEIGHTS };
