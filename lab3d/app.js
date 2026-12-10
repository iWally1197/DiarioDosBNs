/* Diário dos BNs — Modo Interativo: Laboratório Digital 3D controlado pela rolagem.
   Isolado do restante do site: não importa nada de autenticação nem de banco de dados. */
import { Engine, Camera, v3, raySphere } from '../cosmos/engine.js';
import { World, PLACES } from './world.js';
import * as S from './shaders.js';
import { normalizar, nivelInicial, Adaptador, abaixo, acima, ROTULOS } from '../laboratorio-3d/qualidade.js?v=lab3d-20261209-1';
import { criarCiclo } from '../laboratorio-3d/ciclo.js?v=lab3d-20261209-2';

const SETTINGS_KEY = 'diario-bns-lab-settings:v1';
const EXPERIENCE_ID = 'interativo';
const root = document.documentElement;
const body = document.body;

const systemReduced = matchMedia('(prefers-reduced-motion: reduce)').matches ||
  body.matches('.a11y-motion-reduced, .a11y-motion-minimal, .a11y-stimulation-minimal');
const defaults = { quality: 'auto', motion: systemReduced ? 0 : 0.8, paused: systemReduced, fx: !systemReduced, sound: false, nav: 'scroll' };
let settings = { ...defaults };
try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch {}
settings.quality = normalizar(settings.quality); // aceita os nomes antigos (alta/equilibrada/leve)
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} };
try { window.DiarioExperiences ? window.DiarioExperiences.remember(EXPERIENCE_ID) : localStorage.setItem('diario-bns-experiencia', EXPERIENCE_ID); } catch {}

/* O nível (Alto/Médio/Baixo) vem de /laboratorio-3d/qualidade.js; aqui está só o que cada nível significa neste laboratório.
   grid e lorenz são só densidade de desenho (malha e pontos do rastro); as equações não mudam. */
const QUALITY = {
  alto: { scale: 1, particles: 1, lights: 8, bloom: true, maxPx: 2, grid: 96, lorenz: 7000 },
  medio: { scale: 0.85, particles: 0.7, lights: 6, bloom: true, maxPx: 1.5, grid: 72, lorenz: 5000 },
  baixo: { scale: 0.65, particles: 0.4, lights: 4, bloom: false, maxPx: 1, grid: 48, lorenz: 3000 }
};
const autoQuality = () => nivelInicial();

const canvas = document.getElementById('lab-canvas');
const sections = [...document.querySelectorAll('[data-lab-chapter]')];
const rail = document.getElementById('lab-rail');
const progressFill = document.getElementById('lab-progress-fill');
const regionLabel = document.getElementById('lab-region');
const tooltip = document.getElementById('lab-tooltip');
const panel = document.getElementById('lab-panel');
const dock = document.getElementById('lab-dock');
const settingsDialog = document.getElementById('lab-settings');
const statusLive = document.getElementById('lab-status');
function announce(text) { if (statusLive) { statusLive.textContent = ''; requestAnimationFrame(() => { statusLive.textContent = text; }); } }

/* ---------------- Percurso da câmera: [capítulo, posição local, posição, alvo, campo de visão] ---------------- */
const P = PLACES;
const KEYS = [
  [0, 0, [0, 58, 215], [-17, 22, -10], 50],
  [0, 0.3, [-44, 30, 120], [-6, 17, -6], 52],
  [0, 0.6, [-12, 11, 46], [0, 7.5, -2], 55],
  [0, 0.82, [0, 6, 13], [0, 5.5, -14], 62],
  [0, 1, [0, 5.4, -7], [0, 5.2, -22], 62],
  [1, 0.35, [-5.5, 4.9, -12.5], P.atom, 56],
  [1, 0.65, [5.2, 5.8, -24.5], P.atom, 54],
  [1, 1, [-3, 5.0, -29], [-11, 3.8, -34], 58],
  [2, 0.12, [-5.5, 4.7, -29.5], [-11.2, 3.6, -32.5], 56],
  [2, 0.3, [-6.4, 4.3, -34.8], [-11.2, 4.9, -35.5], 54],
  [2, 0.5, [-6.6, 4.7, -38.6], [-11.2, 4.2, -38.2], 54],
  [2, 0.7, [-6.7, 4.6, -42.2], [-11.2, 4.8, -41.8], 54],
  [2, 0.88, [-6.0, 4.3, -45.6], [-11.2, 3.4, -45.3], 52],
  [2, 1, [-1.5, 4.8, -46.5], [11, 3.6, -39], 58],
  [3, 0.15, [6, 4.6, -30], [11.2, 3.4, -33], 56],
  [3, 0.38, [6.3, 4.4, -36.2], [11.2, 3.4, -35.6], 54],
  [3, 0.6, [6.6, 4.8, -40.2], [11.2, 3.9, -39.0], 54],
  [3, 0.8, [6.5, 5.2, -43.8], [11.2, 5.0, -43.2], 52],
  [3, 0.93, [2.5, 5.4, -46], [16.8, 7.4, -38.5], 60],
  [3, 1, [0, 5.2, -50], [0, 4.5, -58], 58],
  [4, 0.22, [2.5, 5.9, -50.5], [0, 4.2, -57], 55],
  [4, 0.5, [4.5, 6.2, -54.5], [0, 4.1, -57], 52],
  [4, 0.76, [-1.5, 5.6, -55.5], [-7.2, 4.4, -60.5], 54],
  [4, 1, [0, 6.0, -60.5], [0, 7.2, -69.5], 62],
  [5, 0.4, [0, 6.4, -57.5], [0, 6.0, -69.6], 56],
  [5, 0.78, [0, 7.2, -52], [0, 6.0, -69.6], 58],
  [5, 1, [0, 12, -33], [0, 5.5, -69], 62]
];
const CHAPTER_NAMES = ['A estrutura científica', 'Salão do átomo', 'Bancada de Física', 'Bancada de Química', 'Simulações e painel de controle', 'Saída'];

let chapterStarts = [0, 0.18, 0.34, 0.52, 0.7, 0.88, 1];
function measureChapters() {
  if (body.classList.contains('lab-stepped')) return;
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  chapterStarts = sections.map((s) => Math.min(1, s.offsetTop / max));
  chapterStarts[0] = 0; chapterStarts.push(1);
}
const globalP = (c, u) => chapterStarts[c] + u * (chapterStarts[c + 1] - chapterStarts[c]);
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1, 2].map((i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}
function pathAt(p) {
  const keys = KEYS.map(([c, u, pos, tgt, fov]) => ({ p: globalP(c, u), pos, tgt, fov }));
  const i = keys.findIndex((k) => k.p >= p);
  if (i <= 0) return keys[0];
  const a = keys[i - 1], b = keys[i];
  const t = (p - a.p) / Math.max(1e-6, b.p - a.p);
  const k0 = keys[Math.max(0, i - 2)], k3 = keys[Math.min(keys.length - 1, i + 1)];
  const ease = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
  return { pos: catmull(k0.pos, a.pos, b.pos, k3.pos, ease), tgt: catmull(k0.tgt, a.tgt, b.tgt, k3.tgt, ease), fov: a.fov + (b.fov - a.fov) * ease };
}
const chapterAt = (p) => { let c = 0; for (let i = 0; i < 6; i++) if (p >= chapterStarts[i] - 1e-4) c = i; return c; };

/* ---------------- Estado ---------------- */
let engine, world, cam = new Camera(), targets = {}, post = {}, quality, qualityName;
let simTime = 0, last = performance.now(), running = true;
let progressTarget = 0, progressSmooth = 0, activeChapter = -1;
let mouse = [0, 0], mouseSmooth = [0, 0], hovered = null, selected = null;
let explore = null, renderScale = 1, audio = null, introFade = 0, pickList = [];
let tetoEscala = 1, ultimaSubida = -Infinity, subidaDeNivel = null, tetoNivel = 'alto', adaptador = new Adaptador();
let emMovimento = true, acordadoAte = 0, ciclo = null;
const acordar = (ms = 600) => { acordadoAte = Math.max(acordadoAte, performance.now() + ms); };

function initGraphics() {
  qualityName = settings.quality === 'auto' ? autoQuality() : settings.quality;
  quality = { ...QUALITY[qualityName] };
  renderScale = quality.scale; tetoEscala = 1;
  engine = new Engine(canvas, {
    onLost: () => { running = false; ciclo?.parar(); body.classList.add('lab-gl-lost'); announce('A cena 3D foi pausada pelo navegador. Tentando recuperar…'); },
    onRestored: () => { body.classList.remove('lab-gl-lost'); buildAll(); running = true; acordar(); ciclo?.iniciar(); }
  });
  buildAll();
}
function buildAll() {
  const params = world?.params;
  world?.dispose?.();
  Object.values(targets).forEach((t) => engine.release(t));
  targets = {};
  world = new World(engine, quality);
  if (params) Object.keys(params).forEach((k) => world.setParam(k, params[k]));
  post.copy = engine.program(S.post.vs, S.post.copy);
  post.bright = engine.program(S.post.vs, S.post.bright);
  post.blur = engine.program(S.post.vs, S.post.blur);
  post.composite = engine.program(S.post.vs, S.post.composite);
  resize(true);
}
function resize(force = false) {
  if (!engine) return;
  const dpr = Math.min(devicePixelRatio || 1, quality.maxPx);
  const w = Math.max(2, Math.round(innerWidth * dpr * renderScale)), h = Math.max(2, Math.round(innerHeight * dpr * renderScale));
  if (!force && targets.scene && targets.scene.w === w && targets.scene.h === h) return;
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  Object.values(targets).forEach((t) => engine.release(t));
  targets = {
    scene: engine.target(w, h, { depth: true }),
    half: engine.target(Math.max(2, w >> 1), Math.max(2, h >> 1)),
    q1: engine.target(Math.max(2, w >> 2), Math.max(2, h >> 2)),
    q2: engine.target(Math.max(2, w >> 2), Math.max(2, h >> 2))
  };
  cam.aspect = innerWidth / innerHeight;
  measureChapters();
}

/* ---------------- Quadro ---------------- */
function frame(now, dtCiclo) {
  const dt = dtCiclo ?? Math.min(0.05, (now - last) / 1000); last = now;
  const motion = settings.paused ? 0 : settings.motion;
  simTime += dt * motion;
  introFade = Math.min(1, introFade + dt * 1.5);
  const antes = [progressSmooth, mouseSmooth[0], mouseSmooth[1]];
  const follow = systemReduced ? 6 : 3.4;
  progressSmooth += (progressTarget - progressSmooth) * (1 - Math.exp(-dt * follow));
  if (Math.abs(progressTarget - progressSmooth) < 1e-4) progressSmooth = progressTarget; // assenta de vez (≈ 1 px de rolagem)
  const path = pathAt(progressSmooth);
  mouseSmooth[0] += (mouse[0] - mouseSmooth[0]) * (1 - Math.exp(-dt * 4));
  mouseSmooth[1] += (mouse[1] - mouseSmooth[1]) * (1 - Math.exp(-dt * 4));
  if (Math.abs(mouse[0] - mouseSmooth[0]) < 1e-3 && Math.abs(mouse[1] - mouseSmooth[1]) < 1e-3) mouseSmooth = [mouse[0], mouse[1]];
  let pos = path.pos, tgt = path.tgt, fov = path.fov;
  const par = settings.motion * (explore ? 0 : 1);
  if (par > 0) {
    const fwd = v3.norm(v3.sub(tgt, pos)), right = v3.norm(v3.cross(fwd, [0, 1, 0])), up = v3.cross(right, fwd);
    const d = Math.min(30, v3.len(v3.sub(tgt, pos))) * 0.03 * par;
    tgt = v3.add(tgt, v3.add(v3.scale(right, mouseSmooth[0] * d), v3.scale(up, mouseSmooth[1] * d)));
  }
  if (explore) {
    const center = explore.getCenter();
    explore.blend += (explore.leaving ? -1 : 1) * dt / 1.1;
    explore.blend = Math.min(1, Math.max(0, explore.blend));
    const k = explore.blend * explore.blend * (3 - 2 * explore.blend);
    const ce = Math.cos(explore.el);
    const orbitPos = v3.add(center, [Math.sin(explore.az) * ce * explore.dist, Math.sin(explore.el) * explore.dist, Math.cos(explore.az) * ce * explore.dist]);
    pos = v3.lerp(pos, orbitPos, k); tgt = v3.lerp(tgt, center, k); fov = fov + (52 - fov) * k;
    if (explore.leaving && explore.blend <= 0) { explore = null; root.classList.remove('lab-exploring'); }
  }
  pos[1] = Math.max(pos[1], 0.9);
  cam.position = pos; cam.target = tgt; cam.fov = fov * Math.PI / 180; cam.update();

  const c = chapterAt(progressSmooth);
  if (c !== activeChapter) { activeChapter = c; updateRail(c); }
  if (progressFill) progressFill.style.transform = `scaleX(${progressSmooth.toFixed(4)})`;

  world.update(simTime, dt * motion, pos);
  pickList = world.pickables();
  const ids = new Set(pickList.map((p) => p.id));
  let destaqueMexeu = false;
  for (const id of ids) {
    const want = (hovered?.id === id || selected?.id === id) ? 1 : 0;
    const h0 = world.highlight[id] || 0, h1 = h0 + (want - h0) * (1 - Math.exp(-dt * 6));
    world.highlight[id] = h1;
    if (Math.abs(h1 - h0) > 1e-4) destaqueMexeu = true;
  }
  render();
  updateSound(dt);
  const assentou = Math.abs(progressSmooth - antes[0]) < 1e-6 && Math.abs(mouseSmooth[0] - antes[1]) < 1e-5 && Math.abs(mouseSmooth[1] - antes[2]) < 1e-5;
  emMovimento = motion > 0 || !assentou || destaqueMexeu || !!explore || introFade < 1;
}
/* desenho sob demanda: com o movimento pausado e nada mudando, não redesenha o mesmo quadro */
const precisaDesenhar = () => {
  if ((!settings.paused && settings.motion > 0) || explore || introFade < 1) return true;
  return emMovimento || performance.now() < acordadoAte; // continua até a câmera assentar, por mais lento que seja o quadro
};

function render() {
  const gl = engine.gl;
  const px = Math.min(devicePixelRatio || 1, quality.maxPx) * renderScale;
  const focal = targets.scene.h / (2 * Math.tan(cam.fov / 2));
  engine.bind(targets.scene);
  gl.depthMask(true); gl.clearColor(0.02, 0.02, 0.04, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  world.render({ cam, time: simTime, px, focal, q: quality, fx: settings.fx });
  const src = targets.scene;
  // clarão ao atravessar a porta: exposição e brilho sobem e voltam
  const z = cam.position[2];
  const flare = settings.fx ? Math.exp(-Math.pow((z - 2.5) / 7, 2)) : 0;
  if (quality.bloom) {
    engine.bind(targets.half);
    engine.draw(engine.quad, post.bright, { uTex: src.tex, uTexel: [1 / src.w, 1 / src.h], uThreshold: 0.85 }, { depthTest: false, depthWrite: false, cull: 'none' });
    engine.bind(targets.q1);
    engine.draw(engine.quad, post.copy, { uTex: targets.half.tex }, { depthTest: false, depthWrite: false, cull: 'none' });
    for (let i = 0; i < 2; i++) {
      engine.bind(targets.q2);
      engine.draw(engine.quad, post.blur, { uTex: targets.q1.tex, uDir: [1.6 / targets.q1.w, 0] }, { depthTest: false, depthWrite: false, cull: 'none' });
      engine.bind(targets.q1);
      engine.draw(engine.quad, post.blur, { uTex: targets.q2.tex, uDir: [0, 1.6 / targets.q1.h] }, { depthTest: false, depthWrite: false, cull: 'none' });
    }
  }
  engine.bind(null);
  engine.draw(engine.quad, post.composite, {
    uTex: src.tex, uBloom: quality.bloom ? targets.q1.tex : src.tex, uBloomGain: quality.bloom ? (settings.fx ? 0.8 + flare * 1.4 : 0.4) : 0,
    uExposure: 1.0 + flare * 1.1, uTime: simTime, uHeat: [0, 0, 0, 0], uAspect: cam.aspect, uFade: introFade
  }, { depthTest: false, depthWrite: false, cull: 'none' });
}

function loop() {
  if (!running) return;
  ciclo ||= criarCiclo({
    quadro: (t, dt) => frame(t, dt),
    nivel: () => qualityName,
    precisaDesenhar,
    aoMedir: trackFrame,
    aoFalhar: (error) => { console.error('[laboratório]', error); fail(error); }
  });
  acordar(); ciclo.iniciar();
}

/* ---------------- Qualidade adaptativa ---------------- */
function trackFrame(custoMs) {
  if (settings.quality !== 'auto') return;
  const decisao = adaptador.registrar(custoMs);
  if (!decisao) return;
  const now = performance.now();
  if (decisao === 'baixar' && subidaDeNivel && now - subidaDeNivel.em < 12000) {
    // subiu de nível e não aguentou: volta na hora e não tenta mais esse nível nesta visita
    tetoNivel = subidaDeNivel.de; const volta = subidaDeNivel.de; subidaDeNivel = null;
    trocarNivel(volta); renderScale = QUALITY[volta].scale; resize(true);
  } else if (decisao === 'baixar') {
    if (now - ultimaSubida < 12000) tetoEscala = Math.max(0.5, renderScale - 0.1);
    if (renderScale > 0.55) { renderScale = Math.max(0.5, renderScale - 0.15); resize(true); }
    else if (quality.bloom) quality.bloom = false;
    else if (qualityName !== 'baixo') trocarNivel(abaixo(qualityName));
  } else if (renderScale < Math.min(tetoEscala, QUALITY[qualityName].scale) - 1e-3) {
    ultimaSubida = now; renderScale = Math.min(tetoEscala, QUALITY[qualityName].scale, renderScale + 0.1); resize(true);
  } else if (qualityName !== tetoNivel && qualityName !== 'alto' && tetoEscala >= QUALITY[qualityName].scale) {
    ultimaSubida = now; subidaDeNivel = { de: qualityName, em: now }; trocarNivel(acima(qualityName));
  }
  updateQualityNote();
}
function trocarNivel(nome) {
  qualityName = nome; quality = { ...QUALITY[nome] };
  renderScale = Math.min(quality.scale, tetoEscala); adaptador.reiniciar();
  buildAll(); activeChapter = -1; acordar();
}
function updateQualityNote() {
  const note = document.getElementById('lab-quality-note');
  if (note) note.textContent = `Nível ${ROTULOS[qualityName]}${settings.quality === 'auto' ? ' (automático)' : ''} · resolução em ${Math.round(renderScale * 100)}%${quality.bloom ? '' : ', brilho simplificado'}${qualityName === 'baixo' ? ', até 30 quadros por segundo' : ''}.`;
}

/* ---------------- Rolagem e capítulos ---------------- */
function onScroll() {
  if (settings.nav !== 'scroll') return;
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  progressTarget = Math.min(1, Math.max(0, scrollY / max));
}
let stepIndex = 0;
function goToChapter(i) {
  i = Math.max(0, Math.min(5, i));
  if (settings.nav === 'scroll') sections[i]?.scrollIntoView({ behavior: systemReduced ? 'auto' : 'smooth' });
  else {
    stepIndex = i;
    progressTarget = globalP(i, i === 0 ? 0.55 : 0.7);
    sections.forEach((s, k) => s.classList.toggle('is-current', k === i));
    sections[i]?.querySelector('h2, h1')?.focus({ preventScroll: true });
  }
  announce(`Capítulo ${i + 1} de 6: ${CHAPTER_NAMES[i]}`);
}
function updateRail(c) {
  rail?.querySelectorAll('button').forEach((b, i) => { b.setAttribute('aria-current', i === c ? 'step' : 'false'); });
  if (regionLabel) regionLabel.textContent = `${c + 1}/6 · ${CHAPTER_NAMES[c]}`;
}

/* ---------------- Cursor, toque e seleção ---------------- */
let down = null, pinchStart = null;
const ndc = (e) => [(e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1];
function pickAt(e) {
  const ray = cam.ray(...ndc(e));
  let best = null, bestT = Infinity;
  for (const p of pickList) {
    if (Math.abs(p.chapter - activeChapter) > 1 && !explore) continue;
    const t = raySphere(ray, p.center, p.radius);
    if (t >= 0 && t < bestT) { best = p; bestT = t; }
  }
  return best;
}
function onPointerMove(e) {
  mouse = ndc(e);
  if (down && explore && !explore.leaving) {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 3) down.moved = true;
    if (down.pointers.size === 1) {
      explore.az -= (e.clientX - down.lx) * 0.006;
      explore.el = Math.max(-1.3, Math.min(1.3, explore.el + (e.clientY - down.ly) * 0.005));
    }
    down.lx = e.clientX; down.ly = e.clientY;
    if (down.pointers.size === 2) pinch(e);
    return;
  }
  if (e.pointerType === 'mouse') {
    const hit = e.target === canvas ? pickAt(e) : null;
    if (hit !== hovered) { hovered = hit; canvas.style.cursor = hit ? 'pointer' : ''; }
    if (tooltip) {
      tooltip.hidden = !hit;
      if (hit) { const info = world.describe(hit.id); tooltip.textContent = info ? info.title : hit.id; tooltip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`; }
    }
  }
}
function onPointerDown(e) {
  if (e.target !== canvas) return;
  down ||= { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, pointers: new Map() };
  down.pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (explore) canvas.setPointerCapture?.(e.pointerId);
}
function onPointerUp(e) {
  if (!down) return;
  down.pointers.delete(e.pointerId);
  if (down.pointers.size === 0) {
    if (!down.moved && e.target === canvas) { const hit = pickAt(e); if (hit) select(hit); }
    down = null; pinchStart = null;
  }
}
function pinch(e) {
  down.pointers.set(e.pointerId, [e.clientX, e.clientY]);
  const pts = [...down.pointers.values()];
  const d = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
  if (!pinchStart) pinchStart = { d, dist: explore.dist };
  explore.dist = clampDist(pinchStart.dist * pinchStart.d / Math.max(20, d));
}
const clampDist = (d) => Math.max(explore.radius * 1.5, Math.min(explore.radius * 7, d));
function onWheel(e) { if (!explore) return; e.preventDefault(); explore.dist = clampDist(explore.dist * Math.exp(e.deltaY * 0.0012)); }

/* ---------------- Painel de informações com controles do experimento ---------------- */
function renderPanel(id) {
  const info = world.describe(id);
  if (!info) return false;
  panel.querySelector('[data-panel-kind]').textContent = info.kind;
  panel.querySelector('[data-panel-title]').textContent = info.title;
  panel.querySelector('[data-panel-body]').textContent = info.body;
  panel.querySelector('[data-panel-facts]').replaceChildren(...info.facts.map((f) => { const li = document.createElement('li'); li.textContent = f; return li; }));
  const box = panel.querySelector('[data-panel-controls]');
  box.replaceChildren();
  (info.controls || []).forEach((c) => {
    const wrap = document.createElement('div'); wrap.className = 'lab-control';
    if (c.type === 'range') {
      const label = document.createElement('label'); const out = document.createElement('output');
      const input = document.createElement('input'); input.type = 'range'; input.min = c.min; input.max = c.max; input.step = c.step; input.value = world.params[c.id];
      const upd = () => { out.textContent = c.fmt(Number(input.value)); };
      input.addEventListener('input', () => { world.setParam(c.id, Number(input.value)); upd(); });
      label.append(c.label, input); wrap.append(label, out); upd();
    } else if (c.type === 'choice') {
      const fs = document.createElement('div'); fs.className = 'lab-choice'; fs.setAttribute('role', 'group'); fs.setAttribute('aria-label', c.label);
      c.options.forEach(([val, text]) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-pressed', String(world.params[c.id] === val));
        b.addEventListener('click', () => { world.setParam(c.id, val); renderPanel(id); box.querySelector(`[aria-pressed="true"]`)?.focus({ preventScroll: true }); });
        fs.append(b);
      });
      wrap.append(fs);
    }
    box.append(wrap);
  });
  return true;
}
function select(p) {
  if (!renderPanel(p.id)) return;
  selected = p; panel.hidden = false;
  panel.classList.remove('is-entering'); void panel.offsetWidth; panel.classList.add('is-entering');
  panel.querySelector('[data-panel-explore]').focus({ preventScroll: true });
  announce(`${world.describe(p.id).title} selecionado.`);
}
function closePanel() { panel.hidden = true; selected = null; if (explore) leaveExplore(); }
function enterExplore() {
  if (!selected) return;
  const id = selected.id, radius = selected.radius;
  const getCenter = () => (pickList.find((x) => x.id === id) || selected).center;
  const off = v3.sub(cam.position, getCenter());
  explore = { id, getCenter, radius, dist: Math.max(radius * 2.6, Math.min(radius * 6, v3.len(off))), az: Math.atan2(off[0], off[2]), el: Math.asin(Math.max(-0.9, Math.min(0.9, off[1] / (v3.len(off) || 1)))), blend: 0 };
  root.classList.add('lab-exploring');
  dock.querySelector('[data-explore-hint]').hidden = false;
  announce(`Explorando ${world.describe(id).title}. Arraste para girar, use a roda do mouse ou as teclas mais e menos para aproximar. Esc volta.`);
}
function leaveExplore() { if (!explore) return; explore.leaving = true; dock.querySelector('[data-explore-hint]').hidden = true; }

/* ---------------- Teclado ---------------- */
function onKey(e) {
  if (e.target.closest?.('input[type="text"], select, textarea, [contenteditable]')) return;
  if (e.key === 'Escape') {
    if (!settingsDialog.hidden) { closeSettings(); return; }
    if (explore) { leaveExplore(); return; }
    if (!panel.hidden) { closePanel(); return; }
  }
  if (e.target.closest?.('input[type="range"]')) return;
  if (explore && !explore.leaving) {
    const step = 0.12;
    if (e.key === 'ArrowLeft') explore.az += step; else if (e.key === 'ArrowRight') explore.az -= step;
    else if (e.key === 'ArrowUp') explore.el = Math.min(1.3, explore.el + step); else if (e.key === 'ArrowDown') explore.el = Math.max(-1.3, explore.el - step);
    else if (e.key === '+' || e.key === '=') explore.dist = clampDist(explore.dist * 0.85); else if (e.key === '-') explore.dist = clampDist(explore.dist * 1.18);
    else return;
    e.preventDefault(); return;
  }
  if (settings.nav === 'chapters') {
    if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); goToChapter(stepIndex + 1); }
    if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); goToChapter(stepIndex - 1); }
  }
}

/* ---------------- Configurações ---------------- */
function openSettings() { settingsDialog.hidden = false; settingsDialog.querySelector('select, input, button').focus(); dock.querySelector('[data-open-settings]').setAttribute('aria-expanded', 'true'); }
function closeSettings() { settingsDialog.hidden = true; const b = dock.querySelector('[data-open-settings]'); b.setAttribute('aria-expanded', 'false'); b.focus(); }
function syncSettingsUI() {
  const f = settingsDialog;
  f.querySelector('[name="quality"]').value = settings.quality;
  f.querySelector('[name="motion"]').value = Math.round(settings.motion * 100);
  f.querySelector('[name="paused"]').checked = settings.paused;
  f.querySelector('[name="fx"]').checked = settings.fx;
  f.querySelector('[name="sound"]').checked = settings.sound;
  f.querySelector(`[name="nav"][value="${settings.nav}"]`).checked = true;
  const pb = dock.querySelector('[data-toggle-pause]');
  pb.setAttribute('aria-pressed', String(settings.paused)); pb.querySelector('span').textContent = settings.paused ? 'Retomar movimento' : 'Pausar movimento';
  const sb = dock.querySelector('[data-toggle-sound]');
  sb.setAttribute('aria-pressed', String(settings.sound)); sb.querySelector('span').textContent = settings.sound ? 'Desligar som' : 'Ligar som';
  body.classList.toggle('lab-stepped', settings.nav === 'chapters');
}
function applySetting(name, value) {
  const before = settings.quality;
  if (name === 'quality') value = normalizar(value);
  settings[name] = value; saveSettings(); syncSettingsUI();
  if (name === 'quality' && value !== before && engine) {
    tetoEscala = 1; ultimaSubida = -Infinity; subidaDeNivel = null; tetoNivel = 'alto';
    qualityName = value === 'auto' ? autoQuality() : value; quality = { ...QUALITY[qualityName] }; renderScale = quality.scale; adaptador.reiniciar();
    buildAll(); activeChapter = -1; updateQualityNote();
  }
  if (name === 'sound') value ? startSound() : stopSound();
  if (name === 'nav') {
    if (value === 'chapters') { stepIndex = activeChapter < 0 ? 0 : activeChapter; goToChapter(stepIndex); }
    else { sections.forEach((s) => s.classList.remove('is-current')); requestAnimationFrame(() => { measureChapters(); sections[stepIndex]?.scrollIntoView(); onScroll(); }); }
  }
}

/* ---------------- Som ambiente (opcional, desligado por padrão) ---------------- */
function startSound() {
  if (audio) { audio.ctx.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
  const ctx = new Ctx(), master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520; filter.connect(master);
  [65.4, 98, 130.8, 196].forEach((f, i) => { const o = ctx.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (i - 1.5) * 5; const g = ctx.createGain(); g.gain.value = 0.1 / (i + 1); o.connect(g).connect(filter); o.start(); });
  const hum = ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 50; const hg = ctx.createGain(); hg.gain.value = 0.012; hum.connect(hg).connect(filter); hum.start();
  master.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 2.5);
  audio = { ctx, master, filter, lastP: progressSmooth };
}
function stopSound() { if (!audio) return; const a = audio; audio = null; a.master.gain.linearRampToValueAtTime(0, a.ctx.currentTime + 0.6); setTimeout(() => a.ctx.close().catch(() => {}), 700); }
function updateSound(dt) {
  if (!audio || dt <= 0) return;
  const speed = Math.min(1, Math.abs(progressSmooth - audio.lastP) / dt * 6); audio.lastP = progressSmooth;
  audio.filter.frequency.setTargetAtTime(420 + speed * 1400, audio.ctx.currentTime, 0.2);
}

function fail(error) {
  running = false; ciclo?.parar(); body.classList.add('lab-nogl');
  const note = document.getElementById('lab-fallback'); if (note) note.hidden = false;
  console.warn('[laboratório] modo interativo indisponível:', error?.message || error);
}
function teardown() {
  running = false; ciclo?.parar(); stopSound();
  try { world?.dispose(); engine?.dispose(); } catch {}
  window.__labDisposed = engine ? engine.resources.size : 0;
}

function bind() {
  for (const ev of ['scroll', 'pointermove', 'pointerdown', 'wheel', 'keydown', 'input', 'click', 'resize']) addEventListener(ev, () => acordar(), { passive: true, capture: true });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { resize(); measureChapters(); onScroll(); }, { passive: true });
  addEventListener('pointermove', onPointerMove, { passive: true });
  addEventListener('pointerdown', onPointerDown);
  addEventListener('pointerup', onPointerUp);
  addEventListener('pointercancel', () => { down = null; pinchStart = null; });
  canvas.addEventListener('wheel', onWheel, { passive: false });
  addEventListener('keydown', onKey);
  addEventListener('pagehide', teardown);
  rail?.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => goToChapter(i)));
  document.querySelectorAll('[data-go-chapter]').forEach((b) => b.addEventListener('click', () => goToChapter(Number(b.dataset.goChapter))));
  document.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { const p = pickList.find((x) => x.id === b.dataset.pick); if (p) select(p); }));
  panel.querySelector('[data-panel-close]').addEventListener('click', closePanel);
  panel.querySelector('[data-panel-explore]').addEventListener('click', enterExplore);
  dock.querySelector('[data-explore-exit]')?.addEventListener('click', leaveExplore);
  dock.querySelector('[data-open-settings]').addEventListener('click', () => (settingsDialog.hidden ? openSettings() : closeSettings()));
  dock.querySelector('[data-toggle-pause]').addEventListener('click', () => applySetting('paused', !settings.paused));
  dock.querySelector('[data-toggle-sound]').addEventListener('click', () => applySetting('sound', !settings.sound));
  settingsDialog.querySelector('[data-close-settings]').addEventListener('click', closeSettings);
  settingsDialog.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'quality') applySetting('quality', t.value);
    else if (t.name === 'paused' || t.name === 'fx' || t.name === 'sound') applySetting(t.name, t.checked);
    else if (t.name === 'nav') applySetting('nav', t.value);
  });
  settingsDialog.querySelector('[name="motion"]').addEventListener('input', (e) => applySetting('motion', Number(e.target.value) / 100));
  document.querySelectorAll('[data-classic-mode]').forEach((a) => a.addEventListener('click', () => { try { window.DiarioExperiences ? window.DiarioExperiences.remember('classico') : localStorage.setItem('diario-bns-experiencia', 'classico'); } catch {} }));
  document.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => goToChapter(stepIndex + Number(b.dataset.step))));
  new MutationObserver(() => { if (body.matches('.a11y-motion-minimal, .a11y-stimulation-minimal') && !settings.paused) applySetting('paused', true); }).observe(body, { attributes: true, attributeFilter: ['class'] });
  const io = new IntersectionObserver((entries) => entries.forEach((en) => en.target.classList.toggle('is-in', en.isIntersecting)), { threshold: 0.25 });
  document.querySelectorAll('.lab-card').forEach((c) => io.observe(c));
}

syncSettingsUI();
bind();
try {
  initGraphics();
  measureChapters(); onScroll(); progressSmooth = progressTarget;
  if (settings.nav === 'chapters') goToChapter(0);
  // âncoras vindas do laboratório antigo: #fisica e #quimica abrem a bancada correspondente
  const anchor = { '#fisica': 2, '#quimica': 3 }[location.hash];
  if (anchor !== undefined) requestAnimationFrame(() => { measureChapters(); scrollTo(0, globalP(anchor, 0.55) * Math.max(1, document.documentElement.scrollHeight - innerHeight)); onScroll(); progressSmooth = progressTarget; });
  updateQualityNote();
  body.classList.add('lab-ready');
  loop();
} catch (error) { fail(error); }

/* gancho para testes automatizados */
window.__lab = {
  get state() { return { starts: chapterStarts.map((x) => +x.toFixed(3)), progress: progressSmooth, chapter: activeChapter, explore: explore?.id || null, selected: selected?.id || null, renderScale, quality: qualityName, resources: engine?.resources.size, cam: cam.position.map((x) => +x.toFixed(1)), params: world?.params }; },
  pickables: () => pickList.map((p) => ({ id: p.id, chapter: p.chapter, screen: cam.project(p.center), radius: p.radius })),
  teardown,
  snap() { onScroll(); progressSmooth = progressTarget; },
  setParam(k, v) { world.setParam(k, v); },
  bench(n = 20) {
    const gl = engine.gl, px = new Uint8Array(4); const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    frame(performance.now()); sync(); const t0 = performance.now();
    for (let i = 0; i < n; i++) { frame(performance.now()); sync(); }
    return +((performance.now() - t0) / n).toFixed(1);
  },
  setQuality(q) { applySetting('quality', q); },
  scrollToLocal(c, u) { const max = document.documentElement.scrollHeight - innerHeight; scrollTo(0, globalP(c, u) * max); }
};
