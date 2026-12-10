/* Diário dos BNs — Modo Interativo: viagem pelo universo controlada pela rolagem.
   Isolado do restante do site: não importa nada de autenticação nem de banco de dados. */
import { Engine, Camera, v3, raySphere } from './engine.js';
import { World, PLACES, PLANETS, planetPosition, pickables } from './world.js';
import * as S from './shaders.js';
import { normalizar, nivelInicial, Adaptador, abaixo, acima, ROTULOS } from '../laboratorio-3d/qualidade.js?v=lab3d-20261209-1';
import { criarCiclo } from '../laboratorio-3d/ciclo.js?v=lab3d-20261209-2';

const SETTINGS_KEY = 'diario-bns-cosmos-settings:v1';
const EXPERIENCE_KEY = 'diario-bns-experiencia';
const root = document.documentElement;
const body = document.body;

/* ---------------- Preferências ---------------- */
const systemReduced = matchMedia('(prefers-reduced-motion: reduce)').matches ||
  body.matches('.a11y-motion-reduced, .a11y-motion-minimal, .a11y-stimulation-minimal');
const defaults = { quality: 'auto', motion: systemReduced ? 0 : 0.8, paused: systemReduced, fx: !systemReduced, sound: false, nav: 'scroll' };
let settings = { ...defaults };
try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch {}
settings.quality = normalizar(settings.quality); // aceita os nomes antigos (alta/equilibrada/leve)
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} };
try { localStorage.setItem(EXPERIENCE_KEY, 'interativo'); } catch {}

/* O nível (Alto/Médio/Baixo) vem de /laboratorio-3d/qualidade.js; aqui está só o que cada nível significa no Universo. */
const QUALITY = {
  alto: { scale: 1, particles: 1, octaves: 5, bhSteps: 170, bloom: true, maxPx: 2 },
  medio: { scale: 0.8, particles: 0.65, octaves: 4, bhSteps: 120, bloom: true, maxPx: 1.5 },
  baixo: { scale: 0.6, particles: 0.35, octaves: 3, bhSteps: 70, bloom: false, maxPx: 1 }
};
const autoQuality = () => nivelInicial();

/* ---------------- Elementos da página ---------------- */
const canvas = document.getElementById('cosmos-canvas');
const sections = [...document.querySelectorAll('[data-cosmos-chapter]')];
const rail = document.getElementById('cosmos-rail');
const progressFill = document.getElementById('cosmos-progress-fill');
const regionLabel = document.getElementById('cosmos-region');
const tooltip = document.getElementById('cosmos-tooltip');
const panel = document.getElementById('cosmos-panel');
const dock = document.getElementById('cosmos-dock');
const settingsDialog = document.getElementById('cosmos-settings');
const statusLive = document.getElementById('cosmos-status');

function announce(text) { if (statusLive) { statusLive.textContent = ''; requestAnimationFrame(() => { statusLive.textContent = text; }); } }

/* ---------------- Percurso da câmera ---------------- */
const P = PLACES;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const planetById = (id) => PLANETS.find((p) => p.id === id);
const at = (id, off) => (t) => add(planetPosition(planetById(id), t), off);
const look = (id) => (t) => planetPosition(planetById(id), t);
/* [capítulo, posição local 0..1, posição, alvo, campo de visão] */
const KEYS = [
  [0, 0, [0, 0, 520], [0, 0, 0], 52],
  [0, 0.6, [20, 15, 180], [60, 5, -400], 55],
  [0, 1, [40, 30, -120], P.sun, 55],
  [1, 0.35, add(P.sun, [-330, 70, 380]), P.sun, 55],
  [1, 0.7, add(P.sun, [-250, 120, 40]), P.sun, 58],
  [1, 1, add(P.sun, [-170, 60, -420]), P.system, 55],
  [2, 0.15, add(P.system, [120, 160, 700]), P.system, 55],
  [2, 0.32, at('ignea', [22, 8, 30]), look('ignea'), 50],
  [2, 0.5, at('aurora', [36, 12, 42]), look('aurora'), 50],
  [2, 0.7, at('titan', [95, 30, 80]), look('titan'), 52],
  [2, 0.86, at('anelado', [92, 56, -72]), look('anelado'), 52],
  [2, 1, add(P.system, [0, 260, -650]), P.nebula, 55],
  [3, 0.2, add(P.nebula, [60, 20, 520]), P.nebula, 58],
  [3, 0.45, add(P.nebula, [40, 0, 40]), add(P.nebula, [0, 0, -400]), 64],
  [3, 0.7, add(P.nebula, [-60, -30, -420]), P.galaxy, 58],
  [3, 1, add(P.galaxy, [650, 900, 950]), P.galaxy, 52],
  [4, 0.25, add(P.bh, [-300, 140, 1100]), P.bh, 52],
  [4, 0.55, add(P.bh, [420, 110, 420]), P.bh, 55],
  [4, 0.8, add(P.bh, [170, 46, -40]), P.bh, 68],
  [4, 1, add(P.bh, [-160, 70, -700]), P.web, 58],
  [5, 0.4, add(P.web, [0, 200, 2400]), P.web, 55],
  [5, 0.75, add(P.web, [-900, 600, 600]), P.web, 58],
  [5, 1, add(P.web, [0, 3200, 3400]), P.web, 50]
];
const CHAPTER_NAMES = ['O nascimento da viagem', 'Estrelas', 'Planetas e sistemas', 'Nebulosas e galáxias', 'Buracos negros', 'Espaço profundo'];

let chapterStarts = [0, 0.1, 0.33, 0.58, 0.79, 0.93, 1];
function measureChapters() {
  if (body.classList.contains('cosmos-stepped')) return; // no modo por capítulos as seções ficam ocultas
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  chapterStarts = sections.map((s) => Math.min(1, s.offsetTop / max));
  chapterStarts[0] = 0;
  chapterStarts.push(1);
}
const globalP = (c, u) => chapterStarts[c] + u * (chapterStarts[c + 1] - chapterStarts[c]);
const resolve = (v, t) => (typeof v === 'function' ? v(t) : v);
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1, 2].map((i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}
function pathAt(p, time) {
  const keys = KEYS.map(([c, u, pos, tgt, fov]) => ({ p: globalP(c, u), pos: resolve(pos, time), tgt: resolve(tgt, time), fov }));
  let i = keys.findIndex((k) => k.p >= p);
  if (i <= 0) return keys[0];
  const a = keys[i - 1], b = keys[i];
  const t = (p - a.p) / Math.max(1e-6, b.p - a.p);
  const k0 = keys[Math.max(0, i - 2)], k3 = keys[Math.min(keys.length - 1, i + 1)];
  const ease = t * t * (3 - 2 * t) * 0.35 + t * 0.65; // desacelera suavemente perto dos pontos de interesse
  return { pos: catmull(k0.pos, a.pos, b.pos, k3.pos, ease), tgt: catmull(k0.tgt, a.tgt, b.tgt, k3.tgt, ease), fov: a.fov + (b.fov - a.fov) * ease };
}
const chapterAt = (p) => { let c = 0; for (let i = 0; i < 6; i++) if (p >= chapterStarts[i] - 1e-4) c = i; return c; };

/* ---------------- Estado ---------------- */
let engine, world, cam = new Camera(), targets = {}, post = {}, quality, qualityName;
let simTime = 0, last = performance.now(), running = true;
let progressTarget = 0, progressSmooth = 0, activeChapter = -1;
let mouse = [0, 0], mouseSmooth = [0, 0], hovered = null, selected = null;
let explore = null; // { id, center, radius, az, el, dist, blend }
let renderScale = 1, tetoEscala = 1, ultimaSubida = -Infinity, adaptador = new Adaptador();
let subidaDeNivel = null, tetoNivel = 'alto'; // { de, em }: nível anterior e quando subiu
let emMovimento = true, acordadoAte = 0;
const acordar = (ms = 600) => { acordadoAte = Math.max(acordadoAte, performance.now() + ms); };
let ciclo = null;
let audio = null;

/* ---------------- Inicialização gráfica ---------------- */
function initGraphics() {
  qualityName = settings.quality === 'auto' ? autoQuality() : settings.quality;
  quality = { ...QUALITY[qualityName] };
  renderScale = quality.scale; tetoEscala = 1;
  engine = new Engine(canvas, {
    onLost: () => { running = false; ciclo?.parar(); body.classList.add('cosmos-gl-lost'); announce('A cena 3D foi pausada pelo navegador. Tentando recuperar…'); },
    onRestored: () => { body.classList.remove('cosmos-gl-lost'); buildAll(); running = true; acordar(); ciclo?.iniciar(); }
  });
  buildAll();
}
function buildAll() {
  world?.dispose?.();
  Object.values(targets).forEach((t) => engine.release(t));
  targets = {};
  world = new World(engine, quality);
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
    lens: engine.target(w, h),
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
  introFade = Math.min(1, introFade + dt * 1.25);
  const antes = [progressSmooth, mouseSmooth[0], mouseSmooth[1]];

  // progresso da rolagem (suavizado) → câmera
  const follow = systemReduced ? 6 : 3.2;
  progressSmooth += (progressTarget - progressSmooth) * (1 - Math.exp(-dt * follow));
  if (Math.abs(progressTarget - progressSmooth) < 1e-4) progressSmooth = progressTarget; // assenta de vez (≈ 1 px de rolagem)
  const path = pathAt(progressSmooth, simTime);
  mouseSmooth[0] += (mouse[0] - mouseSmooth[0]) * (1 - Math.exp(-dt * 4));
  mouseSmooth[1] += (mouse[1] - mouseSmooth[1]) * (1 - Math.exp(-dt * 4));
  if (Math.abs(mouse[0] - mouseSmooth[0]) < 1e-3 && Math.abs(mouse[1] - mouseSmooth[1]) < 1e-3) mouseSmooth = [mouse[0], mouse[1]];

  let pos = path.pos, tgt = path.tgt, fov = path.fov;
  // paralaxe sutil com o cursor
  const par = settings.motion * (explore ? 0 : 1);
  if (par > 0) {
    const fwd = v3.norm(v3.sub(tgt, pos)), right = v3.norm(v3.cross(fwd, [0, 1, 0])), up = v3.cross(right, fwd);
    const d = v3.len(v3.sub(tgt, pos)) * 0.035 * par;
    tgt = v3.add(tgt, v3.add(v3.scale(right, mouseSmooth[0] * d), v3.scale(up, mouseSmooth[1] * d)));
  }
  // modo explorar: órbita ao redor do objeto escolhido
  if (explore) {
    const center = explore.getCenter();
    explore.blend += (explore.leaving ? -1 : 1) * dt / 1.1;
    explore.blend = Math.min(1, Math.max(0, explore.blend));
    const k = explore.blend * explore.blend * (3 - 2 * explore.blend);
    const ce = Math.cos(explore.el);
    const orbitPos = v3.add(center, [Math.sin(explore.az) * ce * explore.dist, Math.sin(explore.el) * explore.dist, Math.cos(explore.az) * ce * explore.dist]);
    pos = v3.lerp(pos, orbitPos, k); tgt = v3.lerp(tgt, center, k); fov = fov + (50 - fov) * k;
    if (explore.leaving && explore.blend <= 0) { explore = null; root.classList.remove('cosmos-exploring'); }
  }
  cam.position = pos; cam.target = tgt; cam.fov = fov * Math.PI / 180; cam.update();

  // capítulo ativo, construção sob demanda e interface
  const c = chapterAt(progressSmooth);
  if (c !== activeChapter) { activeChapter = c; world.ensure(c); updateRail(c); }
  if (progressFill) progressFill.style.transform = `scaleX(${progressSmooth.toFixed(4)})`;

  // destaque de seleção
  pickList = pickables(simTime);
  let destaqueMexeu = false;
  for (const p of pickList) {
    const want = (hovered?.id === p.id || selected?.id === p.id) ? 1 : 0;
    const h0 = world.highlight[p.id] || 0, h1 = h0 + (want - h0) * (1 - Math.exp(-dt * 6));
    world.highlight[p.id] = h1;
    if (Math.abs(h1 - h0) > 1e-4) destaqueMexeu = true;
  }

  render(now / 1000);
  updateSound(dt);

  // a cena só fica parada sem movimento automático, câmera assentada e nada em transição
  const assentou = Math.abs(progressSmooth - antes[0]) < 1e-6 && Math.abs(mouseSmooth[0] - antes[1]) < 1e-5 && Math.abs(mouseSmooth[1] - antes[2]) < 1e-5;
  emMovimento = motion > 0 || !assentou || destaqueMexeu || !!explore || introFade < 1;
}
/* desenho sob demanda: com a viagem pausada e nada mudando, não redesenha o mesmo quadro */
const precisaDesenhar = () => {
  if ((!settings.paused && settings.motion > 0) || explore || introFade < 1) return true;
  return emMovimento || performance.now() < acordadoAte; // continua até a câmera assentar, por mais lento que seja o quadro
};

let pickList = [];
function render() {
  const gl = engine.gl;
  const fr = { cam, time: simTime, px: Math.min(devicePixelRatio || 1, quality.maxPx) * renderScale, motion: 1, mouse: mouseSmooth, repel: settings.motion * 1.0, fx: settings.fx, visible: [true, true, true, true, true, true], lens: progressSmooth > chapterStarts[4] - 0.03 && progressSmooth < chapterStarts[5] + 0.06 };
  engine.bind(targets.scene);
  gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  world.render(fr);
  let src = targets.scene;
  engine.bind(targets.lens);
  if (world.renderLens(fr, targets.scene.tex)) src = targets.lens;

  const bloom = quality.bloom;
  if (bloom) {
    engine.bind(targets.half);
    engine.draw(engine.quad, post.bright, { uTex: src.tex, uTexel: [1 / src.w, 1 / src.h], uThreshold: 0.9 }, { depthTest: false, depthWrite: false, cull: 'none' });
    engine.bind(targets.q1);
    engine.draw(engine.quad, post.copy, { uTex: targets.half.tex }, { depthTest: false, depthWrite: false, cull: 'none' });
    for (let i = 0; i < 2; i++) {
      engine.bind(targets.q2);
      engine.draw(engine.quad, post.blur, { uTex: targets.q1.tex, uDir: [1.6 / targets.q1.w, 0] }, { depthTest: false, depthWrite: false, cull: 'none' });
      engine.bind(targets.q1);
      engine.draw(engine.quad, post.blur, { uTex: targets.q2.tex, uDir: [0, 1.6 / targets.q1.h] }, { depthTest: false, depthWrite: false, cull: 'none' });
    }
  }
  // ondas de calor perto da estrela gigante
  let heat = [0, 0, 0, 0];
  if (settings.fx && activeChapter === 1) {
    const s = cam.project(P.sun);
    const edge = cam.project(v3.add(P.sun, v3.scale(v3.norm(v3.cross(v3.sub(P.sun, cam.position), [0, 1, 0])), P.sunR)));
    if (!s.behind) heat = [s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, Math.abs(edge.x - s.x) * 0.5 * cam.aspect, 1];
  }
  engine.bind(null);
  engine.draw(engine.quad, post.composite, {
    uTex: src.tex, uBloom: bloom ? targets.q1.tex : src.tex, uBloomGain: bloom ? (settings.fx ? 0.85 : 0.4) : 0,
    uExposure: 1.0, uTime: simTime, uHeat: heat, uAspect: cam.aspect, uFade: introFade
  }, { depthTest: false, depthWrite: false, cull: 'none' });
}

let introFade = 0;
function loop() {
  if (!running) return;
  ciclo ||= criarCiclo({
    quadro: (t, dt) => frame(t, dt),
    nivel: () => qualityName,
    precisaDesenhar,
    aoMedir: trackFrame,
    aoFalhar: (error) => { console.error('[cosmos]', error); fail(error); }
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
    // se acabou de subir e já pesou, aquela resolução fica como teto
    if (now - ultimaSubida < 12000) tetoEscala = Math.max(0.5, renderScale - 0.1);
    if (renderScale > 0.55) { renderScale = Math.max(0.5, renderScale - 0.15); resize(true); }
    else if (quality.bloom) quality.bloom = false;
    else if (quality.bhSteps > 60) quality.bhSteps = Math.max(60, quality.bhSteps - 30);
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
  const note = document.getElementById('cosmos-quality-note');
  if (note) note.textContent = `Nível ${ROTULOS[qualityName]}${settings.quality === 'auto' ? ' (automático)' : ''} · resolução em ${Math.round(renderScale * 100)}%${quality.bloom ? '' : ', brilho simplificado'}${qualityName === 'baixo' ? ', até 30 quadros por segundo' : ''}.`;
}

/* ---------------- Rolagem e capítulos ---------------- */
function onScroll() {
  if (settings.nav !== 'scroll') return;
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  progressTarget = Math.min(1, Math.max(0, scrollY / max));
  acordar();
}
function goToChapter(i) {
  i = Math.max(0, Math.min(5, i));
  if (settings.nav === 'scroll') {
    sections[i]?.scrollIntoView({ behavior: systemReduced ? 'auto' : 'smooth' });
  } else {
    stepIndex = i;
    progressTarget = globalP(i, i === 0 ? 0.6 : 0.7);
    sections.forEach((s, k) => s.classList.toggle('is-current', k === i));
    sections[i]?.querySelector('h2, h1')?.focus({ preventScroll: true });
  }
  announce(`Capítulo ${i + 1} de 6: ${CHAPTER_NAMES[i]}`);
}
let stepIndex = 0;
function updateRail(c) {
  rail?.querySelectorAll('button').forEach((b, i) => { b.setAttribute('aria-current', i === c ? 'step' : 'false'); });
  if (regionLabel) regionLabel.textContent = `${c + 1}/6 · ${CHAPTER_NAMES[c]}`;
}

/* ---------------- Interação: cursor, toque, seleção ---------------- */
let down = null;
function ndc(e) { return [(e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1]; }
function pickAt(e) {
  const [x, y] = ndc(e);
  const ray = cam.ray(x, y);
  let best = null, bestT = Infinity;
  for (const p of pickList) {
    if (Math.abs(p.chapter - activeChapter) > 1 && !explore) continue;
    const t = raySphere(ray, p.center, p.radius);
    if (t >= 0 && t < bestT) { best = p; bestT = t; }
  }
  return best;
}
function onPointerMove(e) {
  mouse = ndc(e); acordar();
  if (down && explore && !explore.leaving) {
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.hypot(dx, dy) > 3) down.moved = true;
    if (down.pointers.size === 1) {
      explore.az -= (e.clientX - down.lx) * 0.006;
      explore.el = Math.max(-1.3, Math.min(1.3, explore.el + (e.clientY - down.ly) * 0.005));
    }
    down.lx = e.clientX; down.ly = e.clientY;
    if (down.pointers.size === 2) pinch(e);
    return;
  }
  if (e.pointerType === 'mouse') {
    const hit = e.target === canvas ? pickAt(e) : null; // não seleciona através de textos e botões
    if (hit !== hovered) { hovered = hit; canvas.style.cursor = hit ? 'pointer' : ''; }
    if (tooltip) {
      tooltip.hidden = !hit;
      if (hit) { tooltip.textContent = `${hit.title} · ${hit.kind}`; tooltip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`; }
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
    down = null;
  }
}
let pinchStart = null;
function pinch(e) {
  down.pointers.set(e.pointerId, [e.clientX, e.clientY]);
  const pts = [...down.pointers.values()];
  const d = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
  if (!pinchStart) pinchStart = { d, dist: explore.dist };
  explore.dist = clampDist(pinchStart.dist * pinchStart.d / Math.max(20, d));
}
const clampDist = (d) => Math.max(explore.radius * 1.6, Math.min(explore.radius * 14, d));
function onWheel(e) {
  if (!explore) return;
  e.preventDefault(); acordar();
  explore.dist = clampDist(explore.dist * Math.exp(e.deltaY * 0.0012));
}

/* ---------------- Painel de informações e modo explorar ---------------- */
function select(p) {
  selected = p;
  panel.hidden = false;
  panel.querySelector('[data-panel-kind]').textContent = p.kind;
  panel.querySelector('[data-panel-title]').textContent = p.title;
  panel.querySelector('[data-panel-body]').textContent = p.body;
  const ul = panel.querySelector('[data-panel-facts]');
  ul.replaceChildren(...p.facts.map((f) => { const li = document.createElement('li'); li.textContent = f; return li; }));
  panel.classList.remove('is-entering'); void panel.offsetWidth; panel.classList.add('is-entering');
  panel.querySelector('[data-panel-explore]').focus({ preventScroll: true });
  announce(`${p.title} selecionado.`);
}
function closePanel() {
  panel.hidden = true; selected = null;
  if (explore) leaveExplore();
}
function enterExplore() {
  if (!selected) return;
  const id = selected.id;
  const getCenter = () => (pickables(simTime).find((x) => x.id === id) || selected).center;
  const radius = selected.radius;
  const off = v3.sub(cam.position, getCenter());
  explore = { id, getCenter, radius, dist: Math.max(radius * 3.2, Math.min(radius * 8, v3.len(off))), az: Math.atan2(off[0], off[2]), el: Math.asin(Math.max(-0.9, Math.min(0.9, off[1] / (v3.len(off) || 1)))), blend: 0 };
  root.classList.add('cosmos-exploring');
  dock.querySelector('[data-explore-hint]').hidden = false;
  announce(`Explorando ${selected.title}. Arraste para girar, use a roda do mouse ou as teclas mais e menos para aproximar. Esc volta à viagem.`);
}
function leaveExplore() {
  if (!explore) return;
  explore.leaving = true;
  dock.querySelector('[data-explore-hint]').hidden = true;
}

/* ---------------- Teclado ---------------- */
function onKey(e) {
  acordar();
  if (e.target.closest?.('input, select, textarea, [contenteditable]')) return;
  if (e.key === 'Escape') {
    if (!settingsDialog.hidden) { closeSettings(); return; }
    if (explore) { leaveExplore(); return; }
    if (!panel.hidden) { closePanel(); return; }
  }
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
function openSettings() {
  settingsDialog.hidden = false;
  settingsDialog.querySelector('select, input, button').focus();
  dock.querySelector('[data-open-settings]').setAttribute('aria-expanded', 'true');
}
function closeSettings() {
  settingsDialog.hidden = true;
  const btn = dock.querySelector('[data-open-settings]');
  btn.setAttribute('aria-expanded', 'false'); btn.focus();
}
function syncSettingsUI() {
  const f = settingsDialog;
  f.querySelector('[name="quality"]').value = settings.quality;
  f.querySelector('[name="motion"]').value = Math.round(settings.motion * 100);
  f.querySelector('[name="paused"]').checked = settings.paused;
  f.querySelector('[name="fx"]').checked = settings.fx;
  f.querySelector('[name="sound"]').checked = settings.sound;
  f.querySelector(`[name="nav"][value="${settings.nav}"]`).checked = true;
  const pauseBtn = dock.querySelector('[data-toggle-pause]');
  pauseBtn.setAttribute('aria-pressed', String(settings.paused));
  pauseBtn.querySelector('span').textContent = settings.paused ? 'Retomar movimento' : 'Pausar movimento';
  const soundBtn = dock.querySelector('[data-toggle-sound]');
  soundBtn.setAttribute('aria-pressed', String(settings.sound));
  soundBtn.querySelector('span').textContent = settings.sound ? 'Desligar som' : 'Ligar som';
  body.classList.toggle('cosmos-stepped', settings.nav === 'chapters');
}
function applySetting(name, value) {
  const before = settings.quality;
  if (name === 'quality') value = normalizar(value);
  settings[name] = value;
  acordar();
  saveSettings(); syncSettingsUI();
  if (name === 'quality' && value !== before && engine) {
    tetoEscala = 1; ultimaSubida = -Infinity; subidaDeNivel = null; tetoNivel = 'alto';
    trocarNivel(value === 'auto' ? autoQuality() : value); updateQualityNote();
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
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420; filter.connect(master);
  const voices = [55, 82.4, 110.1, 164.8].map((f, i) => { const o = ctx.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (i - 1.5) * 4; const g = ctx.createGain(); g.gain.value = 0.12 / (i + 1); o.connect(g).connect(filter); o.start(); return o; });
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource(); noise.buffer = noiseBuf; noise.loop = true;
  const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 600; nf.Q.value = 0.7;
  const ng = ctx.createGain(); ng.gain.value = 0; noise.connect(nf).connect(ng).connect(master); noise.start();
  master.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 2.5);
  audio = { ctx, master, ng, nf, voices, noise, lastP: progressSmooth };
}
function stopSound() {
  if (!audio) return;
  const a = audio; audio = null;
  a.master.gain.linearRampToValueAtTime(0, a.ctx.currentTime + 0.6);
  setTimeout(() => a.ctx.close().catch(() => {}), 700);
}
function updateSound(dt) {
  if (!audio || dt <= 0) return;
  const speed = Math.min(1, Math.abs(progressSmooth - audio.lastP) / dt * 6);
  audio.lastP = progressSmooth;
  audio.ng.gain.setTargetAtTime(speed * 0.18, audio.ctx.currentTime, 0.15);
  audio.nf.frequency.setTargetAtTime(300 + speed * 1600, audio.ctx.currentTime, 0.2);
}

/* ---------------- Falhas ---------------- */
function fail(error) {
  running = false; ciclo?.parar();
  body.classList.add('cosmos-nogl');
  const note = document.getElementById('cosmos-fallback');
  if (note) note.hidden = false;
  console.warn('[cosmos] modo interativo indisponível:', error?.message || error);
}

/* ---------------- Liberação de memória ---------------- */
function teardown() {
  running = false; ciclo?.parar();
  stopSound();
  try { world?.dispose(); engine?.dispose(); } catch {}
  window.__cosmosDisposed = engine ? engine.resources.size : 0;
}

/* ---------------- Ligações ---------------- */
function bind() {
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { resize(); measureChapters(); onScroll(); acordar(); }, { passive: true });
  addEventListener('pointermove', onPointerMove, { passive: true });
  addEventListener('pointerdown', onPointerDown);
  addEventListener('pointerup', onPointerUp);
  addEventListener('pointercancel', () => { down = null; pinchStart = null; });
  canvas.addEventListener('wheel', onWheel, { passive: false });
  addEventListener('keydown', onKey);
  addEventListener('pagehide', teardown);

  rail?.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => goToChapter(i)));
  document.querySelectorAll('[data-go-chapter]').forEach((b) => b.addEventListener('click', () => goToChapter(Number(b.dataset.goChapter))));
  document.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    const p = pickables(simTime).find((x) => x.id === b.dataset.pick); if (p) select(p);
  }));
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
  document.querySelectorAll('[data-classic-mode]').forEach((a) => a.addEventListener('click', () => { try { localStorage.setItem(EXPERIENCE_KEY, 'classico'); } catch {} }));
  document.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => goToChapter(stepIndex + Number(b.dataset.step))));
  new MutationObserver(() => { // modos da Central de Acessibilidade
    if (body.matches('.a11y-motion-minimal, .a11y-stimulation-minimal') && !settings.paused) applySetting('paused', true);
  }).observe(body, { attributes: true, attributeFilter: ['class'] });
  // revelação dos textos dos capítulos
  const io = new IntersectionObserver((entries) => entries.forEach((en) => en.target.classList.toggle('is-in', en.isIntersecting)), { threshold: 0.25 });
  document.querySelectorAll('.cosmos-card').forEach((c) => io.observe(c));
}

/* ---------------- Partida ---------------- */
syncSettingsUI();
bind();
try {
  initGraphics();
  measureChapters(); onScroll(); progressSmooth = progressTarget;
  if (settings.nav === 'chapters') goToChapter(0);
  updateQualityNote();
  body.classList.add('cosmos-ready');
  loop();
} catch (error) { fail(error); }

/* gancho para testes automatizados */
window.__cosmos = {
  get state() { return { starts: chapterStarts.map((x) => +x.toFixed(3)), progress: progressSmooth, chapter: activeChapter, explore: explore?.id || null, selected: selected?.id || null, renderScale, quality: qualityName, resources: engine?.resources.size, built: world ? [...world.chapters.keys()] : [] }; },
  pickables: () => pickables(simTime).map((p) => ({ id: p.id, screen: cam.project(p.center), radius: p.radius })),
  teardown,
  snap() { onScroll(); progressSmooth = progressTarget; },
  bench(n = 20) { // ms por quadro com a GPU sincronizada
    const gl = engine.gl, px = new Uint8Array(4);
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // força o fim do quadro
    frame(performance.now()); sync();
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { frame(performance.now()); sync(); }
    return +((performance.now() - t0) / n).toFixed(1);
  },
  setQuality(q) { applySetting('quality', q); },
  scrollToLocal(c, u) { const max = document.documentElement.scrollHeight - innerHeight; scrollTo(0, globalP(c, u) * max); }
};
