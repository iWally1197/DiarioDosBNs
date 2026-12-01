/* Diário dos BNs — Experiência interativa: laboratório científico antigo em 3D.
   Motor WebGL2 próprio, câmera guiada pela rolagem com uma linha do tempo GSAP + ScrollTrigger
   (scrub, reversível; arquivos locais em /vendor/gsap/), física das letras pré-calculada e
   dados reais do site. Não toca em autenticação nem grava nada no banco. */
import { Engine, Camera, v3 } from '../cosmos/engine.js';
import { World, smooth, clamp, lerp } from './world.js';
import * as S from './shaders.js';
import * as G from './geometry.js';
import { buildPhrase, bakeBoard, headAt, paintFallback } from './chalk.js';
import { buildGlyphAtlas } from './letters.js';
import * as T from './textures.js';
import * as SA from './scene-a.js';
import * as SB from './scene-b.js';
import * as SB2 from './scene-b2.js';
import { LaunchSim, Scope, nixieAtlas, drawLiveScreen } from './screens.js';
import * as SL from './scene-labs.js';
import { loadLabs, createLabHub } from './labs.js';

/* lista dos laboratórios virtuais (a mesma da página /laboratorio/): pedida já no início */
const labsPromise = loadLabs();
const LABS_PART = 5, HUB_KEY = 'diario-bns-antigo:central';
let hub = null, hubAtEntry = false;

const VERSION = 'antigo-20261201-5';
/* destinos reais dos botões (um único lugar para mudar) */
const LINKS = { live: '/#ao-vivo', fisica: '/laboratorio/', quimica: '/laboratorio-digital/#quimica' };
const SETTINGS_KEY = 'diario-bns-antigo:v1';
const root = document.documentElement, body = document.body;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];

/* ---------------- preferências ---------------- */
const sysReduced = matchMedia('(prefers-reduced-motion: reduce)').matches || body.matches('.a11y-motion-reduced, .a11y-motion-minimal');
const defaults = { quality: 'auto', motion: 80, reduce: sysReduced, paused: false, calm: body.matches('.a11y-stimulation-minimal'), contrast: 'normal', text: '1', labels: false, reading: false, sound: false, volume: 60, nav: 'scroll' };
let settings = { ...defaults };
try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} };
try { window.DiarioExperiences ? window.DiarioExperiences.remember('interativo') : localStorage.setItem('diario-bns-experiencia', 'interativo'); } catch {}

const QUALITY = {
  alta: { scale: 1, maxPx: 2, lights: 8, scatter: 16, particles: 1, bloom: true, letterSteps: 56 },
  equilibrada: { scale: 0.9, maxPx: 1.5, lights: 7, scatter: 10, particles: 0.7, bloom: true, letterSteps: 44 },
  leve: { scale: 0.8, maxPx: 1, lights: 5, scatter: 5, particles: 0.4, bloom: false, letterSteps: 32 }
};
function gpuName() {
  try { const gl = document.createElement('canvas').getContext('webgl2'); const ext = gl?.getExtension('WEBGL_debug_renderer_info'); const n = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl?.getParameter(gl.RENDERER) || ''); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return String(n); } catch { return ''; }
}
function autoQuality() {
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760, gpu = gpuName();
  if (mobile || /swiftshader|llvmpipe|software|mali|adreno|powervr|intel.*(uhd|hd) graphics/i.test(gpu)) return 'leve';
  if (/nvidia|geforce|rtx|gtx|radeon rx|quadro|apple m\d (pro|max|ultra)/i.test(gpu)) return 'alta';
  return 'equilibrada';
}

/* ---------------- elementos ---------------- */
const canvas = $('#ol-canvas');
const sections = $$('[data-ch]');
const NCH = sections.length;
const statusLive = $('#ol-status');
function announce(t) { if (!statusLive) return; statusLive.textContent = ''; requestAnimationFrame(() => { statusLive.textContent = t; }); }
const CHAPTERS = ['Quadro de giz', 'Diário dos BNs', 'Telas de pesquisa', 'Auditório ao vivo', 'Escolha seu laboratório', 'Laboratórios virtuais', 'Biblioteca científica', 'Simulações físicas', 'Espaço de descobertas', 'Diário científico', 'Acessibilidade e saída'];

/* ---------------- carregamento ---------------- */
const loader = $('#ol-loader');
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
async function step(msg, pct) {
  const s = $('#ol-loader-step'), f = $('#ol-loader-fill'), n = $('#ol-needle');
  if (s) s.textContent = msg; if (f) f.style.width = `${pct}%`; if (n) n.style.transform = `rotate(${-80 + pct * 1.6}deg)`;
  await nextFrame();
}
async function fontsReady() {
  if (!document.fonts?.load) return;
  const t = new Promise((r) => setTimeout(r, 2600));
  await Promise.race([Promise.all(['700 80px Fraunces', '600 40px Fraunces', 'italic 500 40px Fraunces', '600 40px "DM Sans"', '500 30px "JetBrains Mono"'].map((f) => document.fonts.load(f).catch(() => {}))), t]);
}

/* ---------------- estado ---------------- */
let engine, world, cam = new Camera(), targets = {}, post = {}, quality, qualityName, renderScale = 1;
let assets = {}, scene = {}, phrase = null;
let raf = 0, running = false, last = performance.now(), simTime = 0, realT0 = performance.now();
let progressTarget = 0, progressSmooth = 0, activeCh = -1, mouse = [0, 0], mouseS = [0, 0];
let readyAt = 0, writeStart = 0, writeP = 0, forceWritten = false, introFade = 0, frameTimes = [], lastAdapt = 0;
let hovered = null, dragging = null, audio = null, focusLab = null, leaving = false;
const env = { up: [0.032, 0.025, 0.018], dn: [0.012, 0.009, 0.006], haze: [0.028, 0.02, 0.014, 0.013], exposure: 1.0, sun: 1 };
const params = { angle: 45, speed: 14, launchT0: 0, simLen: 0.8, simRamp: 20, simMass: 0.6 };
const data = { counts: null, countsState: 'loading', live: null, topics: null };
let benchFocus = null, labsFocus = 'labs';

/* ---------------- GSAP + ScrollTrigger ----------------
   gsap.min.js e ScrollTrigger.min.js (3.15.1, /vendor/gsap/) são carregados antes deste módulo.
   A rolagem move uma única linha do tempo com scrub: scrollState.p (0..1) conduz a câmera, as
   letras, as luzes e os mecanismos, nos dois sentidos. Se o GSAP não carregar, vale a suavização
   própria (mesmo resultado, sem a biblioteca). */
const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
const hasGsap = !!(gsap && ScrollTrigger);
if (hasGsap) { gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true }); }
const scrollState = { p: 0 };
let timeline = null, stepTween = null;

/* ---------------- percurso da câmera ----------------
   Cada chave: capítulo c, posição local u (0..1 dentro do capítulo) e
   - um alvo, uma direção (do alvo para a câmera) e a área que precisa caber na tela (fit, em metros); ou
   - uma posição e um alvo explícitos (trechos de passagem por portas e arcos). */
const KEYS = [
  { c: 0, u: 0, tgt: [0, 2.42, -7.9], dir: [0, -0.07, 1], fit: [9.4, 4.4], fov: 46, min: 9.2, max: 13.4 },
  { c: 0, u: 0.75, tgt: [0.3, 2.45, -7.9], dir: [-0.04, -0.06, 1], fit: [9.0, 4.3], fov: 46, min: 9.0, max: 12.6 },
  { c: 1, u: 0.05, pos: [8.2, 2.3, 5.4], tgt: [12.5, 2.5, -4.5], fov: 52 },
  { c: 1, u: 0.3, tgt: [16.5, 2.55, -3.0], dir: [0, 0.02, 1], fit: [11.4, 4.0], fov: 48, max: 12.5, card: true },
  { c: 1, u: 0.46, tgt: [16.5, 2.5, -3.0], dir: [0.02, 0.05, 1], fit: [11.0, 3.9], fov: 48, max: 12.5, card: true },
  { c: 1, u: 0.8, tgt: [16.8, 0.9, -3.0], dir: [-0.18, 0.42, 1], fit: [10.5, 5.5], fov: 52, max: 11, card: true },
  { c: 2, u: 0.08, pos: [24.0, 2.4, 4.6], tgt: [28.0, 1.5, -6.2], fov: 52 },
  { c: 2, u: 0.24, tgt: [27.45, 1.58, -6.35], dir: [0.03, 0.06, 1], fit: [1.08, 0.86], fov: 40, max: 4, card: true },
  { c: 2, u: 0.48, tgt: [27.45, 1.58, -6.35], dir: [0.02, 0.06, 1], fit: [1.08, 0.86], fov: 40, max: 4, card: true },
  { c: 2, u: 0.66, tgt: [31.35, 1.5, -6.4], dir: [-0.04, 0.14, 1], fit: [3.45, 1.0], fov: 40, max: 6, card: true },
  { c: 2, u: 0.86, tgt: [31.35, 1.5, -6.4], dir: [-0.06, 0.15, 1], fit: [3.4, 1.0], fov: 40, max: 6, card: true },
  { c: 3, u: 0.0, pos: [30, 3.0, -2.6], tgt: [30, 3.2, -14], fov: 54 },
  { c: 3, u: 0.14, pos: [30, 4.4, -9.5], tgt: [30, 2.6, -30], fov: 56 },
  { c: 3, u: 0.4, pos: [30, 3.4, -17.5], tgt: [30, 2.2, -47.6], fov: 54 },
  { c: 3, u: 0.55, tgt: [30, 3.0, -47.6], dir: [0, 0.06, 1], fit: [15.4, 11.0], fov: 50, max: 30, card: true },
  { c: 3, u: 0.86, tgt: [30, 3.0, -47.6], dir: [0, 0.06, 1], fit: [15.3, 10.9], fov: 50, max: 30, card: true },
  { c: 4, u: 0.0, pos: [33.0, -0.6, -31.5], tgt: [41.5, -2.3, -38.5], fov: 56 },
  { c: 4, u: 0.1, pos: [39.6, -2.1, -38.4], tgt: [48, -2.4, -41.5], fov: 58 },
  { c: 4, u: 0.22, tgt: [51, -2.9, -46.4], dir: [0, 0.32, 1], fit: [12.5, 3.4], fov: 52, max: 13.5 },
  { c: 4, u: 0.55, tgt: [51, -1.75, -44.6], dir: [0, 0.06, 1], fit: [4.3, 2.75], fov: 46, max: 8, card: true },
  { c: 4, u: 0.9, tgt: [51, -1.75, -44.6], dir: [0, 0.05, 1], fit: [4.25, 2.7], fov: 46, max: 8, card: true },
  // central dos laboratórios virtuais: a fileira inteira e depois as estações de perto
  // parte 6: primeiro a fileira de laboratórios virtuais (paradas ajustadas por tuneLabKeys), depois as
  // vitrines históricas ao fundo, duas a duas, como na galeria original
  { c: 5, u: 0.07, labs: true, rail: true, tgt: [70.1, -3.05, -44.8], dir: [0, 0.42, 1], fit: [12.6, 2.2], fov: 46, max: 14, card: true },
  { c: 5, u: 0.25, labs: true, rail: true, tgt: [67.4, -3.05, -44.6], dir: [0.06, 0.36, 1], fit: [6.4, 1.6], fov: 44, max: 9, card: true },
  { c: 5, u: 0.43, labs: true, rail: true, tgt: [72.8, -3.05, -44.6], dir: [-0.06, 0.36, 1], fit: [6.4, 1.6], fov: 44, max: 9, card: true },
  { c: 5, u: 0.63, tgt: [68.4, -2.65, -48.6], dir: [-0.22, 0.2, 1], fit: [8.6, 2.4], fov: 48, max: 13, card: true },
  { c: 5, u: 0.8, tgt: [66.6, -2.8, -48.6], dir: [0.12, 0.22, 1], fit: [4.2, 1.5], fov: 44, max: 7, card: true },
  { c: 5, u: 0.95, tgt: [73.8, -2.8, -48.6], dir: [-0.12, 0.22, 1], fit: [4.2, 1.5], fov: 44, max: 7, card: true },
  // biblioteca: estantes, a mesa com o livro aberto e a escada
  { c: 6, u: 0.1, tgt: [86.2, -1.5, -50.5], dir: [-0.1, 0.1, 1], fit: [10.5, 5.6], fov: 52, max: 15, card: true },
  { c: 6, u: 0.42, tgt: [86.25, -3.28, -46.4], dir: [0.25, 0.8, 1], fit: [2.5, 1.2], fov: 46, max: 5, card: true },
  { c: 6, u: 0.74, tgt: [89.0, -0.7, -50.8], dir: [-0.45, -0.22, 1], fit: [4.4, 5.0], fov: 54, max: 9, card: true },
  // simulações: as três redomas, depois de perto
  { c: 7, u: 0.12, tgt: [101, -2.6, -47.2], dir: [0, 0.18, 1], fit: [8.4, 2.3], fov: 46, max: 14, card: true },
  { c: 7, u: 0.36, tgt: [97.9, -2.6, -47.2], dir: [0.1, 0.16, 1], fit: [1.5, 1.5], fov: 42, max: 4.5, card: true },
  { c: 7, u: 0.58, tgt: [101, -2.6, -47.2], dir: [0, 0.16, 1], fit: [1.5, 1.5], fov: 42, max: 4.5, card: true },
  { c: 7, u: 0.8, tgt: [104.1, -2.6, -47.2], dir: [-0.1, 0.16, 1], fit: [1.5, 1.5], fov: 42, max: 4.5, card: true },
  // cúpula: olhar para o céu estrelado, o planetário e o buraco negro
  { c: 8, u: 0.1, pos: [113.4, -2.7, -35.8], tgt: [116.2, 1.6, -43.5], fov: 62 },
  { c: 8, u: 0.38, tgt: [115.4, -3.0, -45.4], dir: [0.15, 0.42, 1], fit: [3.1, 1.75], fov: 46, max: 6, card: true },
  { c: 8, u: 0.68, tgt: [121.4, -2.9, -46.6], dir: [-0.2, 0.14, 1], fit: [2.0, 1.8], fov: 42, max: 5, card: true },
  // diário: o mural com os assuntos publicados e o jornal na tribuna
  { c: 9, u: 0.12, tgt: [130, -1.6, -49.2], dir: [0, 0.1, 1], fit: [7.4, 3.8], fov: 50, max: 13, card: true },
  { c: 9, u: 0.42, tgt: [130, -0.8, -51.9], dir: [0, -0.02, 1], fit: [3.6, 2.6], fov: 46, max: 7, card: true },
  { c: 9, u: 0.7, tgt: [127.6, -3.0, -45.6], dir: [0.15, 1.1, 1], fit: [1.15, 0.75], fov: 42, max: 3, card: true },
  { c: 9, u: 0.94, tgt: [133.7, -3.15, -46.6], dir: [-0.35, 0.3, 1], fit: [2.7, 1.9], fov: 46, max: 6.5, card: true },
  { c: 10, u: 0.5, tgt: [142.2, -2.85, -47.0], dir: [0.02, 0.32, 1], fit: [4.0, 1.5], fov: 50, max: 10, card: 'wide' },
  { c: 10, u: 1, tgt: [147.3, -2.35, -41], dir: [-1, 0.14, 0.2], fit: [4.4, 4.1], fov: 52, max: 9.5 }
];
let chStarts = sections.map((_, i) => i / NCH).concat([1]);
function measure() {
  measureLayout(); keyCache = null;
  if (body.classList.contains('ol-steps')) return;
  const max = Math.max(1, root.scrollHeight - innerHeight);
  // a câmera muda de capítulo quando o cartão do capítulo seguinte entra na tela
  chStarts = sections.map((s) => clamp((s.offsetTop - innerHeight * 0.9) / max, 0, 1)); chStarts[0] = 0; chStarts.push(1);
  if (timeline) CHAPTERS.forEach((_, i) => timeline.addLabel(`parte-${i + 1}`, chStarts[i]));
}
/* linha do tempo principal: do topo (0) ao fim da página ('max'); refeita quando "reduzir movimentos" muda */
function buildTimeline() {
  if (!hasGsap) return;
  timeline?.scrollTrigger?.kill(); timeline?.kill();
  timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      start: 0, end: 'max', scrub: settings.reduce ? true : 0.9, invalidateOnRefresh: true,
      onRefresh: () => measure(),
      onUpdate: (self) => $('#ol-scroll-hint')?.classList.toggle('is-hidden', self.scroll() > 40)
    }
  });
  timeline.to(scrollState, { p: 1, duration: 1 }, 0);
  timeline.fromTo('#ol-progress-fill', { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0);
  measure();
  if (settings.nav === 'steps') timeline.scrollTrigger.disable(false);
}
/* leva a cena imediatamente à posição atual da rolagem (sem a suavização) */
function snapNow() {
  if (hasGsap && timeline && settings.nav === 'scroll') {
    // o ScrollTrigger só relê a rolagem no próximo evento "scroll"; aqui a posição é lida direto
    const st = timeline.scrollTrigger, p = clamp((scrollY - st.start) / Math.max(1, st.end - st.start), 0, 1);
    const tw = st.getTween?.(); if (tw && typeof tw.progress === 'function') tw.progress(1); // encerra o scrub em andamento
    timeline.progress(p);
    progressTarget = progressSmooth = scrollState.p;
  } else {
    if (settings.nav === 'scroll') onScroll();
    stepTween?.kill(); scrollState.p = progressTarget; progressSmooth = progressTarget;
  }
}
const globalP = (c, u) => chStarts[c] + u * (chStarts[c + 1] - chStarts[c]);
const chapterAt = (p) => { let c = 0; for (let i = 0; i < NCH; i++) if (p >= chStarts[i] - 1e-4) c = i; return c; };
const localU = (p, c) => clamp((p - chStarts[c]) / Math.max(1e-6, chStarts[c + 1] - chStarts[c]), 0, 1);
/* espaço livre da tela, medido na página: o cartão ocupa a esquerda (paisagem) ou a base (retrato/largo)
   e o cabeçalho com os botões ocupa o alto. Atualizado no carregamento e quando a janela muda. */
const layout = { side: 0.36, top: 0.13, bottom: 0.48, wideBottom: 0.46 };
function measureLayout() {
  const cards = $$('.ol-card:not(.ol-card--ghost)');
  const normal = cards.find((c) => !c.classList.contains('ol-card--wide')), wide = cards.find((c) => c.classList.contains('ol-card--wide'));
  if (normal) {
    const r = normal.getBoundingClientRect();
    layout.side = clamp((r.left + r.width + 14) / innerWidth, 0.16, 0.5);
    const mh = parseFloat(getComputedStyle(normal).maxHeight);
    if (Number.isFinite(mh)) layout.bottom = clamp(1 - mh / innerHeight - 0.03, 0.4, 0.75);
  }
  if (wide) layout.wideBottom = clamp(1 - (wide.scrollHeight + 24) / innerHeight, 0.35, 0.8);
  const dock = $('.ol-dock'); layout.top = dock ? clamp((dock.getBoundingClientRect().bottom + 6) / innerHeight, 0.06, 0.22) : 0.13;
  // trilho de partes à direita: as paradas marcadas com rail: true deixam esse espaço livre
  const rail = $('#ol-rail')?.getBoundingClientRect();
  layout.rail = rail && rail.width ? clamp((innerWidth - rail.left + 10) / innerWidth, 0, 0.12) : 0;
}
function keyCam(k, aspect) {
  if (k.pos) return { pos: k.pos, tgt: k.tgt, fov: k.fov };
  const land = aspect >= 1.15, mobile = innerWidth < 760;
  if (k.portrait && !(land && !mobile)) k = { ...k, ...k.portrait }; // enquadramento próprio para tela em pé
  // com cartão de texto, o assunto ocupa o espaço livre (à direita do cartão no paisagem, entre o
  // cabeçalho e o cartão no retrato); sem cartão, só se desconta o cabeçalho
  const side = k.card && k.card !== 'wide' && land && !mobile;
  const band = side || !k.card ? [layout.top, 1] : [layout.top, k.card === 'wide' && land && !mobile ? layout.wideBottom : layout.bottom];
  const rail = side && k.rail ? layout.rail || 0 : 0;
  const fw = side ? k.fit[0] / (1 - layout.side - rail) : k.fit[0], fh = k.fit[1] / (band[1] - band[0]);
  let fov = k.fov * Math.PI / 180;
  const need = (f) => { const th = Math.tan(f / 2); return Math.max(fh / 2 / th, fw / 2 / (th * aspect)) * 1.06; };
  let d = need(fov);
  while (d > k.max && fov < 1.35) { fov += 0.02; d = need(fov); }
  d = Math.min(Math.max(d, k.min || 0), k.max);
  const l = Math.hypot(...k.dir); const dir = k.dir.map((x) => x / l);
  let pos = v3.add(k.tgt, v3.scale(dir, d)), tgt = k.tgt;
  {
    const fwd = v3.scale(dir, -1), right = v3.norm(v3.cross(fwd, [0, 1, 0])), up = v3.cross(right, fwd);
    const th = Math.tan(fov / 2);
    // o assunto vai para o centro da faixa livre: na vertical a câmera só inclina (mover a câmera
    // podia levá-la para baixo do chão no celular); na horizontal ela desliza para o lado do cartão
    tgt = v3.add(tgt, v3.scale(up, d * th * ((band[0] + band[1]) - 1)));
    if (side) { const off = v3.scale(right, -d * th * aspect * (layout.side - rail)); pos = v3.add(pos, off); tgt = v3.add(tgt, off); }
  }
  return { pos, tgt, fov: fov * 180 / Math.PI };
}
/* Hermite com tangentes proporcionais aos trechos: duas chaves iguais = câmera parada (sem "escorregar") */
function catmull(p0, p1, p2, p3, t) {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const l01 = d(p0, p1), l12 = d(p1, p2), l23 = d(p2, p3);
  const k1 = l12 / Math.max(1e-6, l01 + l12), k2 = l12 / Math.max(1e-6, l12 + l23);
  const t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
  return [0, 1, 2].map((i) => h00 * p1[i] + h10 * (p2[i] - p0[i]) * k1 + h01 * p2[i] + h11 * (p3[i] - p1[i]) * k2);
}
let keyCache = null, keyAspect = 0;
function pathAt(p) {
  const aspect = cam.aspect;
  if (!keyCache || keyAspect !== aspect || keyCache.starts !== chStarts) {
    keyCache = KEYS.map((k) => ({ p: globalP(k.c, k.u), ...keyCam(k, aspect) })); keyCache.starts = chStarts; keyAspect = aspect;
  }
  const K = keyCache;
  const i = K.findIndex((k) => k.p >= p);
  if (i <= 0) return i === 0 ? K[0] : K[K.length - 1];
  const a = K[i - 1], b = K[i], t = clamp((p - a.p) / Math.max(1e-6, b.p - a.p), 0, 1);
  const e = t * t * (3 - 2 * t) * 0.5 + t * 0.5;
  const k0 = K[Math.max(0, i - 2)], k3 = K[Math.min(K.length - 1, i + 1)];
  return { pos: catmull(k0.pos, a.pos, b.pos, k3.pos, e), tgt: catmull(k0.tgt, a.tgt, b.tgt, k3.tgt, e), fov: lerp(a.fov, b.fov, e) };
}

/* ---------------- construção ---------------- */
async function build() {
  qualityName = settings.quality === 'auto' ? autoQuality() : settings.quality;
  quality = { ...QUALITY[qualityName] }; renderScale = quality.scale;
  await step('Conferindo a placa de vídeo', 8);
  engine = new Engine(canvas, {
    onLost: () => { running = false; body.classList.add('ol-gl-lost'); announce('A cena 3D foi pausada pelo navegador. Tentando recuperar…'); },
    onRestored: () => { body.classList.remove('ol-gl-lost'); rebuild().catch(fail); }
  });
  await step('Carregando as fontes', 14);
  await fontsReady();
  await step('Escrevendo a frase no quadro', 24);
  phrase = buildPhrase();
  assets.boardBaked = bakeBoard(phrase, { boardW: 8.4, boardH: 3.6, W: 2048, H: 878 });
  await step('Pintando cartazes e mostradores', 38);
  await makeWorld();
}
async function makeWorld() {
  if (!engine.resources.has(engine.quad)) engine.quad = engine.geometry({ attributes: { aPos: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 } }, mode: engine.gl.TRIANGLE_STRIP, count: 4 });
  world = new World(engine, quality);
  assets.boardTex = world.texture(assets.boardBaked.canvas, { mips: true });
  assets.clockTex = world.texture(T.clockFace(512));
  assets.posterTex = world.texture(T.chartPoster('movimento'));
  assets.globeTex = world.texture(T.globeMap(), { wrap: true });
  assets.pagesTex = world.texture(T.bookPages());
  assets.LaunchSim = LaunchSim; assets.Scope = Scope; assets.drawLive = drawLiveScreen;
  assets.links = LINKS; assets.liveFrame = $('#ol-live-frame'); assets.liveState = () => data.live;
  assets.nixieTex = world.texture(nixieAtlas(), { mips: true });
  const P = (t, o) => world.texture(T.plaque(t, o));
  assets.plaques = {
    launch: P('LANÇAMENTO', { w: 512, h: 128, size: 60 }), angle: P('ÂNGULO', { w: 512, h: 128, size: 66 }), speed: P('VELOCIDADE', { w: 512, h: 128, size: 60 }), launchBtn: P('LANÇAR', { w: 512, h: 128, size: 70 }),
    students: P('ALUNOS', { w: 768, h: 192, size: 96 }), teachers: P('PROFESSORES', { w: 768, h: 192, size: 88 }), schools: P('ESCOLAS', { w: 768, h: 192, size: 96 }),
    community: P('COMUNIDADE DO DIÁRIO DOS BNs', { w: 1536, h: 240, size: 92, sub: 'totais reais · banco de dados', subSize: 44, dark: true })
  };
  assets.posterOptics = world.texture(T.chartPoster('optica'));
  assets.choice = {
    title: P('ESCOLHA SEU LABORATÓRIO', { w: 1536, h: 200, size: 96, dark: true }),
    fisicaCard: world.texture(T.paperCard('Laboratório de Física', 'Experimentos e simulações interativas', { w: 1024, h: 272, titleSize: 84, textSize: 50 })),
    quimicaCard: world.texture(T.paperCard('Laboratório de Química', 'Matéria, reações e substâncias', { w: 1024, h: 272, titleSize: 84, textSize: 50, seed: 12 })),
    fisicaBtn: P(['ENTRAR NO LABORATÓRIO', 'DE FÍSICA'], { w: 1536, h: 240, size: 92 }),
    quimicaBtn: P(['ENTRAR NO LABORATÓRIO', 'DE QUÍMICA'], { w: 1536, h: 240, size: 92 })
  };
  assets.go = (url, id, title) => goLab(url, id, title);
  const card = (t, d, seed) => world.texture(T.paperCard(t, d, { w: 1024, h: 296, titleSize: 58, textSize: 32, seed }));
  assets.gallery = [card('Pêndulo de Newton', 'Momento e energia passam de esfera em esfera.', 3), card('Radiômetro de Crookes', 'A luz aquece as palhetas escuras e o moinho gira.', 4), card('Prisma de vidro', 'A luz branca se abre nas cores do espectro.', 5), card('Tubo de raios catódicos', 'Elétrons atravessam o vácuo e fazem o vidro brilhar.', 6)];
  const D = (t) => P(t, { w: 1536, h: 220, size: 96, dark: true });
  assets.libSign = D('BIBLIOTECA CIENTÍFICA'); assets.discoverySign = D('ESPAÇO DE DESCOBERTAS'); assets.diarySign = D('DIÁRIO CIENTÍFICO'); assets.accessSign = D('ACESSIBILIDADE');
  assets.exitSign = P('SAÍDA · SITE CLÁSSICO', { w: 1024, h: 192, size: 74, dark: true });
  assets.simPlaques = ['PÊNDULO', 'PLANO INCLINADO', 'MASSA-MOLA'].map((t) => P(t, { w: 768, h: 240, size: 80 }));
  assets.bhPlaque = P('BURACO NEGRO', { w: 768, h: 240, size: 84 });
  assets.leverPlaques = ['MOVIMENTO', 'CONTRASTE', 'TEXTO', 'SOM', 'CALMA'].map((t) => P(t, { w: 768, h: 192, size: 84 }));
  assets.corkC = document.createElement('canvas'); assets.corkC.width = 2048; assets.corkC.height = 1344; T.corkBoard(assets.corkC, data.topics);
  assets.corkTex = world.texture(assets.corkC); assets.newsTex = world.texture(T.newspaper(data.topics));
  assets.openSettings = () => openSettings();
  const pc = document.createElement('canvas'); pc.width = 420; pc.height = 580; T.agedPaper(pc.getContext('2d'), 420, 580, 5); assets.paperTex = world.texture(pc);
  await step('Moldando as letras de bronze', 48);
  assets.glyphs = buildGlyphAtlas('DIÁRIOSBNsAV', { capPx: 74 });
  assets.glyphTex = r8Texture(engine.gl, assets.glyphs.atlas, assets.glyphs.W, assets.glyphs.H); world.textures.push(assets.glyphTex);
  await step('Montando paredes, bancadas e instrumentos', 58);
  world.defineZone('A0', {}); world.defineZone('A1', {}); world.defineZone('A2', {}); world.defineZone('AU', {});
  ['B0', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6'].forEach((z) => world.defineZone(z, {}));
  setSun();
  SA.buildShellA(world);
  scene.a0 = SA.buildA0(world, assets);
  if (SA.buildA1) { await step('Calculando a queda das letras', 70); scene.a1 = SA.buildA1(world, assets); }
  if (SA.buildA2) { await step('Ligando as telas de pesquisa', 78); scene.a2 = SA.buildA2(world, assets, params); }
  if (SA.buildAU) { await step('Abrindo o auditório', 82); scene.au = SA.buildAU(world, assets); }
  await step('Erguendo o painel dos laboratórios', 86);
  SB.buildShellB(world);
  scene.b0 = SB.buildB0(world, assets, LINKS);
  await step('Arrumando os laboratórios virtuais, a biblioteca e a cúpula', 90);
  const labsInfo = await labsPromise; assets.labs = labsInfo.labs;
  assets.labPlaque = (t) => world.texture(T.plaque(t, { w: 1024, h: 288, size: 124, dark: true, font: T.SANS }));
  assets.labSymbol = (t) => world.texture(T.plaque(t, { w: 512, h: 512, size: 300, dark: true }));
  SB2.buildB1(world, assets); scene.labs = SL.buildLabStations(world, assets, assets.labs); tuneLabKeys(scene.labs.stations); setupLabTags();
  SB2.buildB2(world, assets); SB2.buildB3(world, assets, params); SB2.buildB4(world, assets);
  scene.b5 = SB2.buildB5(world, assets); SB2.buildB6(world, assets, () => settings);
  world.pick('exit-door', { zone: 'B6', center: [147.8, -2.6, -41], radius: 1.6, label: 'Ir para o site clássico', alwaysLabel: true, click: () => { try { window.DiarioExperiences ? window.DiarioExperiences.remember('classico') : localStorage.setItem('diario-bns-experiencia', 'classico'); } catch {} location.assign('/?modo=classico'); } });
  await step('Enviando para a placa de vídeo', 92);
  world.finalize();
  post.copy = engine.program(S.post.vs, S.post.copy); post.bright = engine.program(S.post.vs, S.post.bright);
  post.blur = engine.program(S.post.vs, S.post.blur); post.composite = engine.program(S.post.vs, S.post.composite);
  resize(true);
}
async function rebuild() {
  cancelAnimationFrame(raf); running = false;
  try { world?.dispose(); } catch {}
  targets = {}; post = {};
  await makeWorld();
  running = true; loop();
}
function r8Texture(gl, data, w, h) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function setSun() {
  const U = world.U;
  U.uSunDir = SA.SUN_DIR; U.uSunCol = [1.0, 0.78, 0.52].map((c) => c * 2.3);
  const A = SA.WINDOWS_A, B = SB.WINDOWS_B || [];
  U.uWinA.fill(0); A.forEach((w, i) => U.uWinA.set(w, i * 4)); U.uNWA = A.length;
  U.uWinB.fill(0); B.forEach((w, i) => U.uWinB.set(w, i * 4)); U.uNWB = B.length;
  U.uWall = [-8.0, -52.0, 40.5, 40.6];
}
function resize(force = false) {
  if (!engine) return;
  const dpr = Math.min(devicePixelRatio || 1, quality.maxPx);
  const w = Math.max(2, Math.round(innerWidth * dpr * renderScale)), h = Math.max(2, Math.round(innerHeight * dpr * renderScale));
  if (!force && targets.scene && targets.scene.w === w && targets.scene.h === h) return;
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  Object.values(targets).forEach((t) => engine.release(t));
  targets = { scene: engine.target(w, h, { depth: true }), half: engine.target(Math.max(2, w >> 1), Math.max(2, h >> 1)), q1: engine.target(Math.max(2, w >> 2), Math.max(2, h >> 2)), q2: engine.target(Math.max(2, w >> 2), Math.max(2, h >> 2)) };
  cam.aspect = innerWidth / innerHeight; keyCache = null;
  if (labTags) { labTags.edge = 0; labTags.widths = false; }
  measure();
}

/* ---------------- ambiente por região ---------------- */
const ENV = {
  A: { up: [0.032, 0.025, 0.018], dn: [0.012, 0.009, 0.006], haze: [0.028, 0.02, 0.014, 0.013], exposure: 1.0, scatter: 0.026 },
  AU: { up: [0.075, 0.058, 0.045], dn: [0.03, 0.022, 0.016], haze: [0.03, 0.022, 0.018, 0.01], exposure: 1.15, scatter: 0.0 },
  B: { up: [0.06, 0.047, 0.034], dn: [0.022, 0.017, 0.012], haze: [0.028, 0.02, 0.014, 0.013], exposure: 1.0, scatter: 0.045 }
};
function updateEnv(dt, zid) {
  const E = zid === 'AU' ? ENV.AU : zid.startsWith('B') ? ENV.B : ENV.A;
  const k = 1 - Math.exp(-dt * 2.2);
  for (let i = 0; i < 3; i++) { env.up[i] = lerp(env.up[i], E.up[i], k); env.dn[i] = lerp(env.dn[i], E.dn[i], k); }
  for (let i = 0; i < 4; i++) env.haze[i] = lerp(env.haze[i], E.haze[i], k);
  env.exposure = lerp(env.exposure, E.exposure, k); env.scatter = lerp(env.scatter ?? E.scatter, E.scatter, k);
}

/* ---------------- quadro a quadro ---------------- */
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const motion = settings.paused ? 0 : settings.motion / 100;
  simTime += dt * (settings.paused ? 0 : Math.max(0.15, motion));
  const real = (now - realT0) / 1000;
  if (hasGsap) progressSmooth = scrollState.p; // GSAP: scrub da rolagem ou transição por partes
  else {
    const follow = settings.reduce ? 30 : 3.2;
    progressSmooth += (progressTarget - progressSmooth) * (1 - Math.exp(-dt * follow));
    if (Math.abs(progressTarget - progressSmooth) < 1e-5) progressSmooth = progressTarget;
  }
  mouseS[0] += (mouse[0] - mouseS[0]) * (1 - Math.exp(-dt * 3)); mouseS[1] += (mouse[1] - mouseS[1]) * (1 - Math.exp(-dt * 3));
  // câmera
  const path = pathAt(progressSmooth);
  let pos = path.pos.slice(), tgt = path.tgt.slice();
  const sway = settings.reduce ? 0 : motion;
  if (sway > 0) {
    const fwd = v3.norm(v3.sub(tgt, pos)), right = v3.norm(v3.cross(fwd, [0, 1, 0])), up = v3.cross(right, fwd);
    const d = Math.min(25, v3.len(v3.sub(tgt, pos)));
    const br = [Math.sin(real * 0.31) * 0.012, Math.sin(real * 0.23 + 1.3) * 0.008];
    tgt = v3.add(tgt, v3.add(v3.scale(right, (mouseS[0] * 0.022 + br[0]) * d * sway), v3.scale(up, (mouseS[1] * 0.016 + br[1]) * d * sway)));
    pos = v3.add(pos, v3.add(v3.scale(right, Math.sin(real * 0.17) * 0.03 * sway), v3.scale(up, Math.sin(real * 0.21 + 2) * 0.02 * sway)));
  }
  cam.position = pos; cam.target = tgt; cam.fov = path.fov * Math.PI / 180; cam.update();
  const vis = world.visibleZones(pos);
  updateEnv(dt, vis.id);
  const ch = chapterAt(progressSmooth);
  if (ch !== activeCh) { activeCh = ch; onChapter(ch); }
  const u = sections.map((_, i) => localU(progressSmooth, i));
  if (ch === 2) { const f = u[2] < 0.57 ? 'launch' : 'community'; if (f !== benchFocus) { benchFocus = f; $('#ol-block-launch')?.classList.toggle('is-muted', f !== 'launch'); $('#ol-block-community')?.classList.toggle('is-muted', f !== 'community'); } }
  if (ch === LABS_PART) { const f = u[LABS_PART] < 0.53 ? 'labs' : 'gallery'; if (f !== labsFocus) { labsFocus = f; $('#ol-block-labs')?.classList.toggle('is-muted', f !== 'labs'); $('#ol-block-gallery')?.classList.toggle('is-muted', f !== 'gallery'); } }
  if (!hasGsap || settings.nav === 'steps') $('#ol-progress-fill').style.transform = `scaleX(${progressSmooth.toFixed(4)})`;
  // escrita do giz
  if (forceWritten) writeP = 1; else if (writeStart) writeP = settings.reduce ? 1 : clamp((real - writeStart) / 7.2, 0, 1);
  const st = { vis: vis.set, focusLab, time: simTime, real, dt, motion, reduce: settings.reduce, calm: settings.calm, flicker: !settings.calm, p: progressSmooth, u, ch, hover: hovered?.id || null, params, data, writeP, cam: pos, quality };
  updateChalk(st);
  updateLetters(st);
  world.update(st);
  render(vis);
  trackFrame(dt);
  updateSound(dt, vis.id);
  positionOverlays();
}

function render(vis) {
  const gl = engine.gl, U = world.U;
  U.uAmbUp = env.up; U.uAmbDn = env.dn; U.uHaze = env.haze;
  U.uScat = [settings.calm ? env.scatter * 0.5 : env.scatter, quality.scatter];
  engine.bind(targets.scene);
  gl.depthMask(true); gl.clearColor(0.01, 0.008, 0.006, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const focal = targets.scene.h / (2 * Math.tan(cam.fov / 2));
  world.render({ cam, time: simTime, focal, vis, partAmt: settings.calm ? 0.45 : 1 });
  const src = targets.scene;
  const bloom = quality.bloom;
  if (bloom) {
    const D = { depthTest: false, depthWrite: false, cull: 'none' };
    engine.bind(targets.half); engine.draw(engine.quad, post.bright, { uTex: src.tex, uTexel: [1 / src.w, 1 / src.h], uThreshold: 3.0 }, D);
    engine.bind(targets.q1); engine.draw(engine.quad, post.copy, { uTex: targets.half.tex }, D);
    for (let i = 0; i < 2; i++) {
      engine.bind(targets.q2); engine.draw(engine.quad, post.blur, { uTex: targets.q1.tex, uDir: [1.5 / targets.q1.w, 0] }, D);
      engine.bind(targets.q1); engine.draw(engine.quad, post.blur, { uTex: targets.q2.tex, uDir: [0, 1.5 / targets.q1.h] }, D);
    }
  }
  engine.bind(null);
  const hc = settings.contrast === 'alto';
  engine.draw(engine.quad, post.composite, {
    uTex: src.tex, uBloom: bloom ? targets.q1.tex : src.tex, uBloomGain: bloom ? (settings.calm ? 0.18 : 0.34) : 0,
    uExposure: env.exposure * (hc ? 1.25 : 1), uTime: simTime, uFade: introFade, uGrain: settings.calm ? 0.006 : 0.014,
    uSat: hc ? 1.05 : 0.96, uVig: hc ? 0.18 : 0.34, uCA: 0, uContrast: hc ? 1.12 : 1.04
  }, { depthTest: false, depthWrite: false, cull: 'none' });
}

function loop() {
  if (!running) return;
  raf = requestAnimationFrame((t) => {
    if (document.hidden || settings.reading) { last = t; loop(); return; }
    introFade = readyAt ? clamp((t - readyAt) / 1400, 0, 1) : 0;
    try { frame(t); } catch (err) { console.error('[laboratório antigo]', err); fail(err); return; }
    loop();
  });
}

/* ---------------- letras: o instante da simulação vem da rolagem ---------------- */
function updateLetters(st) {
  const A = scene.a1?.letters;
  if (A) {
    const k = st.reduce ? 0 : clamp((st.u[1] - 0.44) / 0.46, 0, 1);
    A.tau = k * A.T; A.bob = st.reduce ? 0 : 1 - clamp(A.tau / 0.3, 0, 1);
  }
  const B = scene.au?.letters;
  if (B) {
    const k = st.reduce ? 0 : 1 - clamp((st.u[3] - 0.1) / 0.36, 0, 1);
    B.tau = k * B.T; B.bob = st.reduce ? 0.6 : (1 - clamp(B.tau / 0.3, 0, 1)) * 0.6;
  }
}

/* ---------------- giz que escreve sozinho ---------------- */
const dust = { n: 200, pos: null, data: null, vel: null, life: null, i: 0, geo: null };
function setupChalk() {
  const b = scene.a0.board; const bx = 0, by = 2.75, bz = -7.93;
  dust.pos = new Float32Array(dust.n * 3); dust.data = new Float32Array(dust.n * 4); dust.vel = new Float32Array(dust.n * 3); dust.life = new Float32Array(dust.n);
  const it = world.part(8, dust.n, { zone: 'A0', color: [0.95, 0.95, 0.92], scalable: false, init: () => {} });
  dust.geo = it.geo; dust.it = it;
  scene.chalkStick = world.add(world.unit.cyl, { ...MAT_CHALK }, [0, 0, 0], [0, 0, 0], [0.011, 0.09, 0.011], { dyn: true, zone: 'A0' });
  scene.board = { it: b, x: bx, y: by, z: bz };
}
const MAT_CHALK = { color: [0.9, 0.9, 0.86], rough: 0.95 };
let lastHead = null, chalkRest = 0;
function updateChalk(st) {
  if (!scene.board) return;
  const B = scene.board; B.it.mat.reveal = writeP;
  const h = headAt(phrase, Math.min(0.9999, writeP));
  const stick = scene.chalkStick;
  let px, py, pz, tilt;
  if (writeP < 1) {
    px = B.x + h.x; py = B.y + h.y; pz = B.z + (h.down ? 0.05 : 0.09); tilt = 0.75;
    chalkRest = 0;
  } else {
    chalkRest = Math.min(1, chalkRest + st.dt / 1.4);
    const k = smooth(0, 1, chalkRest);
    const end = lastHead || { x: 2.5, y: -1 };
    px = lerp(B.x + end.x, 3.45, k); py = lerp(B.y + end.y, 0.965, k) + Math.sin(k * Math.PI) * 0.25; pz = lerp(B.z + 0.09, -7.7, k); tilt = lerp(0.75, Math.PI / 2, k);
  }
  if (writeP < 1) lastHead = h;
  stick.model = Mfrom([px, py, pz], tilt, writeP < 1 ? 0.5 : lerp(0.5, 0.1, smooth(0, 1, chalkRest)), stick.s3);
  // pó de giz
  const D = dust; const gl = world.gl;
  if (h.down && writeP < 1 && writeP > 0 && !st.calm) for (let k = 0; k < 2; k++) {
    const i = D.i = (D.i + 1) % D.n;
    D.pos.set([px + (Math.random() - 0.5) * 0.02, py + (Math.random() - 0.5) * 0.02, B.z + 0.03], i * 3);
    D.vel.set([(Math.random() - 0.5) * 0.05, -0.02 - Math.random() * 0.05, 0.02 + Math.random() * 0.05], i * 3);
    D.life[i] = 1.2 + Math.random() * 1.8;
  }
  for (let i = 0; i < D.n; i++) {
    if (D.life[i] <= 0) { D.data[i * 4 + 1] = 0; continue; }
    D.life[i] -= st.dt;
    D.pos[i * 3] += D.vel[i * 3] * st.dt; D.pos[i * 3 + 1] += D.vel[i * 3 + 1] * st.dt; D.pos[i * 3 + 2] += D.vel[i * 3 + 2] * st.dt;
    D.vel[i * 3 + 1] -= 0.02 * st.dt;
    D.data.set([0.006, Math.min(1, D.life[i]) * 0.55, 1.2, 0], i * 4);
  }
  const b = D.geo.buffers;
  gl.bindBuffer(gl.ARRAY_BUFFER, b.aPos.buf); gl.bufferData(gl.ARRAY_BUFFER, D.pos, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, b.aData.buf); gl.bufferData(gl.ARRAY_BUFFER, D.data, gl.DYNAMIC_DRAW);
}
function Mfrom(pos, tilt, roll, s3) {
  // giz apontando para o quadro (eixo Y do cilindro inclinado)
  const cy = Math.cos(roll), sy = Math.sin(roll), cx = Math.cos(tilt), sx = Math.sin(tilt);
  const R = [[cy, sy * sx, sy * cx], [0, cx, -sx], [-sy, cy * sx, cy * cx]];
  const o = new Float32Array(16);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 4 + r] = R[r][c] * s3[c];
  const ax = [R[0][1], R[1][1], R[2][1]];
  o[12] = pos[0] + ax[0] * 0.045; o[13] = pos[1] + ax[1] * 0.045; o[14] = pos[2] + ax[2] * 0.045; o[15] = 1;
  return o;
}

/* ---------------- capítulos, rolagem e trilho ---------------- */
function onScroll() {
  if (settings.nav !== 'scroll') return;
  const max = Math.max(1, root.scrollHeight - innerHeight);
  progressTarget = clamp(scrollY / max, 0, 1);
  $('#ol-scroll-hint')?.classList.toggle('is-hidden', scrollY > 40);
}
let stepIndex = 0;
function goTo(i) {
  i = clamp(i, 0, NCH - 1);
  if (settings.nav === 'scroll') {
    const target = i === 0 ? 0 : sections[i].offsetTop + (sections[i].offsetHeight - innerHeight) * 0.55;
    scrollTo({ top: target, behavior: settings.reduce ? 'auto' : 'smooth' });
  } else {
    stepIndex = i; progressTarget = globalP(i, i === 0 ? 0 : 0.6);
    if (hasGsap) { stepTween?.kill(); stepTween = gsap.to(scrollState, { p: progressTarget, duration: settings.reduce ? 0 : 1.8, ease: 'power2.inOut' }); }
    sections.forEach((s, k) => s.classList.toggle('is-current', k === i));
  }
  sections[i]?.querySelector('.ol-card')?.classList.add('is-in');
  sections[i]?.querySelector('h1, h2')?.focus({ preventScroll: true });
}
function onChapter(c) {
  hub?.setPart(c);
  $$('#ol-rail button').forEach((b, i) => b.setAttribute('aria-current', i === c ? 'step' : 'false'));
  sections.forEach((s, i) => s.querySelector('.ol-card')?.classList.toggle('is-in', i === c));
  announce(`Parte ${c + 1} de ${NCH}: ${CHAPTERS[c]}`);
}

/* ---------------- sobreposições presas à cena (vídeo ao vivo) ---------------- */
function positionOverlays() {
  syncLiveFrame();
  // o vídeo fica por cima da cena: só aparece com a câmera dentro do auditório, na parte do Ao vivo,
  // senão atravessaria paredes e objetos (antes surgia sobre as letras e sobre o monitor)
  const live = $('#ol-live-frame');
  if (activeCh === 3 && world.visibleZones(cam.position).id === 'AU') scene.au?.overlay?.(cam, positionQuad);
  else if (live && live.style.visibility !== 'hidden') live.style.visibility = 'hidden';
  positionCrt();
  positionLabTags();
}
/* rótulos dos laboratórios presos às estações 3D: texto nítido em HTML, sempre legível; clicar no
   rótulo ou no objeto abre direto o laboratório. Para teclado e leitores de tela, os mesmos links estão
   no cartão da parte e na central, por isso os rótulos ficam fora da ordem de tabulação. */
let labTags = null;
function setupLabTags() {
  const host = document.querySelector('.ol-ch[data-ch="5"]');
  if (labTags || !host || !scene.labs?.stations?.length) return;
  const byId = new Map((assets.labs || []).map((l) => [l.id, l]));
  const box = document.createElement('div'); box.className = 'ol-lab-tags'; box.setAttribute('aria-hidden', 'true');
  const items = scene.labs.stations.map((st, i) => {
    const lab = byId.get(st.id), a = document.createElement('a');
    a.className = 'ol-lab-tag'; a.href = lab.url; a.tabIndex = -1; a.dataset.lab = st.id; a.style.visibility = 'hidden';
    const b = document.createElement('b'); b.textContent = lab.short;
    const sp = document.createElement('span'); sp.textContent = 'Abrir';
    a.append(b, sp);
    a.addEventListener('pointerenter', () => scene.labs.setTagHover(st.id));
    a.addEventListener('pointerleave', () => scene.labs.setTagHover(null));
    a.addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); goLab(lab.url, 'lab-' + st.id, lab.title); });
    box.append(a);
    return { a, st, i, on: false, hot: false, in: false, x: 0, y: 0, w: 0, wFull: 0, wCompact: 0, px: 0 };
  });
  host.append(box);
  labTags = { box, items, shown: false, mode: null, edge: 0, widths: false };
  document.fonts?.ready?.then(() => { if (labTags) labTags.widths = false; });
}
function positionLabTags() {
  if (!labTags) return;
  const show = activeCh === LABS_PART && labsFocus === 'labs' && !settings.reading && world.visibleZones(cam.position).id === 'B1';
  if (show !== labTags.shown) { labTags.shown = show; labTags.box.classList.toggle('is-on', show); }
  if (!show) return;
  const W = innerWidth, H = innerHeight, hov = hovered?.id || null, items = labTags.items;
  // larguras dos rótulos nos dois tamanhos (medidas uma vez e de novo após redimensionar)
  if (!labTags.widths) {
    const box = labTags.box, keep = labTags.mode || '';
    box.classList.remove('is-compact', 'is-stagger'); items.forEach((it) => { it.wFull = it.a.offsetWidth; });
    box.classList.add('is-compact'); items.forEach((it) => { it.wCompact = it.a.offsetWidth; });
    box.classList.remove('is-compact'); if (keep) box.classList.add(...keep.split(' '));
    labTags.widths = true;
  }
  if (!labTags.edge) { const r = $('#ol-rail')?.getBoundingClientRect(); labTags.edge = r && r.width ? r.left - 4 : W - 6; }
  const edge = labTags.edge, vis = [];
  for (const it of items) {
    const p = cam.project(it.st.anchor);
    it.x = (p.x * 0.5 + 0.5) * W; it.y = (0.5 - p.y * 0.5) * H;
    // estação na tela: rótulo visível; estação saindo de quadro ou atrás do trilho de partes: some
    // (margens diferentes para mostrar e esconder evitam o pisca-pisca na borda)
    const m = it.on ? 4 : 14, on = !p.behind && it.y > 64 && it.y < H - 8 && it.x > m && it.x < edge - m;
    if (on !== it.on) { it.on = on; it.a.style.visibility = on ? '' : 'hidden'; }
    if (on) vis.push(it);
  }
  // o rótulo desliza para dentro da tela (a haste continua apontando para o objeto); o tamanho é
  // escolhido pelas posições finais: normal, compacto ou compacto em duas alturas alternadas
  const cxOf = (it, w) => clamp(it.x, w / 2 + 4, edge - w / 2);
  const fits = (key, pad) => vis.every((it, i) => i === 0 || cxOf(it, it[key]) - cxOf(vis[i - 1], vis[i - 1][key]) >= (it[key] + vis[i - 1][key]) / 2 + pad);
  const mode = fits('wFull', 12) ? '' : fits('wCompact', 8) ? 'is-compact' : 'is-compact is-stagger';
  if (mode !== labTags.mode) {
    labTags.box.classList.remove('is-compact', 'is-stagger'); if (mode) labTags.box.classList.add(...mode.split(' '));
    labTags.mode = mode;
  }
  for (const it of items) {
    it.w = mode ? it.wCompact : it.wFull;
    if (it.on) {
      const cx = cxOf(it, it.w), px = Math.round(clamp(it.x - cx, 8 - it.w / 2, it.w / 2 - 8));
      if (px !== it.px) { it.px = px; it.a.style.setProperty('--px', px + 'px'); }
      it.a.style.transform = `translate(${cx.toFixed(1)}px, ${it.y.toFixed(1)}px)`;
    }
    const hot = hov === 'lab-' + it.st.id;
    if (hot !== it.hot) { it.hot = hot; it.a.classList.toggle('is-hot', hot); }
  }
}
/* paradas da parte 6 ajustadas à fileira real (o número de laboratórios publicados muda com o tempo):
   visão geral de toda a fileira e duas aproximações, metade esquerda e metade direita */
function tuneLabKeys(stations) {
  const xs = (stations || []).map((s) => s.x).sort((a, b) => a - b), n = xs.length;
  if (!n) return;
  const ks = KEYS.filter((k) => k.c === LABS_PART && k.labs), h = Math.ceil(n / 2);
  const fitTo = (k, a, b, margin, min) => { if (!k) return; k.tgt = [(a + b) / 2, k.tgt[1], k.tgt[2]]; k.fit = [Math.max(min, b - a + margin), k.fit[1]]; };
  fitTo(ks[0], xs[0], xs[n - 1], 3.4, 6); // folga maior: o rótulo da última estação não encosta no trilho de partes
  fitTo(ks[1], xs[0], xs[h - 1], 2.6, 4.4);
  fitTo(ks[2], xs[n - h], xs[n - 1], 2.6, 4.4);
  // tela em pé (celular): a fileira não cabe inteira; a visão geral mostra o meio e as aproximações
  // vão até as pontas, para que toda estação apareça grande ao menos uma vez durante a rolagem
  const off = n > 1 ? Math.min(0.6, (xs[1] - xs[0]) / 4) : 0, mid = (xs[0] + xs[n - 1]) / 2;
  if (ks[0]) ks[0].portrait = { tgt: [mid, ks[0].tgt[1], ks[0].tgt[2]], fit: [Math.min(xs[n - 1] - xs[0] + 2.6, 7.4), 2.2] };
  if (ks[1]) ks[1].portrait = { tgt: [xs[0] + off, ks[1].tgt[1], ks[1].tgt[2]], fit: [3.8, 1.6] };
  if (ks[2]) ks[2].portrait = { tgt: [xs[n - 1] - off, ks[2].tgt[1], ks[2].tgt[2]], fit: [3.8, 1.6] };
  keyCache = null;
}
/* monitor do lançamento: versão nítida desenhada em HTML na resolução da tela, presa à tela 3D */
let crt = null;
function positionCrt() {
  if (!crt) { const el = $('#ol-crt-frame'); if (!el || !assets.crtQuad || !assets.LaunchSim) return; crt = { el, sim: new assets.LaunchSim(1.8, el), on: false }; }
  const c = assets.crtCenter, dist = Math.hypot(cam.position[0] - c[0], cam.position[1] - c[1], cam.position[2] - c[2]);
  const op = activeCh === 2 && !settings.reading && cam.position[2] > c[2] ? clamp((4.6 - dist) / 0.9, 0, 1) : 0;
  assets.crtCovered = op > 0.98;
  if (op <= 0.01) { if (crt.on) { crt.el.style.visibility = 'hidden'; crt.on = false; } return; }
  crt.sim.draw(simTime, params);
  positionQuad(crt.el, assets.crtQuad, crt.sim.c.width, crt.sim.c.height);
  crt.el.style.opacity = op.toFixed(3); crt.on = true;
}
function positionQuad(el, corners, w = 1600, h = 900) {
  // corners: 4 pontos do mundo (sup. esq., sup. dir., inf. dir., inf. esq.) → homografia CSS matrix3d
  const W = innerWidth, H = innerHeight;
  const pts = corners.map((c) => cam.project(c));
  if (pts.some((p) => p.behind || Math.abs(p.x) > 3 || Math.abs(p.y) > 3)) { el.style.visibility = 'hidden'; return; }
  const P = pts.map((p) => [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H]);
  el.style.width = w + 'px'; el.style.height = h + 'px';
  const m = homography([[0, 0], [w, 0], [w, h], [0, h]], P);
  el.style.transform = `matrix3d(${m.join(',')})`; el.style.visibility = 'visible';
}
function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = solve(A, b);
  return [h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, 1];
}
function solve(A, b) {
  const n = b.length; const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}

/* ---------------- cursor, toque e objetos clicáveis ---------------- */
const ndc = (e) => [(e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1];
function pickAt(e) {
  if (!world) return null;
  const ray = cam.ray(...ndc(e)); const vis = world.visibleZones(cam.position);
  let best = null, bt = Infinity;
  for (const p of world.picks) {
    if (!vis.set.has(p.zone) || (p.enabled && !p.enabled())) continue;
    const t = p.hit ? p.hit(ray) : sphereHit(ray, typeof p.center === 'function' ? p.center() : p.center, p.radius);
    if (t >= 0 && t < bt) { bt = t; best = p; }
  }
  return best;
}
function sphereHit(ray, c, r) { const oc = v3.sub(ray.origin, c); const b = v3.dot(oc, ray.dir), cc = v3.dot(oc, oc) - r * r; const h = b * b - cc; if (h < 0) return -1; const t = -b - Math.sqrt(h); return t > 0 ? t : -1; }
const tooltip = $('#ol-tooltip');
function onPointerMove(e) {
  mouse = ndc(e);
  if (dragging) { dragging.drag?.(e.movementX || 0, e.movementY || 0); return; }
  if (e.pointerType !== 'mouse' || !world) return;
  const hit = e.target === canvas ? pickAt(e) : null;
  if (hit !== hovered) { hovered = hit; canvas.style.cursor = hit ? (hit.drag ? 'grab' : 'pointer') : ''; }
  if (tooltip) {
    const show = Boolean(hit && (settings.labels || hit.alwaysLabel) && hit.label);
    tooltip.hidden = !show;
    if (show) { tooltip.textContent = hit.label; tooltip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`; }
  }
}
let tapHit = null;
function onPointerDown(e) {
  if (e.target !== canvas) return;
  const hit = pickAt(e);
  if (hit?.drag) { dragging = hit; canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; e.preventDefault(); }
  else if (hit?.click) {
    // no toque, o objeto só é acionado se o dedo sair sem arrastar: deslizar por cima de um objeto
    // é rolar a página (antes, começar a rolagem sobre um laboratório já abria o laboratório)
    if (e.pointerType === 'mouse') hit.click();
    else tapHit = { hit, id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  }
}
function onPointerUp(e) {
  if (dragging) { dragging = null; canvas.style.cursor = hovered ? 'grab' : ''; }
  const tap = tapHit; tapHit = null;
  if (tap && e?.type === 'pointerup' && e.pointerId === tap.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12 && performance.now() - tap.t < 700) tap.hit.click();
}

/* ---------------- qualidade adaptativa ---------------- */
function trackFrame(dt) {
  if (settings.quality !== 'auto') return;
  frameTimes.push(dt); if (frameTimes.length < 90) return;
  const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length; frameTimes = [];
  const now = performance.now(); if (now - lastAdapt < 2500) return;
  if (avg > 1 / 33) {
    lastAdapt = now;
    if (renderScale > 0.55) { renderScale = Math.max(0.5, renderScale - 0.12); resize(true); }
    else if (quality.scatter > 4) quality.scatter = Math.max(4, quality.scatter - 4);
    else quality.bloom = false;
    noteQuality();
  } else if (avg < 1 / 57 && renderScale < 1) { lastAdapt = now; renderScale = Math.min(1, renderScale + 0.08); resize(true); noteQuality(); } // sobra de tempo: mais nitidez
}
function noteQuality() { const n = $('#ol-quality-note'); if (n) n.textContent = `Qualidade ${qualityName}; resolução em ${Math.round(renderScale * 100)}%.`; }

/* ---------------- som ambiente (opcional) ---------------- */
function startSound() {
  if (audio) { audio.ctx.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
  const ctx = new Ctx(), master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const ch = noise.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  const room = ctx.createBufferSource(); room.buffer = noise; room.loop = true; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; const rg = ctx.createGain(); rg.gain.value = 0.05; room.connect(lp).connect(rg).connect(master); room.start();
  const hum = ctx.createOscillator(); hum.frequency.value = 60; const hg = ctx.createGain(); hg.gain.value = 0.006; hum.connect(hg).connect(master); hum.start();
  const tick = () => { if (!audio) return; const t = ctx.currentTime; const o = ctx.createBufferSource(); o.buffer = noise; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = audio.tock ? 2400 : 3100; bp.Q.value = 9; const g = ctx.createGain(); g.gain.setValueAtTime(audio.zone === 'A0' ? 0.5 : 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(bp).connect(g).connect(master); o.start(t, Math.random(), 0.06); audio.tock = !audio.tock; audio.timer = setTimeout(tick, 1000); };
  audio = { ctx, master, zone: 'A0', tock: false, timer: 0 };
  master.gain.linearRampToValueAtTime(settings.volume / 100 * 0.8, ctx.currentTime + 1.5);
  tick();
}
function stopSound() { if (!audio) return; const a = audio; audio = null; clearTimeout(a.timer); a.master.gain.linearRampToValueAtTime(0, a.ctx.currentTime + 0.5); setTimeout(() => a.ctx.close().catch(() => {}), 650); }
function updateSound(dt, zone) { if (audio) { audio.zone = zone; audio.master.gain.setTargetAtTime(settings.volume / 100 * 0.8, audio.ctx.currentTime, 0.3); } }

/* ---------------- painel de acessibilidade ---------------- */
const form = $('#ol-settings');
function openSettings() { form.hidden = false; $$('[data-open-settings]').forEach((b) => b.setAttribute('aria-expanded', 'true')); form.querySelector('input, select, button').focus(); }
function closeSettings() { form.hidden = true; const b = $('.ol-dock [data-open-settings]'); b?.setAttribute('aria-expanded', 'false'); b?.focus(); }
function syncUI() {
  form.motion.value = settings.motion; form.reduce.checked = settings.reduce; form.paused.checked = settings.paused; form.calm.checked = settings.calm;
  form.contrast.value = settings.contrast; form.text.value = settings.text; form.labels.checked = settings.labels; form.reading.checked = settings.reading;
  form.sound.checked = settings.sound; form.volume.value = settings.volume; form.quality.value = settings.quality;
  form.querySelector(`[name="nav"][value="${settings.nav}"]`).checked = true;
  const pb = $('[data-toggle-pause]'); pb.setAttribute('aria-pressed', String(settings.paused)); pb.querySelector('span').textContent = settings.paused ? 'Retomar movimento' : 'Pausar movimento';
  const sb = $('[data-toggle-sound]'); sb.setAttribute('aria-pressed', String(settings.sound)); sb.querySelector('span').textContent = settings.sound ? 'Desligar som' : 'Ligar som';
  body.classList.toggle('ol-contrast', settings.contrast === 'alto');
  body.classList.toggle('ol-reading', settings.reading);
  body.classList.toggle('ol-steps', settings.nav === 'steps');
  root.style.setProperty('--ol-scale', settings.text);
}
function apply(name, value) {
  const before = settings[name]; settings[name] = value; save(); syncUI();
  if (name === 'sound') value ? startSound() : stopSound();
  if (name === 'quality' && value !== before && engine) { qualityName = value === 'auto' ? autoQuality() : value; quality = { ...QUALITY[qualityName] }; renderScale = quality.scale; if (world) world.q = quality; resize(true); noteQuality(); }
  if (name === 'reduce' && value !== before && timeline) buildTimeline();
  if (name === 'reading') { requestAnimationFrame(() => { hasGsap ? ScrollTrigger.refresh() : measure(); onScroll(); }); if (!value) { last = performance.now(); } }
  if (name === 'nav') {
    if (value === 'steps') { timeline?.scrollTrigger?.disable(false); stepIndex = Math.max(0, activeCh); goTo(stepIndex); }
    else {
      stepTween?.kill(); sections.forEach((s) => s.classList.remove('is-current'));
      requestAnimationFrame(() => { measure(); sections[stepIndex]?.scrollIntoView(); onScroll(); if (timeline) { timeline.scrollTrigger.enable(); ScrollTrigger.refresh(); } });
    }
  }
}
function readAloud() {
  const synth = window.speechSynthesis; if (!synth) { announce('A leitura em voz alta não está disponível neste navegador.'); return; }
  synth.cancel();
  const sec = sections[Math.max(0, activeCh)]; const text = sec ? sec.innerText.replace(/\s+/g, ' ').trim() : '';
  const u = new SpeechSynthesisUtterance(text || 'Laboratório do Diário dos BNs.'); u.lang = 'pt-BR'; u.rate = 0.95; synth.speak(u);
}

/* ---------------- dados reais ---------------- */
async function loadData() {
  const nf = new Intl.NumberFormat('pt-BR');
  let D;
  try { D = await import(`./data.js?v=${VERSION}`); } catch { D = { fetchCounts: () => Promise.reject(new Error('indisponível')), fetchLive: () => Promise.reject(new Error('indisponível')), fetchTopics: () => Promise.reject(new Error('indisponível')) }; }
  const { fetchCounts, fetchLive, fetchTopics } = D;
  fetchCounts().then((c) => {
    data.counts = c; data.countsState = 'ready';
    for (const k of ['students', 'teachers', 'schools']) { const el = document.querySelector(`[data-count="${k}"]`); if (el) el.textContent = nf.format(c[k]); }
    $('#ol-counts')?.setAttribute('aria-busy', 'false');
    const s = $('#ol-counts-status'); if (s) s.textContent = `Totais reais do banco de dados${c.updatedAt ? `, atualizados em ${c.updatedAt.toLocaleDateString('pt-BR')}` : ''}.`;
  }).catch(() => {
    data.countsState = 'error';
    $$('[data-count]').forEach((el) => { el.textContent = '—'; });
    $('#ol-counts')?.setAttribute('aria-busy', 'false');
    const s = $('#ol-counts-status'); if (s) s.textContent = 'Os totais não puderam ser carregados agora. Os indicadores mostrarão os números assim que o banco responder.';
  });
  fetchLive().then((l) => {
    data.live = l;
    const s = $('#ol-live-status'); if (!s) return;
    if (l.enabled) { s.textContent = `Transmitindo agora: ${l.title}`; s.classList.add('is-live'); prepareLiveFrame(l); }
    else s.textContent = 'Nenhuma transmissão acontecendo neste momento. Quando houver, ela aparecerá na tela do auditório.';
  }).catch(() => { data.live = { enabled: false, error: true }; const s = $('#ol-live-status'); if (s) s.textContent = 'Não foi possível verificar a transmissão agora.'; });
  fetchTopics().then((t) => {
    data.topics = t;
    if (assets.corkC && world) { T.corkBoard(assets.corkC, t); G.refreshTexture(world.gl, assets.corkTex, assets.corkC, true); G.refreshTexture(world.gl, assets.newsTex, T.newspaper(t), true); }
    const ul = $('#ol-news'); if (!ul) return;
    ul.replaceChildren(...t.slice(0, 5).map((x) => { const li = document.createElement('li'); const a = document.createElement('a'); a.href = `/topico/?topico=${encodeURIComponent(x.id)}`; a.innerHTML = ''; a.append(x.name); const sp = document.createElement('span'); sp.textContent = `${x.area} · ${x.count} animações`; a.append(sp); li.append(a); return li; }));
  }).catch(() => {});
}

/* vídeo da transmissão encaixado na tela 3D do auditório (só carrega perto do auditório) */
function prepareLiveFrame(l) {
  const box = $('#ol-live-frame'); if (!box || !l.embed) return;
  box.hidden = false; box.style.visibility = 'hidden';
  box.dataset.src = `${l.embed}?rel=0&modestbranding=1`;
}
function syncLiveFrame() {
  const box = $('#ol-live-frame'); if (!box || box.hidden || !box.dataset.src) return;
  const near = activeCh >= 2 && activeCh <= 4;
  if (near && !box.firstChild) { const f = document.createElement('iframe'); f.src = box.dataset.src; f.title = 'Transmissão ao vivo do Diário dos BNs'; f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'; f.allowFullscreen = true; f.loading = 'lazy'; box.append(f); }
}

/* ---------------- ligações ---------------- */
function bind() {
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { resize(); measure(); onScroll(); }, { passive: true });
  if ('ResizeObserver' in window) {
    let t = 0;
    new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { if (hasGsap && timeline) ScrollTrigger.refresh(); else { measure(); onScroll(); } }, 160); }).observe($('#conteudo'));
  }
  addEventListener('pointermove', onPointerMove, { passive: true });
  addEventListener('pointerdown', onPointerDown);
  addEventListener('pointerup', onPointerUp); addEventListener('pointercancel', onPointerUp);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !form.hidden) { closeSettings(); return; }
    if (settings.nav === 'steps' && !e.target.closest?.('input, select, textarea')) {
      if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); goTo(stepIndex + 1); }
      if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); goTo(stepIndex - 1); }
    }
  });
  addEventListener('pagehide', teardown);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) last = performance.now(); });
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => goTo(Number(b.dataset.go))));
  $$('[data-step]').forEach((b) => b.addEventListener('click', () => goTo(stepIndex + Number(b.dataset.step))));
  $$('[data-open-settings]').forEach((b) => b.addEventListener('click', () => (form.hidden ? openSettings() : closeSettings())));
  form.querySelector('[data-close-settings]').addEventListener('click', closeSettings);
  form.querySelector('[data-read-aloud]').addEventListener('click', readAloud);
  form.addEventListener('change', (e) => {
    const t = e.target;
    if (t.type === 'checkbox') apply(t.name, t.checked);
    else if (t.name === 'nav') apply('nav', t.value);
    else if (['contrast', 'text', 'quality'].includes(t.name)) apply(t.name, t.value);
  });
  form.motion.addEventListener('input', (e) => apply('motion', Number(e.target.value)));
  form.volume.addEventListener('input', (e) => apply('volume', Number(e.target.value)));
  $('[data-toggle-pause]').addEventListener('click', () => apply('paused', !settings.paused));
  $('[data-toggle-sound]').addEventListener('click', () => apply('sound', !settings.sound));
  $$('[data-classic-mode]').forEach((a) => a.addEventListener('click', () => { try { window.DiarioExperiences ? window.DiarioExperiences.remember('classico') : localStorage.setItem('diario-bns-experiencia', 'classico'); } catch {} }));
  // controles do lançamento oblíquo e das simulações
  const angle = $('#ol-angle'), speed = $('#ol-speed');
  const syncLaunch = () => { $('#ol-angle-out').textContent = `${params.angle}°`; $('#ol-speed-out').textContent = `${String(params.speed).replace('.', ',')} m/s`; angle.value = params.angle; speed.value = params.speed; launchReadout(); };
  angle?.addEventListener('input', () => { params.angle = Number(angle.value); params.launchT0 = simTime; syncLaunch(); });
  speed?.addEventListener('input', () => { params.speed = Number(speed.value); params.launchT0 = simTime; syncLaunch(); });
  $('#ol-launch')?.addEventListener('click', () => { params.launchT0 = simTime; });
  params.onChange = syncLaunch; syncLaunch();
  // botões HTML da escolha: foco/passar o cursor acende o compartimento 3D; o clique faz a transição
  $$('[data-lab]').forEach((a) => {
    a.href = LINKS[a.dataset.lab];
    const on = () => { focusLab = a.dataset.lab; }, off = () => { if (focusLab === a.dataset.lab && !leaving) focusLab = null; };
    a.addEventListener('mouseenter', on); a.addEventListener('focus', on); a.addEventListener('mouseleave', off); a.addEventListener('blur', off);
    a.addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); goLab(LINKS[a.dataset.lab], a.dataset.lab); });
  });
  const liveA = $('#ol-live-link'); if (liveA) liveA.href = LINKS.live;
  const sims = [['ol-sim-len', 'simLen'], ['ol-sim-ramp', 'simRamp'], ['ol-sim-mass', 'simMass']];
  const syncSims = () => {
    const g = 9.8, Tp = 2 * Math.PI * Math.sqrt(params.simLen / g), a = g * Math.sin(params.simRamp * Math.PI / 180) * 5 / 7, Tm = 2 * Math.PI * Math.sqrt(params.simMass / 40);
    $('#ol-sim-len-out').textContent = `${params.simLen.toFixed(2).replace('.', ',')} m`; $('#ol-sim-ramp-out').textContent = `${params.simRamp}°`; $('#ol-sim-mass-out').textContent = `${params.simMass.toFixed(1).replace('.', ',')} kg`;
    $('#ol-sim-readout').textContent = `Período do pêndulo ≈ ${Tp.toFixed(2).replace('.', ',')} s · aceleração da esfera na rampa ≈ ${a.toFixed(2).replace('.', ',')} m/s² · período da mola (k = 40 N/m) ≈ ${Tm.toFixed(2).replace('.', ',')} s`;
  };
  sims.forEach(([id, k]) => { const el = $('#' + id); el?.addEventListener('input', () => { params[k] = Number(el.value); syncSims(); }); if (el) el.value = params[k]; });
  syncSims();
  // cartões entram ao aparecer
  new MutationObserver(() => { if (body.matches('.a11y-motion-minimal') && !settings.reduce) apply('reduce', true); }).observe(body, { attributes: true, attributeFilter: ['class'] });
}
function launchReadout() {
  const g = 9.8, th = params.angle * Math.PI / 180, v = params.speed;
  const H = v * v * Math.sin(th) ** 2 / (2 * g), R = v * v * Math.sin(2 * th) / g, tv = 2 * v * Math.sin(th) / g;
  const f = (x) => x.toFixed(1).replace('.', ',');
  const set = (id, t) => { const el = $(id); if (el) el.textContent = t; };
  set('#ol-hmax', `${f(H)} m`); set('#ol-range', `${f(R)} m`); set('#ol-tflight', `${f(tv)} s`);
}

/* ---------------- ir para o laboratório escolhido (com uma breve aproximação) ---------------- */
function goLab(url, id, title) {
  if (leaving) return; leaving = true;
  focusLab = id; announce(title ? `Abrindo ${title}…` : `Entrando no laboratório de ${id === 'fisica' ? 'Física' : 'Química'}…`);
  const delay = settings.reduce ? 0 : 650;
  body.classList.add('ol-leaving');
  setTimeout(() => location.assign(url), delay);
  setTimeout(() => { leaving = false; body.classList.remove('ol-leaving'); }, 4000);
}

/* ---------------- central dos laboratórios (lista, mapa e atalho permanente) ---------------- */
async function setupHub() {
  if (hub) return hub;
  const { labs, state } = await labsPromise;
  hub = createLabHub({
    labs, state, parts: CHAPTERS, labsPart: LABS_PART, startupKey: HUB_KEY,
    onPart: (i) => goTo(i),
    onExplore: () => {},
    onClose: () => { if (hubAtEntry && !writeStart) { hubAtEntry = false; writeStart = (performance.now() - realT0) / 1000; } }
  });
  hub.setPart(Math.max(0, activeCh));
  const ul = $('#ol-labs-list');
  if (ul) ul.replaceChildren(...labs.map((l) => { const li = document.createElement('li'); const a = document.createElement('a'); a.href = l.url; a.append(l.short); const sp = document.createElement('span'); sp.textContent = l.category; a.append(sp); li.append(a); return li; }));
  $$('[data-open-labs]').forEach((b) => b.addEventListener('click', () => hub.open(b.dataset.openLabs || 'map', b)));
  // tela inicial: a central aparece ao entrar (a pessoa pode desligar na própria central)
  if (hub.startup && !settings.reading) { hubAtEntry = true; hub.open('list', $('#t0') || document.body); }
  return hub;
}

/* ---------------- falhas e encerramento ---------------- */
function fail(err) {
  running = false; body.classList.add('ol-nogl'); loader?.classList.add('is-done');
  setupHub().catch(() => {});
  $('#ol-fallback').hidden = false;
  try { // a frase do quadro também aparece sem WebGL, desenhada em 2D
    const art = $('#ol-fallback-art'); const c = $('#ol-fallback-board');
    if (!assets.boardBaked) { phrase = phrase || buildPhrase(); assets.boardBaked = bakeBoard(phrase, { W: 2048, H: 878 }); }
    paintFallback(c, assets.boardBaked); art.hidden = false;
  } catch {}
  console.warn('[laboratório antigo] cena 3D indisponível:', err?.message || err);
}
function teardown() { running = false; cancelAnimationFrame(raf); stopSound(); stepTween?.kill(); timeline?.scrollTrigger?.kill(); timeline?.kill(); try { world?.dispose(); engine?.dispose(); } catch {} window.__olDisposed = engine ? engine.resources.size : 0; }

/* ---------------- início ---------------- */
async function start() {
  syncUI(); bind(); loadData();
  if (settings.reading) { loader.classList.add('is-done'); }
  try {
    await build();
    setupChalk();
    await step('Pronto', 100);
    measure(); onScroll(); progressSmooth = progressTarget; scrollState.p = progressTarget;
    buildTimeline(); snapNow();
    if (settings.nav === 'steps') goTo(0);
    noteQuality();
    body.classList.add('ol-ready');
    loader.classList.add('is-done');
    running = true; last = performance.now(); readyAt = last; loop();
    await setupHub();
    if (!hubAtEntry) setTimeout(() => { writeStart = (performance.now() - realT0) / 1000; }, settings.reduce ? 0 : 900);
  } catch (err) { console.error('[laboratório antigo]', err); fail(err); }
}
start();

/* gancho para testes automatizados */
window.__ol = {
  VERSION,
  get letters() { return { a1: scene.a1?.letters?.tau ?? null, au: scene.au?.letters?.tau ?? null }; },
  get state() { return { progress: +progressSmooth.toFixed(4), ch: activeCh, starts: chStarts.map((x) => +x.toFixed(3)), quality: qualityName, scale: renderScale, writeP: +writeP.toFixed(3), resources: engine?.resources.size, cam: cam.position.map((x) => +x.toFixed(2)), zone: world?.visibleZones(cam.position).id, hovered: hovered?.id || null, data: { counts: data.countsState, live: data.live ? (data.live.enabled ? 'live' : 'off') : null }, params: { ...params, onChange: undefined } }; },
  snap() { snapNow(); },
  get labs() { return { list: (assets.labs || []).map((l) => ({ id: l.id, url: l.url, short: l.short })), stations: scene.labs?.stations || [], hub: hub ? { open: hub.isOpen, startup: hub.startup } : null }; },
  openHub(view) { hub?.open(view); }, closeHub() { hub?.close(); },
  get gsap() { return { version: gsap?.version || null, active: !!timeline, scrub: timeline?.scrollTrigger?.vars.scrub ?? null, labels: timeline ? Object.fromEntries(Object.entries(timeline.labels).map(([k, v]) => [k, +v.toFixed(3)])) : null, enabled: timeline ? timeline.scrollTrigger.enabled : null }; },
  finishWriting() { forceWritten = true; },
  scrollToLocal(c, u) { const max = root.scrollHeight - innerHeight; scrollTo({ top: globalP(c, u) * max, behavior: 'instant' }); snapNow(); },
  picks: () => world.picks.map((p) => ({ id: p.id, zone: p.zone })),
  get labTags() { return labTags ? { shown: labTags.shown, mode: labTags.mode, tags: labTags.items.map((it) => { const r = it.a.getBoundingClientRect(); return { id: it.st.id, href: it.a.getAttribute('href'), on: it.on, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) }; }) } : null; },
  projectPick(id) { const p = world.picks.find((x) => x.id === id); if (!p) return null; const c = typeof p.center === 'function' ? p.center() : p.center; const s = cam.project(c); return { x: (s.x * 0.5 + 0.5) * innerWidth, y: (0.5 - s.y * 0.5) * innerHeight, behind: s.behind }; },
  bench(n = 20) { const gl = engine.gl, px = new Uint8Array(4); const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); frame(performance.now()); sync(); const t0 = performance.now(); for (let i = 0; i < n; i++) { frame(performance.now()); sync(); } return +((performance.now() - t0) / n).toFixed(1); },
  setQuality(q) { apply('quality', q); },
  apply,
  debug: () => ({ nl: world.U.uNL, lights: world.lights.length, zones: world.lights.map((l) => l.zone).join(','), lp: [...world.U.uLP].slice(0, 12).map((x) => +x.toFixed(2)), lc: [...world.U.uLC].slice(0, 6).map((x) => +x.toFixed(2)), q: world.q }),
  teardown
};
