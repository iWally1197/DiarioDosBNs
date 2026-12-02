/* Diário dos BNs — Laboratório de ímãs e eletroímãs (simulador 2D).

   Física: laboratorio-magnetismo-fontes.js (folhas de corrente cilíndricas, exatas em 3D).
   Esta página cuida da bancada: objetos, arraste, linhas de campo, bússolas, medidor,
   forças entre ímãs soltos, painel, tempo, zoom e tela cheia. */

import {
  prepareSource, addSourceField, forceTorqueOn, cylinderInertia, sourceBox, boxOverlap,
  sourceCenterField, sourceSheetCurrent, EARTH_FIELD_T
} from "./laboratorio-magnetismo-fontes.js?v=ima-20261202-1";

const VERSION = "ima-20261202-1";
const STORE_KEY = "diario-bns-ima:v1";
const G = 9.81;
const WORLD_LIMIT = 1.0;           // a bancada vai de −1 m a +1 m
const LINE_UNIT = 0.001;           // T·m de "fluxo no plano" por linha de campo (densidade 1×)
const B_MIN = 2e-5, B_MAX = 5e-2;  // escala de intensidade (log), 20 µT a 50 mT
const LIMITS = { magnet: 4, electromagnet: 3, compass: 8, probe: 1 };

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmt = (n, digits = 2, min = 0) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: min });
const deg = (rad) => { let d = rad * 180 / Math.PI; d = ((d + 180) % 360 + 360) % 360 - 180; return Math.round(d) === -180 ? 180 : d; };

export function formatField(t) {
  const a = Math.abs(t);
  if (a < 1e-9) return "0 µT";
  if (a < 1e-3) return `${fmt(t * 1e6, a < 1e-5 ? 2 : a < 1e-4 ? 1 : 0)} µT`;
  if (a < 1) return `${fmt(t * 1e3, a < 1e-2 ? 2 : 1)} mT`;
  return `${fmt(t, 2)} T`;
}
const formatForce = (f) => Math.abs(f) < 0.01 ? `${fmt(f * 1000, 1)} mN` : `${fmt(f, 2)} N`;
const intensity = (b) => clamp((Math.log10(Math.max(b, 1e-12)) - Math.log10(B_MIN)) / (Math.log10(B_MAX) - Math.log10(B_MIN)), 0, 1);

/* ——————————————————— estado ——————————————————— */
const prefersReduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); } catch { return {}; } })();
const state = {
  objects: [],
  selectedId: null,
  playing: false,
  time: 0,
  scene: "barra",
  view: { lines: true, arrows: true, needles: false, map: false, forces: false, ...(saved.view || {}) },
  settings: { density: 1, friction: 0.1, earth: false, grid: true, reduceMotion: prefersReduced, ...(saved.settings || {}) }
};
let nextId = 1;
let fieldVersion = 0;
const cam = { x: 0, y: 0, scale: 1800 };

function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ view: state.view, settings: { density: state.settings.density, grid: state.settings.grid, reduceMotion: state.settings.reduceMotion } })); } catch { /* armazenamento indisponível */ }
}

const NAMES = { magnet: "Ímã", electromagnet: "Eletroímã", compass: "Bússola", probe: "Medidor" };
function make(kind, props = {}) {
  const base = { id: nextId++, kind, x: 0, y: 0, angle: 0 };
  if (kind === "magnet") Object.assign(base, { length: 0.1, radius: 0.0125, remanence: 0.4, polarity: 1, pinned: false, vx: 0, vy: 0, w: 0 });
  if (kind === "electromagnet") Object.assign(base, { length: 0.12, radius: 0.02, turns: 400, current: 3, core: true, pinned: true });
  if (kind === "compass") Object.assign(base, { radius: 0.018, needle: Math.PI / 2, omega: 0 });
  if (kind === "probe") Object.assign(base, {});
  return Object.assign(base, props);
}
const isSource = (o) => o.kind === "magnet" || o.kind === "electromagnet";
const sources = () => state.objects.filter(isSource);
const byId = (id) => state.objects.find((o) => o.id === id) || null;
const selected = () => byId(state.selectedId);
const label = (o) => {
  const same = state.objects.filter((x) => x.kind === o.kind);
  return same.length > 1 ? `${NAMES[o.kind]} ${same.indexOf(o) + 1}` : NAMES[o.kind];
};

/* ——————————————————— campo ——————————————————— */
let prepared = [];
let preparedVersion = -1;
function ensurePrepared() {
  if (preparedVersion === fieldVersion) return;
  prepared = sources().map(prepareSource).filter((p) => p.K);
  preparedVersion = fieldVersion;
}
const tmpB = { x: 0, y: 0, z: 0 };
/** Campo no plano da bancada (T). Escreve em out. */
function fieldInto(x, y, out = tmpB) {
  out.x = 0; out.y = 0; out.z = 0;
  for (let i = 0; i < prepared.length; i++) addSourceField(prepared[i], x, y, 0, out);
  if (state.settings.earth) out.y += EARTH_FIELD_T;
  return out;
}
function fieldAt(x, y) { ensurePrepared(); const b = fieldInto(x, y, { x: 0, y: 0, z: 0 }); return { x: b.x, y: b.y, magnitude: Math.hypot(b.x, b.y) }; }

function changed({ structure = false } = {}) {
  fieldVersion++;
  dirty.lines = dirty.map = dirty.needles = dirty.forces = true;
  needsDraw = true;
  if (structure) { renderPanel(); updateToolbox(); }
  scheduleSummary();
}

/* ——————————————————— DOM ——————————————————— */
const shell = $("#sim-shell");
const stage = $("#sim-stage");
const canvas = $("#sim-canvas");
const ctx = canvas.getContext("2d");
const panelBody = $("#sim-selected-body");
const readout = $("#sim-probe-readout");
const hint = $("#sim-hint");
const hintText = $("#sim-hint-text");
const playBtn = $("#sim-play");
const settingsBox = $("#sim-settings");
const scaleLegend = $("#sim-scale-legend");
const zoomBox = $(".sim-zoom");
let W = 800, H = 500, DPR = 1;
let needsDraw = true;
const dirty = { lines: true, map: true, needles: true, forces: true };

const isCompact = () => innerWidth <= 900;
function freeArea() {
  const panelOpen = stage.classList.contains("panel-open") && !isCompact();
  const right = panelOpen ? $("#sim-panel").offsetWidth + 24 : 0;
  return { left: 0, top: 0, right: W - right, bottom: H };
}
const toScreenX = (x) => W / 2 + (x - cam.x) * cam.scale;
const toScreenY = (y) => H / 2 - (y - cam.y) * cam.scale;
const toWorld = (sx, sy) => ({ x: cam.x + (sx - W / 2) / cam.scale, y: cam.y - (sy - H / 2) / cam.scale });

function resize() {
  const rect = stage.getBoundingClientRect();
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = Math.max(1, Math.round(rect.width)); H = Math.max(1, Math.round(rect.height));
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  dirty.lines = dirty.map = dirty.needles = true; needsDraw = true;
}

/* ——————————————————— cenas ——————————————————— */
const SCENES = {
  barra: {
    hint: "Arraste o ímã e as bússolas. Selecione o ímã e gire-o pela alça redonda. As linhas saem do polo norte e entram no polo sul; o medidor mostra o valor de B.",
    build: () => [make("magnet", { x: 0, y: 0 }), make("compass", { x: -0.12, y: 0.075 }), make("compass", { x: 0.12, y: 0.075 }), make("compass", { x: 0, y: -0.085 }), make("probe", { x: 0.085, y: 0.03 })],
    view: { x: 0, y: 0, w: 0.44, h: 0.26 }
  },
  pares: {
    hint: "Aperte ▶ para soltar os ímãs: o norte de um encara o sul do outro e eles se atraem. Reinicie, inverta os polos de um deles e repita: polos iguais se repelem.",
    build: () => [make("magnet", { x: -0.1, y: 0, remanence: 1.0 }), make("magnet", { x: 0.1, y: 0, remanence: 1.0 })],
    view: { x: 0, y: 0, w: 0.5, h: 0.24 }, forces: true
  },
  eletroima: {
    hint: "Mude a corrente e o número de espiras no painel e veja o campo mudar. Inverta a corrente: os polos trocam de lugar e as bússolas giram. Desligue o núcleo de ferro para comparar.",
    build: () => [make("electromagnet", { x: 0, y: 0 }), make("compass", { x: -0.15, y: 0.06 }), make("compass", { x: 0.15, y: 0.06 }), make("compass", { x: 0, y: 0.1 }), make("probe", { x: 0.11, y: -0.02 })],
    view: { x: 0, y: 0.01, w: 0.46, h: 0.3 }
  },
  misto: {
    hint: "O eletroímã está preso; o ímã está solto. Aperte ▶: o sul do ímã encara o norte do eletroímã e ele é atraído. Inverta a corrente para repelir.",
    build: () => [make("electromagnet", { x: -0.09, y: 0 }), make("magnet", { x: 0.06, y: 0 })],
    view: { x: 0, y: 0, w: 0.5, h: 0.26 }, forces: true
  },
  livre: {
    hint: "Monte o seu experimento: adicione ímãs, eletroímãs, bússolas e o medidor pela caixa Adicionar. Use ▶ para soltar os ímãs.",
    build: () => [make("magnet", { x: 0, y: 0 })],
    view: { x: 0, y: 0, w: 0.5, h: 0.3 }
  }
};

function loadScene(name) {
  const scene = SCENES[name] || SCENES.barra;
  state.scene = SCENES[name] ? name : "barra";
  nextId = 1;
  state.objects = scene.build();
  state.selectedId = state.objects.find(isSource)?.id ?? null;
  setPlaying(false);
  if (scene.forces && !state.view.forces) { state.view.forces = true; syncViewInputs(); }
  $$(".sim-scenes [role=tab]").forEach((tab) => {
    const on = tab.dataset.scene === state.scene;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
  });
  hintText.textContent = scene.hint;
  hint.hidden = false;
  fitView(scene.view);
  snapCompasses();
  changed({ structure: true });
}

function fitView(box) {
  const area = freeArea();
  const margin = 24;
  const availW = Math.max(120, area.right - area.left - margin * 2);
  const availH = Math.max(120, H - 170);
  const portrait = availH > availW * 1.2;
  cam.scale = clamp(Math.min(availW / (box.w * (portrait ? 0.78 : 1)), availH / box.h), 350, 9000);
  const centerSx = (area.left + area.right) / 2;
  const centerSy = H / 2 - 30;
  cam.x = box.x - (centerSx - W / 2) / cam.scale;
  cam.y = box.y + (centerSy - H / 2) / cam.scale;
  dirty.lines = dirty.map = dirty.needles = true; needsDraw = true;
}
function fitAll() {
  if (!state.objects.length) return fitView({ x: 0, y: 0, w: 0.5, h: 0.3 });
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const o of state.objects) {
    const r = isSource(o) ? o.length / 2 + 0.03 : 0.04;
    x0 = Math.min(x0, o.x - r); x1 = Math.max(x1, o.x + r); y0 = Math.min(y0, o.y - r); y1 = Math.max(y1, o.y + r);
  }
  fitView({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.max(x1 - x0, 0.2) * 1.15, h: Math.max(y1 - y0, 0.14) * 1.2 });
}
function zoomAt(factor, sx = (freeArea().right) / 2, sy = H / 2) {
  const before = toWorld(sx, sy);
  cam.scale = clamp(cam.scale * factor, 350, 9000);
  const after = toWorld(sx, sy);
  cam.x += before.x - after.x; cam.y += before.y - after.y;
  dirty.lines = dirty.map = dirty.needles = true; needsDraw = true;
}

/* ——————————————————— linhas de campo ——————————————————— */
let lines = [];   // { x: Float32Array, y: Float32Array, b: Float32Array, n }
let lineStats = { ms: 0, count: 0, points: 0 };

function viewBounds(pad = 0.25) {
  const a = toWorld(0, H), b = toWorld(W, 0);
  const px = (b.x - a.x) * pad, py = (b.y - a.y) * pad;
  return { x0: a.x - px, x1: b.x + px, y0: a.y - py, y1: b.y + py };
}

function traceDirection(sx, sy, dir, bounds, hBase, maxSteps, out) {
  let x = sx, y = sy;
  const B = { x: 0, y: 0, z: 0 };
  const Lmin = 0.6 * Math.min(...prepared.map((p) => p.b * 2), 0.1);
  let closed = false;
  for (let k = 0; k < maxSteps; k++) {
    // passo maior longe das fontes (a curvatura é pequena), menor perto delas
    let dmin = Infinity;
    for (const p of prepared) dmin = Math.min(dmin, Math.hypot(x - p.x, y - p.y) - p.b);
    const h = hBase * clamp(dmin / Lmin, 1, 4);
    fieldInto(x, y, B);
    let m = Math.hypot(B.x, B.y);
    if (m < 1e-10) break;
    const mx = x + dir * 0.5 * h * B.x / m, my = y + dir * 0.5 * h * B.y / m;
    fieldInto(mx, my, B);
    m = Math.hypot(B.x, B.y);
    if (m < 1e-10) break;
    x += dir * h * B.x / m; y += dir * h * B.y / m;
    out.push(x, y, m);
    if (x < bounds.x0 || x > bounds.x1 || y < bounds.y0 || y > bounds.y1) break;
    if (k > 12 && Math.hypot(x - sx, y - sy) < h * 0.9) { out.push(sx, sy, m); closed = true; break; }
  }
  return closed;
}

function computeLines() {
  ensurePrepared();
  const t0 = performance.now();
  lines = [];
  if (!state.view.lines || !prepared.length) { lineStats = { ms: 0, count: 0, points: 0 }; return; }
  const bounds = viewBounds(0.3);
  const hBase = 2.6 / cam.scale;
  const maxSteps = 5000;
  const crossings = new Map(prepared.map((p) => [p, []]));
  const order = [...prepared].sort((a, b) => Math.abs(sourceCenterField(b.ref)) * b.a - Math.abs(sourceCenterField(a.ref)) * a.a);
  let points = 0;
  for (const p of order) {
    const flux = Math.abs(sourceCenterField(p.ref)) * 2 * p.a;
    const n = clamp(Math.round(state.settings.density * flux / LINE_UNIT), 2, 28);
    const spacing = (2 * p.a) / n;
    const e1x = -p.uy, e1y = p.ux;
    for (let i = 0; i < n; i++) {
      const t = -p.a + (i + 0.5) * spacing;
      if (crossings.get(p).some((c) => Math.abs(c - t) < 0.45 * spacing)) continue;
      const sx = p.x + t * e1x, sy = p.y + t * e1y;
      const fwd = [];
      const closed = traceDirection(sx, sy, 1, bounds, hBase, maxSteps, fwd);
      const bwd = [];
      if (!closed) traceDirection(sx, sy, -1, bounds, hBase, maxSteps, bwd);
      const count = fwd.length / 3 + bwd.length / 3 + 1;
      const xs = new Float32Array(count), ys = new Float32Array(count), bs = new Float32Array(count);
      let j = 0;
      for (let k = bwd.length - 3; k >= 0; k -= 3) { xs[j] = bwd[k]; ys[j] = bwd[k + 1]; bs[j] = bwd[k + 2]; j++; }
      const B0 = fieldInto(sx, sy, { x: 0, y: 0, z: 0 });
      xs[j] = sx; ys[j] = sy; bs[j] = Math.hypot(B0.x, B0.y); j++;
      for (let k = 0; k < fwd.length; k += 3) { xs[j] = fwd[k]; ys[j] = fwd[k + 1]; bs[j] = fwd[k + 2]; j++; }
      // onde esta linha atravessa o plano médio de cada fonte (para não repetir linhas)
      for (const q of prepared) {
        const qe1x = -q.uy, qe1y = q.ux;
        let prev = (xs[0] - q.x) * q.ux + (ys[0] - q.y) * q.uy;
        for (let k = 1; k < count; k++) {
          const cur = (xs[k] - q.x) * q.ux + (ys[k] - q.y) * q.uy;
          if ((prev <= 0 && cur > 0) || (prev >= 0 && cur < 0)) {
            const f = prev / (prev - cur);
            const cx = xs[k - 1] + f * (xs[k] - xs[k - 1]), cy = ys[k - 1] + f * (ys[k] - ys[k - 1]);
            const tt = (cx - q.x) * qe1x + (cy - q.y) * qe1y;
            if (Math.abs(tt) < q.a) crossings.get(q).push(tt);
          }
          prev = cur;
        }
      }
      lines.push({ x: xs, y: ys, b: bs, n: count, phase: (i * 0.37 + lines.length * 0.61) % 1 });
      points += count;
    }
  }
  lineStats = { ms: performance.now() - t0, count: lines.length, points };
}

/* ——————————————————— mapa de intensidade e grade de bússolas ——————————————————— */
const mapCanvas = document.createElement("canvas");
const mapCtx = mapCanvas.getContext("2d");
const LUT = (() => {
  const stops = [[0, [14, 26, 51, 0]], [0.2, [28, 74, 138, 120]], [0.45, [90, 73, 184, 170]], [0.68, [198, 90, 140, 190]], [0.86, [243, 179, 90, 210]], [1, [255, 244, 214, 225]]];
  const lut = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let k = 0; while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [ta, ca] = stops[k], [tb, cb] = stops[k + 1];
    const f = (t - ta) / (tb - ta);
    for (let c = 0; c < 4; c++) lut[i * 4 + c] = ca[c] + (cb[c] - ca[c]) * f;
  }
  return lut;
})();
function computeMap() {
  ensurePrepared();
  const cell = W < 700 ? 7 : 6;
  const gw = Math.ceil(W / cell), gh = Math.ceil(H / cell);
  mapCanvas.width = gw; mapCanvas.height = gh;
  const img = mapCtx.createImageData(gw, gh);
  const B = { x: 0, y: 0, z: 0 };
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const w = toWorld((i + 0.5) * cell, (j + 0.5) * cell);
      fieldInto(w.x, w.y, B);
      const t = Math.round(intensity(Math.hypot(B.x, B.y)) * 255) * 4;
      const o = (j * gw + i) * 4;
      img.data[o] = LUT[t]; img.data[o + 1] = LUT[t + 1]; img.data[o + 2] = LUT[t + 2]; img.data[o + 3] = LUT[t + 3];
    }
  }
  mapCtx.putImageData(img, 0, 0);
}
let needles = [];
function computeNeedles() {
  ensurePrepared();
  needles = [];
  const gap = W < 700 ? 34 : 38;
  const B = { x: 0, y: 0, z: 0 };
  for (let sy = gap / 2; sy < H; sy += gap) {
    for (let sx = gap / 2; sx < W; sx += gap) {
      const w = toWorld(sx, sy);
      if (sources().some((s) => pointInSource(w, s, 0.004))) continue;
      fieldInto(w.x, w.y, B);
      const m = Math.hypot(B.x, B.y);
      if (m < 1e-9) continue;
      needles.push({ sx, sy, a: Math.atan2(B.y, B.x), t: intensity(m) });
    }
  }
}

/* ——————————————————— forças e movimento ——————————————————— */
let forces = new Map();
function computeForces() {
  const list = sources();
  forces = new Map();
  for (const m of list) if (m.kind === "magnet") forces.set(m.id, forceTorqueOn(m, list, { earth: state.settings.earth }));
}

function pointInSource(p, s, margin = 0) {
  const c = Math.cos(s.angle), sn = Math.sin(s.angle);
  const dx = p.x - s.x, dy = p.y - s.y;
  const lx = dx * c + dy * sn, ly = -dx * sn + dy * c;
  const box = sourceBox(s);
  return Math.abs(lx) <= box.hx + margin && Math.abs(ly) <= box.hy + margin;
}
const boxOf = (s) => ({ x: s.x, y: s.y, angle: s.angle, ...sourceBox(s) });

function pushOut(obj, others) {
  for (let it = 0; it < 6; it++) {
    let moved = false;
    for (const o of others) {
      if (o === obj) continue;
      const hit = boxOverlap(boxOf(obj), boxOf(o));
      if (hit) { obj.x += hit.nx * (hit.depth + 1e-5); obj.y += hit.ny * (hit.depth + 1e-5); moved = true; }
    }
    if (!moved) break;
  }
  obj.x = clamp(obj.x, -WORLD_LIMIT, WORLD_LIMIT); obj.y = clamp(obj.y, -WORLD_LIMIT, WORLD_LIMIT);
}

let draggingId = null;
function stepPhysics(dt) {
  const all = sources();
  const free = all.filter((s) => s.kind === "magnet" && !s.pinned && s.id !== draggingId);
  let moved = false;
  if (free.length) {
    const mu = state.settings.friction, muS = mu * 1.25;
    const sub = Math.max(4, Math.ceil(dt / (1 / 480)));
    const h = dt / sub;
    for (let k = 0; k < sub; k++) {
      ensurePrepared();
      const ft = new Map(free.map((m) => [m, forceTorqueOn(m, all, { earth: state.settings.earth })]));
      for (const m of free) {
        const { mass, inertia } = cylinderInertia(m);
        const f = ft.get(m);
        const fN = Math.hypot(f.fx, f.fy), speed = Math.hypot(m.vx, m.vy);
        if (speed < 1e-5 && fN <= muS * mass * G) { m.vx = 0; m.vy = 0; }
        else {
          m.vx += f.fx / mass * h; m.vy += f.fy / mass * h;
          const sp = Math.hypot(m.vx, m.vy), dv = mu * G * h;
          if (sp <= dv) { m.vx = 0; m.vy = 0; } else { m.vx *= 1 - dv / sp; m.vy *= 1 - dv / sp; }
        }
        const tFric = mu * mass * G * m.length / 4;
        if (Math.abs(m.w) < 1e-4 && Math.abs(f.torque) <= 1.25 * tFric) m.w = 0;
        else {
          m.w += f.torque / inertia * h;
          const dw = tFric / inertia * h;
          m.w = Math.abs(m.w) <= dw ? 0 : m.w - Math.sign(m.w) * dw;
        }
        const vmax = 4;
        const sp = Math.hypot(m.vx, m.vy); if (sp > vmax) { m.vx *= vmax / sp; m.vy *= vmax / sp; }
        m.w = clamp(m.w, -60, 60);
        if (m.vx || m.vy || m.w) {
          m.x += m.vx * h; m.y += m.vy * h; m.angle += m.w * h; moved = true;
        }
      }
      if (moved) { resolveContacts(free, all); fieldVersion++; }
    }
  }
  state.time += dt;
  if (moved) changed();
  stepCompasses(dt);
}

function resolveContacts(free, all) {
  const e = 0;
  for (const a of free) {
    for (const b of all) {
      if (a === b) continue;
      const hit = boxOverlap(boxOf(a), boxOf(b));
      if (!hit) continue;
      const bFree = free.includes(b) && a.id < b.id;
      if (free.includes(b) && !bFree) continue; // o par já foi tratado
      const ma = cylinderInertia(a).mass, mb = bFree ? cylinderInertia(b).mass : Infinity;
      const share = bFree ? mb / (ma + mb) : 1;
      a.x += hit.nx * hit.depth * share; a.y += hit.ny * hit.depth * share;
      if (bFree) { b.x -= hit.nx * hit.depth * (1 - share); b.y -= hit.ny * hit.depth * (1 - share); }
      const vbx = bFree ? b.vx : 0, vby = bFree ? b.vy : 0;
      const vn = (a.vx - vbx) * hit.nx + (a.vy - vby) * hit.ny;
      if (vn < 0) {
        const j = -(1 + e) * vn / (1 / ma + (bFree ? 1 / mb : 0));
        a.vx += j / ma * hit.nx; a.vy += j / ma * hit.ny;
        if (bFree) { b.vx -= j / mb * hit.nx; b.vy -= j / mb * hit.ny; }
      }
      a.w *= 0.6; if (bFree) b.w *= 0.6;
    }
    if (Math.abs(a.x) > WORLD_LIMIT || Math.abs(a.y) > WORLD_LIMIT) {
      a.x = clamp(a.x, -WORLD_LIMIT, WORLD_LIMIT); a.y = clamp(a.y, -WORLD_LIMIT, WORLD_LIMIT); a.vx = a.vy = 0;
    }
  }
}

/* bússolas: param na direção de B; a oscilação até lá é ilustrativa */
function stepCompasses(dt) {
  ensurePrepared();
  for (const c of state.objects) {
    if (c.kind !== "compass") continue;
    const B = fieldInto(c.x, c.y);
    const m = Math.hypot(B.x, B.y);
    if (m < 1e-9) { c.omega *= 0.9; continue; }
    const target = Math.atan2(B.y, B.x);
    let diff = Math.atan2(Math.sin(target - c.needle), Math.cos(target - c.needle));
    if (state.settings.reduceMotion) { c.needle = target; c.omega = 0; continue; }
    const w0 = clamp(Math.sqrt(1.6e6 * m), 6, 26);
    const sub = 6, h = dt / sub;
    for (let k = 0; k < sub; k++) {
      diff = Math.atan2(Math.sin(target - c.needle), Math.cos(target - c.needle));
      c.omega += (w0 * w0 * Math.sin(diff) - 2 * 0.5 * w0 * c.omega) * h;
      c.needle += c.omega * h;
    }
    if (Math.abs(diff) > 1e-3 || Math.abs(c.omega) > 1e-3) needsDraw = true;
  }
}
function snapCompasses() {
  preparedVersion = -1; // o campo pode ter mudado antes de changed() ser chamado
  ensurePrepared();
  for (const c of state.objects) {
    if (c.kind !== "compass") continue;
    const B = fieldInto(c.x, c.y);
    if (Math.hypot(B.x, B.y) > 1e-9) { c.needle = Math.atan2(B.y, B.x); c.omega = 0; }
  }
}

/* ——————————————————— desenho ——————————————————— */
function draw() {
  ensurePrepared();
  if (dirty.lines) { computeLines(); dirty.lines = false; }
  if (state.view.map && dirty.map) { computeMap(); dirty.map = false; }
  if (state.view.needles && dirty.needles) { computeNeedles(); dirty.needles = false; }
  if (dirty.forces) { computeForces(); dirty.forces = false; }

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createRadialGradient(W * 0.45, H * 0.45, 0, W * 0.45, H * 0.45, Math.max(W, H) * 0.75);
  bg.addColorStop(0, "#0e1830"); bg.addColorStop(1, "#080e1b");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  if (state.settings.grid) drawGrid();
  if (state.view.map) { ctx.imageSmoothingEnabled = true; ctx.drawImage(mapCanvas, 0, 0, W, H); }
  if (state.view.lines) drawLines();
  if (state.view.needles) drawNeedles();
  const objs = state.objects;
  for (const o of objs) if (o.kind === "electromagnet") drawElectromagnet(o);
  for (const o of objs) if (o.kind === "magnet") drawMagnet(o);
  if (state.view.forces) for (const o of objs) if (o.kind === "magnet") drawForce(o);
  for (const o of objs) if (o.kind === "compass") drawCompass(o);
  for (const o of objs) if (o.kind === "probe") drawProbe(o);
  const sel = selected();
  if (sel && isSource(sel)) drawRotateHandle(sel);
  drawScaleBar();
  updateReadout();
  scaleLegend.hidden = !(state.view.map || state.view.needles);
}

function drawGrid() {
  const step = 0.05;
  const a = toWorld(0, H), b = toWorld(W, 0);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(138,164,255,0.06)";
  ctx.beginPath();
  for (let x = Math.ceil(a.x / step) * step; x <= b.x; x += step) { const sx = Math.round(toScreenX(x)) + 0.5; ctx.moveTo(sx, 0); ctx.lineTo(sx, H); }
  for (let y = Math.ceil(a.y / step) * step; y <= b.y; y += step) { const sy = Math.round(toScreenY(y)) + 0.5; ctx.moveTo(0, sy); ctx.lineTo(W, sy); }
  ctx.stroke();
}

const BUCKETS = 6;
function drawLines() {
  const paths = Array.from({ length: BUCKETS }, () => new Path2D());
  const onMap = state.view.map;
  for (const L of lines) {
    let prevBucket = -1, px = 0, py = 0;
    for (let k = 0; k < L.n; k++) {
      const sx = toScreenX(L.x[k]), sy = toScreenY(L.y[k]);
      const bucket = Math.min(BUCKETS - 1, Math.floor(intensity(L.b[k]) * BUCKETS));
      if (k > 0) {
        const path = paths[Math.max(bucket, prevBucket)];
        path.moveTo(px, py); path.lineTo(sx, sy);
      }
      px = sx; py = sy; prevBucket = bucket;
    }
  }
  ctx.lineCap = "round";
  for (let i = 0; i < BUCKETS; i++) {
    const t = (i + 0.5) / BUCKETS;
    ctx.strokeStyle = onMap ? `rgba(255,255,255,${0.35 + 0.55 * t})` : `rgba(${Math.round(150 + 90 * t)},${Math.round(185 + 55 * t)},255,${0.28 + 0.67 * t})`;
    ctx.lineWidth = 1 + 1.1 * t;
    ctx.stroke(paths[i]);
  }
  if (state.view.arrows) drawLineArrows();
}

function drawLineArrows() {
  const spacing = 125;
  ctx.fillStyle = state.view.map ? "rgba(255,255,255,0.92)" : "#e7eeff";
  for (const L of lines) {
    let acc = -spacing * (0.35 + 0.5 * L.phase);
    let px = toScreenX(L.x[0]), py = toScreenY(L.y[0]);
    for (let k = 1; k < L.n; k++) {
      const sx = toScreenX(L.x[k]), sy = toScreenY(L.y[k]);
      const seg = Math.hypot(sx - px, sy - py);
      acc += seg;
      if (acc >= spacing && seg > 0) {
        acc = 0;
        if (sx > -10 && sx < W + 10 && sy > -10 && sy < H + 10 && !sources().some((s) => pointInSource(toWorld(sx, sy), s, 0))) {
          const ang = Math.atan2(sy - py, sx - px);
          const t = intensity(L.b[k]);
          const size = 5 + 2.5 * t;
          ctx.globalAlpha = 0.45 + 0.55 * t;
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang);
          ctx.beginPath(); ctx.moveTo(size, 0); ctx.lineTo(-size * 0.8, -size * 0.7); ctx.lineTo(-size * 0.35, 0); ctx.lineTo(-size * 0.8, size * 0.7); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
      px = sx; py = sy;
    }
  }
  ctx.globalAlpha = 1;
}

function drawNeedles() {
  const len = W < 700 ? 11 : 13;
  for (const n of needles) {
    const alpha = 0.1 + 0.9 * n.t;
    const c = Math.cos(n.a), s = -Math.sin(n.a);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3; ctx.lineCap = "butt";
    ctx.strokeStyle = "#e0504f"; ctx.beginPath(); ctx.moveTo(n.sx, n.sy); ctx.lineTo(n.sx + c * len, n.sy + s * len); ctx.stroke();
    ctx.strokeStyle = "#e9edf5"; ctx.beginPath(); ctx.moveTo(n.sx, n.sy); ctx.lineTo(n.sx - c * len, n.sy - s * len); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
function localFrame(o) { ctx.save(); ctx.translate(toScreenX(o.x), toScreenY(o.y)); ctx.rotate(-o.angle); }
function localToScreen(o, lx, ly) {
  const c = Math.cos(o.angle), s = Math.sin(o.angle);
  return { x: toScreenX(o.x) + lx * c + ly * s, y: toScreenY(o.y) - lx * s + ly * c };
}
function poleLetter(o, lx, letter, color, alpha = 1, size = 16) {
  const p = localToScreen(o, lx, 0);
  ctx.globalAlpha = alpha;
  ctx.font = `700 ${size}px "DM Sans", system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = color; ctx.fillText(letter, p.x, p.y + 0.5);
  ctx.globalAlpha = 1;
}

function drawMagnet(m) {
  const s = cam.scale, hl = m.length / 2 * s, hw = m.radius * s;
  const north = m.polarity >= 0 ? 1 : -1;
  localFrame(m);
  ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  roundRect(-hl, -hw, 2 * hl, 2 * hw, Math.min(4, hw * 0.4));
  ctx.fillStyle = "#000"; ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.save(); ctx.clip();
  const nCol = "#d9474a", sCol = "#3b6fd6";
  ctx.fillStyle = north > 0 ? sCol : nCol; ctx.fillRect(-hl, -hw, hl, 2 * hw);
  ctx.fillStyle = north > 0 ? nCol : sCol; ctx.fillRect(0, -hw, hl, 2 * hw);
  const gloss = ctx.createLinearGradient(0, -hw, 0, hw);
  gloss.addColorStop(0, "rgba(255,255,255,.28)"); gloss.addColorStop(0.45, "rgba(255,255,255,.04)"); gloss.addColorStop(1, "rgba(0,0,0,.25)");
  ctx.fillStyle = gloss; ctx.fillRect(-hl, -hw, 2 * hl, 2 * hw);
  ctx.restore();
  const isSel = m.id === state.selectedId;
  roundRect(-hl, -hw, 2 * hl, 2 * hw, Math.min(4, hw * 0.4));
  ctx.lineWidth = isSel ? 2.5 : 1; ctx.strokeStyle = isSel ? "#f0cd85" : "rgba(255,255,255,.35)"; ctx.stroke();
  if (m.pinned) { ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(0, 0, Math.max(2.5, hw * 0.18), 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  const size = clamp(hw * 1.15, 10, 26);
  poleLetter(m, hl / 2 * north, "N", "#fff", 1, size);
  poleLetter(m, -hl / 2 * north, "S", "#fff", 1, size);
}

function drawElectromagnet(e) {
  const s = cam.scale, hl = e.length / 2 * s, hw = e.radius * s;
  const K = sourceSheetCurrent(e);
  const I = e.current;
  const nVis = clamp(Math.round(e.turns / 25), 4, 24);
  const pitch = (2 * hl) / nVis;
  const slant = pitch * 0.32;
  const copper = "#d58a3c", copperDark = "#7b4a1c";
  const isSel = e.id === state.selectedId;
  localFrame(e);
  // fios e pilha
  const by = hw + 0.034 * s, bw = 0.05 * s, bh = Math.max(10, 0.017 * s);
  const wirePath = [[-hl + pitch * 0.2, hw], [-hl + pitch * 0.2, by], [-bw / 2, by]];
  const wirePath2 = [[hl - pitch * 0.2, hw], [hl - pitch * 0.2, by], [bw / 2, by]];
  ctx.lineWidth = Math.max(2, 0.0022 * s); ctx.strokeStyle = "#c9d1df"; ctx.lineJoin = "round";
  for (const path of [wirePath, wirePath2]) { ctx.beginPath(); path.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
  // pilha: + do lado por onde a corrente sai para a bobina
  const plusLeft = I >= 0;
  roundRect(-bw / 2, by - bh / 2, bw, bh, 3);
  const cell = ctx.createLinearGradient(0, by - bh / 2, 0, by + bh / 2);
  cell.addColorStop(0, "#3a4458"); cell.addColorStop(1, "#1d2433");
  ctx.fillStyle = cell; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.stroke();
  ctx.fillStyle = "#e3b65e"; const capW = bw * 0.28;
  ctx.fillRect(plusLeft ? -bw / 2 : bw / 2 - capW, by - bh / 2, capW, bh);
  ctx.fillStyle = "#c9d1df"; ctx.fillRect(plusLeft ? -bw / 2 - 3 : bw / 2, by - bh * 0.22, 3, bh * 0.44);
  // espiras de trás (atrás do núcleo)
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1.6, pitch * 0.42); ctx.strokeStyle = copperDark;
  for (let i = 0; i < nVis; i++) {
    const x = -hl + (i + 0.5) * pitch;
    ctx.beginPath(); ctx.moveTo(x - slant, -hw); ctx.lineTo(x + slant, hw); ctx.stroke();
  }
  // núcleo de ferro ou carretel vazio
  if (e.core) {
    roundRect(-hl - 0.006 * s, -hw * 0.78, 2 * hl + 0.012 * s, hw * 1.56, 3);
    const g = ctx.createLinearGradient(0, -hw, 0, hw);
    g.addColorStop(0, "#b7bfcc"); g.addColorStop(0.5, "#7c8596"); g.addColorStop(1, "#4b5260");
    ctx.fillStyle = g; ctx.fill();
  } else {
    roundRect(-hl, -hw * 0.78, 2 * hl, hw * 1.56, 3);
    ctx.fillStyle = "rgba(200,170,120,.16)"; ctx.fill();
    ctx.strokeStyle = "rgba(200,170,120,.35)"; ctx.lineWidth = 1; ctx.stroke();
  }
  // espiras da frente
  ctx.lineWidth = Math.max(2, pitch * 0.48);
  for (let i = 0; i < nVis; i++) {
    const x = -hl + (i + 0.5) * pitch;
    const grad = ctx.createLinearGradient(x, -hw, x, hw);
    grad.addColorStop(0, "#f0b070"); grad.addColorStop(0.5, copper); grad.addColorStop(1, "#8f5626");
    ctx.strokeStyle = grad;
    ctx.beginPath(); ctx.moveTo(x + slant, -hw - 1); ctx.lineTo(x - slant, hw + 1); ctx.stroke();
  }
  // corrente convencional: na frente da bobina desce (local +y) quando K > 0
  if (Math.abs(I) > 1e-6) {
    const dir = Math.sign(K);
    ctx.fillStyle = "#ffd36b";
    const speed = state.settings.reduceMotion ? 0 : 0.35 * Math.sqrt(Math.abs(I));
    const phase = (state.time * speed) % 1;
    const r = clamp(pitch * 0.18, 1.6, 3.2);
    for (let i = 0; i < nVis; i++) {
      const x = -hl + (i + 0.5) * pitch;
      for (let d = 0; d < 2; d++) {
        const u = ((d * 0.5 + phase * dir) % 1 + 1) % 1;
        const yy = -hw + u * 2 * hw;
        const xx = x + slant - u * 2 * slant;
        ctx.beginPath(); ctx.arc(xx, yy, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    // pontos ao longo dos fios (da pilha para a bobina pelo +)
    const wires = plusLeft ? [wirePath.slice().reverse(), wirePath2] : [wirePath2.slice().reverse(), wirePath];
    const flowSpeed = speed * 0.6;
    wires.forEach((path) => {
      const len = path.slice(1).reduce((acc, p, i) => acc + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
      const n = Math.max(2, Math.round(len / 18));
      for (let k = 0; k < n; k++) {
        const u = ((k / n + state.time * flowSpeed) % 1 + 1) % 1;
        let dist = u * len;
        for (let i = 1; i < path.length; i++) {
          const segL = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
          if (dist <= segL) { const f = dist / segL; ctx.beginPath(); ctx.arc(path[i - 1][0] + f * (path[i][0] - path[i - 1][0]), path[i - 1][1] + f * (path[i][1] - path[i - 1][1]), 2, 0, Math.PI * 2); ctx.fill(); break; }
          dist -= segL;
        }
      }
    });
  }
  if (isSel) {
    roundRect(-hl - 0.008 * s, -hw - 5, 2 * hl + 0.016 * s, 2 * hw + 10, 6);
    ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.strokeStyle = "#f0cd85"; ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
  // rótulos (sempre na horizontal)
  const bp = localToScreen(e, 0, by + bh / 2 + 12);
  ctx.font = `600 12px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#ffe2a6";
  ctx.fillText(`I = ${fmt(I, 1, 1)} A`, bp.x, bp.y);
  const pl = localToScreen(e, (plusLeft ? -bw / 2 - 11 : bw / 2 + 11), by);
  ctx.fillStyle = "#e3b65e"; ctx.font = `700 13px "DM Sans", system-ui, sans-serif`; ctx.fillText("+", pl.x, pl.y);
  const mi = localToScreen(e, (plusLeft ? bw / 2 + 11 : -bw / 2 - 11), by);
  ctx.fillStyle = "#c9d1df"; ctx.fillText("−", mi.x, mi.y);
  if (K) {
    const t = clamp(0.35 + 0.65 * intensity(Math.abs(sourceCenterField(e))), 0.35, 1);
    const nx = Math.sign(K) * (hl + 0.016 * s + 10), size = clamp(hw * 0.9, 12, 22);
    badge(e, nx, "N", "#d9474a", t, size);
    badge(e, -nx, "S", "#3b6fd6", t, size);
  }
}
function badge(o, lx, letter, color, alpha, size) {
  const p = localToScreen(o, lx, 0);
  ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.arc(p.x, p.y, size * 0.72, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.stroke();
  ctx.font = `700 ${Math.round(size * 0.85)}px "DM Sans", system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff"; ctx.fillText(letter, p.x, p.y + 0.5);
  ctx.globalAlpha = 1;
}

function drawForce(m) {
  const f = forces.get(m.id); if (!f) return;
  const F = Math.hypot(f.fx, f.fy); if (F < 1e-4) return;
  const ux = f.fx / F, uy = -f.fy / F;
  // a seta sai da borda do ímã, para não cobrir o corpo nem o rótulo
  const c = Math.cos(m.angle), sn = Math.sin(m.angle);
  const edge = Math.abs(ux * c - uy * sn) * m.length / 2 * cam.scale + Math.abs(ux * sn + uy * c) * m.radius * cam.scale;
  const len = edge + clamp(46 * Math.log10(1 + F / 0.02), 16, 150);
  const sx = toScreenX(m.x), sy = toScreenY(m.y);
  const ex = sx + ux * len, ey = sy + uy * len;
  ctx.strokeStyle = "#7be0a6"; ctx.fillStyle = "#7be0a6"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(sx + ux * edge, sy + uy * edge); ctx.lineTo(ex - ux * 8, ey - uy * 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - ux * 13 - uy * 7, ey - uy * 13 + ux * 7); ctx.lineTo(ex - ux * 13 + uy * 7, ey - uy * 13 - ux * 7); ctx.closePath(); ctx.fill();
  ctx.font = `600 12px "JetBrains Mono", ui-monospace, monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const text = `F = ${formatForce(F)}`;
  const tw = ctx.measureText(text).width + 10;
  const lx = ex + ux * (tw / 2 + 6), ly = ey + uy * 16;
  ctx.fillStyle = "rgba(8,14,26,.82)"; roundRect(lx - tw / 2, ly - 10, tw, 20, 5); ctx.fill();
  ctx.fillStyle = "#a9f0c6"; ctx.fillText(text, lx, ly);
}

function drawCompass(c) {
  const r = Math.max(c.radius * cam.scale, 15);
  const sx = toScreenX(c.x), sy = toScreenY(c.y);
  const isSel = c.id === state.selectedId;
  ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fillStyle = "#18233a"; ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = isSel ? 2.5 : 2; ctx.strokeStyle = isSel ? "#f0cd85" : "#c9d1df"; ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * r * 0.78, sy + Math.sin(a) * r * 0.78); ctx.lineTo(sx + Math.cos(a) * r * 0.9, sy + Math.sin(a) * r * 0.9); ctx.stroke(); }
  const a = c.needle, ux = Math.cos(a), uy = -Math.sin(a), px = -uy, py = ux;
  const L = r * 0.78, wd = r * 0.2;
  ctx.beginPath(); ctx.moveTo(sx + ux * L, sy + uy * L); ctx.lineTo(sx + px * wd, sy + py * wd); ctx.lineTo(sx - px * wd, sy - py * wd); ctx.closePath(); ctx.fillStyle = "#e0504f"; ctx.fill();
  ctx.beginPath(); ctx.moveTo(sx - ux * L, sy - uy * L); ctx.lineTo(sx + px * wd, sy + py * wd); ctx.lineTo(sx - px * wd, sy - py * wd); ctx.closePath(); ctx.fillStyle = "#e9edf5"; ctx.fill();
  ctx.beginPath(); ctx.arc(sx, sy, r * 0.1, 0, Math.PI * 2); ctx.fillStyle = "#2a3550"; ctx.fill();
}

function probeGeometry(p) {
  const sx = toScreenX(p.x), sy = toScreenY(p.y);
  return { sx, sy, bodyX: sx + 14, bodyY: sy + 14, bodyW: 30, bodyH: 22 };
}
function drawProbe(p) {
  const g = probeGeometry(p);
  const isSel = p.id === state.selectedId;
  ctx.strokeStyle = "#c9d1df"; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(g.sx + 5, g.sy + 5); ctx.lineTo(g.bodyX + 4, g.bodyY + 4); ctx.stroke();
  roundRect(g.bodyX, g.bodyY, g.bodyW, g.bodyH, 5);
  ctx.fillStyle = "#2b2210"; ctx.fill(); ctx.lineWidth = isSel ? 2.5 : 1.5; ctx.strokeStyle = isSel ? "#f0cd85" : "#e3b65e"; ctx.stroke();
  ctx.font = `700 12px "JetBrains Mono", ui-monospace, monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#ffe2a6";
  ctx.fillText("B", g.bodyX + g.bodyW / 2, g.bodyY + g.bodyH / 2 + 0.5);
  ctx.beginPath(); ctx.arc(g.sx, g.sy, 7, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = "#ffe2a6"; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(g.sx - 11, g.sy); ctx.lineTo(g.sx - 4, g.sy); ctx.moveTo(g.sx + 4, g.sy); ctx.lineTo(g.sx + 11, g.sy); ctx.moveTo(g.sx, g.sy - 11); ctx.lineTo(g.sx, g.sy - 4); ctx.moveTo(g.sx, g.sy + 4); ctx.lineTo(g.sx, g.sy + 11); ctx.lineWidth = 1.5; ctx.stroke();
  const B = fieldAt(p.x, p.y);
  if (B.magnitude > 1e-9) {
    const ux = B.x / B.magnitude, uy = -B.y / B.magnitude, len = 16 + 26 * intensity(B.magnitude);
    ctx.strokeStyle = "#ffe2a6"; ctx.fillStyle = "#ffe2a6"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(g.sx, g.sy); ctx.lineTo(g.sx + ux * (len - 6), g.sy + uy * (len - 6)); ctx.stroke();
    const ex = g.sx + ux * len, ey = g.sy + uy * len;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - ux * 9 - uy * 5, ey - uy * 9 + ux * 5); ctx.lineTo(ex - ux * 9 + uy * 5, ey - uy * 9 - ux * 5); ctx.closePath(); ctx.fill();
  }
}

function handlePos(s) {
  const north = s.kind === "magnet" ? (s.polarity >= 0 ? 1 : -1) : 1;
  const extra = s.kind === "electromagnet" ? 0.016 * cam.scale + 34 : 26;
  return localToScreen(s, north * (s.length / 2 * cam.scale + extra), s.kind === "electromagnet" ? -(s.radius * cam.scale + 16) : 0);
}
function drawRotateHandle(s) {
  const h = handlePos(s), c = { x: toScreenX(s.x), y: toScreenY(s.y) };
  ctx.strokeStyle = "rgba(240,205,133,.6)"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(h.x, h.y); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(h.x, h.y, 11, 0, Math.PI * 2); ctx.fillStyle = "#f0cd85"; ctx.fill();
  ctx.strokeStyle = "#2b2210"; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(h.x, h.y, 5.5, -Math.PI * 0.9, Math.PI * 0.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(h.x + 5.5 * Math.cos(Math.PI * 0.4) + 3, h.y + 5.5 * Math.sin(Math.PI * 0.4) - 1); ctx.lineTo(h.x + 5.5 * Math.cos(Math.PI * 0.4), h.y + 5.5 * Math.sin(Math.PI * 0.4)); ctx.lineTo(h.x + 5.5 * Math.cos(Math.PI * 0.4) - 1, h.y + 5.5 * Math.sin(Math.PI * 0.4) - 3.5); ctx.stroke();
}

function drawScaleBar() {
  const zr = zoomBox.getBoundingClientRect(), sr = stage.getBoundingClientRect();
  const targetPx = 110;
  const nice = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5];
  const meters = nice.find((m) => m * cam.scale >= targetPx * 0.6) || 0.5;
  const px = meters * cam.scale;
  const right = zr.left - sr.left - 16, y = isCompact() ? zr.top - sr.top + 22 : zr.bottom - sr.top - 10;
  const x0 = right - px;
  ctx.strokeStyle = "rgba(238,241,248,.75)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0, y - 5); ctx.lineTo(x0, y); ctx.lineTo(right, y); ctx.lineTo(right, y - 5); ctx.stroke();
  ctx.font = `500 11px "JetBrains Mono", ui-monospace, monospace`; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillStyle = "rgba(238,241,248,.8)";
  ctx.fillText(meters >= 0.1 ? `${fmt(meters * 100, 0)} cm` : `${fmt(meters * 100, 0)} cm`, (x0 + right) / 2, y - 6);
}

function updateReadout() {
  const p = state.objects.find((o) => o.kind === "probe");
  if (!p) { readout.hidden = true; return; }
  const B = fieldAt(p.x, p.y);
  const g = probeGeometry(p);
  readout.hidden = false;
  readout.innerHTML = `<strong>${formatField(B.magnitude)}</strong><span>Bx</span> ${formatField(B.x)}<br><span>By</span> ${formatField(B.y)}<br><span>θ</span> ${B.magnitude > 1e-9 ? `${fmt(deg(Math.atan2(B.y, B.x)), 0)}°` : "—"}`;
  if (isCompact()) return; // no celular a leitura fica fixa no canto (CSS)
  const rw = readout.offsetWidth, rh = readout.offsetHeight;
  const maxRight = freeArea().right - 8;
  // tenta à direita, à esquerda, abaixo e acima do medidor; fica com a posição que não cobre ímãs nem bobinas
  const candidates = [
    [g.bodyX + g.bodyW + 8, g.bodyY - 4], [g.sx - rw - 18, g.sy - rh / 2],
    [g.sx - rw / 2, g.bodyY + g.bodyH + 10], [g.sx - rw / 2, g.sy - rh - 18]
  ];
  const boxes = sources().map((s) => {
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const bx = sourceBox(s); return localToScreen(s, a * bx.hx * cam.scale, b * (bx.hy * cam.scale + (s.kind === "electromagnet" ? 0.05 * cam.scale : 0))); });
    return { x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)) };
  });
  let best = null;
  for (const [l, t] of candidates) {
    const left = clamp(l, 8, maxRight - rw), top = clamp(t, 8, H - rh - 8);
    let cost = 0;
    for (const b of boxes) cost += Math.max(0, Math.min(left + rw, b.x1) - Math.max(left, b.x0)) * Math.max(0, Math.min(top + rh, b.y1) - Math.max(top, b.y0));
    if (!best || cost < best.cost) best = { left, top, cost };
    if (cost === 0) break;
  }
  readout.style.left = "0"; readout.style.top = "0";
  readout.style.transform = `translate(${Math.round(best.left)}px, ${Math.round(best.top)}px)`;
}

/* ——————————————————— interação ——————————————————— */
function hitTest(sx, sy) {
  const w = toWorld(sx, sy);
  const tol = 8 / cam.scale;
  const objs = [...state.objects].reverse();
  for (const o of objs) if (o.kind === "probe") { const g = probeGeometry(o); if (Math.hypot(sx - g.sx, sy - g.sy) < 14 || (sx >= g.bodyX - 4 && sx <= g.bodyX + g.bodyW + 4 && sy >= g.bodyY - 4 && sy <= g.bodyY + g.bodyH + 4)) return o; }
  for (const o of objs) if (o.kind === "compass" && Math.hypot(sx - toScreenX(o.x), sy - toScreenY(o.y)) <= Math.max(o.radius * cam.scale, 15) + 4) return o;
  for (const o of objs) if (o.kind === "magnet" && pointInSource(w, o, tol)) return o;
  for (const o of objs) if (o.kind === "electromagnet") {
    if (pointInSource(w, o, tol)) return o;
    const c = Math.cos(o.angle), s = Math.sin(o.angle), dx = w.x - o.x, dy = w.y - o.y;
    const lx = dx * c + dy * s, ly = -dx * s + dy * c;
    if (Math.abs(lx) < 0.035 + tol && ly < -o.radius && ly > -(o.radius + 0.05 + tol)) return o; // pilha e fios
  }
  return null;
}

const pointers = new Map();
let gesture = null;
function stagePoint(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

canvas.addEventListener("pointerdown", (e) => {
  canvas.focus({ preventScroll: true });
  if (isCompact() && !hint.hidden) hint.hidden = true; // no celular a instrução sai ao primeiro toque na bancada
  const p = stagePoint(e);
  pointers.set(e.pointerId, p);
  canvas.setPointerCapture(e.pointerId);
  closeSettings();
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    endDrag();
    gesture = { type: "pinch", d0: Math.hypot(a.x - b.x, a.y - b.y), scale0: cam.scale, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, world: toWorld((a.x + b.x) / 2, (a.y + b.y) / 2) };
    return;
  }
  if (pointers.size > 2) return;
  const sel = selected();
  if (sel && isSource(sel)) {
    const h = handlePos(sel);
    if (Math.hypot(p.x - h.x, p.y - h.y) < (e.pointerType === "touch" ? 22 : 15)) {
      gesture = { type: "rotate", id: sel.id, start: p };
      draggingId = sel.id;
      canvas.classList.add("is-rotate");
      return;
    }
  }
  const hit = hitTest(p.x, p.y);
  if (hit) {
    select(hit.id);
    const w = toWorld(p.x, p.y);
    gesture = { type: "drag", id: hit.id, dx: hit.x - w.x, dy: hit.y - w.y, start: p, moved: false };
    draggingId = hit.id;
    if (hit.kind === "magnet") { hit.vx = hit.vy = hit.w = 0; }
    canvas.classList.add("is-grabbing");
  } else {
    gesture = { type: "pan", start: p, cam0: { ...cam }, moved: false };
    canvas.classList.add("is-grabbing");
  }
});

canvas.addEventListener("pointermove", (e) => {
  const p = stagePoint(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
  if (!gesture) { hoverCursor(p); return; }
  if (gesture.type === "pinch" && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    cam.scale = clamp(gesture.scale0 * d / Math.max(gesture.d0, 1), 350, 9000);
    cam.x = gesture.world.x - (mid.x - W / 2) / cam.scale;
    cam.y = gesture.world.y + (mid.y - H / 2) / cam.scale;
    dirty.lines = dirty.map = dirty.needles = true; needsDraw = true;
    return;
  }
  if (gesture.type === "pan") {
    const dx = p.x - gesture.start.x, dy = p.y - gesture.start.y;
    if (Math.hypot(dx, dy) > 3) gesture.moved = true;
    cam.x = gesture.cam0.x - dx / cam.scale; cam.y = gesture.cam0.y + dy / cam.scale;
    dirty.lines = dirty.map = dirty.needles = true; needsDraw = true;
    return;
  }
  const o = byId(gesture.id); if (!o) return;
  if (gesture.type === "drag") {
    if (Math.hypot(p.x - gesture.start.x, p.y - gesture.start.y) > 2) gesture.moved = true;
    const w = toWorld(p.x, p.y);
    o.x = clamp(w.x + gesture.dx, -WORLD_LIMIT, WORLD_LIMIT); o.y = clamp(w.y + gesture.dy, -WORLD_LIMIT, WORLD_LIMIT);
    if (isSource(o)) { pushOut(o, sources()); changed(); syncPanelValues(); }
    else { if (!state.playing || state.settings.reduceMotion) snapCompasses(); needsDraw = true; syncPanelValues(); }
  } else if (gesture.type === "rotate") {
    const c = { x: toScreenX(o.x), y: toScreenY(o.y) };
    let ang = Math.atan2(-(p.y - c.y), p.x - c.x);
    if (o.kind === "magnet" && o.polarity < 0) ang += Math.PI;
    if (o.kind === "electromagnet") { const h0 = Math.atan2(o.radius * cam.scale + 16, o.length / 2 * cam.scale + 0.016 * cam.scale + 34); ang -= h0; }
    if (e.shiftKey) ang = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
    else { const snap = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2); if (Math.abs(ang - snap) < 0.05) ang = snap; }
    const old = o.angle;
    o.angle = ang;
    if (isSource(o)) { pushOut(o, sources()); if (sources().some((s) => s !== o && boxOverlap(boxOf(o), boxOf(s)))) o.angle = old; }
    if (o.kind === "magnet") o.w = 0;
    changed(); syncPanelValues();
  }
});

function finishPointer(e) {
  pointers.delete(e.pointerId);
  if (gesture?.type === "pinch") { if (pointers.size < 2) gesture = null; return; }
  if (gesture?.type === "pan" && !gesture.moved) select(null);
  if (gesture && (gesture.type === "drag" || gesture.type === "rotate")) scheduleSummary();
  endDrag();
}
function endDrag() {
  gesture = null; draggingId = null;
  canvas.classList.remove("is-grabbing", "is-rotate");
  if (!state.playing) snapCompasses();
  needsDraw = true;
}
canvas.addEventListener("pointerup", finishPointer);
canvas.addEventListener("pointercancel", finishPointer);
canvas.addEventListener("lostpointercapture", (e) => { if (pointers.has(e.pointerId)) finishPointer(e); });

function hoverCursor(p) {
  const sel = selected();
  if (sel && isSource(sel)) { const h = handlePos(sel); if (Math.hypot(p.x - h.x, p.y - h.y) < 15) { canvas.className = "is-rotate"; return; } }
  canvas.className = hitTest(p.x, p.y) ? "is-grab" : "";
}

canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  const p = stagePoint(e);
  zoomAt(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)), p.x, p.y);
}, { passive: false });

canvas.addEventListener("keydown", (e) => {
  const o = selected();
  const step = e.shiftKey ? 0.001 : 0.01;
  const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
  if (move && o) {
    e.preventDefault();
    o.x = clamp(o.x + move[0], -WORLD_LIMIT, WORLD_LIMIT); o.y = clamp(o.y + move[1], -WORLD_LIMIT, WORLD_LIMIT);
    if (isSource(o)) { pushOut(o, sources()); changed(); } else { snapCompasses(); needsDraw = true; }
    syncPanelValues(); scheduleSummary();
    return;
  }
  const key = e.key.toLowerCase();
  if ((key === "q" || key === "e") && o && isSource(o)) {
    e.preventDefault();
    o.angle += (key === "q" ? 1 : -1) * (e.shiftKey ? Math.PI / 180 : Math.PI / 12);
    pushOut(o, sources()); changed(); syncPanelValues(); scheduleSummary();
  } else if (key === "f" && o) { e.preventDefault(); flip(o); }
  else if ((e.key === "Delete" || e.key === "Backspace") && o) { e.preventDefault(); remove(o); }
  else if (key === "n") {
    e.preventDefault();
    if (!state.objects.length) return;
    const i = state.objects.findIndex((x) => x.id === state.selectedId);
    select(state.objects[(i + 1) % state.objects.length].id);
    announce(`${label(selected())} selecionado.`);
  } else if (e.key === " ") { e.preventDefault(); setPlaying(!state.playing); }
  else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomAt(1.2); }
  else if (e.key === "-") { e.preventDefault(); zoomAt(1 / 1.2); }
  else if (e.key === "Escape") { select(null); }
});

/* ——————————————————— ações ——————————————————— */
function select(id) {
  if (state.selectedId === id) return;
  state.selectedId = id;
  renderPanel(); needsDraw = true;
}
function flip(o) {
  if (o.kind === "magnet") { o.polarity = o.polarity >= 0 ? -1 : 1; o.w = 0; }
  else if (o.kind === "electromagnet") o.current = -o.current;
  else return;
  if (!state.playing) snapCompasses();
  changed(); renderPanel(); scheduleSummary();
}
function remove(o) {
  state.objects = state.objects.filter((x) => x !== o);
  if (state.selectedId === o.id) state.selectedId = null;
  changed({ structure: true });
  announce(`${NAMES[o.kind]} removido.`);
  canvas.focus({ preventScroll: true });
}
function add(kind) {
  if (state.objects.filter((o) => o.kind === kind).length >= LIMITS[kind]) return;
  const area = freeArea();
  const center = toWorld((area.left + area.right) / 2, H / 2 - 30);
  const o = make(kind, { x: center.x, y: center.y });
  // procura um lugar livre em espiral
  const r0 = isSource(o) ? 0.03 : 0.02;
  outer: for (let ring = 0; ring < 14; ring++) {
    const steps = Math.max(1, ring * 6);
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2;
      o.x = center.x + Math.cos(a) * ring * r0 * 1.6; o.y = center.y + Math.sin(a) * ring * r0 * 1.2;
      const clash = state.objects.some((x) => isSource(o) && isSource(x) ? boxOverlap(boxOf(o), { ...boxOf(x), hx: boxOf(x).hx + 0.015, hy: boxOf(x).hy + 0.015 }) : Math.hypot(x.x - o.x, x.y - o.y) < (isSource(x) ? x.length / 2 + 0.03 : 0.045));
      if (!clash) break outer;
    }
  }
  state.objects.push(o);
  state.selectedId = o.id;
  if (!state.playing || o.kind === "compass") snapCompasses();
  changed({ structure: true });
  announce(`${label(o)} adicionado à bancada.`);
}

function setPlaying(on) {
  state.playing = on;
  playBtn.setAttribute("aria-pressed", String(on));
  const text = on ? "Pausar" : "Iniciar";
  playBtn.title = text; $("#sim-play-label").textContent = text;
  if (!on) { for (const o of state.objects) if (o.kind === "magnet") { o.vx = o.vy = o.w = 0; } }
  lastFrame = performance.now();
  needsDraw = true;
}

/* ——————————————————— painel ——————————————————— */
function rangeRow(key, labelText, min, max, step, value, out, note = "") {
  return `<label class="sim-range">${labelText} <output data-o="${key}">${out}</output><input type="range" data-p="${key}" min="${min}" max="${max}" step="${step}" value="${value}">${note ? `<small data-o="${key}-note">${note}</small>` : ""}</label>`;
}
function materialNote(br) {
  if (br < 0.3) return "Ímã fraco (borracha magnética ≈ 0,2 T)";
  if (br < 0.6) return "Típico de ferrite, o ímã escolar (≈ 0,4 T)";
  if (br < 1.0) return "Entre ferrite e neodímio (ex.: alnico ≈ 0,8 T)";
  return "Típico de neodímio, NdFeB (≈ 1,2 T)";
}
function renderPanel() {
  const o = selected();
  $("#sim-selected-title").textContent = o ? label(o) : "Objeto selecionado";
  if (!o) {
    const options = state.objects.map((x) => `<option value="${x.id}">${label(x)}</option>`).join("");
    panelBody.innerHTML = `<p>Toque em um objeto da bancada para ajustá-lo, ou adicione um pela caixa <b>Adicionar</b>.</p>${state.objects.length ? `<label class="sim-range">Selecionar pelo teclado<select data-select class="sim-select"><option value="">Escolha um objeto</option>${options}</select></label>` : ""}`;
    return;
  }
  const angleDeg = Math.round(deg(o.angle));
  if (o.kind === "magnet") {
    panelBody.innerHTML = `
      ${rangeRow("remanence", "Intensidade (Br)", 0.1, 1.3, 0.05, o.remanence, `${fmt(o.remanence, 2, 2)} T`, materialNote(o.remanence))}
      ${rangeRow("angle", "Orientação do norte", -180, 180, 1, angleDeg, `${angleDeg}°`)}
      <div class="sim-btn-row"><button type="button" class="sim-btn" data-act="flip">⇄ Inverter polos</button><button type="button" class="sim-btn is-danger" data-act="remove">Remover</button></div>
      <label class="sim-switch"><input type="checkbox" data-p="pinned" ${o.pinned ? "checked" : ""}><span>Fixar na bancada</span></label>
      <dl class="sim-readouts"><div><dt>Força magnética</dt><dd data-o="force">—</dd></div><div><dt>B no centro</dt><dd data-o="bc">—</dd></div></dl>
      <p class="sim-note">Solto, o ímã se move com ▶ quando a força vence o atrito.</p>`;
  } else if (o.kind === "electromagnet") {
    panelBody.innerHTML = `
      ${rangeRow("current", "Corrente", -5, 5, 0.1, o.current, `${fmt(o.current, 1, 1)} A`)}
      <div class="sim-btn-row"><button type="button" class="sim-btn" data-act="flip">⇄ Inverter corrente</button><button type="button" class="sim-btn is-danger" data-act="remove">Remover</button></div>
      ${rangeRow("turns", "Número de espiras", 50, 600, 10, o.turns, `${o.turns}`)}
      <label class="sim-switch"><input type="checkbox" data-p="core" ${o.core ? "checked" : ""}><span>Núcleo de ferro</span></label>
      ${rangeRow("angle", "Orientação", -180, 180, 1, angleDeg, `${angleDeg}°`)}
      <dl class="sim-readouts"><div><dt>B no centro</dt><dd data-o="bc">—</dd></div><div><dt>N·I/L</dt><dd data-o="ni">—</dd></div></dl>
      <p class="sim-note" data-o="poles"></p>`;
  } else if (o.kind === "compass") {
    panelBody.innerHTML = `<p>A ponta vermelha (norte da agulha) aponta no sentido do campo magnético resultante no centro da bússola.</p>
      <dl class="sim-readouts"><div><dt>|B| aqui</dt><dd data-o="cb">—</dd></div><div><dt>Direção de B</dt><dd data-o="cdir">—</dd></div></dl>
      <div class="sim-btn-row"><button type="button" class="sim-btn is-danger" data-act="remove">Remover</button></div>`;
  } else {
    panelBody.innerHTML = `<p>O medidor calcula o vetor B no ponto da mira, somando o campo de todas as fontes.</p>
      <dl class="sim-readouts"><div><dt>|B|</dt><dd data-o="pb">—</dd></div><div><dt>Ângulo</dt><dd data-o="pang">—</dd></div><div><dt>Bx</dt><dd data-o="pbx">—</dd></div><div><dt>By</dt><dd data-o="pby">—</dd></div></dl>
      <div class="sim-btn-row"><button type="button" class="sim-btn is-danger" data-act="remove">Remover</button></div>`;
  }
  syncPanelValues();
}
function setOut(key, text) { const el = panelBody.querySelector(`[data-o="${key}"]`); if (el && el.textContent !== text) el.textContent = text; }
function syncPanelValues() {
  const o = selected(); if (!o) return;
  const angleInput = panelBody.querySelector('[data-p="angle"]');
  const angleDeg = Math.round(deg(o.angle));
  if (angleInput && document.activeElement !== angleInput) angleInput.value = angleDeg;
  setOut("angle", `${angleDeg}°`);
  if (o.kind === "magnet") {
    if (dirty.forces) { computeForces(); dirty.forces = false; }
    const f = forces.get(o.id);
    setOut("force", f ? formatForce(Math.hypot(f.fx, f.fy)) : "—");
    setOut("bc", formatField(sourceCenterField(o)));
  } else if (o.kind === "electromagnet") {
    setOut("bc", formatField(Math.abs(sourceCenterField(o))));
    setOut("ni", `${fmt(Math.abs(o.turns * o.current / o.length), 0)} A/m`);
    setOut("poles", Math.abs(o.current) < 1e-6 ? "Sem corrente: a bobina não tem polos." : `Regra da mão direita: com a corrente ${o.current > 0 ? "descendo" : "subindo"} pela frente das espiras, o norte fica no lado marcado N.`);
  } else if (o.kind === "compass") {
    const B = fieldAt(o.x, o.y);
    setOut("cb", formatField(B.magnitude)); setOut("cdir", B.magnitude > 1e-9 ? `${fmt(deg(Math.atan2(B.y, B.x)), 0)}°` : "indefinida");
  } else if (o.kind === "probe") {
    const B = fieldAt(o.x, o.y);
    setOut("pb", formatField(B.magnitude)); setOut("pbx", formatField(B.x)); setOut("pby", formatField(B.y));
    setOut("pang", B.magnitude > 1e-9 ? `${fmt(deg(Math.atan2(B.y, B.x)), 0)}°` : "—");
  }
}
panelBody.addEventListener("input", (e) => {
  const o = selected(); const key = e.target.dataset.p; if (!o || !key) return;
  const v = e.target.type === "checkbox" ? e.target.checked : Number(e.target.value);
  if (key === "angle") { o.angle = v * Math.PI / 180; if (isSource(o)) pushOut(o, sources()); }
  else if (key === "remanence") { o.remanence = v; setOut("remanence", `${fmt(v, 2, 2)} T`); setOut("remanence-note", materialNote(v)); }
  else if (key === "current") { o.current = Math.round(v * 10) / 10; setOut("current", `${fmt(o.current, 1, 1)} A`); }
  else if (key === "turns") { o.turns = v; setOut("turns", `${v}`); }
  else o[key] = v;
  if (o.kind === "magnet") o.w = 0;
  if (!state.playing) snapCompasses();
  changed(); syncPanelValues();
});
panelBody.addEventListener("change", (e) => {
  if (e.target.matches("[data-select]") && e.target.value) { select(Number(e.target.value)); canvas.focus({ preventScroll: true }); }
  scheduleSummary();
});
panelBody.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act; const o = selected(); if (!act || !o) return;
  if (act === "flip") flip(o);
  if (act === "remove") remove(o);
});

function syncViewInputs() {
  $$("[data-view]").forEach((input) => { input.checked = Boolean(state.view[input.dataset.view]); });
  $('[data-view="arrows"]').disabled = !state.view.lines;
}
$$("[data-view]").forEach((input) => input.addEventListener("change", () => {
  state.view[input.dataset.view] = input.checked;
  syncViewInputs();
  dirty.lines = dirty.map = dirty.needles = true; needsDraw = true; persist();
}));
$$("[data-setting]").forEach((input) => {
  const key = input.dataset.setting;
  if (input.type === "checkbox") input.checked = Boolean(state.settings[key]); else input.value = state.settings[key];
  const show = () => { const out = $(`[data-out="${key}"]`); if (out) out.textContent = key === "density" ? `${fmt(state.settings.density, 2)}×` : fmt(state.settings.friction, 2, 2); };
  show();
  input.addEventListener("input", () => {
    state.settings[key] = input.type === "checkbox" ? input.checked : Number(input.value);
    show();
    if (key === "earth") { fieldVersion++; if (!state.playing) snapCompasses(); }
    dirty.lines = dirty.map = dirty.needles = dirty.forces = true; needsDraw = true; persist(); syncPanelValues();
  });
});

function updateToolbox() {
  $$("[data-add]").forEach((btn) => {
    const kind = btn.dataset.add;
    const full = state.objects.filter((o) => o.kind === kind).length >= LIMITS[kind];
    btn.disabled = full;
    btn.title = full ? `Limite de ${LIMITS[kind]} ${kind === "probe" ? "medidor" : "objetos deste tipo"} na bancada` : btn.getAttribute("data-title") || btn.title;
  });
}
$$("[data-add]").forEach((btn) => { btn.setAttribute("data-title", btn.title); btn.addEventListener("click", () => add(btn.dataset.add)); });

/* ——————————————————— barra e botões ——————————————————— */
$$(".sim-scenes [role=tab]").forEach((tab, i, all) => {
  tab.addEventListener("click", () => loadScene(tab.dataset.scene));
  tab.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return;
    e.preventDefault(); const next = all[(i + d + all.length) % all.length]; next.focus(); loadScene(next.dataset.scene);
  });
});
playBtn.addEventListener("click", () => setPlaying(!state.playing));
$("#sim-reset").addEventListener("click", () => { loadScene(state.scene); announce("Experimento reiniciado."); });
$("#sim-step").addEventListener("click", () => { if (state.playing) setPlaying(false); stepPhysics(1 / 30); needsDraw = true; });
$("#sim-zoom-in").addEventListener("click", () => zoomAt(1.25));
$("#sim-zoom-out").addEventListener("click", () => zoomAt(0.8));
$("#sim-zoom-fit").addEventListener("click", fitAll);
$("#sim-hint-close").addEventListener("click", () => { hint.hidden = true; });

const helpDialog = $("#sim-help");
$("#sim-help-open").addEventListener("click", () => { if (typeof helpDialog.showModal === "function") helpDialog.showModal(); else helpDialog.setAttribute("open", ""); });
$("#sim-help-close").addEventListener("click", () => helpDialog.close?.() ?? helpDialog.removeAttribute("open"));
helpDialog.addEventListener("click", (e) => { if (e.target === helpDialog) helpDialog.close(); });

const settingsBtn = $("#sim-settings-open");
function closeSettings() { settingsBox.hidden = true; settingsBtn.setAttribute("aria-expanded", "false"); }
settingsBtn.addEventListener("click", () => {
  const open = settingsBox.hidden;
  settingsBox.hidden = !open; settingsBtn.setAttribute("aria-expanded", String(open));
  if (open) settingsBox.querySelector("input")?.focus();
});
$("#sim-settings-close").addEventListener("click", () => { closeSettings(); settingsBtn.focus(); });
settingsBox.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeSettings(); settingsBtn.focus(); } });

const panelToggle = $("#sim-panel-toggle");
function setPanel(open) {
  stage.classList.toggle("panel-open", open);
  panelToggle.setAttribute("aria-expanded", String(open));
  panelToggle.querySelector("span").textContent = open && isCompact() ? "Fechar" : "Controles";
  needsDraw = true;
}
panelToggle.addEventListener("click", () => setPanel(!stage.classList.contains("panel-open")));

const fsBtn = $("#sim-fullscreen");
function isFull() { return document.fullscreenElement === shell || shell.classList.contains("is-pseudo-fullscreen"); }
fsBtn.addEventListener("click", async () => {
  if (isFull()) {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    shell.classList.remove("is-pseudo-fullscreen");
  } else if (shell.requestFullscreen) {
    await shell.requestFullscreen().catch(() => shell.classList.add("is-pseudo-fullscreen"));
  } else shell.classList.add("is-pseudo-fullscreen");
  fsChanged();
});
function fsChanged() { const on = isFull(); fsBtn.setAttribute("aria-pressed", String(on)); fsBtn.title = on ? "Sair da tela cheia" : "Tela cheia"; requestAnimationFrame(() => { resize(); }); }
document.addEventListener("fullscreenchange", fsChanged);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && shell.classList.contains("is-pseudo-fullscreen")) { shell.classList.remove("is-pseudo-fullscreen"); fsChanged(); } });

/* ——————————————————— acessibilidade: resumo da cena ——————————————————— */
const summary = $("#sim-scene-summary");
let summaryTimer = 0;
function announce(text) { summary.textContent = text; }
function scheduleSummary() {
  clearTimeout(summaryTimer);
  summaryTimer = setTimeout(() => {
    const counts = ["magnet", "electromagnet", "compass", "probe"].map((k) => [k, state.objects.filter((o) => o.kind === k).length]).filter(([, n]) => n);
    const names = { magnet: ["ímã", "ímãs"], electromagnet: ["eletroímã", "eletroímãs"], compass: ["bússola", "bússolas"], probe: ["medidor", "medidores"] };
    let text = counts.length ? `Bancada com ${counts.map(([k, n]) => `${n} ${names[k][n > 1 ? 1 : 0]}`).join(", ")}.` : "Bancada vazia.";
    const o = selected();
    if (o) {
      text += ` Selecionado: ${label(o)}`;
      if (isSource(o)) {
        const north = o.kind === "magnet" ? (o.polarity >= 0 ? o.angle : o.angle + Math.PI) : (o.current >= 0 ? o.angle : o.angle + Math.PI);
        text += o.kind === "electromagnet" && Math.abs(o.current) < 1e-6 ? ", sem corrente" : `, norte apontando para ${Math.round(deg(north))} graus`;
      }
      text += ".";
    }
    const probe = state.objects.find((x) => x.kind === "probe");
    if (probe) text += ` Medidor: ${formatField(fieldAt(probe.x, probe.y).magnitude)}.`;
    summary.textContent = text;
  }, 450);
}

/* ——————————————————— laço principal ——————————————————— */
let lastFrame = performance.now();
let frameMs = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.playing) { stepPhysics(dt); needsDraw = true; }
  else if (state.objects.some((o) => o.kind === "compass" && Math.abs(o.omega) > 1e-3)) stepCompasses(dt);
  if (needsDraw) {
    needsDraw = false;
    const t0 = performance.now();
    draw();
    frameMs = performance.now() - t0;
    if (selected()?.kind === "magnet" && state.playing) syncPanelValues();
  }
  requestAnimationFrame(frame);
}

/* ——————————————————— início ——————————————————— */
new ResizeObserver(() => { resize(); }).observe(stage);
resize();
setPanel(!isCompact());
syncViewInputs();
loadScene(new URLSearchParams(location.search).get("experimento") || "barra");
requestAnimationFrame(frame);
let compactBefore = isCompact();
addEventListener("resize", () => { const c = isCompact(); if (c !== compactBefore) { compactBefore = c; setPanel(!c); } });

/* gancho para testes automatizados */
window.__ima = {
  VERSION, state, cam, fieldAt, formatField,
  get lines() { return lineStats; },
  get frameMs() { return frameMs; },
  forces: () => { computeForces(); return Object.fromEntries(forces); },
  step: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) stepPhysics(dt); needsDraw = true; },
  toScreen: (x, y) => ({ x: toScreenX(x), y: toScreenY(y) }),
  loadScene, add, select, setPlaying,
  bench(n = 20) { const t = []; for (let i = 0; i < n; i++) { dirty.lines = dirty.map = dirty.needles = true; const t0 = performance.now(); draw(); t.push(performance.now() - t0); } t.sort((a, b) => a - b); return { median: t[t.length >> 1], max: t[t.length - 1] }; }
};
