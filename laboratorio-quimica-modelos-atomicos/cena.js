/* Diário dos BNs — Laboratório de Modelos Atômicos: o palco 3D.
   Uma Cena por tela (a comparação usa duas). Cuida de câmera, toque, seleção, rótulos, transição entre
   modelos e do laço de desenho. Cada modelo é carregado sob demanda de ./modelos/<id>.js. */
import { Engine, Camera, m4, v3 } from '../cosmos/engine.js';
import { programs, BG_RGB } from './gl.js?v=modelos-20261203-1';

const VERSION = 'modelos-20261203-1';
const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const loaders = new Map();
export function loadModel(id) {
  if (!loaders.has(id)) loaders.set(id, import(`./modelos/${id}.js?v=${VERSION}`));
  return loaders.get(id);
}

export class Cena {
  constructor(canvas, { labels = null, onPick, onHover, onEvent, compact = false } = {}) {
    this.canvas = canvas;
    this.labelsBox = labels;
    this.onPick = onPick || (() => {});
    this.onHover = onHover || (() => {});
    this.onEvent = onEvent || (() => {});
    this.compact = compact;
    this.small = Math.min(innerWidth, innerHeight) < 600;
    this.playing = !reducedMotion();
    this.speed = 1;
    this.time = 0;
    this.spin = 0; this.autoRotate = !reducedMotion();
    this.yaw = 0.5; this.pitch = 0.32; this.dist = 10; this.target = [0, 0, 0];
    this.vyaw = 0; this.vpitch = 0;
    this.fade = 1; this.fadeDir = 0;
    this.active = false; this.dirty = true;
    this.model = null; this.id = null;
    this.camera = new Camera();
    this.camera.fov = 32 * Math.PI / 180;
    this.labelEls = new Map();
    this.ok = this.initGL();
    this.bindInput();
    this.ro = new ResizeObserver(() => { this.resize(); this.dirty = true; this.kick(); });
    this.ro.observe(canvas);
    this.loop = this.loop.bind(this);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.kick(); });
  }

  initGL() {
    try {
      this.canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
      this.E = new Engine(this.canvas, { onLost: () => { this.lost = true; }, onRestored: () => { this.lost = false; this.initGL(); this.reloadModel(); } });
      this.P = programs(this.E);
      return true;
    } catch (e) { this.error = e; return false; }
  }

  /* ---------- modelos ---------- */
  async show(id, state = {}) {
    if (!this.ok) return;
    const token = (this.token = (this.token || 0) + 1);
    const mod = await loadModel(id);
    if (token !== this.token) return;
    const swap = () => {
      this.model?.dispose?.();
      this.model = mod.create(this, state);
      this.id = id;
      this.time = 0;
      this.clearLabels();
      this.fit(true);
      this.fade = 0; this.fadeDir = 1;
      this.onEvent({ type: 'model', id });
      this.dirty = true; this.kick();
    };
    if (this.model && !reducedMotion()) { this.fadeDir = -1; this.pending = swap; this.kick(); }
    else swap();
  }
  reloadModel() { if (this.id) { const id = this.id; this.model = null; this.show(id); } }
  set(key, value) { this.model?.set?.(key, value); this.dirty = true; this.kick(); }
  action(name, arg) { const r = this.model?.action?.(name, arg); this.dirty = true; this.kick(); return r; }

  /* ---------- câmera ---------- */
  frameRadius() { return this.model?.radius?.() || 3; }
  fit(resetAngles) {
    const R = this.frameRadius();
    const aspect = this.canvas.clientWidth / Math.max(this.canvas.clientHeight, 1) || 1;
    const vf = this.camera.fov, hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    this.fitDist = R / Math.sin(Math.min(vf, hf) / 2) * (this.compact ? 1.0 : 0.95);
    this.dist = this.fitDist;
    this.target = [0, 0, 0];
    this.flight = null;
    if (resetAngles) { const v = this.model?.view?.() || {}; this.yaw = v.yaw ?? 0.5; this.pitch = v.pitch ?? 0.32; this.spin = 0; }
    this.vyaw = this.vpitch = 0;
    this.dirty = true; this.kick();
  }
  resetView() { this.fit(true); }
  zoomBy(f) {
    const min = this.model?.minDist?.() ?? this.fitDist * 0.15;
    this.flight = null;
    this.dist = Math.min(Math.max(this.dist * f, min), this.fitDist * 3);
    this.dirty = true; this.kick();
  }
  /* voo da câmera com interpolação logarítmica da distância (aproximação do núcleo) */
  flyTo(dist, duration = 5) { this.flight = { from: this.dist, to: dist, t: 0, duration }; this.autoRotate = false; this.kick(); }

  setPlaying(p) { this.playing = p; this.kick(); }
  setSpeed(s) { this.speed = s; }
  setActive(on) { this.active = on; if (on) { this.resize(); this.kick(); } }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, this.small ? 1.75 : 2);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w; this.canvas.height = h;
      if (this.model) { const k = this.dist / (this.fitDist || this.dist); this.fit(false); this.dist = this.fitDist * k; }
    }
    this.dpr = dpr;
  }

  updateCamera() {
    const cp = Math.cos(this.pitch), t = this.target;
    const eye = [t[0] + Math.sin(this.yaw) * cp * this.dist, t[1] + Math.sin(this.pitch) * this.dist, t[2] + Math.cos(this.yaw) * cp * this.dist];
    const cam = this.camera;
    cam.position = eye; cam.target = t.slice(); cam.up = [0, 1, 0];
    cam.aspect = this.canvas.width / Math.max(this.canvas.height, 1);
    const R = this.frameRadius();
    cam.near = Math.max(this.dist * 0.02, 1e-7); cam.far = this.dist + R * 4 + 10;
    cam.update();
    const fwd = v3.norm(v3.sub(cam.target, eye));
    this.right = v3.norm(v3.cross(fwd, [0, 1, 0]));
    this.up = v3.cross(this.right, fwd);
    this.L1 = v3.norm(v3.add(v3.add(v3.scale(this.right, -0.55), v3.scale(this.up, 0.8)), v3.scale(fwd, -0.65)));
    this.L2 = v3.norm(v3.add(v3.add(v3.scale(this.right, 0.6), v3.scale(this.up, -0.15)), v3.scale(fwd, 0.8)));
  }

  /* ---------- laço ---------- */
  kick() { if (!this.raf && this.active && this.ok) { this.lastT = performance.now(); this.raf = requestAnimationFrame(this.loop); } }
  loop(t) {
    this.raf = 0;
    if (!this.active || document.hidden) return;
    const dt = Math.min((t - this.lastT) / 1000, 0.05);
    this.lastT = t;
    let moving = false;
    if (this.fadeDir) {
      this.fade += this.fadeDir * dt / 0.32;
      if (this.fadeDir < 0 && this.fade <= 0) { this.fade = 0; this.fadeDir = 0; const p = this.pending; this.pending = null; p?.(); }
      else if (this.fadeDir > 0 && this.fade >= 1) { this.fade = 1; this.fadeDir = 0; }
      moving = true;
    }
    const sdt = this.playing ? dt * this.speed : 0;
    if (this.playing) this.time += sdt;
    if (this.model?.update?.(sdt, dt)) moving = true;
    if (this.playing && this.model?.animated !== false) moving = true;
    if (this.autoRotate && !this.dragging && !this.flight) { this.spin += dt * 0.06; moving = true; }
    if (this.flight) {
      const f = this.flight; f.t += dt / f.duration;
      const s = f.t >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * f.t);
      this.dist = Math.exp(Math.log(f.from) + (Math.log(f.to) - Math.log(f.from)) * s);
      if (f.t >= 1) { this.flight = null; this.onEvent({ type: 'flight-end', dist: this.dist }); }
      moving = true;
    }
    if (!this.dragging && (Math.abs(this.vyaw) > 1e-4 || Math.abs(this.vpitch) > 1e-4)) {
      this.yaw += this.vyaw; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + this.vpitch));
      this.vyaw *= 0.9; this.vpitch *= 0.9; moving = true;
    }
    if (moving || this.dirty) { this.draw(); this.dirty = false; }
    if (moving || this.dragging) this.raf = requestAnimationFrame(this.loop);
  }

  ctx() {
    const cam = this.camera;
    return {
      E: this.E, P: this.P, cam, camPos: cam.position, right: this.right, up: this.up, time: this.time, dist: this.dist,
      model: m4.compose([0, 0, 0], this.spin, 0, 1), fade: this.fade, small: this.small, dpr: this.dpr || 1,
      width: this.canvas.width, height: this.canvas.height,
      common: { uViewProj: cam.viewProj, uCam: cam.position, uL1: this.L1, uL2: this.L2, uFade: this.fade, uBg: BG_RGB }
    };
  }

  draw() {
    if (!this.ok || this.lost) return;
    const E = this.E, gl = E.gl;
    E.bind(null);
    gl.clearColor(0.02, 0.025, 0.04, 1);
    gl.depthMask(true); // sem isso o clear não limpa a profundidade deixada pelo último desenho transparente
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.updateCamera();
    E.draw(E.quad, this.P.bg, { uAspect: this.canvas.width / this.canvas.height }, { depthTest: false, depthWrite: false, cull: 'none' });
    if (!this.model) return;
    const r = this.ctx();
    this.lastCtx = r;
    this.model.draw(r);
    this.placeLabels(r);
  }

  /* ---------- rótulos HTML presos a pontos 3D ---------- */
  toScreen(p) {
    const c = this.camera.project(p);
    const rect = this.canvas.getBoundingClientRect();
    return { x: rect.left + (c.x * 0.5 + 0.5) * rect.width, y: rect.top + (0.5 - c.y * 0.5) * rect.height, behind: c.behind || c.z > 1 || c.z < -1, z: c.z };
  }
  clearLabels() { this.labelEls.forEach((el) => el.remove()); this.labelEls.clear(); }
  placeLabels(r) {
    if (!this.labelsBox) return;
    const list = this.model.labels?.(r) || [];
    const seen = new Set();
    const box = this.labelsBox.getBoundingClientRect();
    for (const L of list) {
      seen.add(L.id);
      let el = this.labelEls.get(L.id);
      if (!el) { el = document.createElement('span'); el.className = 'ma-label'; this.labelsBox.append(el); this.labelEls.set(L.id, el); }
      if (el.textContent !== L.text) el.textContent = L.text;
      el.className = `ma-label${L.cls ? ' ' + L.cls : ''}`;
      const s = this.toScreen(L.pos);
      const hidden = s.behind || this.fade < 0.5;
      el.style.opacity = hidden ? '0' : String(L.alpha ?? 1);
      el.style.transform = `translate(${(s.x - box.left).toFixed(1)}px, ${(s.y - box.top).toFixed(1)}px) translate(${L.dx ?? -50}%, ${L.dy ?? -50}%)`;
    }
    for (const [id, el] of this.labelEls) if (!seen.has(id)) { el.remove(); this.labelEls.delete(id); }
  }

  /* ---------- toque e seleção ---------- */
  ray(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / rect.width * 2 - 1, ny = 1 - (clientY - rect.top) / rect.height * 2;
    return this.camera.ray(nx, ny);
  }
  pick(clientX, clientY, touch) {
    if (!this.model?.pick || !this.lastCtx) return null;
    return this.model.pick({ ...this.lastCtx, ray: this.ray(clientX, clientY), x: clientX, y: clientY, tol: touch ? 20 : 10, toScreen: (p) => this.toScreen(p) });
  }
  bindInput() {
    const cv = this.canvas, pointers = new Map();
    let start = null, pinch = null;
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) { start = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; this.dragging = true; this.vyaw = this.vpitch = 0; }
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: this.dist }; }
      this.kick();
    });
    cv.addEventListener('pointermove', (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) {
        if (e.pointerType === 'mouse') { const h = this.pick(e.clientX, e.clientY, false); cv.classList.toggle('is-pickable', !!h); this.onHover(h ? { ...h, x: e.clientX, y: e.clientY } : null); }
        return;
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        this.flight = null;
        const min = this.model?.minDist?.() ?? this.fitDist * 0.15;
        this.dist = Math.min(Math.max(pinch.dist * pinch.d / Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1), min), this.fitDist * 3);
        if (start) start.moved += 99;
        this.dirty = true; this.kick();
        return;
      }
      if (start) start.moved += Math.abs(dx) + Math.abs(dy);
      const k = 0.0085;
      this.yaw -= dx * k; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + dy * k));
      this.vyaw = -dx * k * 0.5; this.vpitch = dy * k * 0.5;
      this.autoRotate = false;
      this.onHover(null);
      this.dirty = true; this.kick();
    });
    const end = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (!pointers.size) {
        this.dragging = false;
        if (start && start.moved < 6 && performance.now() - start.t < 500 && e.type === 'pointerup') this.onPick(this.pick(e.clientX, e.clientY, e.pointerType !== 'mouse'));
        start = null; this.kick();
      }
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', (e) => { if (!pointers.size) this.onHover(null); if (e.pointerType === 'mouse') cv.classList.remove('is-pickable'); });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    cv.addEventListener('dblclick', () => this.resetView());
    cv.addEventListener('keydown', (e) => {
      const s = 0.12;
      const keys = { ArrowLeft: () => { this.yaw += s; }, ArrowRight: () => { this.yaw -= s; }, ArrowUp: () => { this.pitch = Math.min(1.45, this.pitch + s); }, ArrowDown: () => { this.pitch = Math.max(-1.45, this.pitch - s); }, '+': () => this.zoomBy(0.88), '=': () => this.zoomBy(0.88), '-': () => this.zoomBy(1.14), '0': () => this.resetView() };
      if (keys[e.key]) { e.preventDefault(); keys[e.key](); this.autoRotate = false; this.dirty = true; this.kick(); }
    });
  }

  /* ---------- testes ---------- */
  stats() { return { id: this.id, time: this.time, playing: this.playing, speed: this.speed, dist: this.dist, fitDist: this.fitDist, yaw: this.yaw, fade: this.fade, ...(this.model?.stats?.() || {}) }; }
  probe() {
    this.draw();
    const gl = this.E.gl, w = this.canvas.width, h = this.canvas.height, px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let lit = 0, n = 0;
    for (let i = 0; i < px.length; i += 16) { n++; if (px[i] + px[i + 1] + px[i + 2] > 120) lit++; }
    return { lit: lit / n };
  }
  dispose() { this.active = false; this.ro.disconnect(); if (this.raf) cancelAnimationFrame(this.raf); this.model?.dispose?.(); this.clearLabels(); this.E?.dispose(); }
}
