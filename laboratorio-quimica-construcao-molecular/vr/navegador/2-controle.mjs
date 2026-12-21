// Laboratório VR de Química — navegador 2/5: BNS VR Controller (Gamepad API, teclado, toque), calibração, andar e teleporte.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const BASE = `http://127.0.0.1:${process.env.PORTA || 4173}/laboratorio-quimica-construcao-molecular/`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const falhas = [], ok = [], erros = [];
const conferir = (c, nome, extra = '') => { (c ? ok : falhas).push(nome + (extra ? ` (${extra})` : '')); };
const ouvir = (page) => {
  page.on('pageerror', (e) => erros.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/esm\.sh|supabase|Failed to load resource|net::/i.test(m.text())) erros.push(m.text()); });
};
const PAD = () => {
  // controle "VR BOX" no modo jogo: 17 botões e 4 eixos, controlado pelo teste em window.__pad
  window.__pad = { b: new Set(), e: [0, 0, 0, 0] };
  const pad = () => ({ id: 'VR BOX Bluetooth (Vendor: 1949 Product: 0402)', index: 0, connected: true, mapping: '', timestamp: performance.now(),
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: window.__pad.b.has(i), touched: false, value: window.__pad.b.has(i) ? 1 : 0 })), axes: [...window.__pad.e] });
  Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [pad(), null, null, null], configurable: true });
};
const apertar = async (page, b, ms = 120) => { await page.evaluate((b) => window.__pad.b.add(b), b); await page.waitForTimeout(ms); await page.evaluate((b) => window.__pad.b.delete(b), b); await page.waitForTimeout(80); };

const ctx = await browser.newContext({ viewport: { width: 1100, height: 560 } });
await ctx.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
await ctx.addInitScript(PAD);
const page = await ctx.newPage(); ouvir(page);
await page.goto(BASE + '?modalidade=vr&exemplo=h2o');
await page.waitForSelector('.cmvr-prep');
await page.waitForTimeout(1200);
conferir(await page.locator('[data-item="controle"].is-ok').count() === 1, 'preparação detecta o controle');
conferir(/padrão/i.test(await page.textContent('[data-resumo]')), 'resumo: mapa padrão em uso');

/* calibração: botão 7 para A, tecla X para B, pula o resto */
await page.click('[data-acao="calibrar"]');
await page.waitForSelector('.cmvr-calib');
conferir(/Pressione o botão que você quer usar para/.test(await page.textContent('.cmvr-calib h2')), 'calibração pede o botão de A');
await page.evaluate(() => window.__pad.b.add(7));
await page.waitForSelector('.cmvr-calib-estado.is-ok');
conferir(/botão 7/.test(await page.textContent('.cmvr-calib-estado')), 'reconhece o botão 7');
await page.screenshot({ path: 'vr2-calibracao.png' });
await page.evaluate(() => window.__pad.b.delete(7));
await page.waitForFunction(() => /passo 2 de/.test(document.querySelector('.cmvr-calib .cmvr-sobre')?.textContent || ''));
await page.keyboard.press('x');
await page.waitForSelector('.cmvr-calib-estado.is-ok');
conferir(/tecla X/.test(await page.textContent('.cmvr-calib-estado')), 'tecla de controle no modo teclado também é reconhecida');
await page.waitForFunction(() => /passo 3 de/.test(document.querySelector('.cmvr-calib .cmvr-sobre')?.textContent || ''));
for (let i = 0; i < 9; i++) await page.click('.cmvr-calib [data-c="pular"]');
await page.waitForSelector('.cmvr-calib-tab');
const resumo = await page.textContent('.cmvr-calib-tab');
conferir(/botão 7/.test(resumo) && /tecla X/.test(resumo), 'resumo mostra o que foi calibrado');
conferir(/Sem joystick/.test(await page.textContent('.cmvr-calib')), 'sem joystick, indica o teleporte');
await page.click('.cmvr-calib [data-c="salvar"]');
const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('diario-bns-vr-controle') || '{}'));
const mapa = Object.values(salvo)[0] || {};
conferir(mapa.A?.includes('gp:b7') && !mapa.A?.includes('gp:b0') && mapa.B?.includes('tk:KeyX'), 'calibração salva para este controle', JSON.stringify({ A: mapa.A, B: mapa.B }));
conferir(/própria/.test(await page.textContent('[data-resumo]')), 'resumo: calibração própria em uso');

/* entrar e andar */
await page.click('[data-acao="entrar"]');
await page.waitForFunction(() => window.__cmvr?.fonte, null, { timeout: 8000 });
await page.waitForTimeout(500);
conferir(await page.evaluate(() => __cmvr.ultimoAviso?.startsWith('Bem-vindo')), 'aviso de boas-vindas dentro do óculos');
const p0 = await page.evaluate(() => __cmvr.sessao.corpo.pos.slice());
await page.evaluate(() => { window.__pad.e = [0, 1, 0, 0]; }); // joystick para trás
await page.waitForTimeout(900);
const mov = await page.evaluate(() => __cmvr.movendo);
await page.screenshot({ path: 'vr2-andando.png' });
await page.evaluate(() => { window.__pad.e = [0, 0, 0, 0]; });
await page.waitForTimeout(600);
const p1 = await page.evaluate(() => __cmvr.sessao.corpo.pos.slice());
conferir(p1[2] - p0[2] > 0.3, 'joystick para trás afasta da mesa', `${p0[2].toFixed(2)} → ${p1[2].toFixed(2)}`);
conferir(mov > 0.3, 'vinheta acende enquanto anda', mov.toFixed(2));
conferir(await page.evaluate(() => __cmvr.movendo) === 0, 'para quando solta o joystick');
await page.evaluate(() => { window.__pad.e = [0, -1, 0, 0]; }); // para a frente, em direção às moléculas
await page.waitForTimeout(1200);
await page.evaluate(() => { window.__pad.e = [0, 0, 0, 0]; });
await page.waitForTimeout(400);
const p2 = await page.evaluate(() => __cmvr.sessao.corpo.pos.slice());
conferir(p2[2] < p1[2] - 0.5, 'joystick para a frente aproxima das moléculas (anda sobre a grade)', `${p1[2].toFixed(2)} → ${p2[2].toFixed(2)}`);
await page.evaluate(() => { window.__pad.e = [1, 0, 0, 0]; }); // passo lateral
await page.waitForTimeout(600);
await page.evaluate(() => { window.__pad.e = [0, 0, 0, 0]; });
await page.waitForTimeout(400);
conferir(await page.evaluate(() => __cmvr.sessao.corpo.pos[0]) > 0.2, 'joystick para a direita: passo lateral');

/* @ troca o modo de andar */
await apertar(page, 8);
conferir(await page.evaluate(() => __cmvr.loc.modo) === 'teleporte' && /teleporte/i.test(await page.evaluate(() => __cmvr.ultimoAviso)), '@ troca para teleporte e avisa');
await page.waitForTimeout(400);
await page.screenshot({ path: 'vr2-aviso.png' });

/* teleporte: olhar para um ponto da grade e pressionar A (agora botão 7) */
await page.evaluate(() => {
  const vr = __cmvr, cab = vr.cab.pos, alvo = [cab[0] + 1.2, 0, cab[2] - 1.5];
  const d = [alvo[0] - cab[0], alvo[1] - cab[1], alvo[2] - cab[2]], L = Math.hypot(...d);
  const yaw = Math.atan2(-d[0], -d[2]) - vr.sessao.corpo.rumo, pitch = Math.asin(d[1] / L), a = vr.cabeca.arraste;
  vr.cabeca.girarPor(-yaw - a.yaw, -pitch - a.pitch);
  window.__alvoTel = alvo;
});
await page.waitForTimeout(400);
conferir(await page.evaluate(() => !!__cmvr.tel), 'mira na grade marca o destino');
await page.screenshot({ path: 'vr2-mira-anel.png' });
await apertar(page, 7);
await page.waitForTimeout(500);
const tp = await page.evaluate(() => ({ pos: __cmvr.sessao.corpo.pos, alvo: window.__alvoTel }));
conferir(Math.hypot(tp.pos[0] - tp.alvo[0], tp.pos[2] - tp.alvo[2]) < 0.05, 'A teleporta para o ponto da grade', JSON.stringify(tp.pos.map((x) => +x.toFixed(2))));
await page.screenshot({ path: 'vr2-teleporte.png' });

/* @ até "parado": nada se move */
await apertar(page, 8); await apertar(page, 8);
conferir(await page.evaluate(() => __cmvr.loc.modo) === 'continuo', '@ volta ao modo contínuo depois de parado');
await apertar(page, 8); await apertar(page, 8);
const pp = await page.evaluate(() => __cmvr.sessao.corpo.pos.slice());
await page.evaluate(() => { window.__pad.e = [0, 1, 0, 0]; }); await page.waitForTimeout(500); await page.evaluate(() => { window.__pad.e = [0, 0, 0, 0]; });
conferir(await page.evaluate((pp) => Math.hypot(...__cmvr.sessao.corpo.pos.map((x, i) => x - pp[i])) < 1e-9, pp), 'modo parado: o joystick não move');

/* L1 troca a ferramenta do laboratório (a mesma do modo padrão) */
const f0 = await page.evaluate(() => __cm.S.arrasto);
await apertar(page, 4);
const f1 = await page.evaluate(() => ({ a: __cm.S.arrasto, aviso: __cmvr.ultimoAviso, bt: document.querySelector(`[data-arrasto="${__cm.S.arrasto}"]`)?.getAttribute('aria-pressed') }));
conferir(f1.a !== f0 && /Ajustar|Girar|Mover|Arrastar/.test(f1.aviso), 'L1 troca a ferramenta de manipulação', `${f0} → ${f1.a} · ${f1.aviso}`);

/* teclas do VR não chegam aos atalhos do laboratório: Backspace (B) não apaga átomos */
await page.evaluate(() => { __cm.selecionar([...__cm.b.atomos.keys()]); __cm.api.cv.focus?.(); });
const n0 = await page.evaluate(() => __cm.b.atomos.size);
await page.keyboard.press('Backspace'); await page.keyboard.press('Delete');
await page.waitForTimeout(200);
conferir(await page.evaluate(() => __cm.b.atomos.size) === n0, 'Backspace/Delete no VR não apagam átomos', String(n0));
await page.keyboard.press('c');
await page.waitForTimeout(150);
conferir(/Elementos/.test(await page.evaluate(() => __cmvr.ultimoAviso)), 'C (tecla) responde dentro do VR');
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
conferir(await page.evaluate(() => !document.documentElement.classList.contains('cm-vr-ativo') && __cm.b.atomos.size === 3), 'Esc sai com a bancada intacta');
await ctx.close();

/* toque na tela vale A quando a cabeça é pelos sensores (botão do VR Box) */
{
  const c2 = await browser.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true });
  await c2.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
  await c2.addInitScript(() => {
    Object.defineProperty(ScreenOrientation.prototype, 'angle', { get: () => 90 });
    setInterval(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 0, gamma: -60 })), 16);
  });
  const p2 = await c2.newPage(); ouvir(p2);
  await p2.goto(BASE + '?modalidade=vr');
  await p2.waitForSelector('.cmvr-prep');
  await p2.click('[data-acao="entrar"]');
  await p2.waitForFunction(() => window.__cmvr?.fonte === 'orientacao', null, { timeout: 8000 });
  await p2.waitForTimeout(400);
  await p2.touchscreen.tap(450, 300);
  await p2.waitForTimeout(200);
  conferir(await p2.evaluate(() => __cmvr.ultimaAcao) === 'A', 'toque na tela (botão do VR Box) vale como A');
  await p2.screenshot({ path: 'vr2-toque.png' });
  await c2.close();
}

conferir(erros.length === 0, 'nenhum erro no console', erros.slice(0, 3).join(' | '));
writeFileSync('verificar-vr2.json', JSON.stringify({ ok, falhas }, null, 1));
console.log(`OK ${ok.length} · FALHAS ${falhas.length}`);
for (const f of falhas) console.log('✗', f);
await browser.close();
