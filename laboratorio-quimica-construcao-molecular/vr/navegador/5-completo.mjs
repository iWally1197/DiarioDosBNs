// Laboratório VR de Química — navegador 5/5: celular Android, só teclado, entrar e sair várias vezes, memória, WebXR, acessibilidade.
// Celular Android simulado, só teclado, entrar e sair várias vezes (limpeza e memória), WebXR simulado com menu e
// troca de resolução, desempenho e texturas, acessibilidade das telas de escolha e preparação.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const BASE = `http://127.0.0.1:${process.env.PORTA || 4173}/laboratorio-quimica-construcao-molecular/`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const falhas = [], ok = [], erros = [], medidas = {};
const conferir = (c, nome, extra = '') => { (c ? ok : falhas).push(nome + (extra ? ` (${extra})` : '')); };
const ouvir = (page) => {
  page.on('pageerror', (e) => erros.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/esm\.sh|supabase|Failed to load resource|net::/i.test(m.text())) erros.push(m.text()); });
};
const semTutorial = () => { try { for (const k of ['diario-tutorial-visto-construcao-molecular', 'tut-visto-construcao-molecular']) localStorage.setItem(k, '1'); } catch {}
  window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} // estes roteiros testam o controle completo
};
/* conta o que vai para a GPU em texturas (bytes por textura, o último envio vale) */
const contarTexturas = () => {
  window.__tex = { envios: 0, bytes: new Map() };
  const orig = WebGL2RenderingContext.prototype.texImage2D;
  WebGL2RenderingContext.prototype.texImage2D = function (...a) {
    window.__tex.envios++;
    const fonte = a.find((x) => x && typeof x === 'object' && 'width' in x && 'height' in x);
    const t = this.getParameter(this.TEXTURE_BINDING_2D);
    if (fonte && t) window.__tex.bytes.set(t, fonte.width * fonte.height * 4 * 4 / 3); // com mipmaps
    return orig.apply(this, a);
  };
  const apagar = WebGL2RenderingContext.prototype.deleteTexture;
  WebGL2RenderingContext.prototype.deleteTexture = function (t) { window.__tex.bytes.delete(t); return apagar.call(this, t); };
};
const texMB = () => [...window.__tex.bytes.values()].reduce((s, b) => s + b, 0) / 1048576;
const mediana = (l) => { const o = [...l].sort((a, b) => a - b); return o.length ? o[Math.floor(o.length / 2)] : 0; };
const p95 = (l) => { const o = [...l].sort((a, b) => a - b); return o.length ? o[Math.min(o.length - 1, Math.floor(o.length * 0.95))] : 0; };

/* 1) Celular Android (Chrome) em paisagem, com sensores de orientação */
{
  const ctx = await browser.newContext({
    viewport: { width: 915, height: 412 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
  });
  await ctx.addInitScript(semTutorial);
  await ctx.addInitScript(() => {
    Object.defineProperty(ScreenOrientation.prototype, 'angle', { get: () => 90 });
    window.__ori = { alpha: 0, beta: 0, gamma: -90, ligado: false };
    setInterval(() => { const o = window.__ori; if (o.ligado) window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: o.alpha, beta: o.beta, gamma: o.gamma, absolute: false })); }, 16);
  });
  const page = await ctx.newPage(); ouvir(page);
  await page.goto(BASE);
  await page.waitForSelector('.cmvr-escolha');
  const caixas = await page.$$eval('.cmvr-opcao', (l) => l.map((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth + 1; }));
  conferir(caixas.length === 2 && caixas.every(Boolean), 'celular: as duas modalidades cabem na largura da tela');
  await page.screenshot({ path: 'vr6-celular-escolha.png' });
  await page.tap('[data-modalidade="vr"]');
  await page.waitForSelector('.cmvr-prep');
  await page.locator('[data-acao="entrar"]').scrollIntoViewIfNeeded();
  conferir(await page.locator('[data-acao="entrar"]').isVisible(), 'celular: "Entrar no VR" alcançável na preparação');
  conferir(await page.locator('[data-item="tela"].is-ok').count() === 1, 'celular: paisagem reconhecida');
  await page.evaluate(() => { window.__ori.ligado = true; });
  await page.tap('[data-acao="entrar"]');
  await page.waitForFunction(() => window.__cmvr?.fonte && window.__cmvr.cab, null, { timeout: 10000 });
  await page.waitForTimeout(1500);
  const cel = await page.evaluate(() => ({ fonte: __cmvr.fonte, modo: __cmvr.modo, nivel: __cmvr.qualidade.nivel, w: __cm.palco.canvas.width, h: __cm.palco.canvas.height, painel: __cmvr.plat.categoriaAtiva }));
  conferir(cel.modo === 'estereo' && cel.fonte === 'orientacao', 'celular: estéreo do site com a cabeça pelos sensores', JSON.stringify(cel));
  conferir(cel.nivel === 'baixo' && cel.w >= 915 * 1.6 * 0.99, 'celular: começa no Econômico com resolução perto da real (2 px por px CSS; 1,6 no alívio; nunca 1)', `${cel.w}×${cel.h}`);
  conferir(await page.evaluate(() => __cmvr.sessao.alvo && __cmvr.sessao.alvo.w / __cmvr.qualidade.params.escalaOlho > __cm.palco.canvas.width / 2), 'celular: com a lente, a imagem do olho é maior que a área da tela (centro 1:1, sem ampliar)', JSON.stringify(await page.evaluate(() => __cmvr.sessao.alvo && [__cmvr.sessao.alvo.w, __cmvr.sessao.alvo.h])));
  medidas.celular = cel;
  // o botão do VR Box (toque na tela) vale A: com a mira na grade, teleporta
  await page.evaluate(() => { __cmvr.loc.modo = 'teleporte'; });
  await page.evaluate(() => { window.__ori.beta = -35; }); // olhar para baixo (paisagem: beta inclina para frente/trás conforme o aparelho)
  await page.waitForTimeout(400);
  const antes = await page.evaluate(() => ({ p: __cmvr.sessao.corpo.pos.slice(), tel: !!__cmvr.tel, alvo: __cmvr.alvo?.tipo || null }));
  await page.touchscreen.tap(450, 200);
  await page.waitForTimeout(700);
  const depois = await page.evaluate(() => __cmvr.sessao.corpo.pos.slice());
  conferir(await page.evaluate(() => __cmvr.ultimaAcao === 'A'), 'celular: o toque do VR Box vale como A', JSON.stringify(antes));
  if (antes.tel) conferir(Math.hypot(depois[0] - antes.p[0], depois[2] - antes.p[2]) > 0.3, 'celular: toque na grade teleporta');
  await page.screenshot({ path: 'vr6-celular-vr.png' });
  // quadros por segundo nesta GPU por software (só referência)
  medidas.celularFps = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r(+(n / 3).toFixed(1)); }; requestAnimationFrame(f); }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  conferir(await page.evaluate(() => !document.documentElement.classList.contains('cm-vr-ativo')), 'celular: Esc sai do VR');
  await ctx.close();
}

/* 2) Só teclado (controle no modo teclado ou computador sem controle) */
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
await ctx.addInitScript(semTutorial);
await ctx.addInitScript(contarTexturas);
await ctx.addInitScript(() => {
  window.__regiao = (painel, f) => {
    const g = painel.regioes.find((r) => f(r.el || r.id, r));
    if (!g) return null;
    const px = (painel.p || painel.painel).px, u = (g.x + g.w / 2) / px[0] - 0.5, v = 0.5 - (g.y + g.h / 2) / px[1];
    return painel.c.map((x, i) => x + painel.direita[i] * u * painel.metros[0] + painel.cima[i] * v * painel.metros[1]);
  };
  window.__mirar = (p) => {
    const vr = window.__cmvr, c = vr.cab.pos, d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], L = Math.hypot(...d);
    const yaw = Math.atan2(-d[0], -d[2]) - vr.sessao.corpo.rumo, pitch = Math.asin(d[1] / L), a = vr.cabeca.arraste;
    vr.cabeca.girarPor(-yaw - a.yaw, -pitch - a.pitch);
  };
});
const page = await ctx.newPage(); ouvir(page);
const ev = (f, a) => page.evaluate(f, a);
const espera = (ms) => page.waitForTimeout(ms);
const tecla = async (k) => { await page.keyboard.down(k); await espera(120); await page.keyboard.up(k); await espera(250); };
await page.goto(BASE + '?modalidade=padrao&exemplo=h2o');
await espera(1500);
const entrar = async () => {
  await page.click('#cm-modalidade');
  await page.waitForSelector('.cmvr-prep');
  await page.click('[data-acao="entrar"]');
  await page.waitForFunction(() => window.__cmvr?.fonte && window.__cmvr.cab, null, { timeout: 10000 });
  await espera(500);
};
await entrar();
await tecla('KeyM');
conferir(await ev(() => __cmvr.plat.menuD.aberto === 'menu'), 'teclado: M (= D) abre o menu');
await ev(() => __mirar(__regiao(__cmvr.plat.menuD.painel, (r) => r === 'config'))); await espera(400);
await tecla('Enter');
conferir(await ev(() => __cmvr.plat.menuD.aberto === 'config'), 'teclado: Enter (= A) escolhe Configurações');
await tecla('Backspace');
conferir(await ev(() => __cmvr.plat.menuD.aberto === 'menu' && __cm.b.atomos.size === 3), 'teclado: Backspace (= B) volta ao menu sem apagar átomos');
await tecla('KeyM');
const z0 = await ev(() => __cmvr.sessao.corpo.pos[2]);
await page.keyboard.down('ArrowUp'); await espera(900); await page.keyboard.up('ArrowUp'); await espera(300);
conferir(await ev((z) => Math.abs(__cmvr.sessao.corpo.pos[2] - z) > 0.4, z0), 'teclado: seta para cima anda');
await page.keyboard.press('Escape'); await espera(600);
await page.focus('#cm-canvas');
const n1 = await ev(() => __cm.b.atomos.size);
await page.keyboard.press('Control+KeyZ'); await espera(300);
conferir(await ev((n) => __cm.b.atomos.size < n, n1), 'depois de sair, os atalhos do laboratório voltam (Ctrl+Z desfaz)');
await page.keyboard.press('Control+Shift+KeyZ'); await espera(300);

/* 3) Entrar e sair 4 vezes: nada sobra, a memória não cresce */
const memoria = async () => { await ev(() => { window.gc?.(); }); await espera(300); await ev(() => { window.gc?.(); }); return ev(() => performance.memory?.usedJSHeapSize || 0); };
const m0 = await memoria();
const gpu0 = await ev(`(${texMB})()`);
for (let i = 0; i < 4; i++) {
  await entrar();
  await tecla('KeyM'); await tecla('KeyC');
  await page.keyboard.press('Escape'); await espera(700);
}
const limpo = await ev(() => ({
  sobras: document.querySelectorAll('.cmvr-tela, .cmvr-camada, .cmvr-prep, .cmvr-escolha').length,
  canvas: !!document.querySelector('#cm-palco #cm-canvas'), classe: document.documentElement.className.includes('cm-vr'),
  externo: __cm.palco.externo, q: __cm.palco.q === __cm.api.qualidade, global: typeof window.__cmvr, perdido: __cm.palco.E.gl.isContextLost(), atomos: __cm.b.atomos.size
}));
conferir(limpo.sobras === 0 && limpo.canvas && !limpo.classe && !limpo.externo && limpo.q && limpo.global === 'undefined' && !limpo.perdido, 'entrar e sair 4 vezes: nada do VR sobra e o laboratório volta inteiro', JSON.stringify(limpo));
conferir(limpo.atomos === 3, 'a bancada (água) continua a mesma depois de 4 idas ao VR');
const m1 = await memoria();
const gpu1 = await ev(`(${texMB})()`);
medidas.texturasForaDoVrMB = { antes: +gpu0.toFixed(1), depois4idas: +gpu1.toFixed(1) };
conferir(Math.abs(gpu1 - gpu0) < 1, 'texturas do VR saem da placa de vídeo ao sair (nada acumula em 4 idas)', JSON.stringify(medidas.texturasForaDoVrMB));
medidas.memoriaJsMB = { antes: +(m0 / 1048576).toFixed(1), depois: +(m1 / 1048576).toFixed(1) };
conferir(m0 > 0 && m1 - m0 < 12 * 1048576, 'memória JavaScript não cresce a cada ida ao VR (< 12 MB em 4 idas)', JSON.stringify(medidas.memoriaJsMB));

/* 4) Desempenho e texturas (estéreo do site, água + benzeno, painéis abertos) */
await ev(() => { document.querySelector('#cm-bt-ex').click(); document.querySelector('#cm-menu-ex [data-ex="c6h6"]')?.click(); });
await espera(500);
await entrar();
await espera(1500);
await ev(() => {
  const s = __cmvr.sessao, a0 = s.atualizar, d0 = s.desenharOlho;
  window.__perf = { at: [], ol: [], q: [] };
  s.atualizar = (q) => { const t = performance.now(); a0(q); __perf.at.push(performance.now() - t); };
  s.desenharOlho = (o, q) => { const t = performance.now(); d0(o, q); __perf.ol.push(performance.now() - t); };
  let ult = performance.now(); const f = () => { const t = performance.now(); __perf.q.push(t - ult); ult = t; if (window.__perf) requestAnimationFrame(f); }; requestAnimationFrame(f);
});
await espera(4000);
const envios0 = await ev(() => __tex.envios);
await espera(2000); // cabeça parada: nada deve ser reenviado
const envios1 = await ev(() => __tex.envios);
const perf = await ev(() => ({ at: __perf.at, ol: __perf.ol, q: __perf.q.slice(5), atomos: __cm.b.atomos.size, nivel: __cmvr.qualidade.nivel, texMB: [...__tex.bytes.values()].reduce((s, b) => s + b, 0) / 1048576, liberados: 0 }));
medidas.desempenho = {
  atomos: perf.atomos, nivel: perf.nivel,
  atualizarMs: { mediana: +mediana(perf.at).toFixed(2), p95: +p95(perf.at).toFixed(2) },
  desenharOlhoMs: { mediana: +mediana(perf.ol).toFixed(2), p95: +p95(perf.ol).toFixed(2) },
  quadroMs: { mediana: +mediana(perf.q).toFixed(1), p95: +p95(perf.q).toFixed(1) },
  texturasMB: +perf.texMB.toFixed(1), reenviosParado2s: envios1 - envios0
};
conferir(mediana(perf.at) < 6, 'atualização por quadro (mira, painéis, controle) leve', `${medidas.desempenho.atualizarMs.mediana} ms`);
conferir(envios1 - envios0 === 0, 'com a cena parada, nenhuma textura é reenviada', String(envios1 - envios0));
conferir(perf.texMB < 64, 'texturas dos painéis enviadas à GPU abaixo de 64 MB', `${perf.texMB.toFixed(1)} MB`);
await page.keyboard.press('Escape'); await espera(600);
await ctx.close();

/* 4b) piscada do chão num olho: cada olho do estéreo com lente precisa limpar a profundidade de verdade
   (o clear ignora a profundidade se a escrita estiver desligada pelo olho anterior) */
{
  const c3 = await browser.newContext({ viewport: { width: 900, height: 420 } });
  await c3.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
  await c3.addInitScript(semTutorial);
  await c3.addInitScript(() => { window.DeviceOrientationEvent = undefined; window.RelativeOrientationSensor = undefined; });
  const p3 = await c3.newPage(); ouvir(p3);
  await p3.goto(BASE + '?modalidade=vr&exemplo=h2o');
  await p3.waitForSelector('.cmvr-prep'); await p3.click('[data-acao="entrar"]');
  await p3.waitForFunction(() => window.__cmvr?.cab, null, { timeout: 10000 });
  for (const n of ['baixo', 'medio', 'alto']) {
    const limpezas = await p3.evaluate(async (n) => {
      __cmvr.qualidade.escolher(n); __cmvr.sessao.ajustes.lente = true;
      await new Promise((ok) => setTimeout(ok, 300));
      const gl = __cm.palco.E.gl, orig = gl.clear.bind(gl), log = [];
      gl.clear = (b) => { if (gl.getParameter(gl.FRAMEBUFFER_BINDING) && (b & gl.DEPTH_BUFFER_BIT)) log.push(gl.getParameter(gl.DEPTH_WRITEMASK)); return orig(b); };
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      gl.clear = orig;
      return log.slice(-2);
    }, n);
    conferir(limpezas.length === 2 && limpezas.every(Boolean), `estéreo com lente (${n}): os dois olhos limpam a profundidade (sem piscada do chão num olho)`, JSON.stringify(limpezas));
  }
  await c3.close();
}

/* 5) WebXR simulado: menu D e troca de resolução durante a sessão */
{
  const c4 = await browser.newContext({ viewport: { width: 900, height: 450 } });
  await c4.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
  await c4.addInitScript(semTutorial);
  await c4.addInitScript(() => {
    window.__pad = { b: new Set(), e: [0, 0, 0, 0] };
    const pad = () => ({ id: 'VR BOX teste', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(), buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: window.__pad.b.has(i), value: window.__pad.b.has(i) ? 1 : 0 })), axes: [...window.__pad.e] });
    Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [pad()], configurable: true });
    const persp = (f, a, n, fa) => { const t = 1 / Math.tan(f / 2), nf = 1 / (n - fa); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) * nf, -1, 0, 0, 2 * fa * n * nf, 0]); };
    class XRRigidTransform {
      constructor(p = {}, o = {}) { this.position = { x: p.x || 0, y: p.y || 0, z: p.z || 0, w: 1 }; this.orientation = { x: o.x || 0, y: o.y || 0, z: o.z || 0, w: o.w ?? 1 }; }
      get matrix() { const { x, y, z, w } = this.orientation, p = this.position; return new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, p.x, p.y, p.z, 1]); }
      get inverse() { const o = this.orientation, c = { x: -o.x, y: -o.y, z: -o.z, w: o.w }; const t = new XRRigidTransform({}, c); const m = t.matrix, p = this.position; return new XRRigidTransform({ x: -(m[0] * p.x + m[4] * p.y + m[8] * p.z), y: -(m[1] * p.x + m[5] * p.y + m[9] * p.z), z: -(m[2] * p.x + m[6] * p.y + m[10] * p.z) }, c); }
    }
    window.XRRigidTransform = XRRigidTransform;
    window.__xr = { quadros: 0, escalas: [] };
    class Espaco { constructor(off) { this.off = off; } getOffsetReferenceSpace(t) { return new Espaco(t); } }
    class XRWebGLLayer { static getNativeFramebufferScaleFactor() { return 1.5; } constructor(s, gl, op) { this.framebuffer = null; this.gl = gl; this.fixedFoveation = 0; __xr.escalas.push(op?.framebufferScaleFactor); } getViewport(v) { const w = this.gl.canvas.width / 2; return { x: v.eye === 'left' ? 0 : w, y: 0, width: w, height: this.gl.canvas.height }; } }
    window.XRWebGLLayer = XRWebGLLayer;
    const ouvintes = {};
    const sessao = {
      inputSources: [], renderState: {},
      updateRenderState(r) { Object.assign(this.renderState, r); },
      async requestReferenceSpace(t) { if (t === 'local-floor') return new Espaco(null); return new Espaco(null); },
      addEventListener(t, f) { (ouvintes[t] ||= []).push(f); },
      requestAnimationFrame(cb) { return requestAnimationFrame((t) => { __xr.quadros++; cb(t, quadro); }); },
      async end() { (ouvintes.end || []).forEach((f) => f()); }
    };
    window.__xr.sessao = sessao;
    const view = (eye, dx) => ({ eye, projectionMatrix: persp(1.6, 1, 0.03, 60), transform: new XRRigidTransform({ x: dx, y: 1.6, z: 0 }) });
    const quadro = { getViewerPose: (esp) => {
      const inv = esp.off ? esp.off.inverse : new XRRigidTransform();
      const desloca = (t) => new XRRigidTransform({ x: t.position.x + inv.position.x, y: t.position.y + inv.position.y, z: t.position.z + inv.position.z });
      return { transform: desloca(new XRRigidTransform({ y: 1.6 })), views: [view('left', -0.032), view('right', 0.032)].map((v) => ({ ...v, transform: desloca(v.transform) })) };
    }, getPose: () => null };
    Object.defineProperty(navigator, 'xr', { value: { isSessionSupported: async (m) => m === 'immersive-vr', requestSession: async () => sessao }, configurable: true });
    WebGL2RenderingContext.prototype.makeXRCompatible = async function () {};
  });
  const p4 = await c4.newPage(); ouvir(p4);
  await p4.goto(BASE + '?modalidade=vr&exemplo=h2o');
  await p4.waitForSelector('.cmvr-prep');
  await p4.click('[data-acao="entrar"]');
  await p4.waitForFunction(() => window.__cmvr?.modo === 'webxr' && __xr.quadros > 20, null, { timeout: 10000 });
  const x0 = await p4.evaluate(() => ({ escalas: __xr.escalas.slice(), nivel: __cmvr.qualidade.nivel, alt: __cmvr.cab.pos[1] }));
  conferir(x0.escalas.length === 1 && x0.escalas[0] === { alto: 1.2, medio: 1, baixo: 1 }[x0.nivel], 'WebXR: resolução inicial pelo nível, nunca abaixo da do navegador', JSON.stringify(x0));
  conferir(Math.abs(x0.alt - 1.6) < 0.02, 'WebXR com "local-floor": a altura vem do navegador', String(x0.alt));
  await p4.evaluate(() => window.__pad.b.add(3)); await p4.waitForTimeout(150); await p4.evaluate(() => window.__pad.b.delete(3)); await p4.waitForTimeout(250);
  conferir(await p4.evaluate(() => __cmvr.plat.menuD.aberto === 'menu'), 'WebXR: D abre o menu dentro da sessão');
  conferir(await p4.evaluate(() => !__cmvr.plat.menuD.painel.regioes.some((r) => /cfg:ipd/.test(r.id || '')) && __cmvr.plat.menuD.ctx.modo() === 'webxr'), 'WebXR: o modo da sessão é conhecido pelo menu (lentes são do navegador)');
  await p4.evaluate(() => { __cmvr.qualidade.escolher('alto'); });
  await p4.waitForTimeout(200);
  await p4.evaluate(() => { __cmvr.qualidade.escolher('baixo'); });
  await p4.waitForTimeout(200);
  const esc = await p4.evaluate(() => __xr.escalas.slice());
  conferir(esc.includes(1.2) && esc[esc.length - 1] === 1 && Math.min(...esc) >= 1, 'WebXR: Alto sobe até 1,2× (sem passar da tela) e o Econômico volta a 1× — nunca menos', esc.join(' → '));
  conferir(await p4.evaluate(() => __xr.sessao.renderState.baseLayer.fixedFoveation === 1), 'WebXR: Econômico usa foveação fixa (periferia) em vez de baixar a resolução');
  conferir(await p4.evaluate(() => __cmvr.qualidade.ultimo != null), 'WebXR: os quadros da sessão alimentam a qualidade automática');
  await p4.evaluate(() => { __cmvr.qualidade.escolher('auto'); });
  await p4.evaluate(() => __xr.sessao.end());
  await p4.waitForTimeout(500);
  conferir(await p4.evaluate(() => !document.documentElement.classList.contains('cm-vr-ativo') && !window.__cmvr && __cm.palco.q === __cm.api.qualidade), 'WebXR: fim da sessão devolve o laboratório e a qualidade dele');
  await c4.close();
}

/* 6) Acessibilidade das telas de escolha e preparação (teclado e leitor de tela) */
{
  const c5 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await c5.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
  await c5.addInitScript(semTutorial);
  const p5 = await c5.newPage(); ouvir(p5);
  await p5.goto(BASE);
  await p5.waitForSelector('.cmvr-escolha');
  const esc = await p5.evaluate(() => { const d = document.querySelector('.cmvr-escolha'); return { role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), titulo: document.getElementById(d.getAttribute('aria-labelledby'))?.textContent, foco: d.contains(document.activeElement) }; });
  conferir(esc.role === 'dialog' && esc.modal === 'true' && !!esc.titulo && esc.foco, 'escolha: diálogo com título e foco dentro dele', JSON.stringify(esc));
  for (let i = 0; i < 6; i++) await p5.keyboard.press('Tab');
  conferir(await p5.evaluate(() => document.querySelector('.cmvr-escolha').contains(document.activeElement)), 'escolha: Tab não sai do diálogo');
  await p5.evaluate(() => document.querySelector('.cmvr-escolha [data-modalidade="vr"]').focus());
  await p5.keyboard.press('Enter');
  await p5.waitForSelector('.cmvr-prep');
  const prep = await p5.evaluate(() => {
    const d = document.querySelector('.cmvr-prep');
    const campos = [...d.querySelectorAll('input, select')];
    return { role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), titulo: !!document.getElementById(d.getAttribute('aria-labelledby')), foco: document.activeElement?.dataset?.acao, semRotulo: campos.filter((c) => !c.closest('label') && !c.getAttribute('aria-label')).length, botoes: [...d.querySelectorAll('button')].every((b) => b.textContent.trim().length > 2) };
  });
  conferir(prep.role === 'dialog' && prep.modal === 'true' && prep.titulo && prep.foco === 'entrar', 'preparação: diálogo com título e foco em "Entrar no VR"', JSON.stringify(prep));
  conferir(prep.semRotulo === 0 && prep.botoes, 'preparação: todo ajuste tem rótulo e todo botão tem nome');
  await p5.evaluate(() => document.querySelector('.cmvr-ajustes').open = true);
  for (let i = 0; i < 25; i++) await p5.keyboard.press('Tab');
  conferir(await p5.evaluate(() => document.querySelector('.cmvr-prep').contains(document.activeElement)), 'preparação: Tab não sai do diálogo');
  await p5.keyboard.press('Escape'); await p5.waitForTimeout(400);
  conferir(await p5.evaluate(() => !document.querySelector('.cmvr-prep') && !document.documentElement.classList.contains('cm-vr-ativo')), 'preparação: Esc volta ao laboratório padrão');
  const bt = await p5.evaluate(() => { const b = document.querySelector('#cm-modalidade'); return { nome: b.textContent.trim(), titulo: b.title }; });
  conferir(bt.nome === 'Laboratório VR' && bt.titulo.length > 10, 'botão "Laboratório VR" com nome e descrição');
  await c5.close();
}

conferir(erros.length === 0, 'nenhum erro no console', erros.slice(0, 3).join(' | '));
writeFileSync('verificar-vr6.json', JSON.stringify({ ok, falhas, medidas }, null, 1));
console.log(JSON.stringify(medidas));
console.log(`OK ${ok.length} · FALHAS ${falhas.length}`);
for (const f of falhas) console.log('✗', f);
await browser.close();
