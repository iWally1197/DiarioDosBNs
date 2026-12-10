/* Diário dos BNs — Laboratório 3D de Física.
   Única entrada: a opção Física de "Escolha seu laboratório", no modo interativo (laboratório antigo).
   Mesmo motor WebGL2, materiais, câmera guiada pela rolagem (GSAP + ScrollTrigger), cursor/toque e
   pós-processamento do laboratório antigo. Dentro dele ficam as estações (pedestais) dos laboratórios
   virtuais, com os mesmos modelos, cliques e destinos de antes, e a central com a lista e o mapa.
   Não toca em autenticação nem grava nada no banco. */
import { Engine, Camera, v3 } from '../cosmos/engine.js';
import { World, clamp, lerp } from '../lab-antigo/world.js';
import * as T from '../lab-antigo/textures.js';
import { keyCam, sampleKeys, measureLayout as measureFree } from '../lab-antigo/camera.js';
import { createPointer } from '../lab-antigo/pointer.js';
import { QUALITY, autoQuality, createPost, makeTargets, renderPost, novoAjuste, ajustar } from '../lab-antigo/post.js';
import { normalizar, Adaptador, ROTULOS } from '../laboratorio-3d/qualidade.js?v=lab3d-20261209-1';
import { criarCiclo } from '../laboratorio-3d/ciclo.js?v=lab3d-20261209-2';
import { buildLabStations } from '../lab-antigo/scene-labs.js';
import { loadLabs, createLabHub } from '../lab-antigo/labs.js';
import { createLabTags } from '../lab-antigo/lab-tags.js';
import { AREAS, FY, TOP, BENCH_Z, ST_Z, X0, X1, ZB, ZF, buildPhysicsLab, placeStations, setLabSun } from './scene.js';

const VERSION = 'fisica-20261201-1';
const SETTINGS_KEY = 'diario-bns-fisica:v1', HUB_KEY = 'diario-bns-fisica:central';
const root = document.documentElement, body = document.body;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const labsPromise = loadLabs(); // a mesma lista e a mesma regra de publicação da página /laboratorio/
// esta página faz parte do modo interativo (só se chega a ela pela bancada do laboratório antigo)
try { window.DiarioExperiences ? window.DiarioExperiences.remember('interativo') : sessionStorage.setItem('diario-bns-experiencia', 'interativo'); } catch {}

/* ---------------- preferências ---------------- */
const sysReduced = matchMedia('(prefers-reduced-motion: reduce)').matches || body.matches('.a11y-motion-reduced, .a11y-motion-minimal');
const defaults = { quality: 'auto', reduce: sysReduced, paused: false, calm: body.matches('.a11y-stimulation-minimal'), contrast: 'normal', text: '1', labels: false };
let settings = { ...defaults };
try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch {}
settings.quality = normalizar(settings.quality); // aceita os nomes antigos (alta/equilibrada/leve)
const save = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} };

/* ---------------- elementos e estado ---------------- */
const canvas = $('#ol-canvas'), sections = $$('[data-ch]'), NCH = sections.length, loader = $('#ol-loader');
const CHAPTERS = ['Entrada', 'Mecânica', 'Óptica', 'Eletricidade e magnetismo', 'Ondas e termodinâmica', 'Todos os laboratórios'];
const PART_AREA = [0, 1, 2, 3, 4, -1]; // área da planta (0 = entrada) mostrada como "você está aqui" em cada parte
const statusLive = $('#ol-status');
function announce(t) { if (!statusLive) return; statusLive.textContent = ''; requestAnimationFrame(() => { statusLive.textContent = t; }); }
let engine, world, cam = new Camera(), targets = {}, post = {}, quality, qualityName, renderScale = 1;
let assets = {}, labs = [], labsState = 'loading', placed = null, stations = null, tags = null, hub = null, hubAtEntry = false;
let running = false, last = performance.now(), simTime = 0, realT0 = performance.now(), readyAt = 0, introFade = 0;
let activeCh = -1, mouseS = [0, 0], ciclo = null, ajuste = null, adaptador = new Adaptador(), leaving = false, tagHover = null;
const env = { up: [0.22, 0.2, 0.17], dn: [0.13, 0.115, 0.09], haze: [0.15, 0.13, 0.1, 0.004], exposure: 1.02, scatter: 0.03 };

/* ---------------- rolagem: GSAP + ScrollTrigger (scrub, nos dois sentidos) ---------------- */
const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger, hasGsap = !!(gsap && ScrollTrigger);
if (hasGsap) { gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true }); }
const scrollState = { p: 0 };
let timeline = null, progressTarget = 0, progressSmooth = 0;
let chStarts = sections.map((_, i) => i / NCH).concat([1]);
const globalP = (c, u) => chStarts[c] + u * (chStarts[c + 1] - chStarts[c]);
const chapterAt = (p) => { let c = 0; for (let i = 0; i < NCH; i++) if (p >= chStarts[i] - 1e-4) c = i; return c; };
const localU = (p, c) => clamp((p - chStarts[c]) / Math.max(1e-6, chStarts[c + 1] - chStarts[c]), 0, 1);
const layout = { side: 0.36, top: 0.13, bottom: 0.48, wideBottom: 0.46, rail: 0 };
let KEYS = [], keyCache = null, keyAspect = 0;
function measure() {
  measureFree(layout, $, $$); keyCache = null;
  const max = Math.max(1, root.scrollHeight - innerHeight);
  chStarts = sections.map((s) => clamp((s.offsetTop - innerHeight * 0.9) / max, 0, 1)); chStarts[0] = 0; chStarts.push(1);
  if (timeline) CHAPTERS.forEach((_, i) => timeline.addLabel(`parte-${i + 1}`, chStarts[i]));
}
function buildTimeline() {
  if (!hasGsap) return;
  timeline?.scrollTrigger?.kill(); timeline?.kill();
  timeline = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { start: 0, end: 'max', scrub: settings.reduce ? true : 0.9, invalidateOnRefresh: true, onRefresh: () => measure(), onUpdate: (self) => $('#ol-scroll-hint')?.classList.toggle('is-hidden', self.scroll() > 40) } });
  timeline.to(scrollState, { p: 1, duration: 1 }, 0);
  timeline.fromTo('#ol-progress-fill', { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0);
  measure();
}
function snapNow() {
  if (hasGsap && timeline) {
    const st = timeline.scrollTrigger, p = clamp((scrollY - st.start) / Math.max(1, st.end - st.start), 0, 1);
    const tw = st.getTween?.(); if (tw && typeof tw.progress === 'function') tw.progress(1);
    timeline.progress(p); progressTarget = progressSmooth = scrollState.p;
  } else { onScroll(); progressSmooth = progressTarget; }
}
function onScroll() { const max = Math.max(1, root.scrollHeight - innerHeight); progressTarget = clamp(scrollY / max, 0, 1); $('#ol-scroll-hint')?.classList.toggle('is-hidden', scrollY > 40); }
function goTo(i) {
  i = clamp(i, 0, NCH - 1);
  const target = i === 0 ? 0 : sections[i].offsetTop + (sections[i].offsetHeight - innerHeight) * 0.45;
  scrollTo({ top: target, behavior: settings.reduce ? 'auto' : 'smooth' });
  sections[i]?.querySelector('h1, h2')?.focus({ preventScroll: true });
}
function onChapter(c) {
  hub?.setPart(c);
  $$('.ol-rail button').forEach((b, i) => b.setAttribute('aria-current', i === c ? 'step' : 'false'));
  sections.forEach((s, i) => s.querySelector('.ol-card')?.classList.toggle('is-in', i === c));
  announce(`Parte ${c + 1} de ${NCH}: ${CHAPTERS[c]}`);
}

/* ---------------- percurso da câmera: entrada, as quatro áreas e a vista final ---------------- */
function makeKeys() {
  const K = [];
  // entrada: o pêndulo de Foucault diante da placa com o nome; depois a vista do salão inteiro
  const entryPortrait = { tgt: [2.0, FY + 1.45, -48.4], dir: [0.12, 0.22, 1], fit: [3.7, 3.9] }; // tela em pé: a placa abaixo dos botões
  K.push({ c: 0, u: 0, tgt: [2.0, FY + 1.35, -47.8], dir: [0.2, 0.38, 1], fit: [4.0, 3.6], fov: 50, max: 13, card: true, rail: true, portrait: entryPortrait });
  K.push({ c: 0, u: 0.3, tgt: [2.0, FY + 1.35, -47.8], dir: [0.22, 0.38, 1], fit: [4.0, 3.6], fov: 50, max: 13, card: true, rail: true, portrait: entryPortrait });
  K.push({ c: 0, u: 0.66, pos: [0.9, FY + 2.7, -31.3], tgt: [11.5, FY + 1.0, -46.5], fov: 60 });
  // cada área: vista geral, metade esquerda da bancada, metade direita e a fileira de estações (pedestais)
  const close = {
    mec: [{ tgt: [6.75, TOP + 0.3, BENCH_Z], fit: [2.4, 0.85] }, { tgt: [9.05, TOP + 0.36, BENCH_Z], fit: [2.1, 0.95] }],
    opt: [{ tgt: [14.3, TOP + 0.24, BENCH_Z], fit: [2.3, 0.7] }, { tgt: [16.9, TOP + 0.26, BENCH_Z], fit: [2.2, 0.8] }],
    em: [{ tgt: [21.5, TOP + 0.22, BENCH_Z], fit: [2.2, 0.7] }, { tgt: [24.15, TOP + 0.3, BENCH_Z], fit: [2.2, 0.85] }],
    ond: [{ tgt: [28.8, TOP + 0.4, BENCH_Z], fit: [2.2, 0.9] }, { tgt: [31.6, TOP + 0.36, BENCH_Z], fit: [2.4, 0.9] }]
  };
  AREAS.forEach((a, i) => {
    const c = i + 1, st = placed.groups.get(a.id).map((l) => placed.pos.get(l.id)), cl = close[a.id];
    const near = { dir: [0.04, 0.5, 1], fov: 44, max: 6.5, card: true, rail: true };
    K.push({ c, u: 0.1, tgt: [a.cx, FY + 1.75, -47.6], dir: [0, 0.3, 1], fit: [a.x1 - a.x0 + 0.4, 3.5], fov: 50, max: 16, card: true, rail: true });
    K.push({ c, u: 0.32, ...near, ...cl[0] });
    K.push({ c, u: 0.55, ...near, ...cl[1] });
    if (st.length) {
      const xs = st.map((p) => p.x), x0 = Math.min(...xs), x1 = Math.max(...xs);
      K.push({ c, u: 0.8, tgt: [(x0 + x1) / 2, FY + 1.0, ST_Z], dir: [0, 0.4, 1], fit: [Math.max(3.6, x1 - x0 + 2.7), 1.7], fov: 46, max: 9.5, card: true, rail: true, portrait: { fit: [Math.max(2.6, x1 - x0 + 1.6), 1.7] } });
    } else K.push({ c, u: 0.8, tgt: [a.cx, TOP + 0.3, BENCH_Z], dir: [0, 0.42, 1], fit: [a.x1 - a.x0 - 0.6, 1.4], fov: 46, max: 11, card: true, rail: true });
  });
  // final: o salão visto do canto oposto à entrada
  K.push({ c: 5, u: 0.25, pos: [33.1, FY + 2.9, -31.3], tgt: [19, FY + 0.9, -46.5], fov: 60 });
  K.push({ c: 5, u: 1, pos: [33.1, FY + 2.9, -31.3], tgt: [19, FY + 0.9, -46.5], fov: 60 });
  return K;
}
function pathAt(p) {
  const aspect = cam.aspect;
  if (!keyCache || keyAspect !== aspect || keyCache.starts !== chStarts) { keyCache = KEYS.map((k) => ({ p: globalP(k.c, k.u), ...keyCam(k, aspect, layout) })); keyCache.starts = chStarts; keyAspect = aspect; }
  return sampleKeys(keyCache, p);
}

/* ---------------- construção ---------------- */
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
async function step(msg, pct) { const s = $('#ol-loader-step'), f = $('#ol-loader-fill'), n = $('#ol-needle'); if (s) s.textContent = msg; if (f) f.style.width = `${pct}%`; if (n) n.style.transform = `rotate(${-80 + pct * 1.6}deg)`; await nextFrame(); }
async function fontsReady() { if (!document.fonts?.load) return; await Promise.race([Promise.all(['600 80px Fraunces', 'italic 600 64px Fraunces', '700 40px "DM Sans"'].map((f) => document.fonts.load(f).catch(() => {}))), new Promise((r) => setTimeout(r, 2400))]); }
async function build() {
  qualityName = settings.quality === 'auto' ? autoQuality() : settings.quality;
  ajuste = novoAjuste(qualityName); quality = ajuste.q; renderScale = ajuste.escala;
  await step('Conferindo a placa de vídeo', 10);
  engine = new Engine(canvas, { onLost: () => { running = false; ciclo?.parar(); announce('A cena 3D foi pausada pelo navegador.'); }, onRestored: () => location.reload() });
  await step('Carregando as fontes', 18); await fontsReady();
  engine.quad = engine.geometry({ attributes: { aPos: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 } }, mode: engine.gl.TRIANGLE_STRIP, count: 4 });
  world = new World(engine, quality);
  world.defineZone('F', {}); world.at('F');
  const all = { id: 'F', set: new Set(['F']) }; world.zoneResolver = () => all;
  setLabSun(world.U);
  await step('Montando bancadas e instrumentos', 40);
  buildPhysicsLab(world, assets);
  await step('Trazendo os laboratórios virtuais', 70);
  const info = await labsPromise; labs = info.labs; labsState = info.state;
  placed = placeStations(labs);
  assets.labPlaque = (t) => world.texture(T.plaque(t, { w: 1024, h: 288, size: 124, dark: true, font: T.SANS }));
  assets.labSymbol = (t) => world.texture(T.plaque(t, { w: 512, h: 512, size: 300, dark: true }));
  assets.go = (url, id, title) => goLab(url, id, title);
  stations = buildLabStations(world, assets, labs, { place: (lab) => placed.pos.get(lab.id) });
  KEYS = makeKeys();
  await step('Enviando para a placa de vídeo', 90);
  world.finalize();
  post = createPost(engine);
  resize(true);
}
function resize(force = false) {
  if (!engine) return;
  const dpr = Math.min(devicePixelRatio || 1, quality.maxPx);
  const w = Math.max(2, Math.round(innerWidth * dpr * renderScale)), h = Math.max(2, Math.round(innerHeight * dpr * renderScale));
  if (!force && targets.scene && targets.scene.w === w && targets.scene.h === h) return;
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  Object.values(targets).forEach((t) => engine.release(t));
  targets = makeTargets(engine, w, h);
  cam.aspect = innerWidth / innerHeight; keyCache = null; tags?.resize();
  measure();
}

/* ---------------- quadro a quadro ---------------- */
function frame(now, dtCiclo) {
  const dt = dtCiclo ?? Math.min(0.05, (now - last) / 1000); last = now;
  const motion = settings.paused ? 0 : 1;
  simTime += dt * (settings.paused ? 0 : 1);
  const real = (now - realT0) / 1000;
  if (hasGsap) progressSmooth = scrollState.p;
  else { progressSmooth += (progressTarget - progressSmooth) * (1 - Math.exp(-dt * (settings.reduce ? 30 : 3.2))); }
  const mouse = pointer.st.mouse;
  mouseS[0] += (mouse[0] - mouseS[0]) * (1 - Math.exp(-dt * 3)); mouseS[1] += (mouse[1] - mouseS[1]) * (1 - Math.exp(-dt * 3));
  const path = pathAt(progressSmooth);
  let pos = path.pos.slice(), tgt = path.tgt.slice();
  if (!settings.reduce) {
    const fwd = v3.norm(v3.sub(tgt, pos)), right = v3.norm(v3.cross(fwd, [0, 1, 0])), up = v3.cross(right, fwd);
    const d = Math.min(25, v3.len(v3.sub(tgt, pos)));
    tgt = v3.add(tgt, v3.add(v3.scale(right, (mouseS[0] * 0.018 + Math.sin(real * 0.31) * 0.008) * d), v3.scale(up, (mouseS[1] * 0.012 + Math.sin(real * 0.23 + 1.3) * 0.006) * d)));
  }
  cam.position = pos; cam.target = tgt; cam.fov = path.fov * Math.PI / 180; cam.update();
  const vis = world.visibleZones(pos);
  const ch = chapterAt(progressSmooth);
  if (ch !== activeCh) { activeCh = ch; onChapter(ch); }
  if (!hasGsap) $('#ol-progress-fill').style.transform = `scaleX(${progressSmooth.toFixed(4)})`;
  const hover = pointer.st.hovered?.id || null;
  const st = { vis: vis.set, focusLab: leaving || null, time: simTime, real, dt, motion, reduce: settings.reduce, calm: settings.calm, flicker: !settings.calm, p: progressSmooth, ch, hover: hover || (tagHover ? 'lab-' + tagHover : null), cam: pos, quality };
  world.update(st);
  render(vis);
  // rótulos só nas áreas (partes 2 a 5); na vista final, de longe, a lista fica no cartão
  tags?.update({ cam, show: activeCh >= 1 && activeCh <= AREAS.length, hovered: hover || (tagHover ? 'lab-' + tagHover : null) });
}
function render(vis) {
  const gl = engine.gl, U = world.U;
  U.uAmbUp = env.up; U.uAmbDn = env.dn; U.uHaze = env.haze;
  U.uScat = [settings.calm ? env.scatter * 0.5 : env.scatter, quality.scatter];
  engine.bind(targets.scene);
  gl.depthMask(true); gl.clearColor(0.05, 0.045, 0.04, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  world.render({ cam, time: simTime, focal: targets.scene.h / (2 * Math.tan(cam.fov / 2)), vis, partAmt: settings.calm ? 0.45 : 1 });
  const hc = settings.contrast === 'alto';
  renderPost(engine, post, targets, { bloom: quality.bloom, bloomGain: settings.calm ? 0.14 : 0.26, exposure: env.exposure * (hc ? 1.2 : 1), time: simTime, fade: introFade, grain: settings.calm ? 0.004 : 0.01, sat: hc ? 1.05 : 1.0, vig: hc ? 0.14 : 0.26, contrast: hc ? 1.12 : 1.04 });
}
function loop() {
  if (!running) return;
  ciclo ||= criarCiclo({
    quadro: (t, dt) => { introFade = readyAt ? clamp((t - readyAt) / 1200, 0, 1) : 0; frame(t, dt); },
    nivel: () => qualityName,
    precisaDesenhar: () => true,
    aoMedir: trackFrame,
    aoFalhar: (err) => { console.error('[laboratório de Física]', err); fail(err); }
  });
  ciclo.iniciar();
}
function trackFrame(custoMs) {
  if (settings.quality !== 'auto' || !ajuste) return;
  const decisao = adaptador.registrar(custoMs);
  if (!decisao || !ajustar(ajuste, decisao)) return;
  const trocouNivel = ajuste.nome !== qualityName;
  qualityName = ajuste.nome; quality = ajuste.q; renderScale = ajuste.escala;
  if (world) world.q = quality;
  if (trocouNivel) adaptador.reiniciar();
  resize(true);
}

/* ---------------- cursor, toque e objetos clicáveis ---------------- */
const pointer = createPointer({ canvas, tooltip: $('#ol-tooltip'), getWorld: () => world, getCam: () => cam, showLabels: () => settings.labels });

/* ---------------- abrir um laboratório virtual (com uma breve aproximação) ---------------- */
function goLab(url, id, title) {
  if (leaving) return; leaving = id || true;
  announce(title ? `Abrindo ${title}…` : 'Abrindo o laboratório…');
  body.classList.add('ol-leaving');
  setTimeout(() => location.assign(url), settings.reduce ? 0 : 550);
  setTimeout(() => { leaving = false; body.classList.remove('ol-leaving'); }, 4000);
}

/* ---------------- listas dos cartões e central (lista + mapa) ---------------- */
function fillLists() {
  const li = (l) => { const e = document.createElement('li'); const a = document.createElement('a'); a.href = l.url; a.append(l.short); const sp = document.createElement('span'); sp.textContent = l.category; a.append(sp); e.append(a); return e; };
  $$('[data-area-labs]').forEach((ul) => {
    const list = ul.dataset.areaLabs === 'all' ? labs : (placed?.groups.get(ul.dataset.areaLabs) || labs.filter(() => false));
    ul.replaceChildren(...list.map(li));
    const empty = ul.parentElement.querySelector('[data-area-empty]'); if (empty) empty.hidden = list.length > 0;
  });
}
async function setupHub() {
  if (hub) return hub;
  if (!labs.length) { const info = await labsPromise; labs = info.labs; labsState = info.state; }
  placed = placed || placeStations(labs);
  fillLists();
  const plan = {
    x0: X0, x1: X1, z0: ZB, z1: ZF, top: 'janelas e quadros de giz', entry: 'entrada', label: 'Planta do laboratório de Física (vista de cima)',
    areas: [{ name: 'Entrada', x0: X0, x1: AREAS[0].x0, z0: ZB + 0.6, z1: -36, note: 'Pêndulo de Foucault', labs: [] }]
      .concat(AREAS.map((a) => ({ name: a.name, x0: a.x0, x1: a.x1, z0: ZB + 0.6, z1: -40, note: a.note, labs: placed.groups.get(a.id).map((l) => l.id) }))),
    partArea: PART_AREA
  };
  hub = createLabHub({
    labs, state: labsState, parts: CHAPTERS, plan, startupKey: HUB_KEY, kicker: 'Laboratório de Física',
    subtitle: 'Escolha um laboratório para abrir a simulação. Os mesmos laboratórios estão nas estações 3D deste laboratório: clique nos pedestais para entrar.',
    exploreLabel: 'Explorar o laboratório de Física', mapLabel: 'Mapa do laboratório',
    onPart: (i) => goTo(i), onExplore: () => {}, onClose: () => { hubAtEntry = false; }
  });
  hub.setPart(Math.max(0, activeCh));
  $$('[data-open-labs]').forEach((b) => b.addEventListener('click', () => hub.open(b.dataset.openLabs || 'map', b)));
  if (hub.startup) { hubAtEntry = true; hub.open('list', $('#t0') || document.body); }
  return hub;
}

/* ---------------- painel de ajustes ---------------- */
const form = $('#ol-settings');
function openSettings() { form.hidden = false; $$('[data-open-settings]').forEach((b) => b.setAttribute('aria-expanded', 'true')); form.querySelector('input, select, button').focus(); }
function closeSettings() { form.hidden = true; const b = $('.ol-dock [data-open-settings]'); b?.setAttribute('aria-expanded', 'false'); b?.focus(); }
function syncUI() {
  form.reduce.checked = settings.reduce; form.paused.checked = settings.paused; form.calm.checked = settings.calm; form.labels.checked = settings.labels;
  form.contrast.value = settings.contrast; form.text.value = settings.text; form.quality.value = settings.quality;
  const pb = $('[data-toggle-pause]'); pb.setAttribute('aria-pressed', String(settings.paused)); pb.querySelector('span').textContent = settings.paused ? 'Retomar movimento' : 'Pausar movimento';
  body.classList.toggle('ol-contrast', settings.contrast === 'alto');
  root.style.setProperty('--ol-scale', settings.text);
}
function apply(name, value) {
  if (name === 'quality') value = normalizar(value);
  const before = settings[name]; settings[name] = value; save(); syncUI();
  if (name === 'quality' && value !== before && engine) { qualityName = value === 'auto' ? autoQuality() : value; ajuste = novoAjuste(qualityName); quality = ajuste.q; renderScale = ajuste.escala; adaptador.reiniciar(); if (world) world.q = quality; resize(true); }
  if (name === 'reduce' && value !== before && timeline) buildTimeline();
}

/* ---------------- ligações ---------------- */
function bind() {
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { resize(); measure(); onScroll(); }, { passive: true });
  if ('ResizeObserver' in window) { let t = 0; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { if (hasGsap && timeline) ScrollTrigger.refresh(); else { measure(); onScroll(); } }, 160); }).observe($('#conteudo')); }
  pointer.bind();
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !form.hidden) closeSettings(); });
  addEventListener('pagehide', teardown);
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); }); // voltar pelo histórico: a cena foi liberada ao sair
  $$('[data-classic-mode]').forEach((a) => a.addEventListener('click', () => { try { window.DiarioExperiences ? window.DiarioExperiences.remember('classico') : sessionStorage.setItem('diario-bns-experiencia', 'classico'); } catch {} }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) last = performance.now(); });
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => goTo(Number(b.dataset.go))));
  $$('[data-open-settings]').forEach((b) => b.addEventListener('click', () => (form.hidden ? openSettings() : closeSettings())));
  form.querySelector('[data-close-settings]').addEventListener('click', closeSettings);
  form.addEventListener('change', (e) => { const t = e.target; if (t.type === 'checkbox') apply(t.name, t.checked); else apply(t.name, t.value); });
  $('[data-toggle-pause]').addEventListener('click', () => apply('paused', !settings.paused));
  new MutationObserver(() => { if (body.matches('.a11y-motion-minimal') && !settings.reduce) apply('reduce', true); }).observe(body, { attributes: true, attributeFilter: ['class'] });
}

/* ---------------- falhas, encerramento e início ---------------- */
function fail(err) {
  running = false; ciclo?.parar(); body.classList.add('ol-nogl'); loader?.classList.add('is-done');
  setupHub().catch(() => {});
  $('#ol-fallback').hidden = false;
  console.warn('[laboratório de Física] cena 3D indisponível:', err?.message || err);
}
function teardown() { running = false; ciclo?.parar(); timeline?.scrollTrigger?.kill(); timeline?.kill(); try { world?.dispose(); engine?.dispose(); } catch {} }
async function start() {
  syncUI(); bind();
  try {
    await build();
    tags = createLabTags({ host: $('#conteudo'), stations: stations.stations, labs, onOpen: (lab, st) => goLab(lab.url, 'lab-' + st.id, lab.title), onHover: (id) => { tagHover = id; stations.setTagHover(id); } });
    await step('Pronto', 100);
    measure(); onScroll(); progressSmooth = progressTarget; scrollState.p = progressTarget;
    buildTimeline(); snapNow();
    body.classList.add('ol-ready'); loader.classList.add('is-done');
    running = true; last = performance.now(); readyAt = last; loop();
    await setupHub();
  } catch (err) { fail(err); } // fail() registra o motivo (sem WebGL2, por exemplo) como aviso
}
start();

/* gancho para testes automatizados */
window.__fis = {
  VERSION,
  get state() { return { progress: +progressSmooth.toFixed(4), ch: activeCh, starts: chStarts.map((x) => +x.toFixed(3)), quality: qualityName, scale: renderScale, hovered: pointer.st.hovered?.id || null, cam: cam.position.map((x) => +x.toFixed(2)), resources: engine?.resources.size }; },
  snap() { snapNow(); },
  scrollToLocal(c, u) { const max = root.scrollHeight - innerHeight; scrollTo({ top: globalP(c, u) * max, behavior: 'instant' }); snapNow(); },
  get labs() { return { list: labs.map((l) => ({ id: l.id, url: l.url, short: l.short, area: placed?.pos.get(l.id)?.area })), stations: stations?.stations || [], hub: hub ? { open: hub.isOpen, startup: hub.startup } : null }; },
  openHub(view) { hub?.open(view); }, closeHub() { hub?.close(); },
  get labTags() { return tags ? tags.state : null; },
  picks: () => world.picks.map((p) => p.id),
  projectPick(id) { const p = world.picks.find((x) => x.id === id); if (!p) return null; const c = typeof p.center === 'function' ? p.center() : p.center; const s = cam.project(c); return { x: (s.x * 0.5 + 0.5) * innerWidth, y: (0.5 - s.y * 0.5) * innerHeight, behind: s.behind }; },
  pathAt(p) { const r = pathAt(p); return { pos: r.pos, tgt: r.tgt, fov: r.fov }; },
  get scrollMax() { return root.scrollHeight - innerHeight; },
  bench(n = 20) { const gl = engine.gl, px = new Uint8Array(4); frame(performance.now()); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t0 = performance.now(); for (let i = 0; i < n; i++) { frame(performance.now()); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return +((performance.now() - t0) / n).toFixed(2); },
  finishWriting() {},
  apply, teardown
};
