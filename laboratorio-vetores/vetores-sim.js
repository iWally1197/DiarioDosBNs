/* Diário dos BNs — Laboratório de Vetores (plano cartesiano interativo).
   A matemática vem de vector-core.mjs (testado); os desafios, de vetores-desafios.mjs.
   O desenho é feito sob demanda (needsDraw) num único canvas; o painel é HTML acessível. */
import {
  add, subtract, multiply, dot, cross, magnitude, angleBetween, project3D,
  degToRad, radToDeg, direction2D, quadrant, fromPolar, signedAngle2D, dotSign, parseScalar, normalizeDeg
} from "./vector-core.mjs?v=vetores-20261202-1";
import { CHALLENGES, challengeById, fmt as fmtD } from "./vetores-desafios.mjs?v=vetores-20261202-1";

const VERSION = "vetores-20261202-1";
const STORE_KEY = "diario-bns-vetores:v2";
const LETTERS = "ABCDEFGH";
const COLORS = { A: "#5aa8ff", B: "#ff7b6b", C: "#4fd39a", D: "#c49bff", E: "#ffaa4d", F: "#55d3e8", G: "#f78fc8", H: "#a8e05c" };
const RESULT = "#f0cd85";
const G = 9.8;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmt = (n, d = 2) => fmtD(n, d);
const par = (n, d = 2) => (n < 0 ? `(${fmt(n, d)})` : fmt(n, d));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const prefersReduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const stored = (() => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); } catch { return {}; } })();

/* ——————————————————— estado ——————————————————— */
let uid = 1;
function vec(name, x, y, ox = 0, oy = 0, extra = {}) {
  return { id: uid++, name, color: COLORS[name] || COLORS[LETTERS[(uid - 1) % 8]], x, y, ox, oy, hidden: false, locked: false, ...extra };
}
const DEFAULTS = {
  explorar: () => ({ vectors: [vec("A", 4, 3), vec("B", -2, 3, -5, -1)], selectedId: null }),
  operacoes: () => ({ vectors: [vec("A", 4, 1), vec("B", 1, 3)], selectedId: null, op: { kind: "soma", method: "ponta", k: "2", a: "A", b: "B" } }),
  escalar: () => ({ vectors: [vec("A", 4, 1), vec("B", 1, 3)], selectedId: null }),
  vetorial: () => ({ a: { x: 3, y: 1, z: 0 }, b: { x: 1, y: 2, z: 2 }, yaw: -0.62, pitch: 0.42, s: 34 }),
  fisica: () => ({
    app: "inclinada", selectedId: null,
    inclinada: { F: 20, theta: 30, m: 4, showPN: true },
    plano: { m: 5, alpha: 30, showN: true },
    desloc: { vectors: [vec("A", 3, 0, -3, -2, { label: "d₁" }), vec("B", 0, 4, 0, -2, { label: "d₂" }), vec("C", -1.5, 1, 0, 2, { label: "d₃" })] },
    lanc: { v0: 15, theta: 50, t: 0.8 },
    forcas: { m: 2, vectors: [vec("A", 3, 1, 0, 0, { label: "F₁" }), vec("B", -1, 2.4, 0, 0, { label: "F₂" }), vec("C", -1.4, -2, 0, 0, { label: "F₃" })] }
  }),
  desafios: () => ({ id: "construir", seed: 1, vectors: [], answers: {}, result: null, attempts: 0, showSolution: false, solved: {} })
};
const MODES = Object.keys(DEFAULTS);
const VIEWS = {
  explorar: { x: -1.5, y: 1.5, w: 15, h: 9 }, operacoes: { x: 2.5, y: 2, w: 12, h: 8 }, escalar: { x: 2, y: 1.5, w: 11, h: 7.5 },
  desafios: { x: 0, y: 0.5, w: 16, h: 10 }
};
const state = {
  mode: "explorar",
  scenes: Object.fromEntries(MODES.map((m) => [m, DEFAULTS[m]()])),
  cams: {},
  tool: "draw",
  learn: stored.learn ?? false,
  view: { components: false, coords: true, labels: true, ...(stored.view || {}) },
  settings: { grid: true, gridStep: 1, snap: true, angleUnit: "deg", reduceMotion: prefersReduced, ...(stored.settings || {}) },
  anim: null
};
const undo = Object.fromEntries(MODES.map((m) => [m, []]));
const redo = Object.fromEntries(MODES.map((m) => [m, []]));
const scene = () => state.scenes[state.mode];

function persistPrefs() {
  try { const all = JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); localStorage.setItem(STORE_KEY, JSON.stringify({ ...all, learn: state.learn, view: state.view, settings: state.settings })); } catch { /* sem armazenamento */ }
}

/** Lista de vetores 2D editáveis da cena atual (ou da aplicação física atual). */
function vectors() {
  const s = scene();
  if (state.mode === "fisica") {
    if (s.app === "desloc") return s.desloc.vectors;
    if (s.app === "forcas") return s.forcas.vectors;
    if (s.app === "inclinada") return [inclinedForceVector()];
    return [];
  }
  return s.vectors || [];
}
const selectedVec = () => vectors().find((v) => v.id === scene().selectedId) || null;
const byName = (name) => vectors().find((v) => v.name === name) || null;

/* ——————————————————— histórico ——————————————————— */
function snapshot() { return JSON.stringify(scene()); }
let pendingBefore = null;
function beginChange() { if (pendingBefore === null) pendingBefore = snapshot(); }
function commitChange() {
  if (pendingBefore === null) return;
  const now = snapshot();
  if (now !== pendingBefore) { undo[state.mode].push(pendingBefore); if (undo[state.mode].length > 80) undo[state.mode].shift(); redo[state.mode].length = 0; }
  pendingBefore = null; syncHistoryButtons();
}
function record(fn) { beginChange(); fn(); commitChange(); changed(true); }
function restore(json) { state.scenes[state.mode] = JSON.parse(json); uid = Math.max(uid, ...allIds()) + 1; }
function allIds() { return MODES.flatMap((m) => JSON.stringify(state.scenes[m]).match(/"id":(\d+)/g) || []).map((s) => Number(s.slice(5))).concat(0); }
function doUndo() { const st = undo[state.mode]; if (!st.length) return; redo[state.mode].push(snapshot()); restore(st.pop()); state.anim = null; changed(true); syncHistoryButtons(); announce("Desfeito."); }
function doRedo() { const st = redo[state.mode]; if (!st.length) return; undo[state.mode].push(snapshot()); restore(st.pop()); changed(true); syncHistoryButtons(); announce("Refeito."); }
function syncHistoryButtons() { $("#vx-undo").disabled = !undo[state.mode].length; $("#vx-redo").disabled = !redo[state.mode].length; }

/* ——————————————————— DOM e câmera ——————————————————— */
const shell = $("#sim-shell"), stage = $("#sim-stage"), canvas = $("#sim-canvas"), ctx = canvas.getContext("2d");
const panel = $("#sim-panel-body"), hint = $("#sim-hint"), hintText = $("#sim-hint-text"), cursorBox = $("#vx-cursor");
let W = 800, H = 500, DPR = 1, needsDraw = true;
const isCompact = () => innerWidth <= 900;
const cam = () => (state.cams[state.mode + (state.mode === "fisica" ? scene().app : "")] ||= { x: 0, y: 0, s: 50, fitted: false });
function freeArea() {
  const panelOpen = stage.classList.contains("panel-open") && !isCompact();
  return { right: W - (panelOpen ? $("#sim-panel").offsetWidth + 24 : 0) };
}
const sx = (x) => W / 2 + (x - cam().x) * cam().s;
const sy = (y) => H / 2 - (y - cam().y) * cam().s;
const toWorld = (px, py) => ({ x: cam().x + (px - W / 2) / cam().s, y: cam().y - (py - H / 2) / cam().s });
function resize() {
  const r = stage.getBoundingClientRect();
  DPR = Math.min(devicePixelRatio || 1, 2);
  W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  for (const c of Object.values(state.cams)) c.fitted = false;
  needsDraw = true;
}
function fitView(box) {
  const c = cam(), area = freeArea();
  const availW = Math.max(160, area.right - 40), availH = Math.max(160, H - (isCompact() ? 190 : 150));
  const portrait = availH > availW * 1.2; // no celular em pé, aproveita a altura
  c.s = clamp(Math.min(availW / (box.w * (portrait ? 0.8 : 1)), availH / box.h), 8, 400);
  c.x = box.x - (area.right / 2 - W / 2) / c.s;
  c.y = box.y + (isCompact() ? 30 : 20) / c.s;
  c.fitted = true; needsDraw = true;
}
function defaultBox() {
  if (state.mode === "fisica") return physBox();
  if (state.mode === "desafios") return VIEWS.desafios;
  return VIEWS[state.mode] || { x: 0, y: 0, w: 14, h: 9 };
}
function fitVectors() {
  const list = vectors().filter((v) => !v.hidden);
  if (state.mode === "vetorial") { scene().s = 34; needsDraw = true; return; }
  if (!list.length || state.mode === "fisica") return fitView(defaultBox());
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
  const pts = list.flatMap((v) => [[v.ox, v.oy], [v.ox + v.x, v.oy + v.y]]);
  const r = opResult(); if (r) pts.push([r.ox, r.oy], [r.ox + r.x, r.oy + r.y]);
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  fitView({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.max(4, x1 - x0) * 1.3 + 2, h: Math.max(3, y1 - y0) * 1.3 + 2 });
}
function zoomAt(f, px = freeArea().right / 2, py = H / 2) {
  if (state.mode === "vetorial") { scene().s = clamp(scene().s * f, 10, 120); needsDraw = true; return; }
  const before = toWorld(px, py); const c = cam();
  c.s = clamp(c.s * f, 8, 400);
  const after = toWorld(px, py); c.x += before.x - after.x; c.y += before.y - after.y; needsDraw = true;
}

/* ——————————————————— grandezas e textos ——————————————————— */
const angText = (rad, d = 2) => rad === null ? "indefinido" : state.settings.angleUnit === "rad" ? `${fmt(rad, 3)} rad` : `${fmt(radToDeg(rad), d)}°`;
const angOf = (v) => direction2D(v);
const mag = (v) => Math.hypot(v.x, v.y);
const unitOf = () => state.mode === "fisica" ? physUnit() : "";
/** Fator entre a unidade do plano e a grandeza física do vetor (1 fora da aba Física). */
const K = (v) => v?.k ?? (state.mode === "fisica" ? physScale() : 1);
const U = (v) => v?.unit ?? unitOf();
const vname = (v) => v.label || v.name;
const arrowName = (n) => `<span class="vx-vec">${esc(n)}</span>`;
const quadText = (q) => q === null ? "vetor nulo" : typeof q === "number" ? `${q}º quadrante` : `sobre o semieixo ${q.replace("-", "−")}`;

function nextLetter(list) { return [...LETTERS].find((l) => !list.some((v) => v.name === l)) || null; }

/* ——————————————————— operações (aba Operações) ——————————————————— */
function opOperands() {
  const s = scene(); if (state.mode !== "operacoes") return {};
  return { A: s.vectors.find((v) => v.name === s.op.a) || s.vectors[0], B: s.vectors.find((v) => v.name === s.op.b) || s.vectors[1] };
}
/** Vetor resultado da operação atual, já posicionado para o desenho (null se não houver). */
function opResult() {
  if (state.mode === "operacoes") {
    const { A, B } = opOperands(), op = scene().op; if (!A) return null;
    if (op.kind === "escalar") { const k = parseScalar(op.k); if (!Number.isFinite(k)) return null; const r = multiply(A, k); return { ...r, ox: A.ox, oy: A.oy, k }; }
    if (!B) return null;
    if (op.kind === "subtracao") { const r = subtract(A, B); return { ...r, ox: A.ox, oy: A.oy }; }
    const r = add(A, B); return { ...r, ox: A.ox, oy: A.oy };
  }
  if (state.mode === "fisica") {
    const s = scene();
    if (s.app === "desloc") { const L = s.desloc.vectors; const first = L[0], last = L[L.length - 1]; if (!first) return null; return { x: last.ox + last.x - first.ox, y: last.oy + last.y - first.oy, ox: first.ox, oy: first.oy }; }
    if (s.app === "forcas") { const r = s.forcas.vectors.reduce((acc, v) => add(acc, v), { x: 0, y: 0 }); return { ...r, ox: 0, oy: 0 }; }
  }
  if (state.mode === "desafios") {
    const s = scene(); const inst = currentChallenge();
    if (inst?.showSum) { const r = s.vectors.reduce((acc, v) => add(acc, v), { x: 0, y: 0 }); const a = s.vectors[0]; return { ...r, ox: a.ox, oy: a.oy, label: "A + B" }; }
  }
  return null;
}

/* ——————————————————— física: aplicações ——————————————————— */
const PHYS = {
  inclinada: { title: "Força inclinada", unit: "N", scale: 10, snap: 0.1 },
  plano: { title: "Plano inclinado", unit: "N", scale: 10, snap: 0 },
  desloc: { title: "Deslocamentos", unit: "km", scale: 1, snap: 0.5 },
  lanc: { title: "Velocidade e aceleração", unit: "m", scale: 1, snap: 0 },
  forcas: { title: "Várias forças", unit: "N", scale: 5, snap: 0.2 }
};
const physUnit = () => PHYS[scene().app].unit;
const physScale = () => PHYS[scene().app].scale; // grandeza física por unidade do plano
function physBox() {
  const s = scene();
  if (s.app === "inclinada") return isCompact() ? { x: 1.5, y: 0.6, w: 7.5, h: 10.5 } : { x: 1.5, y: 0.6, w: 12, h: 10.5 };
  if (s.app === "plano") return { x: 0, y: 2.2, w: isCompact() ? 10 : 13, h: 8 };
  if (s.app === "desloc") return { x: 0, y: 1, w: isCompact() ? 9 : 12, h: 8.5 };
  if (s.app === "lanc") { const p = s.lanc; const th = degToRad(p.theta); const T = flightTime(p); const R = p.v0 * Math.cos(th) * T; const Hm = (p.v0 * Math.sin(th)) ** 2 / (2 * G); return { x: Math.max(R, 4) / 2, y: Math.max(Hm, 2) / 2, w: Math.max(R, 6) * 1.25 + 4, h: Math.max(Hm, 3) * 1.4 + 3 }; }
  return { x: 0, y: 0, w: isCompact() ? 8 : 12, h: 8 };
}
function inclinedForceVector() {
  const p = scene().inclinada; const c = fromPolar(p.F / PHYS.inclinada.scale, degToRad(p.theta));
  return { id: -1, name: "F", label: "F", color: COLORS.A, x: c.x, y: c.y, ox: 1, oy: 0.75, hidden: false, locked: false, tipOnly: true };
}
const flightTime = (p) => 2 * p.v0 * Math.sin(degToRad(p.theta)) / G;

/* ——————————————————— produto escalar e vetorial ——————————————————— */
function dotInfo() {
  const [A, B] = scene().vectors;
  const d = dot(A, B), ma = mag(A), mb = mag(B), th = angleBetween(A, B);
  return { A, B, d, ma, mb, th, sign: dotSign(A, B) };
}
function crossInfo() {
  const { a, b } = scene();
  const c = cross(a, b), mc = magnitude(c), ma = magnitude(a), mb = magnitude(b), th = angleBetween(a, b);
  return { a, b, c, mc, ma, mb, th };
}

/* ——————————————————— desafios ——————————————————— */
let challengeCache = { key: "", inst: null };
function currentChallenge() {
  const s = state.scenes.desafios, key = `${s.id}:${s.seed}`;
  if (challengeCache.key !== key) challengeCache = { key, inst: challengeById(s.id).make(s.seed) };
  return challengeCache.inst;
}
function loadChallenge(id, seed) {
  const s = state.scenes.desafios;
  s.id = id; s.seed = seed; s.answers = {}; s.result = null; s.attempts = 0; s.showSolution = false; s.selectedId = null;
  const inst = currentChallenge();
  s.vectors = inst.vectors.map((v) => vec(v.name, v.x, v.y, v.ox, v.oy, { locked: v.locked }));
  s.selectedId = s.vectors.find((v) => v.name === inst.editable)?.id ?? null;
  s.loadedKey = `${id}:${seed}`;
  undo.desafios.length = 0; redo.desafios.length = 0;
  if (cam()) cam().fitted = false;
}

/* ——————————————————— desenho ——————————————————— */
function draw() {
  needsDraw = false;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = "#0a1120"; ctx.fillRect(0, 0, W, H);
  if (state.mode === "vetorial") { draw3D(); return; }
  if (!cam().fitted) fitView(defaultBox());
  const axes = axisStyle();
  if (state.settings.grid) drawGrid(axes);
  drawAxes(axes);
  if (state.mode === "fisica") drawPhysics();
  else {
    drawConstruction();
    const list = vectors().filter((v) => !v.hidden);
    if (state.view.components || state.learn) for (const v of list) drawComponents(v);
    for (const v of list) drawVector(v);
    drawResult();
    const sel = selectedVec();
    if (sel && !sel.hidden && (state.view.labels || state.learn) && state.mode !== "escalar") drawAngleArc(sel);
    if (state.mode === "escalar") drawDotExtras();
  }
  drawScaleNote(axes);
}

function axisStyle() {
  if (state.mode === "fisica") { const a = scene().app; return { numbers: a === "desloc" || a === "lanc", unit: a === "desloc" ? "km" : a === "lanc" ? "m" : "", step: a === "inclinada" || a === "forcas" || a === "plano" ? 1 : 1, hideAxes: a === "plano" }; }
  return { numbers: true, unit: "", step: state.mode === "desafios" ? 1 : state.settings.gridStep };
}
function gridSpacing(step) {
  let g = step; const s = cam().s;
  const mult = [2, 2.5, 2];
  let i = 0; while (g * s < 14) g *= mult[i++ % 3];
  return g;
}
function labelSpacing(step) {
  let g = step; const s = cam().s; const mult = [2, 2.5, 2]; let i = 0;
  while (g * s < 46) g *= mult[i++ % 3];
  return g;
}
function drawGrid(axes) {
  const g = gridSpacing(axes.step), a = toWorld(0, H), b = toWorld(W, 0);
  ctx.lineWidth = 1;
  const minor = new Path2D(), major = new Path2D();
  for (let i = Math.ceil(a.x / g); i * g <= b.x; i++) { const x = Math.round(sx(i * g)) + 0.5; (i % 5 ? minor : major).moveTo(x, 0); (i % 5 ? minor : major).lineTo(x, H); }
  for (let i = Math.ceil(a.y / g); i * g <= b.y; i++) { const y = Math.round(sy(i * g)) + 0.5; (i % 5 ? minor : major).moveTo(0, y); (i % 5 ? minor : major).lineTo(W, y); }
  ctx.strokeStyle = "rgba(140,170,220,.09)"; ctx.stroke(minor);
  ctx.strokeStyle = "rgba(140,170,220,.2)"; ctx.stroke(major);
}
function drawAxes(axes) {
  if (axes.hideAxes) return;
  const ox = sx(0), oy = sy(0);
  ctx.strokeStyle = "rgba(226,232,245,.75)"; ctx.fillStyle = "rgba(226,232,245,.85)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(W, oy); ctx.moveTo(ox, 0); ctx.lineTo(ox, H); ctx.stroke();
  // pontas dos eixos
  ctx.beginPath(); ctx.moveTo(W - 2, oy); ctx.lineTo(W - 12, oy - 5); ctx.lineTo(W - 12, oy + 5); ctx.fill();
  ctx.beginPath(); ctx.moveTo(ox, 2); ctx.lineTo(ox - 5, 12); ctx.lineTo(ox + 5, 12); ctx.fill();
  ctx.font = `600 13px "DM Sans", system-ui, sans-serif`; ctx.textBaseline = "alphabetic";
  const xLabel = axes.unit ? `x (${axes.unit})` : "x", yLabel = axes.unit ? `y (${axes.unit})` : "y";
  ctx.textAlign = "right"; ctx.fillText(xLabel, W - 14, clamp(oy - 10, 16, H - 8));
  ctx.textAlign = "left"; ctx.fillText(yLabel, clamp(ox + 10, 6, W - 60), 18);
  // origem
  if (ox > -10 && ox < W + 10 && oy > -10 && oy < H + 10) {
    ctx.beginPath(); ctx.arc(ox, oy, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = `600 12px "DM Sans", system-ui, sans-serif`; ctx.textAlign = "right"; ctx.fillText("O", ox - 6, oy + 15);
  }
  if (!axes.numbers) return;
  const L = labelSpacing(axes.step), a = toWorld(0, H), b = toWorld(W, 0);
  ctx.font = `500 11px "JetBrains Mono", ui-monospace, monospace`; ctx.fillStyle = "rgba(200,210,230,.72)"; ctx.strokeStyle = "rgba(226,232,245,.6)"; ctx.lineWidth = 1;
  const ly = clamp(oy + 15, 14, H - 6), lx = clamp(ox - 6, 30, W - 6);
  ctx.textAlign = "center";
  for (let i = Math.ceil(a.x / L); i * L <= b.x; i++) { if (!i) continue; const x = sx(i * L); ctx.beginPath(); ctx.moveTo(x, oy - 4); ctx.lineTo(x, oy + 4); ctx.stroke(); ctx.fillText(fmt(i * L, 2), x, ly); }
  ctx.textAlign = "right";
  for (let i = Math.ceil(a.y / L); i * L <= b.y; i++) { if (!i) continue; const y = sy(i * L); ctx.beginPath(); ctx.moveTo(ox - 4, y); ctx.lineTo(ox + 4, y); ctx.stroke(); ctx.fillText(fmt(i * L, 2), lx, y + 4); }
}
function drawScaleNote() {
  if (state.mode !== "fisica") return;
  const app = scene().app; if (app === "desloc" || app === "lanc") return;
  const px = cam().s, x = 16, y = H - (isCompact() ? 150 : 96);
  ctx.strokeStyle = "rgba(238,241,248,.85)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, y); ctx.lineTo(x + px, y); ctx.lineTo(x + px, y - 5); ctx.stroke();
  ctx.font = `500 11px "JetBrains Mono", ui-monospace, monospace`; ctx.fillStyle = "rgba(238,241,248,.85)"; ctx.textAlign = "left";
  ctx.fillText(`escala: ${fmt(physScale())} ${physUnit()}`, x + px + 8, y + 3);
}

function arrow(x0, y0, x1, y1, color, { width = 3, head = 13, dash = null, alpha = 1, glow = false } = {}) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
  if (glow) { ctx.shadowColor = color; ctx.shadowBlur = 12; }
  if (len < 1) { ctx.beginPath(); ctx.arc(x0, y0, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); return; }
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len, h = Math.min(head, len * 0.45), w = h * 0.5;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * h * 0.8, y1 - uy * h * 0.8); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - ux * h - uy * w, y1 - uy * h + ux * w); ctx.lineTo(x1 - ux * h * 0.72, y1 - uy * h * 0.72); ctx.lineTo(x1 - ux * h + uy * w, y1 - uy * h - ux * w); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function label(text, x, y, color = "#eef1f8", { size = 13, bold = true, bg = true, align = "center" } = {}) {
  ctx.font = `${bold ? 700 : 500} ${size}px "DM Sans", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  if (bg) { const w = ctx.measureText(text).width + 10; const x0 = align === "center" ? x - w / 2 : align === "left" ? x - 5 : x - w + 5; ctx.fillStyle = "rgba(8,14,26,.78)"; roundRect(x0, y - size * 0.75, w, size * 1.5, 5); ctx.fill(); }
  ctx.fillStyle = color; ctx.fillText(text, x, y + 0.5);
}
function monoLabel(text, x, y, color, align = "center") { ctx.font = `500 11px "JetBrains Mono", ui-monospace, monospace`; const w = ctx.measureText(text).width + 8; const x0 = align === "center" ? x - w / 2 : align === "left" ? x - 4 : x - w + 4; ctx.fillStyle = "rgba(8,14,26,.72)"; roundRect(x0, y - 9, w, 17, 4); ctx.fill(); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(text, x, y + 0.5); }
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
/** Nome do vetor com a setinha em cima, como na notação de vetores. */
function vecName(text, x, y, color) {
  ctx.font = `700 15px "DM Sans", system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const w = ctx.measureText(text).width;
  ctx.fillStyle = "rgba(8,14,26,.72)"; roundRect(x - w / 2 - 6, y - 15, w + 12, 26, 6); ctx.fill();
  ctx.fillStyle = color; ctx.fillText(text, x, y + 1);
  ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - w / 2, y - 10); ctx.lineTo(x + w / 2, y - 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w / 2 + 1, y - 10); ctx.lineTo(x + w / 2 - 3, y - 13); ctx.lineTo(x + w / 2 - 3, y - 7); ctx.closePath(); ctx.fill();
}

function drawVector(v, { color = v.color, dash = null, alpha = 1, name = vname(v), showLabels = true, coords = v.id > 0, magLabel = !(v.id <= -10 && v.id >= -19) } = {}) { // cópias auxiliares (B′, −B) sem rótulo de módulo
  const x0 = sx(v.ox), y0 = sy(v.oy), x1 = sx(v.ox + v.x), y1 = sy(v.oy + v.y);
  const sel = v.id === scene().selectedId;
  arrow(x0, y0, x1, y1, color, { width: sel ? 3.6 : 3, dash, alpha, glow: sel });
  // cauda (ponto de aplicação)
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.arc(x0, y0, sel ? 5.5 : 4.5, 0, Math.PI * 2); ctx.fillStyle = "#0a1120"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.stroke();
  if (sel && !v.locked) { ctx.beginPath(); ctx.arc(x1, y1, 11, 0, Math.PI * 2); ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
  if (!showLabels) return;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  if (!magLabel) vecName(name, (x0 + x1) / 2 - nx * 18, (y0 + y1) / 2 - ny * 18, color); // cópia auxiliar: nome no meio, longe da ponta do resultado
  else vecName(name, x1 + ux * 16 + nx * 4, y1 + uy * 16 + ny * 4 - 2, color);
  if (magLabel && (state.view.labels || state.learn)) {
    const m = mag(v) * K(v), u = U(v);
    const text = `|${name}| = ${fmt(m)}${u ? " " + u : ""}`;
    const t = angOf(v), tt = t === null ? "" : ` · ${angText(t, 1)}`;
    const side = ny > 0.15 || (Math.abs(ny) <= 0.15 && nx < 0) ? -1 : 1;
    if (len > 70) monoLabel(text + tt, (x0 + x1) / 2 + nx * 16 * side, (y0 + y1) / 2 + ny * 16 * side, color);
  }
  const coordsMeaningful = state.mode !== "fisica" || scene().app === "desloc";
  if (coords && state.view.coords && coordsMeaningful && !(state.mode === "desafios" && currentChallenge()?.showCoords === false)) {
    monoLabel(`(${fmt(v.ox)}, ${fmt(v.oy)})`, x0, y0 + (y1 > y0 ? -16 : 16), "rgba(220,228,242,.8)");
    if (len > 20) monoLabel(`(${fmt(v.ox + v.x)}, ${fmt(v.oy + v.y)})`, x1 + ux * 16 - nx * 0, y1 + uy * 16 + (uy > 0 ? 18 : -22), "rgba(220,228,242,.8)");
  }
}

function drawComponents(v, { color = v.color } = {}) {
  const k = K(v), u = U(v) ? " " + U(v) : "";
  const x0 = sx(v.ox), y0 = sy(v.oy), xm = sx(v.ox + v.x), y1 = sy(v.oy + v.y);
  // projeções da ponta sobre os eixos (linhas auxiliares)
  ctx.save(); ctx.setLineDash([4, 5]); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(220,228,242,.28)";
  if (v.id === scene().selectedId && state.mode !== "fisica") { ctx.beginPath(); ctx.moveTo(xm, y1); ctx.lineTo(xm, sy(0)); ctx.moveTo(xm, y1); ctx.lineTo(sx(0), y1); ctx.stroke(); }
  ctx.restore();
  if (Math.abs(v.x) > 1e-9) arrow(x0, y0, xm, y0, color, { width: 2, head: 9, dash: [6, 4], alpha: 0.75 });
  if (Math.abs(v.y) > 1e-9) arrow(xm, y0, xm, y1, color, { width: 2, head: 9, dash: [6, 4], alpha: 0.75 });
  const n = vname(v);
  if (Math.abs(v.x) > 1e-9) monoLabel(`${n}x = ${fmt(v.x * k)}${u}`, (x0 + xm) / 2, y0 + (v.y > 0 ? 15 : -15), color);
  if (Math.abs(v.y) > 1e-9) monoLabel(`${n}y = ${fmt(v.y * k)}${u}`, xm + (v.x >= 0 ? 8 : -8), (y0 + y1) / 2, color, v.x >= 0 ? "left" : "right");
}
function drawAngleArc(v, ref = null) {
  const t = angOf(v); if (t === null) return;
  const x0 = sx(v.ox), y0 = sy(v.oy), r = clamp(mag(v) * cam().s * 0.32, 22, 54);
  ctx.save(); ctx.strokeStyle = "rgba(255,226,166,.5)"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + r + 18, y0); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = "#ffe2a6"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x0, y0, r, 0, -t, true); ctx.stroke();
  const mid = t / 2; label(`θ = ${angText(t, 1)}`, x0 + Math.cos(mid) * (r + 26), y0 - Math.sin(mid) * (r + 14), "#ffe2a6", { size: 12 });
  ctx.restore();
}

/* construção gráfica das operações (com animação passo a passo) */
function animT() { if (!state.anim) return 1; return clamp((performance.now() - state.anim.t0) / state.anim.dur, 0, 1); }
const ease = (t) => t * t * (3 - 2 * t);
function seg(t, a, b) { return ease(clamp((t - a) / (b - a), 0, 1)); }
function drawConstruction() {
  if (state.mode !== "operacoes") return;
  const { A, B } = opOperands(), op = scene().op; if (!A || !B && op.kind !== "escalar") return;
  const t = animT();
  if (op.kind === "soma" && op.method === "ponta") {
    const p = seg(t, 0, 0.45);
    const tx = B.ox + (A.ox + A.x - B.ox) * p, ty = B.oy + (A.oy + A.y - B.oy) * p;
    drawVector({ ...B, id: -10, ox: tx, oy: ty }, { dash: [7, 5], alpha: 0.85, name: vname(B) + "′", showLabels: p > 0.95 });
  } else if (op.kind === "soma") {
    const p = seg(t, 0, 0.35), q = seg(t, 0.35, 0.7);
    const bx = B.ox + (A.ox - B.ox) * p, by = B.oy + (A.oy - B.oy) * p;
    drawVector({ ...B, id: -10, ox: bx, oy: by }, { dash: [7, 5], alpha: 0.85, name: vname(B) + "′", showLabels: false });
    if (q > 0) {
      ctx.save(); ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5; ctx.globalAlpha = 0.8;
      ctx.strokeStyle = B.color; ctx.beginPath(); ctx.moveTo(sx(A.ox + A.x), sy(A.oy + A.y)); ctx.lineTo(sx(A.ox + A.x + B.x * q), sy(A.oy + A.y + B.y * q)); ctx.stroke();
      ctx.strokeStyle = A.color; ctx.beginPath(); ctx.moveTo(sx(A.ox + B.x), sy(A.oy + B.y)); ctx.lineTo(sx(A.ox + B.x + A.x * q), sy(A.oy + B.y + A.y * q)); ctx.stroke();
      if (q >= 1) { ctx.globalAlpha = 0.07; ctx.fillStyle = RESULT; ctx.beginPath(); ctx.moveTo(sx(A.ox), sy(A.oy)); ctx.lineTo(sx(A.ox + A.x), sy(A.oy + A.y)); ctx.lineTo(sx(A.ox + A.x + B.x), sy(A.oy + A.y + B.y)); ctx.lineTo(sx(A.ox + B.x), sy(A.oy + B.y)); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
  } else if (op.kind === "subtracao") {
    const p = seg(t, 0, 0.45);
    const nb = { ...B, id: -11, x: -B.x, y: -B.y };
    const tx = B.ox + (A.ox + A.x - B.ox) * p, ty = B.oy + (A.oy + A.y - B.oy) * p;
    drawVector({ ...nb, ox: tx, oy: ty }, { dash: [7, 5], alpha: 0.85, name: "−" + vname(B), showLabels: p > 0.95 });
  } else if (op.kind === "opostos") {
    const nb = { ...A, id: -12, x: -A.x, y: -A.y, ox: B.ox, oy: B.oy };
    drawVector(nb, { color: "rgba(255,255,255,.35)", dash: [3, 6], alpha: 0.6, name: "−" + vname(A), showLabels: false });
  }
}
function drawResult() {
  const r = opResult(); if (!r) return;
  if (state.mode === "operacoes" && scene().op.kind === "opostos" && false) return;
  const t = state.mode === "operacoes" ? seg(animT(), 0.55, 1) : 1;
  if (t <= 0) return;
  const op = state.mode === "operacoes" ? scene().op : null;
  const { A, B } = opOperands();
  const name = op ? ({ soma: `${vname(A)} + ${vname(B)}`, subtracao: `${vname(A)} − ${vname(B)}`, escalar: `${fmt(r.k, 2)}${vname(A)}`, opostos: `${vname(A)} + ${vname(B)}` }[op.kind]) : r.label || (state.mode === "fisica" ? (scene().app === "desloc" ? "D" : "R") : "R");
  let ox = r.ox, oy = r.oy;
  if (op?.kind === "escalar") { // desloca um pouco para o lado, para não cobrir A
    const L = mag(A) || 1; ox += (-A.y / L) * 10 / cam().s; oy += (A.x / L) * 10 / cam().s;
  }
  if (mag(r) < 1e-9) {
    const x = sx(r.ox), y = sy(r.oy);
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.strokeStyle = RESULT; ctx.lineWidth = 2.5; ctx.stroke();
    label(`${name} = 0⃗ (vetor nulo)`, x, y + 26, RESULT, { size: 12 });
    return;
  }
  const v = { id: -20, name: "R", color: RESULT, x: r.x * t, y: r.y * t, ox, oy };
  drawVector(v, { name, showLabels: t >= 1 });
  if ((state.view.components || state.learn) && t >= 1) drawComponents(v, { color: RESULT });
}
function drawDotExtras() {
  const { A, B, th, sign, d } = dotInfo();
  if (th === null) return;
  // B levado à cauda de A, para medir o ângulo entre eles
  const same = Math.abs(A.ox - B.ox) < 1e-9 && Math.abs(A.oy - B.oy) < 1e-9;
  if (!same) drawVector({ ...B, id: -30, ox: A.ox, oy: A.oy }, { dash: [6, 5], alpha: 0.6, name: vname(B) + "′", showLabels: false });
  const x0 = sx(A.ox), y0 = sy(A.oy), a0 = angOf(A), sgn = signedAngle2D(A, B);
  const r = clamp(Math.min(mag(A), mag(B)) * cam().s * 0.35, 24, 60);
  const col = sign === "zero" ? "#7be0a6" : sign === "positivo" ? "#ffe2a6" : "#ff9a8a";
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2;
  if (sign === "zero") { // marca de ângulo reto
    const u1 = { x: Math.cos(a0), y: Math.sin(a0) }, u2 = { x: Math.cos(a0 + sgn), y: Math.sin(a0 + sgn) }, q = 14;
    ctx.beginPath(); ctx.moveTo(x0 + u1.x * q, y0 - u1.y * q); ctx.lineTo(x0 + (u1.x + u2.x) * q, y0 - (u1.y + u2.y) * q); ctx.lineTo(x0 + u2.x * q, y0 - u2.y * q); ctx.stroke();
  } else { ctx.beginPath(); ctx.arc(x0, y0, r, -a0, -(a0 + sgn), sgn > 0); ctx.stroke(); }
  const mid = a0 + sgn / 2; label(`θ = ${angText(th, 1)}`, x0 + Math.cos(mid) * (r + 30), y0 - Math.sin(mid) * (r + 18), col, { size: 12 });
  ctx.restore();
  // projeção de B sobre a direção de A
  const ma = mag(A); if (ma < 1e-9) return;
  const k = d / (ma * ma), px = A.ox + A.x * k, py = A.oy + A.y * k;
  ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = "rgba(220,228,242,.45)"; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(sx(A.ox + B.x), sy(A.oy + B.y)); ctx.lineTo(sx(px), sy(py)); ctx.stroke();
  if (k < 0 || k > 1) { ctx.beginPath(); ctx.moveTo(sx(A.ox), sy(A.oy)); ctx.lineTo(sx(px), sy(py)); ctx.stroke(); }
  ctx.restore();
  ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(sx(A.ox), sy(A.oy)); ctx.lineTo(sx(px), sy(py)); ctx.stroke(); ctx.restore();
  const side = sgn > 0 ? 1 : -1, nx = A.y / ma * side, ny = A.x / ma * side; // normal do lado oposto ao de B (na tela)
  monoLabel(`projeção de ${vname(B)} em ${vname(A)} = ${fmt(d / ma)}`, (sx(A.ox) + sx(px)) / 2 + nx * 30, (sy(A.oy) + sy(py)) / 2 + ny * 30, col);
}

/* ——————————————————— física: desenho ——————————————————— */
function block(cx, cy, w, h, angle = 0, text = "") {
  ctx.save(); ctx.translate(sx(cx), sy(cy)); ctx.rotate(-angle);
  const s = cam().s; const g = ctx.createLinearGradient(0, -h * s / 2, 0, h * s / 2);
  g.addColorStop(0, "#5c6b85"); g.addColorStop(1, "#3a465c");
  ctx.fillStyle = g; ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.5;
  roundRect(-w * s / 2, -h * s / 2, w * s, h * s, 6); ctx.fill(); ctx.stroke();
  if (text) { ctx.fillStyle = "#e6ecf7"; ctx.font = `600 13px "DM Sans", system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, 0, -h * s / 2 + 13); }
  ctx.restore();
}
function ground(y, x0 = -50, x1 = 50) {
  ctx.fillStyle = "rgba(160,140,110,.14)"; ctx.fillRect(0, sy(y), W, H - sy(y));
  ctx.strokeStyle = "rgba(220,200,160,.7)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, sy(y)); ctx.lineTo(W, sy(y)); ctx.stroke();
  ctx.strokeStyle = "rgba(220,200,160,.22)"; ctx.lineWidth = 1;
  for (let x = -20; x < W + 20; x += 14) { ctx.beginPath(); ctx.moveTo(x, sy(y) + 2); ctx.lineTo(x - 8, sy(y) + 10); ctx.stroke(); }
}
function appPoint(x, y) { ctx.beginPath(); ctx.arc(sx(x), sy(y), 5, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = "#0a1120"; ctx.lineWidth = 2; ctx.stroke(); }
function forceArrow(x, y, fx, fy, color, name, scale) { // fx, fy em unidades físicas
  const v = { id: -40, name, label: name, color, x: fx / scale, y: fy / scale, ox: x, oy: y };
  drawVector(v, { name, showLabels: true });
}
function drawPhysics() {
  const s = scene(), app = s.app;
  if (app === "inclinada") {
    const p = s.inclinada, sc = PHYS.inclinada.scale;
    ground(0); block(1, 0.75, 2, 1.5, 0, `${fmt(p.m)} kg`);
    const F = inclinedForceVector();
    if (p.showPN) {
      const P = p.m * G, N = Math.max(0, P - p.F * Math.sin(degToRad(p.theta)));
      forceArrow(1, 0.75, 0, -P, "#ff7b6b", "P", sc);
      if (N > 1e-9) forceArrow(1, 0.75, 0, N, "#4fd39a", "N", sc);
    }
    drawComponents(F, { color: COLORS.A });
    drawVector(F);
    if (scene().selectedId === -1 || true) drawAngleArc(F);
    appPoint(1, 0.75);
  } else if (app === "plano") {
    const p = s.plano, a = degToRad(p.alpha), L = 9, sc = PHYS.plano.scale;
    const A0 = { x: -4.5, y: 0 }, A1 = { x: -4.5 + L * Math.cos(a), y: L * Math.sin(a) }, A2 = { x: A1.x, y: 0 };
    ctx.fillStyle = "rgba(160,140,110,.18)"; ctx.strokeStyle = "rgba(220,200,160,.75)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx(A0.x), sy(A0.y)); ctx.lineTo(sx(A1.x), sy(A1.y)); ctx.lineTo(sx(A2.x), sy(A2.y)); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(220,200,160,.7)"; ctx.beginPath(); ctx.moveTo(0, sy(0)); ctx.lineTo(W, sy(0)); ctx.stroke();
    // ângulo da rampa
    ctx.strokeStyle = "#ffe2a6"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx(A0.x), sy(A0.y), 46, 0, -a, true); ctx.stroke();
    label(`α = ${fmt(p.alpha, 0)}°`, sx(A0.x) + 70 * Math.cos(a / 2), sy(A0.y) - 40 * Math.sin(a / 2) - 4, "#ffe2a6", { size: 12 });
    const d = L * 0.55, bw = 1.6, bh = 1.1;
    const c = { x: A0.x + d * Math.cos(a) - Math.sin(a) * bh / 2, y: A0.y + d * Math.sin(a) + Math.cos(a) * bh / 2 };
    block(c.x, c.y, bw, bh, a, `${fmt(p.m)} kg`);
    const P = p.m * G, Ppar = P * Math.sin(a), Pperp = P * Math.cos(a);
    // eixos inclinados
    ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = "rgba(220,228,242,.3)"; ctx.lineWidth = 1;
    const ex = { x: Math.cos(a), y: Math.sin(a) }, ey = { x: -Math.sin(a), y: Math.cos(a) };
    ctx.beginPath(); ctx.moveTo(sx(c.x - ex.x * 4), sy(c.y - ex.y * 4)); ctx.lineTo(sx(c.x + ex.x * 3), sy(c.y + ex.y * 3));
    ctx.moveTo(sx(c.x - ey.x * 3.5), sy(c.y - ey.y * 3.5)); ctx.lineTo(sx(c.x + ey.x * 2.5), sy(c.y + ey.y * 2.5)); ctx.stroke(); ctx.restore();
    label("x′", sx(c.x - ex.x * 4) - 10, sy(c.y - ex.y * 4) + 10, "rgba(220,228,242,.7)", { size: 12, bg: false });
    label("y′", sx(c.x + ey.x * 2.5) - 8, sy(c.y + ey.y * 2.5) - 8, "rgba(220,228,242,.7)", { size: 12, bg: false });
    const pv = { x: 0, y: -P / sc }, par1 = { x: -ex.x * Ppar / sc, y: -ex.y * Ppar / sc }, perp = { x: -ey.x * Pperp / sc, y: -ey.y * Pperp / sc };
    // paralelogramo da decomposição
    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "rgba(255,123,107,.5)"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(sx(c.x + par1.x), sy(c.y + par1.y)); ctx.lineTo(sx(c.x + pv.x), sy(c.y + pv.y)); ctx.lineTo(sx(c.x + perp.x), sy(c.y + perp.y)); ctx.stroke(); ctx.restore();
    drawVector({ id: -41, name: "P∥", color: "#ffaa4d", ...par1, ox: c.x, oy: c.y }, { name: "P∥", dash: [7, 4] });
    drawVector({ id: -42, name: "P⊥", color: "#c49bff", ...perp, ox: c.x, oy: c.y }, { name: "P⊥", dash: [7, 4] });
    drawVector({ id: -43, name: "P", color: "#ff7b6b", ...pv, ox: c.x, oy: c.y }, { name: "P" });
    if (p.showN) drawVector({ id: -44, name: "N", color: "#4fd39a", x: ey.x * Pperp / sc, y: ey.y * Pperp / sc, ox: c.x, oy: c.y }, { name: "N" });
    // α entre P e P⊥
    const r = 34, aP = -Math.PI / 2, aPerp = Math.atan2(perp.y, perp.x);
    ctx.strokeStyle = "#ffe2a6"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(sx(c.x), sy(c.y), r, -aP, -aPerp, aPerp > aP); ctx.stroke();
    appPoint(c.x, c.y);
  } else if (app === "desloc") {
    const L = s.desloc.vectors;
    for (const v of L) drawVector(v);
    drawResult();
    const first = L[0]; if (first) label("início", sx(first.ox), sy(first.oy) + 22, "#e6ecf7", { size: 12 });
    const last = L[L.length - 1]; if (last) label("chegada", sx(last.ox + last.x), sy(last.oy + last.y) - 30, "#e6ecf7", { size: 12 });
  } else if (app === "lanc") {
    const p = s.lanc, th = degToRad(p.theta), T = flightTime(p);
    ground(0);
    const vx = p.v0 * Math.cos(th), vy0 = p.v0 * Math.sin(th);
    ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = "rgba(255,226,166,.55)"; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i <= 80; i++) { const t = T * i / 80; const x = vx * t, y = vy0 * t - G * t * t / 2; i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y)); }
    ctx.stroke(); ctx.restore();
    const t = clamp(p.t, 0, T), x = vx * t, y = vy0 * t - G * t * t / 2, vy = vy0 - G * t;
    const kv = lancVScale(p);
    const vv = { id: -50, name: "v", color: COLORS.A, x: vx / kv, y: vy / kv, ox: x, oy: y, k: kv, unit: "m/s" };
    drawComponents({ ...vv, name: "v" }, { color: COLORS.A });
    drawVector(vv, { name: "v" });
    drawVector({ id: -51, name: "a", color: "#4fd39a", x: 0, y: -G / lancAScale(p), ox: x, oy: y, k: lancAScale(p), unit: "m/s²" }, { name: "a" });
    ctx.beginPath(); ctx.arc(sx(x), sy(y), 7, 0, Math.PI * 2); ctx.fillStyle = "#e6ecf7"; ctx.fill();
    // legenda das escalas de v e a
    const lx = 16, ly = H - (isCompact() ? 150 : 96);
    ctx.font = `500 11px "JetBrains Mono", ui-monospace, monospace`; ctx.textAlign = "left";
    ctx.fillStyle = COLORS.A; ctx.fillRect(lx, ly - 18, 5 / kv * cam().s, 3); ctx.fillText(`5 m/s`, lx + 5 / kv * cam().s + 8, ly - 14);
    ctx.fillStyle = "#4fd39a"; ctx.fillRect(lx, ly, 5 / lancAScale(p) * cam().s, 3); ctx.fillText(`5 m/s²`, lx + 5 / lancAScale(p) * cam().s + 8, ly + 4);
  } else if (app === "forcas") {
    const f = s.forcas;
    ctx.beginPath(); ctx.arc(sx(0), sy(0), 0.55 * cam().s, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(sx(0) - 8, sy(0) - 8, 2, sx(0), sy(0), 0.55 * cam().s); g.addColorStop(0, "#7c8aa6"); g.addColorStop(1, "#3a465c");
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1.5; ctx.stroke();
    label(`${fmt(f.m)} kg`, sx(0), sy(0) + 0.55 * cam().s + 14, "#e6ecf7", { size: 12 });
    if (state.view.components || state.learn) for (const v of f.vectors) drawComponents(v);
    for (const v of f.vectors) drawVector(v);
    drawResult();
    appPoint(0, 0);
  }
}
/* escalas de desenho do lançamento: a seta de v₀ ocupa ~30% do alcance máximo; a de g, ~45% da de v₀ */
const lancVScale = (p) => p.v0 / (0.3 * Math.max(p.v0 * p.v0 / G, 6)); // (m/s) por metro do desenho
const lancAScale = (p) => G / (0.45 * p.v0 / lancVScale(p));          // (m/s²) por metro do desenho

/* ——————————————————— 3D (produto vetorial) ——————————————————— */
function p3(v) { const s = scene(); const q = project3D(v, { yaw: s.yaw, pitch: s.pitch }); return { x: freeArea().right / 2 + q.x * s.s, y: H / 2 + 20 - q.y * s.s, d: q.depth }; }
function line3(a, b, color, width = 1, dash = null) { const p = p3(a), q = p3(b); ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; if (dash) ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.restore(); }
function arrow3(v, color, name, width = 3.2) {
  const o = p3({ x: 0, y: 0, z: 0 }), t = p3(v);
  arrow(o.x, o.y, t.x, t.y, color, { width, head: 14 });
  if (Math.hypot(t.x - o.x, t.y - o.y) > 4) { const L = Math.hypot(t.x - o.x, t.y - o.y); vecName(name, t.x + (t.x - o.x) / L * 18, t.y + (t.y - o.y) / L * 18, color); }
}
function draw3D() {
  const s = scene(), { a, b, c, mc } = crossInfo();
  const L = Math.max(5, Math.ceil(Math.max(magnitude(a), magnitude(b), mc) + 1));
  // grade do plano xy
  if (state.settings.grid) for (let i = -L; i <= L; i++) {
    line3({ x: i, y: -L, z: 0 }, { x: i, y: L, z: 0 }, i ? "rgba(140,170,220,.08)" : "rgba(140,170,220,.0)");
    line3({ x: -L, y: i, z: 0 }, { x: L, y: i, z: 0 }, i ? "rgba(140,170,220,.08)" : "rgba(140,170,220,.0)");
  }
  const axes = [["x", { x: 1, y: 0, z: 0 }, "#ff8f8f"], ["y", { x: 0, y: 1, z: 0 }, "#8fe0a8"], ["z", { x: 0, y: 0, z: 1 }, "#8fb8ff"]];
  for (const [n, u, col] of axes) {
    line3(multiply(u, -L), { x: 0, y: 0, z: 0 }, col + "55", 1.2, [4, 4]);
    const tip = multiply(u, L + 0.6), o = p3({ x: 0, y: 0, z: 0 }), t = p3(tip);
    arrow(o.x, o.y, t.x, t.y, col, { width: 1.5, head: 10 });
    label(n, t.x + (t.x - o.x) * 0.06, t.y + (t.y - o.y) * 0.06, col, { size: 14, bg: false });
    for (let i = 1; i <= L; i++) { const p = p3(multiply(u, i)); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2); ctx.fill(); if (i % 2 === 0 || L <= 6) { ctx.font = `500 10px "JetBrains Mono", monospace`; ctx.textAlign = "center"; ctx.fillStyle = col + "aa"; ctx.fillText(String(i), p.x + 8, p.y + 12); } }
  }
  // paralelogramo de A e B (área = |A×B|)
  const P = [p3({ x: 0, y: 0, z: 0 }), p3(a), p3(add(a, b)), p3(b)];
  ctx.save(); ctx.fillStyle = "rgba(240,205,133,.12)"; ctx.strokeStyle = "rgba(240,205,133,.35)"; ctx.setLineDash([4, 4]);
  ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  // projeções tracejadas das pontas no plano xy
  for (const [v, col] of [[a, COLORS.A], [b, COLORS.B], [c, RESULT]]) if (Math.abs(v.z) > 1e-9) { line3(v, { x: v.x, y: v.y, z: 0 }, col + "66", 1, [3, 4]); line3({ x: 0, y: 0, z: 0 }, { x: v.x, y: v.y, z: 0 }, col + "33", 1, [3, 4]); }
  // ordem por profundidade
  const items = [[a, COLORS.A, "A"], [b, COLORS.B, "B"], [c, RESULT, "A × B"]].map((it) => ({ it, d: p3(it[0]).d })).sort((p, q) => q.d - p.d);
  for (const { it } of items) if (magnitude(it[0]) > 1e-9) arrow3(it[0], it[1], it[2], it[2] === "A × B" ? 3.8 : 3.2);
  // regra da mão direita: giro de A para B em torno de A × B
  if (mc > 1e-9) {
    const ua = multiply(a, 1 / magnitude(a)), n = multiply(c, 1 / mc), w = cross(n, ua);
    const th = angleBetween(a, b), r = Math.max(1.2, 0.45 * Math.min(magnitude(a), magnitude(b))), h = Math.min(1.2, mc * 0.12);
    ctx.save(); ctx.strokeStyle = "#ffe2a6"; ctx.lineWidth = 2; ctx.beginPath();
    let last = null, prev = null;
    for (let i = 0; i <= 30; i++) { const ang = th * 0.85 * i / 30; const pnt = add(add(multiply(ua, r * Math.cos(ang)), multiply(w, r * Math.sin(ang))), multiply(n, h)); const q = p3(pnt); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); prev = last; last = q; }
    ctx.stroke(); if (prev && last) arrow(prev.x, prev.y, last.x, last.y, "#ffe2a6", { width: 2, head: 10 });
    ctx.restore();
  } else {
    const o = p3({ x: 0, y: 0, z: 0 });
    label("A × B = 0⃗ (vetores paralelos ou nulos)", o.x, o.y + 30, RESULT, { size: 12 });
  }
}

/* ——————————————————— interação ——————————————————— */
const pointers = new Map();
let gesture = null;
function stagePoint(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function snapStep() {
  if (state.mode === "fisica") return PHYS[scene().app].snap && state.settings.snap ? PHYS[scene().app].snap : 0;
  if (state.mode === "desafios") return currentChallenge()?.snap ? 1 : 0;
  return state.settings.snap ? state.settings.gridStep : 0;
}
const snap = (n) => { const st = snapStep(); return st ? Math.round(n / st) * st : Math.round(n * 1000) / 1000; };
function hit(px, py, touch) {
  const tipR = touch ? 24 : 14, tailR = touch ? 18 : 11, bodyR = touch ? 14 : 8;
  const list = [...vectors()].filter((v) => !v.hidden).reverse();
  const selFirst = list.sort((a, b) => (b.id === scene().selectedId) - (a.id === scene().selectedId));
  for (const v of selFirst) { if (v.locked) continue; if (Math.hypot(px - sx(v.ox + v.x), py - sy(v.oy + v.y)) <= tipR) return { v, part: "tip" }; }
  const tipOnly = (v) => v.tipOnly || (canEditChain() && v !== vectors()[0]);
  for (const v of selFirst) { if (tipOnly(v)) continue; if (Math.hypot(px - sx(v.ox), py - sy(v.oy)) <= tailR) return { v, part: v.locked ? "select" : "tail" }; }
  for (const v of selFirst) {
    const ax = sx(v.ox), ay = sy(v.oy), bx = sx(v.ox + v.x), by = sy(v.oy + v.y);
    const L2 = (bx - ax) ** 2 + (by - ay) ** 2; if (!L2) continue;
    const t = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / L2, 0, 1);
    if (Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay))) <= bodyR) return { v, part: v.locked || tipOnly(v) ? "select" : "body" };
  }
  return null;
}
const canEditChain = () => state.mode === "fisica" && scene().app === "desloc";

canvas.addEventListener("pointerdown", (e) => {
  canvas.focus({ preventScroll: true });
  if (isCompact() && !hint.hidden) hint.hidden = true;
  const p = stagePoint(e); pointers.set(e.pointerId, p); canvas.setPointerCapture(e.pointerId);
  closeSettings();
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()]; finishDrag();
    gesture = { type: "pinch", d0: Math.hypot(a.x - b.x, a.y - b.y), s0: state.mode === "vetorial" ? scene().s : cam().s, world: state.mode === "vetorial" ? null : toWorld((a.x + b.x) / 2, (a.y + b.y) / 2) };
    return;
  }
  if (pointers.size > 2) return;
  if (state.mode === "vetorial") { gesture = { type: "orbit", start: p, yaw: scene().yaw, pitch: scene().pitch }; canvas.classList.add("is-grabbing"); return; }
  const touch = e.pointerType === "touch";
  const h = e.button === 0 && state.tool !== "pan" ? hit(p.x, p.y, touch) : null; // "Mover vista" só move a vista
  if (h) {
    selectVec(h.v.id);
    if (h.part === "select") { gesture = { type: "pan", start: p, cam0: { ...cam() }, moved: false, keepSel: true }; return; }
    beginChange();
    const w = toWorld(p.x, p.y);
    gesture = { type: "drag", id: h.v.id, part: h.part, dx: (h.part === "tip" ? h.v.ox + h.v.x : h.v.ox) - w.x, dy: (h.part === "tip" ? h.v.oy + h.v.y : h.v.oy) - w.y, moved: false };
    canvas.classList.add("is-grabbing");
    stopAnim();
    return;
  }
  const canDraw = state.tool === "draw" && e.button === 0 && (state.mode === "explorar" || (state.mode === "fisica" && scene().app === "forcas"));
  if (canDraw) {
    const list = vectors();
    const limit = state.mode === "explorar" ? 8 : 6;
    if (list.length < limit) {
      beginChange();
      const w = toWorld(p.x, p.y);
      const name = nextLetter(list);
      const v = state.mode === "explorar" ? vec(name, 0, 0, snap(w.x), snap(w.y)) : vec(name, 0, 0, 0, 0, { label: `F${["₁", "₂", "₃", "₄", "₅", "₆"][list.length]}` });
      list.push(v); scene().selectedId = v.id;
      gesture = { type: "create", id: v.id, start: p, moved: false };
      canvas.classList.add("is-grabbing");
      changed(true);
      return;
    }
    announce("Limite de vetores atingido. Exclua um para criar outro.");
  }
  gesture = { type: "pan", start: p, cam0: { ...cam() }, moved: false };
  canvas.classList.add("is-grabbing");
});
canvas.addEventListener("pointermove", (e) => {
  const p = stagePoint(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
  if (state.mode !== "vetorial") showCursor(p);
  if (!gesture) { hover(p); return; }
  if (gesture.type === "pinch" && pointers.size >= 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (state.mode === "vetorial") { scene().s = clamp(gesture.s0 * d / Math.max(gesture.d0, 1), 10, 120); needsDraw = true; return; }
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, c = cam();
    c.s = clamp(gesture.s0 * d / Math.max(gesture.d0, 1), 8, 400); c.x = gesture.world.x - (mid.x - W / 2) / c.s; c.y = gesture.world.y + (mid.y - H / 2) / c.s; needsDraw = true; return;
  }
  if (gesture.type === "orbit") { const s = scene(); s.yaw = gesture.yaw - (p.x - gesture.start.x) * 0.01; s.pitch = clamp(gesture.pitch + (p.y - gesture.start.y) * 0.01, -1.45, 1.45); needsDraw = true; return; }
  if (gesture.type === "pan") { const dx = p.x - gesture.start.x, dy = p.y - gesture.start.y; if (Math.hypot(dx, dy) > 3) gesture.moved = true; const c = cam(); c.x = gesture.cam0.x - dx / c.s; c.y = gesture.cam0.y + dy / c.s; needsDraw = true; return; }
  const v = vectors().find((q) => q.id === gesture.id); if (!v) return;
  const w = toWorld(p.x, p.y);
  if (gesture.type === "create") {
    if (Math.hypot(p.x - gesture.start.x, p.y - gesture.start.y) > 4) gesture.moved = true;
    v.x = snap(w.x) - v.ox; v.y = snap(w.y) - v.oy;
    if (state.mode === "fisica") { v.x = snap(w.x); v.y = snap(w.y); }
  } else if (gesture.part === "tip") {
    gesture.moved = true;
    const raw = v.id === -1; // força inclinada: F e θ já são arredondados em setTip
    const tx = raw ? w.x + gesture.dx : snap(w.x + gesture.dx), ty = raw ? w.y + gesture.dy : snap(w.y + gesture.dy);
    setTip(v, tx, ty);
  } else {
    gesture.moved = true;
    const nx = snap(w.x + gesture.dx), ny = snap(w.y + gesture.dy);
    if (canEditChain()) moveChainTail(v, nx, ny); else { v.ox = nx; v.oy = ny; }
  }
  changed(false);
});
function setTip(v, tx, ty) {
  if (v.id === -1) { // força inclinada: a ponta muda F e θ
    const p = scene().inclinada, x = tx - v.ox, y = ty - v.oy;
    p.F = clamp(Math.round(Math.hypot(x, y) * PHYS.inclinada.scale * 10) / 10, 0, 60);
    const t = Math.atan2(y, x); p.theta = clamp(Math.round(radToDeg(t)), -90, 90);
    return;
  }
  v.x = tx - v.ox; v.y = ty - v.oy;
  if (canEditChain()) relinkChain();
}
function moveChainTail(v, nx, ny) { const L = scene().desloc.vectors; if (L[0] === v) { const dx = nx - v.ox, dy = ny - v.oy; for (const q of L) { q.ox += dx; q.oy += dy; } } }
function relinkChain() { const L = scene().desloc.vectors; for (let i = 1; i < L.length; i++) { L[i].ox = L[i - 1].ox + L[i - 1].x; L[i].oy = L[i - 1].oy + L[i - 1].y; } }
function finishDrag() {
  if (gesture?.type === "create") {
    const v = vectors().find((q) => q.id === gesture.id);
    if (v && !gesture.moved) { // um clique cria um vetor padrão a partir do ponto
      if (state.mode === "fisica") { v.x = 2; v.y = 1.5; } else { const st = snapStep() || 1; v.x = 3 * st; v.y = 2 * st; }
    }
    if (v && mag(v) < 1e-9) { v.x = 2; v.y = 1; }
    announce(v ? `${vname(v)} criado: (${fmt(v.x)}, ${fmt(v.y)}).` : "");
  }
  gesture = null; canvas.classList.remove("is-grabbing");
  commitChange(); changed(true);
}
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (gesture?.type === "pinch") { if (pointers.size < 2) gesture = null; return; }
  if (gesture?.type === "pan" && !gesture.moved && !gesture.keepSel) selectVec(null);
  if (gesture?.type === "drag" || gesture?.type === "create") { const v = selectedVec(); if (v) announce(`${vname(v)} = (${fmt(v.x)}, ${fmt(v.y)}), módulo ${fmt(mag(v))}, ângulo ${angText(angOf(v), 1)}.`); }
  finishDrag();
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);
canvas.addEventListener("pointerleave", () => { cursorBox.hidden = true; });
canvas.addEventListener("wheel", (e) => { e.preventDefault(); const p = stagePoint(e); zoomAt(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)), p.x, p.y); }, { passive: false });
function hover(p) {
  if (state.mode === "vetorial") { canvas.className = "is-grab"; return; }
  const h = hit(p.x, p.y, false);
  canvas.className = h ? (h.part === "tip" ? "is-tip" : h.part === "select" ? "" : "is-grab") : state.tool === "draw" && (state.mode === "explorar" || (state.mode === "fisica" && scene().app === "forcas")) ? "is-draw" : "is-grab";
}
function showCursor(p) {
  const w = toWorld(p.x, p.y), u = state.mode === "fisica" ? (scene().app === "desloc" ? " km" : scene().app === "lanc" ? " m" : "") : "";
  if (state.mode === "fisica" && !u) { cursorBox.hidden = true; return; }
  cursorBox.hidden = false; cursorBox.textContent = `x = ${fmt(w.x)}${u} · y = ${fmt(w.y)}${u}`;
}

canvas.addEventListener("keydown", (e) => {
  const v = selectedVec(), k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); doRedo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === "s") { e.preventDefault(); saveConfig(); return; }
  const step = (snapStep() || 0.5) * (e.shiftKey ? 0.2 : 1);
  const mv = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, step], arrowdown: [0, -step] }[k];
  if (mv && v && !v.locked && state.mode !== "vetorial") {
    e.preventDefault();
    record(() => { if (e.altKey && !v.tipOnly) { if (canEditChain()) moveChainTail(v, v.ox + mv[0], v.oy + mv[1]); else { v.ox += mv[0]; v.oy += mv[1]; } } else setTip(v, v.ox + v.x + mv[0], v.oy + v.y + mv[1]); });
    announce(`${vname(v)} = (${fmt(v.x)}, ${fmt(v.y)}).`); return;
  }
  if (k === "n") { e.preventDefault(); const L = vectors().filter((q) => !q.hidden); if (!L.length) return; const i = L.findIndex((q) => q.id === scene().selectedId); selectVec(L[(i + 1) % L.length].id); const s = selectedVec(); announce(`${vname(s)} selecionado: (${fmt(s.x)}, ${fmt(s.y)}).`); }
  else if (k === "i" && v) { e.preventDefault(); act("invert"); }
  else if (k === "d" && v) { e.preventDefault(); act("duplicate"); }
  else if (k === "h" && v) { e.preventDefault(); act("hide"); }
  else if ((e.key === "Delete" || e.key === "Backspace") && v) { e.preventDefault(); act("remove"); }
  else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomAt(1.2); }
  else if (e.key === "-") { e.preventDefault(); zoomAt(1 / 1.2); }
  else if (e.key === "0") { e.preventDefault(); fitView(defaultBox()); }
  else if (e.key === "Escape") selectVec(null);
});

/* ——————————————————— ações ——————————————————— */
function selectVec(id) { if (scene().selectedId === id) return; scene().selectedId = id; renderPanel(); needsDraw = true; }
function act(name, arg) {
  const v = selectedVec(); const list = vectors();
  if (name === "invert" && v) { record(() => { if (v.id === -1) { const p = scene().inclinada; p.theta = p.theta > 0 ? p.theta - 180 : p.theta + 180; p.theta = clamp(p.theta, -90, 90); } else { v.x = -v.x || 0; v.y = -v.y || 0; if (canEditChain()) relinkChain(); } }); announce(`Sentido de ${vname(v)} invertido: agora (${fmt(v.x)}, ${fmt(v.y)}).`); }
  else if (name === "duplicate" && v && list.length < 8 && state.mode === "explorar") { const n = nextLetter(list); if (!n) return; record(() => { const c = vec(n, v.x, v.y, v.ox + 1, v.oy - 1); list.push(c); scene().selectedId = c.id; }); renderPanel(); announce(`${n} criado como cópia de ${vname(v)}.`); }
  else if (name === "hide" && v) { record(() => { v.hidden = !v.hidden; }); renderPanel(); }
  else if (name === "remove" && v && canRemove()) { record(() => { const i = list.indexOf(v); list.splice(i, 1); scene().selectedId = null; if (canEditChain()) relinkChain(); }); renderPanel(); announce(`${vname(v)} excluído.`); }
  else if (name === "add") addVector();
  else if (name === "clear") clearPlane();
}
function canRemove() { if (state.mode === "explorar") return true; if (state.mode === "fisica") return (scene().app === "forcas" || scene().app === "desloc") && vectors().length > 1; return false; }
function addVector() {
  const list = vectors();
  if (state.mode === "explorar") {
    if (list.length >= 8) return announce("Limite de 8 vetores.");
    const n = nextLetter(list), c = toWorld(freeArea().right / 2, H / 2), st = snapStep() || 1;
    record(() => { const v = vec(n, 3 * st, 2 * st, snap(c.x - 1), snap(c.y - 1)); list.push(v); scene().selectedId = v.id; });
    renderPanel(); announce(`${n} criado.`);
  } else if (state.mode === "fisica" && scene().app === "forcas") {
    if (list.length >= 6) return;
    record(() => { const n = nextLetter(list); const v = vec(n, 2, -1, 0, 0, { label: `F${["₁", "₂", "₃", "₄", "₅", "₆"][list.length]}` }); list.push(v); scene().selectedId = v.id; }); renderPanel();
  } else if (state.mode === "fisica" && scene().app === "desloc") {
    if (list.length >= 5) return;
    record(() => { const last = list[list.length - 1]; const n = nextLetter(list); const v = vec(n, 1, -2, last.ox + last.x, last.oy + last.y, { label: `d${["₁", "₂", "₃", "₄", "₅"][list.length]}` }); list.push(v); scene().selectedId = v.id; }); renderPanel();
  }
}
function clearPlane() {
  if (state.mode === "explorar") { record(() => { scene().vectors = []; scene().selectedId = null; }); renderPanel(); announce("Plano limpo. Arraste no plano para desenhar um vetor."); }
  else resetMode();
}
function resetMode() {
  beginChange();
  if (state.mode === "desafios") { const s = state.scenes.desafios; loadChallenge(s.id, s.seed); }
  else if (state.mode === "fisica") { const app = scene().app; state.scenes.fisica = DEFAULTS.fisica(); state.scenes.fisica.app = app; }
  else state.scenes[state.mode] = DEFAULTS[state.mode]();
  commitChange(); state.anim = null; cam().fitted = false; changed(true); renderPanel(); announce("Experimento reiniciado.");
}

function changed(full) {
  needsDraw = true;
  if (full) renderPanel(); else syncPanel();
  scheduleSummary();
}

/* ——————————————————— painel ——————————————————— */
const hintsByMode = {
  explorar: "Arraste no plano para desenhar um vetor. Arraste a ponta para mudar módulo e direção; arraste a cauda ou o corpo para mudar o ponto de aplicação.",
  operacoes: "Escolha a operação no painel. Mova A e B e veja o resultado mudar. Use ▶ para ver a construção passo a passo.",
  escalar: "Arraste as pontas de A e B. Observe o ângulo entre eles e o sinal do produto escalar.",
  vetorial: "Arraste o fundo para girar a vista 3D. Mude as componentes no painel: A × B é sempre perpendicular a A e a B.",
  fisica: "Escolha uma aplicação no painel. Arraste as pontas das forças ou use os controles.",
  desafios: "Escolha um desafio, resolva no plano ou no painel e clique em Verificar."
};
function mathBox(lines, cls = "") { return `<div class="vx-math ${cls}">${lines.map((l) => `<p>${l}</p>`).join("")}</div>`; }
function rangeRow(key, text, min, max, step, value, out) { return `<label class="sim-range">${text} <output data-o="${key}">${out}</output><input type="range" data-p="${key}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`; }
function numField(key, text, value, attrs = "") { return `<label class="vx-field"><span>${text}</span><input type="text" inputmode="decimal" data-f="${key}" value="${esc(value)}" ${attrs} autocomplete="off" spellcheck="false"></label>`; }

function vectorListCard() {
  const list = vectors(); const sel = scene().selectedId;
  const canAdd = state.mode === "explorar" && list.length < 8;
  return `<section class="sim-card"><h2>Vetores <span class="vx-count">${list.length}</span></h2>
    <ul class="vx-list">${list.map((v) => `<li class="${v.id === sel ? "is-sel" : ""}${v.hidden ? " is-hidden" : ""}"><button type="button" class="vx-chip" data-sel="${v.id}" aria-pressed="${v.id === sel}"><i style="--c:${v.color}"></i><b>${esc(vname(v))}</b><span>(${fmt(v.x * K(v))}, ${fmt(v.y * K(v))})${U(v) ? " " + U(v) : ""}</span></button>${state.mode === "explorar" ? `<button type="button" class="vx-eye" data-eye="${v.id}" aria-pressed="${!v.hidden}" title="${v.hidden ? "Mostrar" : "Ocultar"} ${esc(vname(v))}">${v.hidden ? "◌" : "◉"}<span class="sr-only">${v.hidden ? "Mostrar" : "Ocultar"} ${esc(vname(v))}</span></button>` : ""}</li>`).join("")}</ul>
    ${state.mode === "explorar" ? `<div class="sim-btn-row"><button type="button" class="sim-btn" data-act="add" ${canAdd ? "" : "disabled"}>＋ Novo vetor</button><button type="button" class="sim-btn" data-act="clear" ${list.length ? "" : "disabled"}>Limpar plano</button></div>` : ""}
  </section>`;
}
function editorCard(v, { full = true } = {}) {
  if (!v) return `<section class="sim-card"><h2>Vetor selecionado</h2><p>Toque em um vetor no plano ou na lista para editar. ${state.mode === "explorar" ? "Arraste num ponto vazio para desenhar um novo." : ""}</p></section>`;
  const t = angOf(v), deg = state.settings.angleUnit === "deg";
  const tVal = t === null ? "" : deg ? fmt(radToDeg(t), 2) : fmt(t, 4);
  const locked = v.locked;
  return `<section class="sim-card vx-editor" style="--c:${v.color}">
    <h2>Vetor selecionado</h2>
    <div class="vx-name-row"><i style="--c:${v.color}"></i>${full && state.mode === "explorar" ? `<label class="vx-field vx-name"><span class="sr-only">Nome</span><input type="text" data-f="name" value="${esc(v.name)}" maxlength="8" aria-label="Renomear vetor"></label>` : `<b class="vx-big">${esc(vname(v))}</b>`}</div>
    <div class="vx-grid2">${numField("x", `${esc(vname(v))}<sub>x</sub>${U(v) ? ` (${U(v)})` : ""}`, fmt(v.x * K(v), 3), locked ? "disabled" : "")}${numField("y", `${esc(vname(v))}<sub>y</sub>${U(v) ? ` (${U(v)})` : ""}`, fmt(v.y * K(v), 3), locked ? "disabled" : "")}
    ${numField("m", `|${esc(vname(v))}| (módulo${U(v) ? ", " + U(v) : ""})`, fmt(mag(v) * K(v), 3), locked ? "disabled" : "")}${numField("t", `θ (${deg ? "graus" : "rad"})`, tVal, locked ? "disabled" : "")}
    ${full ? `${numField("ox", "origem x", fmt(v.ox, 3), locked ? "disabled" : "")}${numField("oy", "origem y", fmt(v.oy, 3), locked ? "disabled" : "")}` : ""}</div>
    ${full && !locked ? `<div class="sim-btn-row"><button type="button" class="sim-btn" data-act="invert" title="Inverter sentido (I)">⇄ Inverter sentido</button>${state.mode === "explorar" ? `<button type="button" class="sim-btn" data-act="duplicate" title="Duplicar (D)">⧉ Duplicar</button><button type="button" class="sim-btn" data-act="hide" title="Ocultar (H)">${v.hidden ? "Mostrar" : "Ocultar"}</button><button type="button" class="sim-btn is-danger" data-act="remove" title="Excluir (Delete)">Excluir</button>` : ""}</div>` : ""}
  </section>`;
}
function vectorSteps(v) {
  const n = esc(vname(v)), m = mag(v), t = angOf(v), q = quadrant(v);
  const lines = [`|${n}| = √(${n}x² + ${n}y²) = √(${par(v.x)}² + ${par(v.y)}²) = √${fmt(v.x * v.x + v.y * v.y, 3)} = <b>${fmt(m, 3)}</b>`];
  if (t === null) lines.push("Vetor nulo: módulo 0 e direção indefinida (não há seta para apontar).");
  else if (typeof q === "number") {
    const alpha = Math.atan(Math.abs(v.y) / Math.abs(v.x));
    const rule = { 1: "θ = α", 2: "θ = 180° − α", 3: "θ = 180° + α", 4: "θ = 360° − α" }[q];
    lines.push(`Ângulo de referência: α = arctan(|${n}y| / |${n}x|) = arctan(${fmt(Math.abs(v.y))} / ${fmt(Math.abs(v.x))}) = ${fmt(radToDeg(alpha), 2)}°`);
    lines.push(`${n}x ${v.x > 0 ? ">" : "<"} 0 e ${n}y ${v.y > 0 ? ">" : "<"} 0 → ${q}º quadrante → ${rule} = <b>${angText(t)}</b>${state.settings.angleUnit === "rad" ? ` (${fmt(radToDeg(t), 2)}°)` : ` (${fmt(t, 4)} rad)`}`);
  } else lines.push(`O vetor está ${quadText(q)}: θ = <b>${angText(t)}</b>.`);
  if (t !== null) lines.push(`Conferindo: ${n}x = |${n}|·cos θ = ${fmt(m)}·cos ${fmt(radToDeg(t), 2)}° = ${fmt(m * Math.cos(t))} · ${n}y = |${n}|·sen θ = ${fmt(m * Math.sin(t))}`);
  if (t !== null) lines.push(`Invertendo o sentido: −${n} = (${fmt(-v.x || 0)}, ${fmt(-v.y || 0)}). As duas componentes trocam de sinal, o módulo continua ${fmt(m)} e o ângulo muda 180° (→ ${fmt(normalizeDeg(radToDeg(t) + 180), 2)}°).`);
  return lines;
}
function learnCard(title, body, open = state.learn) {
  return `<details class="sim-card vx-learn" ${open ? "open" : ""}><summary><h2>Entenda: ${title}</h2></summary>${body}</details>`;
}
function modeSwitch() {
  return `<div class="vx-seg" role="radiogroup" aria-label="Modo"><button type="button" role="radio" data-learn="0" aria-checked="${!state.learn}">Livre</button><button type="button" role="radio" data-learn="1" aria-checked="${state.learn}">Aprender</button></div>`;
}
function showCard() {
  return `<section class="sim-card"><h2>Mostrar</h2>
    <label class="sim-switch"><input type="checkbox" data-view="components" ${state.view.components ? "checked" : ""}><span>Componentes x e y</span></label>
    <label class="sim-switch"><input type="checkbox" data-view="labels" ${state.view.labels ? "checked" : ""}><span>Módulo e ângulo</span></label>
    <label class="sim-switch"><input type="checkbox" data-view="coords" ${state.view.coords ? "checked" : ""}><span>Coordenadas</span></label>
  </section>`;
}

function renderPanel() {
  const m = state.mode, v = selectedVec();
  let html = modeSwitch();
  if (m === "explorar") {
    html += vectorListCard() + editorCard(v);
    if (v) html += `<details class="sim-card vx-steps" ${state.learn ? "open" : ""}><summary><h2>Como calcular (${esc(vname(v))})</h2></summary><div data-o="steps">${mathBox(vectorSteps(v))}</div></details>`;
    html += showCard();
    html += learnCard("módulo, direção e sentido", `<p><b>Módulo</b> é o tamanho da seta. Pelo teorema de Pitágoras, as componentes são os catetos e o módulo é a hipotenusa: |V|² = Vx² + Vy².</p>
      <p><b>Direção</b> é a reta que contém a seta; o ângulo θ é medido a partir do eixo x positivo, no sentido anti-horário. <b>Sentido</b> é para onde a ponta aponta: −V tem a mesma direção e o sentido oposto.</p>
      <p><b>Componentes:</b> Vx = |V|·cos θ e Vy = |V|·sen θ. O sinal de cada componente indica o quadrante.</p>
      <p class="vx-example"><b>Exemplo resolvido.</b> V = (−3, 4): |V| = √(9 + 16) = 5. α = arctan(4/3) ≈ 53,13°; Vx &lt; 0 e Vy &gt; 0 (2º quadrante), então θ = 180° − 53,13° = 126,87°.</p>`);
  } else if (m === "operacoes") html += opsPanel();
  else if (m === "escalar") html += dotPanel();
  else if (m === "vetorial") html += crossPanel();
  else if (m === "fisica") html += physPanel();
  else if (m === "desafios") html += challengePanel();
  panel.innerHTML = html;
  $("#sim-selected-title") && ($("#sim-selected-title").textContent = "");
  syncPanel();
  syncHistoryButtons();
  updateToolbox();
}

/* textos que mudam ao vivo, sem refazer o painel (para não perder o foco) */
function setOut(key, html) { const el = panel.querySelector(`[data-o="${key}"]`); if (el && el.innerHTML !== html) el.innerHTML = html; }
function syncPanel() {
  const v = selectedVec();
  if (v) {
    const t = angOf(v), deg = state.settings.angleUnit === "deg";
    const vals = { x: fmt(v.x * K(v), 3), y: fmt(v.y * K(v), 3), m: fmt(mag(v) * K(v), 3), t: t === null ? "" : deg ? fmt(radToDeg(t), 2) : fmt(t, 4), ox: fmt(v.ox, 3), oy: fmt(v.oy, 3) };
    for (const [k, val] of Object.entries(vals)) { const el = panel.querySelector(`[data-f="${k}"]`); if (el && document.activeElement !== el) el.value = val; }
    setOut("steps", mathBox(vectorSteps(v)));
  }
  $$(".vx-chip", panel).forEach((b) => { const q = vectors().find((x) => x.id === Number(b.dataset.sel)); if (q) b.querySelector("span").textContent = `(${fmt(q.x * K(q))}, ${fmt(q.y * K(q))})${U(q) ? " " + U(q) : ""}`; });
  if (state.mode === "operacoes") setOut("opmath", opsMath());
  if (state.mode === "escalar") setOut("dotmath", dotMath());
  if (state.mode === "vetorial") setOut("crossmath", crossMath());
  if (state.mode === "fisica") setOut("physmath", physMath());
}

panel.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.sel) { selectVec(Number(b.dataset.sel)); return; }
  if (b.dataset.eye) { const v = vectors().find((q) => q.id === Number(b.dataset.eye)); if (v) { record(() => { v.hidden = !v.hidden; }); renderPanel(); } return; }
  if (b.dataset.learn) { state.learn = b.dataset.learn === "1"; persistPrefs(); renderPanel(); needsDraw = true; announce(state.learn ? "Modo de aprendizagem: explicações abertas e componentes à mostra." : "Modo livre."); return; }
  if (b.dataset.act) { act(b.dataset.act); return; }
  if (b.dataset.op) { record(() => { scene().op.kind = b.dataset.op; }); state.anim = null; renderPanel(); return; }
  if (b.dataset.method) { record(() => { scene().op.method = b.dataset.method; }); state.anim = null; renderPanel(); return; }
  if (b.dataset.app) { scene().app = b.dataset.app; state.anim = null; renderPanel(); syncPlayButton(); needsDraw = true; hintText.textContent = PHYS_HINTS[b.dataset.app]; return; }
  if (b.dataset.preset) { record(() => presets3D[b.dataset.preset]()); renderPanel(); return; }
  if (b.dataset.k) { record(() => { scene().op.k = b.dataset.k; }); renderPanel(); return; }
  if (b.dataset.do) { doAction(b.dataset.do, b); return; }
  if (b.dataset.ch) { record(() => loadChallenge(b.dataset.ch, 1)); renderPanel(); fitView(defaultBox()); return; }
});
panel.addEventListener("focusin", (e) => { if (e.target.matches("input[data-f], input[data-p], input[data-c]")) beginChange(); });
panel.addEventListener("focusout", (e) => { if (e.target.matches("input[data-f], input[data-p], input[data-c]")) { commitChange(); syncPanel(); } });
panel.addEventListener("change", (e) => {
  const t = e.target;
  if (t.matches("[data-view]")) { state.view[t.dataset.view] = t.checked; persistPrefs(); needsDraw = true; return; }
  if (t.matches("select[data-opsel]")) { record(() => { scene().op[t.dataset.opsel] = t.value; }); renderPanel(); return; }
  if (t.matches("input[data-p]")) { commitChange(); renderPanel(); return; }
  if (t.matches("input[data-bool]")) { record(() => { physParams()[t.dataset.bool] = t.checked; }); return; }
});
panel.addEventListener("input", (e) => {
  const t = e.target;
  if (t.matches("input[data-f]")) { applyField(t.dataset.f, t.value, t); return; }
  if (t.matches("input[data-p]")) { applyParam(t.dataset.p, Number(t.value)); return; }
  if (t.matches("input[data-c]")) { const [w, c] = t.dataset.c.split("."); const n = parseScalar(t.value); if (Number.isFinite(n)) { beginChange(); scene()[w][c] = clamp(n, -20, 20); t.classList.remove("is-bad"); needsDraw = true; syncPanel(); } else t.classList.add("is-bad"); return; }
  if (t.matches("input[data-ans]")) { state.scenes.desafios.answers[t.dataset.ans] = t.value; return; }
  if (t.matches("input[data-kin]")) { const k = parseScalar(t.value); t.classList.toggle("is-bad", !Number.isFinite(k)); if (Number.isFinite(k)) { beginChange(); scene().op.k = t.value; needsDraw = true; syncPanel(); const r = panel.querySelector('[data-p="k"]'); if (r) r.value = clamp(k, -3, 3); setOut("k", fmt(k, 3)); } return; }
});
function applyField(key, raw, input) {
  const v = selectedVec(); if (!v || v.locked) return;
  if (key === "name") { const n = raw.trim(); if (n) { beginChange(); v.name = n.slice(0, 8); needsDraw = true; $$(".vx-chip", panel).forEach((b) => { if (Number(b.dataset.sel) === v.id) b.querySelector("b").textContent = v.name; }); } return; }
  const n = parseScalar(raw); input.classList.toggle("is-bad", !Number.isFinite(n)); if (!Number.isFinite(n)) return;
  beginChange();
  if (v.id === -1) { // força inclinada (unidades físicas no painel)
    const p = scene().inclinada, sc = PHYS.inclinada.scale;
    if (key === "m") p.F = clamp(n * 1, 0, 60);
    else if (key === "t") p.theta = clamp(state.settings.angleUnit === "deg" ? n : radToDeg(n), -90, 90);
    else if (key === "x" || key === "y") { const x = key === "x" ? n / sc : v.x, y = key === "y" ? n / sc : v.y; setTip(v, v.ox + x, v.oy + y); }
  } else if (key === "x") v.x = n / K(v); else if (key === "y") v.y = n / K(v);
  else if (key === "ox") { if (canEditChain()) moveChainTail(v, n, v.oy); else v.ox = n; }
  else if (key === "oy") { if (canEditChain()) moveChainTail(v, v.ox, n); else v.oy = n; }
  else if (key === "m" || key === "t") {
    const m = key === "m" ? Math.abs(n) / K(v) : mag(v);
    const t = key === "t" ? (state.settings.angleUnit === "deg" ? degToRad(n) : n) : (angOf(v) ?? 0);
    const c = fromPolar(m, t); v.x = c.x; v.y = c.y;
  }
  if (canEditChain()) relinkChain();
  needsDraw = true; syncPanel(); scheduleSummary();
}
function physParams() { const s = scene(); return s[s.app]; }
function applyParam(key, n) {
  beginChange();
  if (state.mode === "operacoes" && key === "k") { scene().op.k = String(n); setOut("k", fmt(n, 2)); const ki = panel.querySelector("[data-kin]"); if (ki) ki.value = fmt(n, 2); }
  else if (state.mode === "fisica") { physParams()[key] = n; setOut(key, physOut(key, n)); if (scene().app === "lanc" && key !== "t") { const p = scene().lanc; p.t = Math.min(p.t, flightTime(p)); const r = panel.querySelector('[data-p="t"]'); if (r) { r.max = flightTime(p).toFixed(2); r.value = p.t; } cam().fitted = false; } }
  needsDraw = true; syncPanel(); scheduleSummary();
}
function doAction(what) {
  const s = scene();
  if (what === "build") { startAnim(); return; }
  if (what === "make-opposite") { const { A, B } = opOperands(); record(() => { B.x = -A.x || 0; B.y = -A.y || 0; }); announce(`${vname(B)} agora é o oposto de ${vname(A)}.`); return; }
  if (what === "perp") { const { A, B } = dotInfo(); record(() => { const m = mag(B) || mag(A); const t = (angOf(A) ?? 0) + Math.PI / 2; const c = fromPolar(m, t); B.x = c.x; B.y = c.y; }); return; }
  if (what === "balance") { const r = opResult(); if (!r || mag(r) < 1e-9) return; const L = s.forcas.vectors; if (L.length >= 6) return announce("Limite de 6 forças."); record(() => { const n = nextLetter(L); const v = vec(n, -r.x, -r.y, 0, 0, { label: `F${["₁", "₂", "₃", "₄", "₅", "₆"][L.length]}` }); L.push(v); s.selectedId = v.id; }); announce("Força de equilíbrio adicionada: agora a resultante é nula."); return; }
  if (what === "check") { checkChallenge(); return; }
  if (what === "new") { record(() => loadChallenge(state.scenes.desafios.id, state.scenes.desafios.seed + 1)); renderPanel(); fitView(defaultBox()); return; }
  if (what === "solution") { state.scenes.desafios.showSolution = true; revealChallenge(); renderPanel(); needsDraw = true; return; }
  if (what === "play") { togglePlay(); return; }
}

/* ——— operações ——— */
function opsPanel() {
  const s = scene(), op = s.op, { A, B } = opOperands();
  const names = s.vectors.map((v) => v.name);
  const sel = (key, val) => `<select class="vx-select" data-opsel="${key}" aria-label="${key === "a" ? "Primeiro vetor" : "Segundo vetor"}">${names.map((n) => `<option ${n === val ? "selected" : ""}>${n}</option>`).join("")}</select>`;
  const k = parseScalar(op.k);
  let html = `<section class="sim-card"><h2>Operação</h2>
    <div class="vx-seg vx-seg4" role="radiogroup" aria-label="Operação">${[["soma", "Soma"], ["subtracao", "Subtração"], ["escalar", "k · A"], ["opostos", "Opostos"]].map(([k2, t]) => `<button type="button" role="radio" data-op="${k2}" aria-checked="${op.kind === k2}">${t}</button>`).join("")}</div>
    <div class="vx-oprow">${op.kind === "escalar" ? `<span>vetor</span>${sel("a", op.a)}` : `${sel("a", op.a)}<span>${op.kind === "subtracao" ? "−" : "+"}</span>${sel("b", op.b)}`}</div>`;
  if (op.kind === "soma") html += `<div class="vx-seg" role="radiogroup" aria-label="Método gráfico"><button type="button" role="radio" data-method="ponta" aria-checked="${op.method === "ponta"}">Ponta com cauda</button><button type="button" role="radio" data-method="paralelogramo" aria-checked="${op.method === "paralelogramo"}">Paralelogramo</button></div>`;
  if (op.kind === "escalar") html += `${rangeRow("k", "Escalar k", -3, 3, 0.25, clamp(Number.isFinite(k) ? k : 1, -3, 3), fmt(k, 3))}
    <label class="vx-field vx-wide"><span>ou digite k (aceita frações, como 1/2 ou −3/4)</span><input type="text" data-kin value="${esc(op.k)}" inputmode="decimal"></label>
    <div class="sim-btn-row">${["-2", "-1", "-1/2", "1/2", "2", "3"].map((q) => `<button type="button" class="sim-btn" data-k="${q}">${q.replace("-", "−")}</button>`).join("")}</div>`;
  if (op.kind === "opostos") html += `<div class="sim-btn-row"><button type="button" class="sim-btn" data-do="make-opposite">Tornar ${esc(op.b)} = −${esc(op.a)}</button></div>`;
  if (op.kind === "soma" || op.kind === "subtracao") html += `<div class="sim-btn-row"><button type="button" class="sim-btn vx-primary" data-do="build">▶ Construir passo a passo</button></div>`;
  html += `</section><section class="sim-card"><h2>Desenvolvimento</h2><div data-o="opmath">${opsMath()}</div></section>`;
  html += editorCard(selectedVec(), { full: true });
  html += showCard();
  html += learnCard(op.kind === "soma" ? "adição de vetores" : op.kind === "subtracao" ? "subtração" : op.kind === "escalar" ? "multiplicação por escalar" : "vetores opostos", {
    soma: `<p><b>Ponta com cauda:</b> desloque B (sem girar) até a cauda dele ficar na ponta de A. A resultante vai da cauda de A até a ponta de B.</p><p><b>Paralelogramo:</b> coloque A e B na mesma origem e complete o paralelogramo; a diagonal que sai da origem é A + B. Os dois métodos dão o mesmo vetor.</p><p>Pelas componentes: R = (Ax + Bx, Ay + By). Em geral |A + B| ≠ |A| + |B|; só são iguais quando A e B têm a mesma direção e o mesmo sentido.</p><p class="vx-example"><b>Exemplo.</b> A = (4, 1) e B = (1, 3): R = (5, 4), |R| = √41 ≈ 6,40, enquanto |A| + |B| ≈ 4,12 + 3,16 = 7,28.</p>`,
    subtracao: `<p>A − B = A + (−B): inverta o sentido de B e some a A. Quando A e B saem do mesmo ponto, A − B vai da ponta de B até a ponta de A.</p><p>A subtração não é comutativa: B − A = −(A − B).</p><p class="vx-example"><b>Exemplo.</b> A = (4, 1), B = (1, 3): A − B = (3, −2).</p>`,
    escalar: `<p>k·A multiplica as duas componentes por k. O módulo fica |k|·|A|. Se k &gt; 0 o sentido se mantém; se k &lt; 0 o sentido se inverte; se k = 0 o resultado é o vetor nulo. A direção nunca muda.</p><p class="vx-example"><b>Exemplo.</b> −½·(4, 2) = (−2, −1): metade do tamanho, sentido contrário.</p>`,
    opostos: `<p>Dois vetores são opostos quando têm o mesmo módulo e a mesma direção, mas sentidos contrários: B = −A. A soma deles é o vetor nulo — é o que acontece com duas forças que se equilibram.</p>`
  }[op.kind]);
  return html;
}
function opsMath() {
  const s = scene(), op = s.op, { A, B } = opOperands(); if (!A) return "";
  const a = esc(vname(A)), b = B ? esc(vname(B)) : "";
  const r = opResult();
  if (op.kind === "escalar") {
    const k = parseScalar(op.k); if (!Number.isFinite(k)) return mathBox(["Digite um número válido para k."]);
    const sense = k > 0 ? "mesmo sentido de " + a : k < 0 ? "sentido oposto ao de " + a : "vetor nulo (sem sentido)";
    return mathBox([`${fmt(k, 3)}·${a} = (${fmt(k, 3)}·${par(A.x)}, ${fmt(k, 3)}·${par(A.y)}) = <b>(${fmt(r.x, 3)}, ${fmt(r.y, 3)})</b>`,
      `|${fmt(k, 3)}·${a}| = |${fmt(k, 3)}|·|${a}| = ${fmt(Math.abs(k), 3)} · ${fmt(mag(A), 3)} = <b>${fmt(mag(r), 3)}</b>`,
      `Direção: a mesma de ${a}. Sentido: ${sense}.`, k !== 0 && Math.abs(k) < 1 ? "Como |k| &lt; 1, o vetor encolhe." : Math.abs(k) > 1 ? "Como |k| &gt; 1, o vetor estica." : ""].filter(Boolean));
  }
  const sign = op.kind === "subtracao" ? "−" : "+", nm = `${a} ${sign} ${b}`;
  const lines = [];
  if (op.kind === "subtracao") lines.push(`${nm} = ${a} + (−${b}), com −${b} = (${fmt(-B.x || 0)}, ${fmt(-B.y || 0)})`);
  lines.push(`R<sub>x</sub> = ${a}x ${sign} ${b}x = ${par(A.x)} ${sign} ${par(B.x)} = <b>${fmt(r.x, 3)}</b>`);
  lines.push(`R<sub>y</sub> = ${a}y ${sign} ${b}y = ${par(A.y)} ${sign} ${par(B.y)} = <b>${fmt(r.y, 3)}</b>`);
  const m = mag(r), t = angOf(r);
  lines.push(`|R| = √(${par(r.x, 3)}² + ${par(r.y, 3)}²) = <b>${fmt(m, 3)}</b>`);
  lines.push(t === null ? "R é o vetor nulo: os vetores se cancelam." : `θ<sub>R</sub> = <b>${angText(t)}</b> (${quadText(quadrant(r))})`);
  if (op.kind === "soma") lines.push(`Compare: |${a}| + |${b}| = ${fmt(mag(A), 3)} + ${fmt(mag(B), 3)} = ${fmt(mag(A) + mag(B), 3)} ${Math.abs(m - mag(A) - mag(B)) < 1e-9 ? "= |R| (mesma direção e sentido)" : "≠ |R|"}`);
  if (op.kind === "opostos") {
    const opp = mag(A) > 0 && Math.abs(A.x + B.x) < 1e-9 && Math.abs(A.y + B.y) < 1e-9;
    lines.push(opp ? `✔ ${b} = −${a}: mesmo módulo (${fmt(mag(A))}), mesma direção, sentidos contrários. Cancelamento total.` : `${b} ainda não é oposto de ${a}: para anular, ${b} deveria ser (${fmt(-A.x || 0)}, ${fmt(-A.y || 0)}).`);
  }
  return mathBox(lines);
}
function startAnim() {
  if (state.settings.reduceMotion) { state.anim = null; needsDraw = true; return; }
  state.anim = { t0: performance.now(), dur: 2600 }; needsDraw = true; announce("Construindo a operação passo a passo.");
}
function stopAnim() { if (state.anim) { state.anim = null; needsDraw = true; } }

/* ——— produto escalar ——— */
function dotPanel() {
  const v = selectedVec();
  return `<section class="sim-card"><h2>Produto escalar</h2><div data-o="dotmath">${dotMath()}</div>
    <div class="sim-btn-row"><button type="button" class="sim-btn" data-do="perp">Tornar B perpendicular a A</button></div></section>
    ${editorCard(v, { full: true })}
    ${showCard()}
    ${learnCard("produto escalar", `<p>O produto escalar transforma dois vetores em um <b>número</b>: A·B = AxBx + AyBy = |A||B| cos θ, em que θ é o ângulo entre eles (0° a 180°).</p>
      <p><b>Positivo</b> quando θ &lt; 90° (apontam “para o mesmo lado”), <b>zero</b> quando θ = 90° (perpendiculares) e <b>negativo</b> quando θ &gt; 90°.</p>
      <p>A·B / |A| é a projeção de B na direção de A (a faixa colorida no plano). Na Física: o trabalho de uma força é W = F·d.</p>
      <p class="vx-example"><b>Exemplo.</b> A = (3, 4), B = (−4, 3): A·B = −12 + 12 = 0 → perpendiculares.</p>`)}`;
}
function dotMath() {
  const { A, B, d, ma, mb, th, sign } = dotInfo(); const a = esc(vname(A)), b = esc(vname(B));
  const lines = [`${a}·${b} = ${a}x${b}x + ${a}y${b}y = ${par(A.x)}·${par(B.x)} + ${par(A.y)}·${par(B.y)} = <b>${fmt(d, 3)}</b>`,
    `|${a}| = ${fmt(ma, 3)} · |${b}| = ${fmt(mb, 3)}`];
  if (th === null) { lines.push("Um dos vetores é nulo: o ângulo não está definido e o produto escalar é 0."); return mathBox(lines); }
  lines.push(`θ = arccos(${a}·${b} / (|${a}||${b}|)) = arccos(${fmt(d, 3)} / ${fmt(ma * mb, 3)}) = <b>${angText(th)}</b>`);
  lines.push(`|${a}||${b}| cos θ = ${fmt(ma, 3)} · ${fmt(mb, 3)} · cos ${fmt(radToDeg(th), 2)}° = <b>${fmt(ma * mb * Math.cos(th), 3)}</b> ✔ mesmo valor`);
  const badge = sign === "zero" ? `<span class="vx-badge is-zero">zero · ${a} ⟂ ${b}</span> os vetores são perpendiculares (θ = 90°).` : sign === "positivo" ? `<span class="vx-badge is-pos">positivo</span> θ &lt; 90°: ${b} tem uma parte no mesmo sentido de ${a}.` : `<span class="vx-badge is-neg">negativo</span> θ &gt; 90°: ${b} tem uma parte no sentido contrário ao de ${a}.`;
  lines.push(badge);
  lines.push(`Projeção de ${b} sobre ${a}: ${a}·${b} / |${a}| = ${fmt(d / ma, 3)}`);
  return mathBox(lines);
}

/* ——— produto vetorial ——— */
const presets3D = {
  xy: () => { const s = scene(); s.a = { x: 3, y: 0, z: 0 }; s.b = { x: 0, y: 2, z: 0 }; },
  plano: () => { const s = scene(); s.a = { x: 3, y: 1, z: 0 }; s.b = { x: 1, y: 3, z: 0 }; },
  geral: () => { const s = scene(); s.a = { x: 3, y: 1, z: 0 }; s.b = { x: 1, y: 2, z: 2 }; },
  paralelos: () => { const s = scene(); s.a = { x: 2, y: 1, z: 1 }; s.b = { x: 4, y: 2, z: 2 }; },
  trocar: () => { const s = scene(); const t = s.a; s.a = s.b; s.b = t; }
};
function crossPanel() {
  const s = scene();
  const comp = (w, c) => `<label class="vx-field vx-c3"><span>${w.toUpperCase()}<sub>${c}</sub></span><input type="text" inputmode="decimal" data-c="${w}.${c}" value="${fmt(s[w][c], 3)}"></label>`;
  return `<section class="sim-card"><h2>Vetores em 3D</h2>
    <div class="vx-c3row"><i style="--c:${COLORS.A}"></i>${comp("a", "x")}${comp("a", "y")}${comp("a", "z")}</div>
    <div class="vx-c3row"><i style="--c:${COLORS.B}"></i>${comp("b", "x")}${comp("b", "y")}${comp("b", "z")}</div>
    <div class="sim-btn-row"><button type="button" class="sim-btn" data-preset="xy">x̂ × ŷ</button><button type="button" class="sim-btn" data-preset="plano">A e B no plano xy</button><button type="button" class="sim-btn" data-preset="geral">Caso geral</button><button type="button" class="sim-btn" data-preset="paralelos">Paralelos</button><button type="button" class="sim-btn" data-preset="trocar">Trocar a ordem</button></div>
  </section>
  <section class="sim-card"><h2>A × B</h2><div data-o="crossmath">${crossMath()}</div></section>
  <section class="sim-card vx-hand"><h2>Regra da mão direita</h2>
    <svg viewBox="0 0 220 150" role="img" aria-label="Mão direita: os dedos curvam de A para B e o polegar aponta o sentido de A vezes B">
      <defs><marker id="vxh" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="currentColor"/></marker></defs>
      <path d="M70 128c-14-2-22-12-22-26V78c0-8 10-10 13-3v-28c0-9 12-9 13 0v-8c0-9 13-9 13 0v6c1-8 13-8 13 1v8c1-7 12-6 12 2v40c0 22-14 34-34 32z" fill="#e8c9a6" stroke="#8a6b4e" stroke-width="2"/>
      <path d="M100 96c10-4 16-14 13-26" fill="none" stroke="#8a6b4e" stroke-width="2" stroke-linecap="round"/>
      <path d="M74 52v-30" stroke="${RESULT}" stroke-width="4" marker-end="url(#vxh)" style="color:${RESULT}"/>
      <text x="82" y="22" fill="${RESULT}" font-size="13" font-weight="700">A × B (polegar)</text>
      <path d="M128 106c26 0 40-16 38-38" fill="none" stroke="${COLORS.A}" stroke-width="3"/>
      <path d="M166 68c-2-18-16-30-34-30" fill="none" stroke="${COLORS.B}" stroke-width="3" marker-end="url(#vxh)" style="color:${COLORS.B}"/>
      <text x="168" y="104" fill="${COLORS.A}" font-size="13" font-weight="700">A</text>
      <text x="138" y="32" fill="${COLORS.B}" font-size="13" font-weight="700">B</text>
      <text x="8" y="146" fill="currentColor" font-size="11">dedos: giram de A para B</text>
    </svg>
    <p>Aponte os dedos da mão direita para A e curve-os em direção a B pelo menor ângulo: o polegar indica o sentido de A × B. No desenho 3D, a seta curva dourada mostra esse giro.</p>
  </section>
  ${learnCard("produto vetorial", `<p>O produto vetorial só existe em <b>três dimensões</b>: A × B é um vetor <b>perpendicular</b> a A e a B, com módulo |A||B| sen θ (a área do paralelogramo formado por A e B).</p>
    <p>Mesmo quando A e B estão no plano xy, A × B <b>não fica no plano</b>: ele aponta ao longo do eixo z, para fora (+z) ou para dentro (−z). Por isso não se usa “produto vetorial 2D” como se desse outro vetor do plano.</p>
    <p>Ele não é comutativo: B × A = −(A × B). Se A e B são paralelos, A × B = 0. Na Física: torque τ = r × F e força magnética F = q v × B.</p>
    <p class="vx-example"><b>Exemplo.</b> A = (1, 2, 3), B = (4, 5, 6): A × B = (2·6 − 3·5, 3·4 − 1·6, 1·5 − 2·4) = (−3, 6, −3).</p>`)}`;
}
function crossMath() {
  const { a, b, c, mc, ma, mb, th } = crossInfo();
  const lines = [
    `(A × B)<sub>x</sub> = AyBz − AzBy = ${par(a.y)}·${par(b.z)} − ${par(a.z)}·${par(b.y)} = <b>${fmt(c.x, 3)}</b>`,
    `(A × B)<sub>y</sub> = AzBx − AxBz = ${par(a.z)}·${par(b.x)} − ${par(a.x)}·${par(b.z)} = <b>${fmt(c.y, 3)}</b>`,
    `(A × B)<sub>z</sub> = AxBy − AyBx = ${par(a.x)}·${par(b.y)} − ${par(a.y)}·${par(b.x)} = <b>${fmt(c.z, 3)}</b>`,
    `|A × B| = <b>${fmt(mc, 3)}</b> = área do paralelogramo`
  ];
  if (th !== null) lines.push(`Conferindo: |A||B| sen θ = ${fmt(ma, 3)} · ${fmt(mb, 3)} · sen ${fmt(radToDeg(th), 2)}° = ${fmt(ma * mb * Math.sin(th), 3)}`);
  lines.push(`Perpendicularidade: (A × B)·A = ${fmt(dot(c, a), 6)} e (A × B)·B = ${fmt(dot(c, b), 6)}`);
  if (Math.abs(a.z) < 1e-12 && Math.abs(b.z) < 1e-12 && mc > 0) lines.push(`A e B estão no plano xy, então A × B = (0, 0, ${fmt(c.z, 3)}) aponta para ${c.z > 0 ? "fora do plano (+z)" : "dentro do plano (−z)"}.`);
  if (mc < 1e-12) lines.push(th === null ? "Um dos vetores é nulo: A × B = 0⃗." : "A e B são paralelos (θ = 0° ou 180°): sen θ = 0, então A × B = 0⃗.");
  return mathBox(lines);
}

/* ——— física ——— */
const PHYS_HINTS = {
  inclinada: "Arraste a ponta da força F (ou use os controles) para mudar a intensidade e o ângulo. As componentes Fx e Fy são as projeções nos eixos.",
  plano: "Mude o ângulo da rampa e a massa. O peso P se decompõe numa parte ao longo da rampa (P∥) e outra perpendicular a ela (P⊥).",
  desloc: "Arraste as pontas dos deslocamentos. Compare a distância percorrida (soma dos trechos) com o deslocamento resultante D.",
  lanc: "Aperte ▶ ou mova o tempo. A velocidade muda de direção, mas a aceleração (gravidade) fica sempre igual.",
  forcas: "Arraste as pontas das forças ou desenhe uma nova no plano. Faça a resultante R ficar nula para equilibrar o corpo."
};
function physOut(key, n) { return { F: `${fmt(n, 1)} N`, theta: `${fmt(n, 0)}°`, m: `${fmt(n, 1)} kg`, alpha: `${fmt(n, 0)}°`, v0: `${fmt(n, 1)} m/s`, t: `${fmt(n, 2)} s` }[key] ?? fmt(n); }
function physPanel() {
  const s = scene(), app = s.app, p = s[app];
  let html = `<section class="sim-card"><h2>Aplicação</h2><div class="vx-apps">${Object.entries(PHYS).map(([k, v]) => `<button type="button" data-app="${k}" aria-pressed="${k === app}">${v.title}</button>`).join("")}</div></section><section class="sim-card">`;
  if (app === "inclinada") html += `<h2>Força inclinada sobre um bloco</h2>${rangeRow("F", "Intensidade F", 0, 50, 0.5, p.F, physOut("F", p.F))}${rangeRow("theta", "Ângulo com a horizontal", -90, 90, 1, p.theta, physOut("theta", p.theta))}${rangeRow("m", "Massa do bloco", 0.5, 10, 0.5, p.m, physOut("m", p.m))}<label class="sim-switch"><input type="checkbox" data-bool="showPN" ${p.showPN ? "checked" : ""}><span>Mostrar peso P e normal N</span></label>`;
  if (app === "plano") html += `<h2>Peso num plano inclinado</h2>${rangeRow("alpha", "Ângulo da rampa α", 0, 60, 1, p.alpha, physOut("alpha", p.alpha))}${rangeRow("m", "Massa do bloco", 0.5, 20, 0.5, p.m, physOut("m", p.m))}<label class="sim-switch"><input type="checkbox" data-bool="showN" ${p.showN ? "checked" : ""}><span>Mostrar a normal N</span></label>`;
  if (app === "desloc") html += `<h2>Deslocamentos em 2D</h2><p>Cada trecho começa onde o anterior terminou.</p><div class="sim-btn-row"><button type="button" class="sim-btn" data-act="add" ${p.vectors.length >= 5 ? "disabled" : ""}>＋ Trecho</button><button type="button" class="sim-btn" data-act="remove" ${p.vectors.length <= 1 || !selectedVec() ? "disabled" : ""}>Remover trecho selecionado</button></div>`;
  if (app === "lanc") { const T = flightTime(p); html += `<h2>Lançamento oblíquo</h2>${rangeRow("v0", "Velocidade inicial v₀", 2, 30, 0.5, p.v0, physOut("v0", p.v0))}${rangeRow("theta", "Ângulo de lançamento", 5, 85, 1, p.theta, physOut("theta", p.theta))}<label class="sim-range">Tempo t <output data-o="t">${physOut("t", p.t)}</output><input type="range" data-p="t" min="0" max="${T.toFixed(2)}" step="0.01" value="${Math.min(p.t, T)}"></label>`; }
  if (app === "forcas") html += `<h2>Resultante de várias forças</h2>${rangeRow("m", "Massa do corpo", 0.5, 10, 0.5, p.m, physOut("m", p.m))}<div class="sim-btn-row"><button type="button" class="sim-btn" data-act="add" ${p.vectors.length >= 6 ? "disabled" : ""}>＋ Força</button><button type="button" class="sim-btn" data-do="balance">Adicionar força que equilibra</button><button type="button" class="sim-btn" data-act="remove" ${!selectedVec() || p.vectors.length <= 1 ? "disabled" : ""}>Remover força</button></div>`;
  html += `<div data-o="physmath">${physMath()}</div></section>`;
  if (app === "desloc" || app === "forcas") html += vectorListCard() + editorCard(selectedVec(), { full: false });
  html += showCard();
  html += learnCard(PHYS[app].title.toLowerCase(), {
    inclinada: `<p>Uma força inclinada tem dois efeitos: Fx = F cos θ empurra o bloco ao longo do chão e Fy = F sen θ o alivia (para cima) ou o comprime (para baixo). Com o bloco apoiado e sem outras forças verticais, a normal é N = P − Fy.</p><p class="vx-example"><b>Exemplo.</b> F = 20 N a 37°: Fx ≈ 15,97 N e Fy ≈ 12,04 N.</p><p>O atrito não está no modelo.</p>`,
    plano: `<p>Nos eixos da rampa, o peso tem P∥ = P sen α (puxa o bloco rampa abaixo) e P⊥ = P cos α (aperta o bloco contra a rampa). O ângulo entre P e P⊥ é igual ao ângulo α da rampa.</p><p>Sem outras forças perpendiculares, a normal equilibra P⊥: N = P cos α. Sem atrito, a aceleração ao longo da rampa é a = g sen α.</p>`,
    desloc: `<p>O deslocamento resultante liga o ponto de partida ao de chegada: D = d₁ + d₂ + …. A distância percorrida é a soma dos comprimentos dos trechos e é sempre maior ou igual a |D|.</p><p class="vx-example"><b>Exemplo.</b> 3 km para leste e 4 km para o norte: distância 7 km, deslocamento 5 km.</p>`,
    lanc: `<p>No lançamento oblíquo (sem resistência do ar), a velocidade é um vetor que muda a cada instante: vx = v₀ cos θ fica constante e vy = v₀ sen θ − g t diminui. A aceleração é sempre a = (0, −g): vertical, para baixo, com g = 9,8 m/s².</p><p>No ponto mais alto, vy = 0 e a velocidade é só horizontal — mas a aceleração continua g.</p>`,
    forcas: `<p>A resultante é a soma vetorial de todas as forças: R = F₁ + F₂ + …. Pela 2ª lei de Newton, a = R/m, com a mesma direção e sentido de R.</p><p>Se R = 0, o corpo está em equilíbrio: fica parado ou segue em movimento retilíneo uniforme.</p>`
  }[app]);
  return html;
}
function physMath() {
  const s = scene(), app = s.app, p = s[app];
  if (app === "inclinada") {
    const t = degToRad(p.theta), Fx = p.F * Math.cos(t), Fy = p.F * Math.sin(t), P = p.m * G, N = P - Fy;
    return mathBox([`F<sub>x</sub> = F cos θ = ${fmt(p.F, 1)} · cos ${fmt(p.theta, 0)}° = <b>${fmt(Fx)} N</b>`, `F<sub>y</sub> = F sen θ = ${fmt(p.F, 1)} · sen ${fmt(p.theta, 0)}° = <b>${fmt(Fy)} N</b>`, `|F| = √(${par(Fx)}² + ${par(Fy)}²) = ${fmt(Math.hypot(Fx, Fy))} N`, `Peso P = m g = ${fmt(p.m, 1)} · 9,8 = ${fmt(P)} N`, N >= 0 ? `Normal N = P − F<sub>y</sub> = ${fmt(P)} − ${par(Fy)} = <b>${fmt(N)} N</b>` : `F<sub>y</sub> &gt; P: o bloco perde contato com o chão (N = 0).`, `Aceleração horizontal (sem atrito): a = F<sub>x</sub>/m = ${fmt(Fx / p.m)} m/s²`]);
  }
  if (app === "plano") {
    const a = degToRad(p.alpha), P = p.m * G;
    return mathBox([`P = m g = ${fmt(p.m, 1)} · 9,8 = <b>${fmt(P)} N</b>`, `P<sub>∥</sub> = P sen α = ${fmt(P)} · sen ${fmt(p.alpha, 0)}° = <b>${fmt(P * Math.sin(a))} N</b> (rampa abaixo)`, `P<sub>⊥</sub> = P cos α = ${fmt(P)} · cos ${fmt(p.alpha, 0)}° = <b>${fmt(P * Math.cos(a))} N</b> (contra a rampa)`, `N = P<sub>⊥</sub> = ${fmt(P * Math.cos(a))} N`, `Sem atrito: a = g sen α = <b>${fmt(G * Math.sin(a))} m/s²</b>`, `Conferindo: √(P∥² + P⊥²) = ${fmt(Math.hypot(P * Math.sin(a), P * Math.cos(a)))} N = P`]);
  }
  if (app === "desloc") {
    const r = opResult(), dist = p.vectors.reduce((acc, v) => acc + mag(v), 0);
    return mathBox([`D = ${p.vectors.map((v) => v.label).join(" + ")} = (${p.vectors.map((v) => par(v.x)).join(" + ")}, ${p.vectors.map((v) => par(v.y)).join(" + ")}) = <b>(${fmt(r.x)}, ${fmt(r.y)}) km</b>`, `|D| = <b>${fmt(mag(r))} km</b>${angOf(r) !== null ? `, direção ${angText(angOf(r), 1)}` : ""}`, `Distância percorrida = ${p.vectors.map((v) => fmt(mag(v))).join(" + ")} = <b>${fmt(dist)} km</b>`, dist - mag(r) < 1e-9 ? "Distância = |D|: todos os trechos têm a mesma direção e sentido." : `Distância &gt; |D|: o caminho não é uma linha reta.`]);
  }
  if (app === "lanc") {
    const th = degToRad(p.theta), T = flightTime(p), t = Math.min(p.t, T), vx = p.v0 * Math.cos(th), vy = p.v0 * Math.sin(th) - G * t;
    return mathBox([`v<sub>x</sub> = v₀ cos θ = ${fmt(p.v0, 1)} · cos ${fmt(p.theta, 0)}° = <b>${fmt(vx)} m/s</b> (constante)`, `v<sub>y</sub> = v₀ sen θ − g t = ${fmt(p.v0 * Math.sin(th))} − 9,8 · ${fmt(t)} = <b>${fmt(vy)} m/s</b>`, `|v| = √(v<sub>x</sub>² + v<sub>y</sub>²) = <b>${fmt(Math.hypot(vx, vy))} m/s</b>, direção ${fmt(radToDeg(Math.atan2(vy, vx)), 1)}°`, `a = (0, −9,8) m/s²: a mesma em todo o voo`, `Posição: x = ${fmt(vx * t)} m · y = ${fmt(p.v0 * Math.sin(th) * t - G * t * t / 2)} m · tempo de voo ${fmt(T)} s`]);
  }
  if (app === "forcas") {
    const r = opResult(), sc = PHYS.forcas.scale, R = mag(r) * sc;
    const lines = [`R<sub>x</sub> = ${p.vectors.map((v) => par(v.x * sc, 1)).join(" + ")} = <b>${fmt(r.x * sc, 2)} N</b>`, `R<sub>y</sub> = ${p.vectors.map((v) => par(v.y * sc, 1)).join(" + ")} = <b>${fmt(r.y * sc, 2)} N</b>`, `|R| = <b>${fmt(R)} N</b>${angOf(r) !== null && R > 1e-9 ? `, direção ${angText(angOf(r), 1)}` : ""}`];
    lines.push(R < 0.01 ? `<span class="vx-badge is-zero">equilíbrio</span> R = 0: o corpo fica em repouso ou em MRU.` : `a = R/m = ${fmt(R)} / ${fmt(p.m, 1)} = <b>${fmt(R / p.m)} m/s²</b>, no sentido de R.`);
    return mathBox(lines);
  }
  return "";
}

/* ——— desafios ——— */
function challengePanel() {
  const s = state.scenes.desafios, inst = currentChallenge(), c = challengeById(s.id);
  const res = s.result;
  return `<section class="sim-card"><h2>Desafios</h2><ol class="vx-chlist">${CHALLENGES.map((ch) => `<li><button type="button" data-ch="${ch.id}" aria-pressed="${ch.id === s.id}">${s.solved[ch.id] ? "<span class='vx-ok' aria-label='resolvido'>✔</span>" : "<span class='vx-dot'></span>"}${ch.title}</button></li>`).join("")}</ol></section>
  <section class="sim-card vx-challenge"><h2>${esc(c.title)}</h2><p class="vx-statement">${inst.statement}</p>
    ${inst.inputs ? `<div class="vx-grid2">${inst.inputs.map((f) => `<label class="vx-field"><span>${f.label}${f.unit ? ` (${f.unit})` : ""}</span><input type="text" inputmode="decimal" data-ans="${f.key}" value="${esc(s.answers[f.key] || "")}" autocomplete="off"></label>`).join("")}</div>` : ""}
    <div class="sim-btn-row"><button type="button" class="sim-btn vx-primary" data-do="check">Verificar</button><button type="button" class="sim-btn" data-do="new">Nova versão</button>${s.attempts ? `<button type="button" class="sim-btn" data-do="solution">Ver solução</button>` : ""}</div>
    <div class="vx-feedback ${res ? (res.ok ? "is-ok" : "is-bad") : ""}" role="status" aria-live="polite">${res ? `<p class="vx-verdict">${res.ok ? "Correto!" : "Ainda não."}</p>${res.lines.map((l) => `<p>${l}</p>`).join("")}` : ""}</div>
    ${s.showSolution ? `<div class="vx-solution"><b>Solução:</b> ${inst.solution}</div>` : ""}
  </section>
  ${editorCard(selectedVec(), { full: false })}`;
}
function revealChallenge() {
  const s = state.scenes.desafios, inst = currentChallenge();
  if (inst.revealVectors && !s.vectors.length) { s.vectors = inst.revealVectors.map((v) => vec(v.name, v.x, v.y, v.ox, v.oy, { locked: true })); fitVectors(); }
}
function checkChallenge() {
  const s = state.scenes.desafios, inst = currentChallenge();
  const plain = s.vectors.map((v) => ({ name: v.name, x: v.x, y: v.y, ox: v.ox, oy: v.oy }));
  const res = inst.check(plain, s.answers);
  s.result = res; if (!res.missing) s.attempts++;
  if (res.ok) revealChallenge();
  if (res.ok) { s.solved[s.id] = true; try { const all = JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); all.solved = { ...(all.solved || {}), [s.id]: true }; localStorage.setItem(STORE_KEY, JSON.stringify(all)); } catch { /* */ } }
  renderPanel(); needsDraw = true;
  announce(res.ok ? "Correto!" : "Ainda não. Veja o retorno no painel.");
  panel.querySelector(".vx-feedback")?.scrollIntoView({ block: "nearest" });
}

/* ——————————————————— modos, toolbox e reprodução ——————————————————— */
function setMode(m) {
  if (!MODES.includes(m)) m = "explorar";
  state.mode = m; state.anim = null; gesture = null;
  $$(".sim-scenes [role=tab]").forEach((t) => { const on = t.dataset.scene === m; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; });
  hintText.textContent = m === "fisica" ? PHYS_HINTS[scene().app] : hintsByMode[m]; hint.hidden = false;
  { const d = state.scenes.desafios; if (m === "desafios" && d.loadedKey !== `${d.id}:${d.seed}`) loadChallenge(d.id, d.seed); }
  const url = new URL(location.href); url.searchParams.set("aba", m); history.replaceState(null, "", url);
  stage.dataset.mode = m;
  renderPanel(); syncPlayButton(); needsDraw = true;
}
function updateToolbox() {
  const drawable = state.mode === "explorar" || (state.mode === "fisica" && scene().app === "forcas");
  $$("[data-tool]").forEach((b) => { b.setAttribute("aria-pressed", String(state.tool === b.dataset.tool)); b.disabled = state.mode === "vetorial" || (b.dataset.tool === "draw" && !drawable); });
  $("#vx-add").disabled = !(state.mode === "explorar" && vectors().length < 8) && !(state.mode === "fisica" && ((scene().app === "forcas" && vectors().length < 6) || (scene().app === "desloc" && vectors().length < 5)));
  $("#vx-clear").title = state.mode === "explorar" ? "Limpar o plano" : "Reiniciar este experimento";
  $("#vx-clear span").textContent = state.mode === "explorar" ? "Limpar" : "Reiniciar";
}
function syncPlayButton() {
  const show = (state.mode === "operacoes" && ["soma", "subtracao"].includes(scene().op.kind)) || (state.mode === "fisica" && scene().app === "lanc");
  const b = $("#vx-play"); b.hidden = !show;
  b.setAttribute("aria-pressed", String(Boolean(playing)));
  b.title = state.mode === "operacoes" ? "Construir passo a passo" : playing ? "Pausar" : "Iniciar o lançamento";
}
let playing = false;
function togglePlay() {
  if (state.mode === "operacoes") { startAnim(); return; }
  if (state.mode === "fisica" && scene().app === "lanc") { const p = scene().lanc; if (!playing && p.t >= flightTime(p) - 1e-3) p.t = 0; playing = !playing; lastT = performance.now(); syncPlayButton(); }
}
let lastT = performance.now();

/* ——————————————————— salvar, imagem e resumo ——————————————————— */
function saveConfig() {
  try { const all = JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); all.saved = { ...(all.saved || {}), [state.mode]: state.scenes[state.mode] }; localStorage.setItem(STORE_KEY, JSON.stringify(all)); toast("Configuração desta aba salva neste navegador."); }
  catch { toast("Não foi possível salvar: o navegador bloqueou o armazenamento."); }
}
function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}").saved?.[state.mode];
    if (!saved) return toast("Nenhuma configuração salva para esta aba.");
    beginChange(); state.scenes[state.mode] = saved; uid = Math.max(uid, ...allIds()) + 1; commitChange(); cam().fitted = false; changed(true); toast("Configuração salva aberta.");
  } catch { toast("Não foi possível abrir a configuração salva."); }
}
function downloadPNG() { draw(); const a = document.createElement("a"); a.download = `vetores-${state.mode}.png`; a.href = canvas.toDataURL("image/png"); a.click(); }
function toast(text) { const t = $("#vx-toast"); t.textContent = text; t.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 2600); announce(text); }
const summary = $("#sim-scene-summary");
function announce(text) { summary.textContent = text; }
let sumTimer = 0;
function scheduleSummary() {
  clearTimeout(sumTimer);
  sumTimer = setTimeout(() => {
    if (state.mode === "vetorial") { const { c } = crossInfo(); summary.textContent = `A × B = (${fmt(c.x)}, ${fmt(c.y)}, ${fmt(c.z)}).`; return; }
    const list = vectors().filter((v) => !v.hidden).map((v) => `${vname(v)} = (${fmt(v.x)}, ${fmt(v.y)})`);
    const r = opResult();
    summary.textContent = `${list.join("; ")}.${r ? ` Resultado: (${fmt(r.x)}, ${fmt(r.y)}), módulo ${fmt(mag(r))}.` : ""}`;
  }, 500);
}

/* ——————————————————— controles fixos ——————————————————— */
$$(".sim-scenes [role=tab]").forEach((tab) => tab.addEventListener("click", () => setMode(tab.dataset.scene)));
$(".sim-scenes").addEventListener("keydown", (e) => {
  const tabs = $$(".sim-scenes [role=tab]"), i = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
  const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return;
  e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); setMode(n.dataset.scene);
});
$$("[data-tool]").forEach((b) => b.addEventListener("click", () => { state.tool = b.dataset.tool; updateToolbox(); }));
$("#vx-add").addEventListener("click", () => act("add"));
$("#vx-clear").addEventListener("click", () => act("clear"));
$("#vx-undo").addEventListener("click", doUndo);
$("#vx-redo").addEventListener("click", doRedo);
$("#vx-play").addEventListener("click", togglePlay);
$("#sim-zoom-in").addEventListener("click", () => zoomAt(1.25));
$("#sim-zoom-out").addEventListener("click", () => zoomAt(1 / 1.25));
$("#sim-zoom-fit").addEventListener("click", () => fitVectors());
$("#sim-hint-close").addEventListener("click", () => { hint.hidden = true; });
const helpDialog = $("#sim-help");
$("#sim-help-open").addEventListener("click", () => helpDialog.showModal ? helpDialog.showModal() : helpDialog.setAttribute("open", ""));
$("#sim-help-close").addEventListener("click", () => helpDialog.close ? helpDialog.close() : helpDialog.removeAttribute("open"));
const settingsBox = $("#sim-settings"), settingsBtn = $("#sim-settings-open");
function closeSettings() { settingsBox.hidden = true; settingsBtn.setAttribute("aria-expanded", "false"); }
settingsBtn.addEventListener("click", () => { const open = settingsBox.hidden; settingsBox.hidden = !open; settingsBtn.setAttribute("aria-expanded", String(open)); });
$("#sim-settings-close").addEventListener("click", closeSettings);
settingsBox.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeSettings(); settingsBtn.focus(); } });
$$("[data-setting]").forEach((input) => {
  const key = input.dataset.setting;
  if (input.type === "checkbox") input.checked = Boolean(state.settings[key]); else input.value = String(state.settings[key]);
  input.addEventListener("change", () => {
    state.settings[key] = input.type === "checkbox" ? input.checked : input.tagName === "SELECT" && key === "gridStep" ? Number(input.value) : input.value;
    persistPrefs(); needsDraw = true; renderPanel();
  });
});
$("#vx-save").addEventListener("click", saveConfig);
$("#vx-load").addEventListener("click", loadConfig);
$("#vx-png").addEventListener("click", downloadPNG);
const panelToggle = $("#sim-panel-toggle");
function setPanel(open) { stage.classList.toggle("panel-open", open); panelToggle.setAttribute("aria-expanded", String(open)); needsDraw = true; }
panelToggle.addEventListener("click", () => setPanel(!stage.classList.contains("panel-open")));
const fsBtn = $("#sim-fullscreen");
const isFull = () => document.fullscreenElement === shell || shell.classList.contains("is-pseudo-fullscreen");
fsBtn.addEventListener("click", async () => {
  if (isFull()) { if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); shell.classList.remove("is-pseudo-fullscreen"); }
  else if (shell.requestFullscreen) { try { await shell.requestFullscreen(); } catch { shell.classList.add("is-pseudo-fullscreen"); } }
  else shell.classList.add("is-pseudo-fullscreen");
  fsChanged();
});
function fsChanged() { const on = isFull(); fsBtn.setAttribute("aria-pressed", String(on)); fsBtn.title = on ? "Sair da tela cheia" : "Tela cheia"; requestAnimationFrame(resize); }
document.addEventListener("fullscreenchange", fsChanged);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && shell.classList.contains("is-pseudo-fullscreen")) { shell.classList.remove("is-pseudo-fullscreen"); fsChanged(); } });

/* ——————————————————— laço ——————————————————— */
let frameMs = 0;
function frame(now) {
  if (playing && state.mode === "fisica" && scene().app === "lanc") {
    const p = scene().lanc, T = flightTime(p); p.t = Math.min(T, p.t + (now - lastT) / 1000); lastT = now;
    const r = panel.querySelector('[data-p="t"]'); if (r) r.value = p.t; setOut("t", physOut("t", p.t)); syncPanel(); needsDraw = true;
    if (p.t >= T) { playing = false; syncPlayButton(); }
  }
  if (state.anim) { needsDraw = true; if (animT() >= 1) state.anim = null; }
  if (needsDraw) { const t0 = performance.now(); draw(); frameMs = performance.now() - t0; }
  requestAnimationFrame(frame);
}
new ResizeObserver(() => resize()).observe(stage);
let compactBefore = isCompact();
addEventListener("resize", () => { const c = isCompact(); if (c !== compactBefore) { compactBefore = c; setPanel(!c); } });

/* início */
{
  const solved = stored.solved || {}; state.scenes.desafios.solved = { ...solved };
  setPanel(!isCompact());
  resize();
  const params = new URLSearchParams(location.search);
  const aba = params.get("aba");
  if (params.get("aprender") === "1") state.learn = true;
  setMode(MODES.includes(aba) ? aba : "explorar");
  requestAnimationFrame(frame);
}

/* gancho para testes automatizados */
window.__vx = {
  VERSION, state, scene, vectors, opResult, dotInfo, crossInfo, setMode, toWorld, toScreen: (x, y) => ({ x: sx(x), y: sy(y) }),
  get frameMs() { return frameMs; }, undo: doUndo, redo: doRedo, select: selectVec, currentChallenge, loadChallenge: (id, seed = 1) => { loadChallenge(id, seed); renderPanel(); fitView(defaultBox()); },
  bench(n = 20) { const t = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); draw(); t.push(performance.now() - t0); } t.sort((a, b) => a - b); return { median: t[t.length >> 1], max: t[t.length - 1] }; }
};
