// Laboratório VR de Química — navegador 1/5: escolha Padrão × VR, preparação, estéreo com sensores, mira, saída, WebXR simulado.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const BASE = `http://127.0.0.1:${process.env.PORTA || 4173}/laboratorio-quimica-construcao-molecular/`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const falhas = [], ok = [];
const conferir = (cond, nome, extra = '') => { (cond ? ok : falhas).push(nome + (extra ? ` (${extra})` : '')); };
const erros = [];
const ouvir = (page) => {
  page.on('pageerror', (e) => erros.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/esm\.sh|supabase|Failed to load resource|net::/i.test(m.text())) erros.push(m.text()); });
};
const semTutorial = () => { try { for (const k of ['diario-tutorial-visto-construcao-molecular', 'tut-visto-construcao-molecular']) localStorage.setItem(k, '1'); } catch {} };

/* 1) escolha ao abrir: aparece, escolhe padrão, vale para a visita */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
  const page = await ctx.newPage(); ouvir(page);
  await page.goto(BASE);
  await page.waitForSelector('.cmvr-escolha', { timeout: 8000 });
  conferir(await page.locator('.cmvr-opcao').count() === 2, 'escolha mostra as duas modalidades');
  await page.screenshot({ path: 'vr-escolha.png' });
  await page.keyboard.press('Escape');
  conferir(await page.locator('.cmvr-escolha').count() === 1, 'escolha da entrada não fecha com Esc');
  await page.click('[data-modalidade="padrao"]');
  conferir(await page.locator('.cmvr-escolha').count() === 0, 'escolher padrão fecha a tela');
  conferir(await page.evaluate(() => sessionStorage.getItem('diario-bns-construcao-modalidade')) === 'padrao', 'escolha guardada para a visita');
  await page.reload(); await page.waitForTimeout(1200);
  conferir(await page.locator('.cmvr-escolha').count() === 0, 'na mesma visita a escolha não volta');
  conferir(await page.locator('main .nav2-migalhas #cm-modalidade').count() === 1, 'botão Laboratório VR nas migalhas');
  await ctx.close();
}

/* 2) VR no "celular" (paisagem, toque) com orientação simulada */
const ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await ctx.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
await ctx.addInitScript(() => {
  // celular em paisagem: o Chrome sem tela diz ângulo 0; o aparelho real diz 90
  Object.defineProperty(ScreenOrientation.prototype, 'angle', { get: () => 90 });
  window.__ori = { alpha: 0, beta: 0, gamma: -90, ligado: false };
  setInterval(() => { const o = window.__ori; if (o.ligado) window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: o.alpha, beta: o.beta, gamma: o.gamma, absolute: false })); }, 16);
});
await ctx.addInitScript(semTutorial);
const page = await ctx.newPage(); ouvir(page);
await page.goto(BASE + '?modalidade=vr&exemplo=h2o');
await page.waitForSelector('.cmvr-prep', { timeout: 8000 });
conferir(await page.locator('.cmvr-escolha').count() === 0, '?modalidade=vr pula a escolha e abre a preparação');
const itens = await page.$$eval('.cmvr-checagem li', (l) => l.map((x) => x.dataset.item + ':' + x.className));
conferir(itens.length === 4, 'preparação confere WebXR, sensores, controle e tela', itens.join(' '));
conferir(itens.includes('tela:is-ok'), 'tela na horizontal reconhecida');
await page.screenshot({ path: 'vr-prep.png' });
await page.evaluate(() => { window.__ori.ligado = true; });
await page.click('[data-acao="entrar"]');
await page.waitForFunction(() => window.__cmvr?.fonte, null, { timeout: 8000 });
const info = await page.evaluate(() => ({ cls: document.documentElement.className, fonte: __cmvr.fonte, modo: __cmvr.modo, atomos: __cm.b.atomos.size }));
conferir(info.cls.includes('cm-vr-ativo'), 'modo VR ativo');
conferir(info.modo === 'estereo', 'sem WebXR, usa o estéreo do site', info.modo);
conferir(info.fonte === 'orientacao', 'cabeça pelos sensores de orientação', info.fonte);
conferir(info.atomos === 3, 'a mesma bancada (água com 3 átomos) aparece no VR');
await page.waitForTimeout(1500);
await page.screenshot({ path: 'vr-estereo.png' });

// as duas metades mostram a mesma cena, de pontos de vista um pouco diferentes (análise da captura)
const sharp = (await import('sharp')).default;
const analisar = async (arq) => {
  const { data, info } = await sharp(arq).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, C = info.channels, w = Math.floor(W / 2);
  const px = (x, y) => data[(y * W + x) * C];
  let dif = 0, n = 0, claro = 0;
  for (let y = H * 0.2 | 0; y < H; y += 3) for (let x = 0; x < w; x += 3) { dif += Math.abs(px(x, y) - px(x + w, y)); n++; if (px(x, y) > 30) claro++; }
  const centro = (x0) => { let m = 0; for (let y = (H / 2 | 0) - 4; y <= (H / 2 | 0) + 4; y++) for (let x = x0 + (w / 2 | 0) - 14; x <= x0 + (w / 2 | 0) + 14; x++) { const i = (y * W + x) * C; m = Math.max(m, Math.min(data[i], data[i + 1], data[i + 2])); } return m; };
  return { dif: dif / n, claro, cE: centro(0), cD: centro(w) };
};
const metades = await analisar('vr-estereo.png');
conferir(metades.claro > 100, 'há cena desenhada', JSON.stringify(metades));
conferir(metades.dif > 0.2 && metades.dif < 60, 'metades parecidas mas não idênticas (estéreo)', metades.dif.toFixed(2));
conferir(metades.cE > 150 && metades.cD > 150, 'ponto branco no centro dos dois olhos', `${metades.cE}/${metades.cD}`);

// mirar o oxigênio: calcula a direção a partir da posição do átomo na bancada
const mirar = await page.evaluate(() => {
  const vr = __cmvr, b = __cm.b;
  const O = [...b.atomos.values()].find((a) => a.z === 8);
  const p = __cm.palco.vis.get(O.id)?.p || O.p;
  const M = vr.banc.M, w = [M[0] * p[0] + M[12], M[5] * p[1] + M[13], M[10] * p[2] + M[14]];
  const cab = vr.cab.pos, d = [w[0] - cab[0], w[1] - cab[1], w[2] - cab[2]], L = Math.hypot(...d);
  const yaw = Math.atan2(-d[0], -d[2]), pitch = Math.asin(d[1] / L);
  window.__ori.alpha = yaw * 180 / Math.PI; window.__ori.beta = 0; window.__ori.gamma = -90 - pitch * 180 / Math.PI;
  return { id: O.id, yaw, pitch };
});
await page.waitForTimeout(900);
const hov = await page.evaluate(() => ({ hover: __cm.S.hover, alvo: __cmvr.alvo?.tipo, dist: __cmvr.dist }));
conferir(hov.hover?.tipo === 'atomo' && hov.hover.id === mirar.id, 'olhar para o oxigênio destaca o oxigênio (raycasting)', JSON.stringify(hov));
await page.screenshot({ path: 'vr-mira-oxigenio.png' });

// olhar para a mesa (sem átomo) e para o vazio
await page.evaluate(() => { window.__ori.alpha = 25; window.__ori.gamma = -90 + 40; });
await page.waitForTimeout(700);
const mesa = await page.evaluate(() => ({ hover: __cm.S.hover, alvo: __cmvr.alvo?.tipo, tel: !!__cmvr.tel }));
conferir(!mesa.hover && !mesa.alvo && mesa.tel, 'olhar para a grade vazia: sem destaque, mira marca o teleporte', JSON.stringify(mesa));
await page.evaluate(() => { window.__ori.alpha = 180; window.__ori.gamma = -120; });
await page.waitForTimeout(700);
conferir(await page.evaluate(() => __cmvr.alvo === null), 'olhar para cima: nada na mira');

// girar a cabeça muda a imagem; recentrar zera o rumo
const antes = await page.evaluate(() => document.querySelector('#cm-canvas').toDataURL('image/jpeg', 0.5).length);
await page.evaluate(() => { window.__ori.alpha = 40; window.__ori.gamma = -90; });
await page.waitForTimeout(700);
const yaw1 = await page.evaluate(() => { const o = __cmvr.cabeca.quat(); const f = [2 * (o[0] * o[2] + o[3] * o[1]) * -1, 0, 0]; return Math.atan2(-(-2 * (o[0] * o[2] + o[3] * o[1])), -(-(1 - 2 * (o[0] * o[0] + o[1] * o[1])))); });
conferir(Math.abs(yaw1 * 180 / Math.PI - 40) < 3, 'girar 40° vira a visão 40°', (yaw1 * 180 / Math.PI).toFixed(1));
await page.keyboard.press('r');
await page.waitForTimeout(300);
const yaw2 = await page.evaluate(() => { const o = __cmvr.cabeca.quat(); return Math.atan2(2 * (o[0] * o[2] + o[3] * o[1]), 1 - 2 * (o[0] * o[0] + o[1] * o[1])); });
conferir(Math.abs(yaw2) < 0.03, 'recentrar: para onde olha vira a frente', (yaw2 * 180 / Math.PI).toFixed(2));
conferir(/recentrada/.test(await page.evaluate(() => __cmvr.ultimoAviso)), 'aviso de recentralização dentro do óculos');

// retrato: pede para girar o celular
conferir(await page.evaluate(() => !!document.fullscreenElement), 'estéreo entra em tela cheia');
await page.evaluate(() => document.exitFullscreen?.().catch(() => {}));
await page.waitForTimeout(300);
await page.setViewportSize({ width: 412, height: 915 });
await page.waitForTimeout(500);
conferir(await page.$eval('.cmvr-girar', (e) => getComputedStyle(e).display) === 'grid', 'em retrato pede para girar o celular');
await page.setViewportSize({ width: 915, height: 412 });
await page.waitForTimeout(400);
conferir(await page.$eval('.cmvr-girar', (e) => getComputedStyle(e).display) === 'none', 'em paisagem o aviso some');

// sem correção de lente (nível Baixo ou desligada) também desenha
await page.evaluate(() => { __cmvr.sessao.ajustes.lente = false; });
await page.waitForTimeout(400);
await page.screenshot({ path: 'vr-sem-lente.png' });

// sair
await page.click('[data-acao="sair"]');
await page.waitForTimeout(800);
const fim = await page.evaluate(() => ({ cls: document.documentElement.className, vr: !!window.__cmvr, atomos: __cm.b.atomos.size, externo: !!__cm.palco.externo, claro: __cm.palco.sonda()?.claro, visita: sessionStorage.getItem('diario-bns-construcao-modalidade'), url: location.search }));
conferir(!fim.cls.includes('cm-vr-ativo') && !fim.vr && !fim.externo, 'sair devolve o laboratório padrão', JSON.stringify(fim));
conferir(fim.atomos === 3, 'a bancada continua com a água');
conferir(fim.claro > 0.001, 'o palco padrão volta a desenhar', String(fim.claro));
conferir(fim.visita === 'padrao' && !fim.url.includes('modalidade'), 'depois de sair, a visita fica no modo padrão');
await page.screenshot({ path: 'vr-saida.png' });
await ctx.close();

/* 3) sem sensores: olhar arrastando */
{
  const c3 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await c3.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
  await c3.addInitScript(semTutorial);
  const p3 = await c3.newPage(); ouvir(p3);
  await p3.goto(BASE + '?modalidade=vr&exemplo=c6h6');
  await p3.waitForSelector('.cmvr-prep');
  await p3.click('[data-acao="entrar"]');
  await p3.waitForFunction(() => window.__cmvr?.fonte, null, { timeout: 8000 });
  conferir(await p3.evaluate(() => __cmvr.fonte) === 'arrastar', 'sem sensores, olha arrastando');
  conferir(await p3.locator('.cmvr-aviso:not([hidden])').count() === 1, 'aviso de que não há sensores');
  const y0 = await p3.evaluate(() => __cmvr.cab.fwd.slice());
  await p3.mouse.move(640, 360); await p3.mouse.down(); await p3.mouse.move(760, 400, { steps: 6 }); await p3.mouse.up();
  await p3.waitForTimeout(400);
  const y1 = await p3.evaluate(() => __cmvr.cab.fwd.slice());
  conferir(Math.hypot(y1[0] - y0[0], y1[1] - y0[1], y1[2] - y0[2]) > 0.2, 'arrastar gira a visão');
  await p3.screenshot({ path: 'vr-arrastar.png' });
  await p3.keyboard.press('Escape');
  await p3.waitForTimeout(500);
  conferir(await p3.evaluate(() => !document.documentElement.classList.contains('cm-vr-ativo')), 'Esc sai do VR');
  await c3.close();
}

/* 4) WebXR com uma sessão simulada (o caminho do Chrome com VR Box/Cardboard e do Quest) */
{
  const c4 = await browser.newContext({ viewport: { width: 900, height: 450 } });
  await c4.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
  await c4.addInitScript(semTutorial);
  await c4.addInitScript(() => {
    const persp = (f, a, n, fa) => { const t = 1 / Math.tan(f / 2), nf = 1 / (n - fa); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) * nf, -1, 0, 0, 2 * fa * n * nf, 0]); };
    class XRRigidTransform {
      constructor(p = {}, o = {}) { this.position = { x: p.x || 0, y: p.y || 0, z: p.z || 0, w: 1 }; this.orientation = { x: o.x || 0, y: o.y || 0, z: o.z || 0, w: o.w ?? 1 }; }
      get matrix() { const { x, y, z, w } = this.orientation, p = this.position; return new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, p.x, p.y, p.z, 1]); }
      get inverse() { const o = this.orientation, c = { x: -o.x, y: -o.y, z: -o.z, w: o.w }; const t = new XRRigidTransform({}, c); const m = t.matrix, p = this.position; return new XRRigidTransform({ x: -(m[0] * p.x + m[4] * p.y + m[8] * p.z), y: -(m[1] * p.x + m[5] * p.y + m[9] * p.z), z: -(m[2] * p.x + m[6] * p.y + m[10] * p.z) }, c); }
    }
    window.XRRigidTransform = XRRigidTransform;
    window.__xr = { quadros: 0, offsets: 0 };
    class Espaco { constructor(off) { this.off = off; } getOffsetReferenceSpace(t) { __xr.offsets++; return new Espaco(t); } }
    class XRWebGLLayer { constructor(s, gl) { this.framebuffer = null; this.gl = gl; } getViewport(v) { const w = this.gl.canvas.width / 2; return { x: v.eye === 'left' ? 0 : w, y: 0, width: w, height: this.gl.canvas.height }; } }
    window.XRWebGLLayer = XRWebGLLayer;
    const ouvintes = {};
    const sessao = {
      inputSources: [], renderState: {},
      updateRenderState(r) { Object.assign(this.renderState, r); },
      async requestReferenceSpace(t) { if (t === 'local-floor') throw new Error('sem chão'); return new Espaco(null); },
      addEventListener(t, f) { (ouvintes[t] ||= []).push(f); },
      requestAnimationFrame(cb) { return requestAnimationFrame((t) => { __xr.quadros++; cb(t, quadro); }); },
      async end() { (ouvintes.end || []).forEach((f) => f()); }
    };
    window.__xr.sessao = sessao;
    const view = (eye, dx) => { const tr = new XRRigidTransform({ x: dx, y: 0, z: 0 }); return { eye, projectionMatrix: persp(1.6, 1, 0.03, 60), transform: tr }; };
    const quadro = { getViewerPose: (esp) => { // a cabeça fica na origem do espaço "local"; o offset do laboratório soma a altura dos olhos
      const inv = esp.off ? esp.off.inverse : new XRRigidTransform();
      const desloca = (t) => new XRRigidTransform({ x: t.position.x + inv.position.x, y: t.position.y + inv.position.y, z: t.position.z + inv.position.z });
      const views = [view('left', -0.032), view('right', 0.032)].map((v) => ({ ...v, transform: desloca(v.transform) }));
      return { transform: desloca(new XRRigidTransform()), views };
    }, getPose: () => null };
    Object.defineProperty(navigator, 'xr', { value: { isSessionSupported: async (m) => m === 'immersive-vr', requestSession: async () => sessao }, configurable: true });
    WebGL2RenderingContext.prototype.makeXRCompatible = async function () {};
  });
  const p4 = await c4.newPage(); ouvir(p4);
  await p4.goto(BASE + '?modalidade=vr&exemplo=h2o');
  await p4.waitForSelector('.cmvr-prep');
  conferir(await p4.locator('[data-item="xr"].is-ok').count() === 1, 'preparação reconhece o WebXR');
  conferir(await p4.locator('[data-acao="estereo"]').count() === 1, 'com WebXR, ainda dá para escolher o estéreo do site');
  await p4.click('[data-acao="entrar"]');
  await p4.waitForFunction(() => window.__cmvr?.modo && __xr.quadros > 20, null, { timeout: 8000 });
  const x = await p4.evaluate(() => ({ modo: __cmvr.modo, cls: document.documentElement.className, alt: __cmvr.cab.pos[1], q: __xr.quadros, off: __xr.offsets }));
  conferir(x.modo === 'webxr' && x.cls.includes('cm-vr-xr'), 'entra pela sessão WebXR', JSON.stringify(x));
  conferir(Math.abs(x.alt - 1.6) < 0.01, 'sem "local-floor", a cabeça fica na altura dos olhos (1,6 m)', String(x.alt));
  await p4.screenshot({ path: 'vr-webxr.png' });
  await p4.evaluate(() => __xr.sessao.end());
  await p4.waitForTimeout(500);
  conferir(await p4.evaluate(() => !document.documentElement.classList.contains('cm-vr-ativo') && !window.__cmvr), 'fim da sessão WebXR devolve o laboratório padrão');
  await c4.close();
}

conferir(erros.length === 0, 'nenhum erro no console', erros.slice(0, 3).join(' | '));
writeFileSync('verificar-vr.json', JSON.stringify({ ok, falhas }, null, 1));
console.log(`OK ${ok.length} · FALHAS ${falhas.length}`);
for (const f of falhas) console.log('✗', f);
await browser.close();
