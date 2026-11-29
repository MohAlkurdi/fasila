// The specimen book: printed sides (images from /sheets/) on paper sheets that bend and turn in WebGL.
// Each sheet is a plane hinged at the spine. While it turns, the strip farthest from the spine curls
// around a cylinder whose axis follows a tilted fold line, and the sheet rotates about the spine.
import {
  WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, PlaneGeometry, Mesh,
  MeshStandardMaterial, MeshDepthMaterial, ShadowMaterial, Texture, DataTexture, DoubleSide,
  PCFShadowMap, SRGBColorSpace, RGBADepthPacking, Raycaster, Vector2, Vector3, Plane,
} from "three";
import { $, clamp, REDUCED, PREVIEW } from "./shared.js";
import { PAGES, pageFile } from "../data/pages.js";

const ASPECT = 1652 / 1200; // sheet height / width
const SHEETS = PAGES.length / 2;
const GAP = 0.0028; // paper thickness in the stack
const HOVER = 0.028; // how far a hovered sheet lifts
const TURN = REDUCED ? 0.12 : 0.95; // seconds for a full turn

const GLSL = /* glsl */ `
uniform float uP, uFold, uBend, uZ, uDir;
uniform sampler2D uBack;
const float ASPECT = ${ASPECT.toFixed(5)};
const float CURL = 1.0; // width of the strip that curls, in sheet widths
float hash12(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.7); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
vec3 sheetAt(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y - 0.5) * ASPECT);          // x from the spine, y from the middle
  float c = cos(uFold), s = sin(uFold);
  float u = q.x * c + q.y * s, v = q.y * c - q.x * s;  // u runs across the fold line
  float start = c + abs(s) * ASPECT * 0.5 - CURL;      // the strip ends at the farthest corner
  float d = max(0.0, u - start);
  float k = abs(uBend) < 1e-3 ? 1e-3 : uBend;
  float r = CURL / k, a = d / r;
  float uc = d > 0.0 ? start + r * sin(a) : u;
  float zc = d > 0.0 ? r * (1.0 - cos(a)) : 0.0;
  vec3 p = vec3(uc * c - v * s, uc * s + v * c, -uDir * zc); // the free edge trails the turn
  float t = uP * 3.14159265 + uDir * 0.5 * uBend * 0.55;      // tilt back so the trailing edge clears the table
  p = vec3(p.x * cos(t) - p.z * sin(t), p.y, p.x * sin(t) + p.z * cos(t));
  float arch = 0.026 * sin(min(uv.x / 0.15, 1.0) * 1.5708) * (1.0 - 0.4 * smoothstep(0.25, 1.0, uv.x));
  float ripple = (vnoise(q * 2.2 + 4.0) * 0.65 + vnoise(q * 4.7 + 9.0) * 0.35 - 0.5) * 0.012;
  p.z += uZ + arch + ripple * smoothstep(0.0, 0.3, uv.x) * (1.0 - 2.0 * uP);
  return p;
}
`;

function sheetMaterial(map, uniforms) {
  const m = new MeshStandardMaterial({ map, side: DoubleSide, roughness: 0.58, metalness: 0.06 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = GLSL + sh.vertexShader
      .replace("#include <beginnormal_vertex>", `
        vec3 p0 = sheetAt(uv), px = sheetAt(uv + vec2(0.01, 0.0)), py = sheetAt(uv + vec2(0.0, 0.01 / ASPECT));
        vec3 objectNormal = normalize(cross(px - p0, py - p0));`)
      .replace("#include <begin_vertex>", "vec3 transformed = p0;");
    sh.fragmentShader = "uniform sampler2D uBack;\n" + sh.fragmentShader
      .replace("#include <map_fragment>", `
        vec4 front = texture2D(map, vMapUv), back = texture2D(uBack, vec2(1.0 - vMapUv.x, vMapUv.y));
        vec4 face = gl_FrontFacing ? front : back;
        face.rgb *= mix(vec3(1.0), gl_FrontFacing ? back.rgb : front.rgb, 0.014); // the other side shows through a little
        face.rgb *= 0.86 + 0.14 * smoothstep(0.0, 0.09, vMapUv.x);      // the gutter: paper curves away into the spine
        face.rgb *= 0.97 + 0.03 * smoothstep(0.0, 0.35, vMapUv.x);
        diffuseColor *= face;`);
  };
  return m;
}

function depthMaterial(uniforms) {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = GLSL + sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = sheetAt(uv);");
  };
  return m;
}

const blank = () => {
  const t = new DataTexture(new Uint8Array([246, 245, 240, 255]), 1, 1);
  t.colorSpace = SRGBColorSpace; t.needsUpdate = true; return t;
};

export function initBook() {
  const el = $("flipbook");
  if (!el) return;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return flat(el);
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.appendChild(renderer.domElement);
  el.dataset.state = "loading";

  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, 0.5, 12);
  scene.add(new HemisphereLight("#ffffff", "#a4abad", 2.3));
  const sun = new DirectionalLight("#ffffff", 1.2);
  sun.position.set(-2.4, 1.5, 4.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.1, bottom: -1.1, near: 2, far: 8 });
  // no normalBias: it offsets along the front normal, which on a turned sheet points into the table
  sun.shadow.bias = -0.0009; sun.shadow.radius = 3;
  scene.add(sun);
  const ground = new Mesh(new PlaneGeometry(8, 8), new ShadowMaterial({ opacity: 0.17 }));
  ground.receiveShadow = true;
  scene.add(ground);

  const geo = new PlaneGeometry(1, ASPECT, 48, 66).translate(0.5, 0, 0); // x 0..1 from the spine
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const sheets = Array.from({ length: SHEETS }, (_, i) => {
    const u = { uP: { value: 0 }, uFold: { value: 0 }, uBend: { value: 0 }, uZ: { value: 0 }, uDir: { value: 1 }, uBack: { value: blank() } };
    const mesh = new Mesh(geo, sheetMaterial(blank(), u));
    mesh.customDepthMaterial = depthMaterial(u);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return { i, mesh, u, p: 0, target: 0, anim: null, fold: 0, foldT: 0, dir: 1, bendK: 2.3 };
  });

  // b = sheets turned to the left. Sheet i rests on the left when i < b.
  let b = clamp(Math.round((PREVIEW?.page ?? 0) / 2), 0, SHEETS);
  sheets.forEach((s) => { s.p = s.target = s.i < b ? 1 : 0; });
  let dirty = true, drag = null, hover = null, camX = null, hold = null;
  let view = b === 0 ? "R" : "L"; // on a phone only one page shows: which side of the spread

  // ----- textures: fetch (the path that works inside the artifact sandbox), nearest spreads first
  const sideOf = (k) => [sheets[k >> 1], k % 2];
  const loadSide = async (k) => {
    const res = await fetch(new URL(pageFile(k), document.baseURI));
    if (!res.ok) throw new Error(`${pageFile(k)}: ${res.status}`);
    const img = new Image();
    img.src = URL.createObjectURL(await res.blob());
    await img.decode();
    const t = new Texture(img);
    t.colorSpace = SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true;
    const [s, back] = sideOf(k);
    if (back) s.u.uBack.value = t;
    else { s.mesh.material.map = t; s.mesh.material.needsUpdate = true; }
    dirty = true;
  };
  const order = PAGES.map((_, k) => k).sort((x, y) => Math.abs(x - 2 * b + 0.5) - Math.abs(y - 2 * b + 0.5));
  const first = order.slice(0, 4);
  Promise.allSettled(first.map(loadSide)).then(async (r) => {
    r.filter((x) => x.status === "rejected").forEach((x) => console.warn("book page", x.reason));
    el.dataset.state = "ready"; dirty = true;
    for (const k of order.slice(4)) await loadSide(k).catch((e) => console.warn("book page", e));
  });

  // ----- layout
  const portrait = () => el.clientWidth / el.clientHeight < 1.05;
  const resize = () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const vw = portrait() ? 1.12 : 2.16, vh = ASPECT * 1.16;
    camera.position.z = Math.max(vh / 2 / tan, vw / 2 / (tan * camera.aspect));
    camera.updateProjectionMatrix();
    changed();
  };
  new ResizeObserver(resize).observe(el);
  resize();
  const camTarget = () => (portrait() ? (b === SHEETS || (b > 0 && view === "L") ? -0.5 : 0.5) : b === 0 ? 0.5 : b === SHEETS ? -0.5 : 0);

  // ----- turning
  const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
  const easeOut = (t) => 1 - (1 - t) ** 3;
  function turn(s, to, dur = TURN, fn = ease) {
    s.anim = { from: s.p, to, t0: performance.now(), dur: Math.max(dur * Math.abs(to - s.p), 0.08) * 1000, fn };
    s.dir = to > s.p ? 1 : -1;
    s.bendK = 2.1 + Math.random() * 0.5;
    if (!drag && !hover) s.foldT = (Math.random() - 0.5) * 0.3;
    dirty = true;
  }
  // on a phone, next/prev first pan to the other page of the spread, then turn a sheet
  const next = () => {
    if (portrait() && b > 0 && b < SHEETS && view === "L") { view = "R"; return changed(); }
    if (b < SHEETS) { const s = sheets[b]; b++; view = "L"; turn(s, 1); changed(); }
  };
  const prev = () => {
    if (portrait() && b > 0 && b < SHEETS && view === "R") { view = "L"; return changed(); }
    if (b > 0) { b--; view = "R"; turn(sheets[b], 0); changed(); }
  };

  // ----- pointer
  const ray = new Raycaster(), ndc = new Vector2(), hit = new Vector3(), table = new Plane(new Vector3(0, 0, 1), 0);
  const toTable = (e) => {
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(table, hit) ? { x: hit.x, y: hit.y } : null;
  };
  const pageWidthPx = () => {
    const a = new Vector3(0, 0, 0).project(camera), c = new Vector3(1, 0, 0).project(camera);
    return Math.abs(c.x - a.x) * el.clientWidth / 2;
  };
  // which sheet a pointer would take: forward from the right page, back from the left one
  const pick = (e, w) => {
    const fwd = portrait() ? e.clientX - el.getBoundingClientRect().left > el.clientWidth * 0.35 : w.x >= 0;
    if (portrait() && b > 0 && b < SHEETS && (view === "L") === fwd) return { pan: fwd ? next : prev };
    if (fwd && b < SHEETS) return { s: sheets[b], fwd };
    if (!fwd && b > 0) return { s: sheets[b - 1], fwd };
    return null;
  };
  const foldFor = (w) => clamp(w.y / (ASPECT / 2), -1, 1) * 0.42;

  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || el.dataset.state !== "ready") return;
    const w = toTable(e); const t = w && pick(e, w);
    if (!t) return;
    el.setPointerCapture(e.pointerId);
    if (t.pan) { drag = t; return; }
    hover = null;
    t.s.anim = null;
    t.s.dir = t.fwd ? 1 : -1;
    t.s.foldT = foldFor(w);
    drag = { ...t, x0: e.clientX, y0: e.clientY, base: t.s.p, want: t.s.p, moved: false, pw: pageWidthPx(), v: 0, lastX: e.clientX, lastT: performance.now() };
    dirty = true;
  });
  el.addEventListener("pointermove", (e) => {
    const w = toTable(e);
    if (drag?.pan) return;
    if (drag) {
      const dx = e.clientX - drag.x0;
      if (Math.hypot(dx, e.clientY - drag.y0) > 6) drag.moved = true;
      drag.want = clamp(drag.base - dx / (1.7 * drag.pw), 0, 1);
      const now = performance.now();
      drag.v = (-(e.clientX - drag.lastX) / (1.7 * drag.pw)) / Math.max((now - drag.lastT) / 1000, 1e-3);
      drag.lastX = e.clientX; drag.lastT = now;
      if (w) drag.s.foldT = foldFor(w);
      dirty = true;
      return;
    }
    if (e.pointerType !== "mouse" || REDUCED || el.dataset.state !== "ready") return;
    const t = w && pick(e, w);
    hover = t ? { ...t, fold: foldFor(w) } : null;
    dirty = true;
  });
  el.addEventListener("pointerleave", () => { hover = null; dirty = true; });
  const release = (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    try { el.releasePointerCapture(e.pointerId); } catch {}
    if (d.pan) { if (e.type !== "pointercancel") d.pan(); return; }
    const s = d.s;
    if (e.type === "pointercancel") return turn(s, d.base, TURN * 0.6, easeOut);
    if (!d.moved) {
      if (d.fwd) next(); else prev();
      return;
    }
    const pushed = d.fwd ? s.p - d.base + d.v * 0.12 : d.base - s.p - d.v * 0.12;
    const commit = pushed > 0.16;
    if (commit) { b = d.fwd ? s.i + 1 : s.i; view = d.fwd ? "L" : "R"; changed(); }
    turn(s, (d.fwd === commit) ? 1 : 0, TURN * 0.75, easeOut);
  };
  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);

  $("bPrev").addEventListener("click", prev);
  $("bNext").addEventListener("click", next);
  el.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
  });

  // ----- per-frame
  let last = 0;
  function frame(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60; last = now;
    const k = (tau) => 1 - Math.exp(-dt / tau);
    let moving = false;
    for (const s of sheets) {
      let target = s.i < b ? 1 : 0;
      if (s.anim) {
        const t = clamp((now - s.anim.t0) / s.anim.dur, 0, 1);
        s.p = s.anim.from + (s.anim.to - s.anim.from) * s.anim.fn(t);
        if (t >= 1) s.anim = null;
        moving = true;
      } else if (hold === s) {
      } else if (drag && !drag.pan && drag.s === s) {
        s.p += (drag.want - s.p) * k(0.07);
        moving = true;
      } else {
        if (hover && hover.s === s) { target = hover.fwd ? HOVER : 1 - HOVER; s.foldT = hover.fold; s.dir = hover.fwd ? 1 : -1; }
        if (Math.abs(target - s.p) > 1e-4) { s.p += (target - s.p) * k(0.12); moving = true; } else s.p = target;
      }
      if (Math.abs(s.foldT - s.fold) > 1e-4) { s.fold += (s.foldT - s.fold) * k(0.15); moving = true; }
      const u = s.u;
      u.uP.value = s.p;
      u.uBend.value = Math.sin(Math.PI * s.p) * s.bendK;
      u.uFold.value = s.fold;
      u.uDir.value = s.dir;
      u.uZ.value = GAP * (s.p < 0.5 ? SHEETS - s.i : s.i + 1) + Math.sin(Math.PI * s.p) * 0.01;
    }
    const cx = camTarget();
    if (camX === null) camX = cx;
    if (Math.abs(cx - camX) > 1e-4) { camX += (cx - camX) * k(0.32); moving = true; } else camX = cx;
    if (!moving && !dirty) return;
    camera.position.x = camX;
    camera.lookAt(camX, 0, 0);
    renderer.render(scene, camera);
    dirty = false;
  }
  new IntersectionObserver(([en]) => {
    renderer.setAnimationLoop(en.isIntersecting ? frame : null);
    last = 0;
  }, { rootMargin: "30% 0px" }).observe(el);
  renderer.domElement.addEventListener("webglcontextlost", () => { renderer.setAnimationLoop(null); flat(el); });

  function changed() {
    const n = b * 2; // pages are numbered from 1; spread b shows sides n-1 and n
    const one = portrait() && b > 0 && b < SHEETS, pg = (k) => String(k).padStart(2, "0");
    $("bCount").textContent = b === 0 ? "cover" : b === SHEETS ? "back cover" : one ? `${pg(view === "L" ? n : n + 1)} / ${PAGES.length}` : `${pg(n)}–${pg(n + 1)} / ${PAGES.length}`;
    $("bPrev").disabled = b === 0; $("bNext").disabled = b === SHEETS;
    $("bDesc").textContent = (b === 0 ? [PAGES[0]] : b === SHEETS ? [PAGES[PAGES.length - 1]] : one ? [PAGES[view === "L" ? n - 1 : n]] : [PAGES[n - 1], PAGES[n]]).join(" ");
    dirty = true;
  }
  changed();
  // test hook: hold sheet i at progress p with a fold angle (used by the Playwright checks)
  el.pose = (i, p, fold = 0, dir = 1) => { const s = sheets[i]; s.anim = null; b = p > 0.5 ? i + 1 : i; s.p = p; s.fold = s.foldT = fold; s.dir = dir; hold = s; dirty = true; };
  if (PREVIEW) return;
  // open the cover once the book is in view
  const io = new IntersectionObserver((es) => {
    if (!es.some((x) => x.isIntersecting) || el.dataset.state !== "ready") return;
    io.disconnect();
    setTimeout(() => { if (b === 0) next(); }, REDUCED ? 0 : 500);
  }, { threshold: 0.6 });
  const waitReady = setInterval(() => { if (el.dataset.state === "ready") { clearInterval(waitReady); io.observe(el); } }, 200);
}

// No WebGL: the printed sides as a strip of images.
function flat(el) {
  el.dataset.state = "flat";
  for (const id of ["bPrev", "bNext"]) { const x = $(id); const y = x.cloneNode(true); y.disabled = false; x.replaceWith(y); } // drop the 3D book's handlers
  el.innerHTML = PAGES.map((alt, k) => `<img src="${pageFile(k)}" alt="${alt.replace(/"/g, "&quot;")}" loading="lazy" width="1200" height="1652">`).join("");
  const step = (d) => el.scrollBy({ left: d * el.clientWidth * 0.8, behavior: REDUCED ? "auto" : "smooth" });
  $("bPrev").addEventListener("click", () => step(-1));
  $("bNext").addEventListener("click", () => step(1));
  $("bCount").textContent = `${PAGES.length} pages`;
}
