/* Diário dos BNs — Laboratório de Pilhas: testes no navegador (Chrome sem tela, GPU por software).
   Cobre a etapa 1 pela interface real: Daniell, troca de metais, soluções, ponte, temperatura, voltímetro,
   clique em cada peça da cena, painéis recolhíveis, vistas e celular. Sobe o servidor do site numa porta livre.
   Uso: node laboratorio-quimica-pilhas/navegador.mjs
   O Playwright não faz parte do site: instale só no ambiente de testes (npm i --no-save playwright).
   PLAYWRIGHT=/caminho/do/playwright usa uma instalação fora do repositório; CHROME=/caminho/do/chrome usa um
   Chrome já instalado; CAPTURAS=pasta guarda as capturas. */
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pw;
try { pw = await import(process.env.PLAYWRIGHT || 'playwright'); } catch {
  console.error('Estes testes usam o Playwright, que não faz parte do site. Instale só no ambiente de testes: npm i --no-save playwright');
  process.exit(2);
}
const { chromium } = pw.default || pw;
const CAP = process.env.CAPTURAS || mkdtempSync(path.join(tmpdir(), 'pilhas-'));
const porta = await new Promise((ok) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const srv = spawn(process.execPath, [path.join(RAIZ, 'server.mjs')], { env: { ...process.env, PORT: String(porta) }, stdio: 'ignore' });
for (let i = 0; i < 100; i++) { const ok = await new Promise((r) => { const c = net.connect(porta, '127.0.0.1'); c.once('connect', () => { c.end(); r(true); }); c.once('error', () => r(false)); }); if (ok) break; await new Promise((r) => setTimeout(r, 100)); }
const URL0 = `http://127.0.0.1:${porta}/laboratorio-quimica-pilhas/`;

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let ok = 0, falhas = 0;
const erros = [];
async function caso(nome, fn) {
  try { await fn(); ok++; console.log('ok  ', nome); }
  catch (e) { falhas++; console.log('FALHA', nome, '—', e.message.split('\n')[0]); }
}
const certo = (c, msg) => { if (!c) throw new Error(msg); };
async function abrir(q = '', vp = { width: 1440, height: 1000 }) {
  const p = await browser.newPage({ viewport: vp });
  p.on('pageerror', (e) => erros.push(`${q}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/Content Security Policy|ERR_TUNNEL|esm\.sh|Failed to load resource|fonts\.g/.test(m.text())) erros.push(`${q}: ${m.text()}`); });
  await p.goto(URL0 + (q ? '?' + q + '&' : '?') + 'tutorial=0', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__pilhas && window.__pilhas.bancada.model);
  await p.waitForTimeout(400);
  return p;
}
const leitura = (p) => p.$eval('#pl-leitura-v', (e) => e.textContent);
const ficha = (p) => p.$eval('#pl-ficha', (e) => e.textContent);
/* clica no ponto da tela em que está um ponto 3D da montagem */
async function clicar3d(p, ponto) {
  await p.$eval('#pl-palco', (e) => e.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(60);
  const xy = await p.evaluate((pt) => { const s = window.__pilhas.bancada.toScreen(pt); return [s.x, s.y]; }, ponto);
  await p.mouse.click(xy[0], xy[1]);
  await p.waitForTimeout(150);
}

await caso('abre com a pilha de Daniell: +1,104 V, Zn ânodo, Cu cátodo', async () => {
  const p = await abrir();
  certo((await leitura(p)) === '+1,104 V', await leitura(p));
  const t = await ficha(p);
  certo(/Ânodo \(−\)eletrodo 1: zinco/.test(t) && /Cátodo \(\+\)eletrodo 2: cobre/.test(t), t.slice(0, 200));
  const st = await p.evaluate(() => window.__pilhas.bancada.probe());
  certo(st.lit > 0.05, `cena quase vazia (${st.lit})`);
  await p.screenshot({ path: path.join(CAP, '1-daniell-1440.png') });
  await p.close();
});

await caso('a bancada ocupa a maior parte da área visual', async () => {
  const p = await abrir();
  const a = await p.evaluate(() => { const c = document.getElementById('pl-palco').getBoundingClientRect(), e = document.getElementById('pl-esq').getBoundingClientRect(), d = document.getElementById('pl-dir').getBoundingClientRect(); return { c: c.width * c.height, e: e.width * Math.min(e.height, innerHeight), d: d.width * Math.min(d.height, innerHeight), cw: c.width }; });
  certo(a.cw > 640 && a.c > a.e && a.c > a.d, JSON.stringify(a));
  await p.close();
});

await caso('clicar em cada peça da cena abre a ficha certa', async () => {
  const p = await abrir();
  const L = await p.evaluate(() => window.__pilhas.bancada.model.layout());
  const alvos = [
    ['eletrodo1', [L.ex[1], 12, 0], /Zinco \(Zn\)/],
    ['eletrodo2', [L.ex[2], 12, 0], /Cobre \(Cu\)/],
    ['solucao1', [L.cx[1] - 2.6, 3, 3.6], /ZnSO₄\(aq\)/],
    ['solucao2', [L.cx[2] + 2.6, 3, 3.6], /CuSO₄\(aq\)/],
    ['ponte', [0, 16.5, 0], /Ponte salina/],
    ['voltimetro', [0, 7.6, -7.4], /Voltímetro digital/],
    ['fio1', L.fio[1][20], /Fios condutores/],
    ['carga', [23, 2.4, -0.9], /Carga e interruptor/]
  ];
  for (const [parte, pt, re] of alvos) {
    await p.evaluate(() => window.__pilhas.bancada.resetView());
    await p.waitForTimeout(80);
    await clicar3d(p, pt);
    const sel = await p.evaluate(() => window.__pilhas.estado.peca);
    certo(sel === parte, `esperado ${parte}, veio ${sel}`);
    certo(re.test(await ficha(p)), `${parte}: ficha sem ${re}`);
  }
  certo(await p.$eval('#pl-fluxo', (e) => e.checked), 'clicar no fio deveria ligar o sentido dos elétrons');
  await p.screenshot({ path: path.join(CAP, '2-fio-fluxo.png') });
  await p.close();
});

await caso('trocar metais atualiza chapa, polos, semirreações e leitura (Mg/Ag)', async () => {
  const p = await abrir();
  await p.click('#pl-metal1 [data-valor="Mg"]');
  await p.click('#pl-metal2 [data-valor="Ag"]');
  certo((await leitura(p)) === '+3,172 V', await leitura(p));
  certo(await p.$eval('#pl-anion2', (s) => s.value === 'nitrato' && s.disabled), 'Ag deveria ficar só com nitrato');
  await p.click('[data-peca="resumo"]');
  const t = await ficha(p);
  certo(t.includes('Mg(s) + 2 Ag⁺(aq) → Mg²⁺(aq) + 2 Ag(s)'), 'reação global');
  certo(/magnésio/i.test(t) && /Limitação real/.test(t), 'aviso de limitação do magnésio');
  const labels = await p.$$eval('#pl-labels .ma-label', (l) => l.map((x) => x.textContent).join(' | '));
  certo(/Mg — Magnésio/.test(labels) && /Ag — Prata/.test(labels) && /ânodo/.test(labels), labels);
  await p.screenshot({ path: path.join(CAP, '3-mg-ag.png') });
  await p.close();
});

await caso('Ag no eletrodo 1 lê negativo; inverter cabos deixa positivo', async () => {
  const p = await abrir('e1=Ag&e2=Cu');
  certo((await leitura(p)) === '−0,458 V', await leitura(p));
  await p.click('#pl-inverter');
  certo((await leitura(p)) === '+0,458 V', await leitura(p));
  certo(/cabos invertidos/.test(await ficha(p)), 'ficha do voltímetro deveria explicar a inversão');
  await p.close();
});

await caso('ponte KCl com prata: aviso de incompatibilidade com AgCl', async () => {
  const p = await abrir('e1=Zn&e2=Ag');
  await p.click('#pl-ponte [data-valor="KCl"]');
  const av = await p.$eval('#pl-aviso', (e) => (e.hidden ? '' : e.textContent));
  certo(/AgCl/.test(av), `aviso: ${av}`);
  certo(/AgCl/.test(await ficha(p)) && /incompat/i.test(await ficha(p)), 'ficha da ponte');
  certo(await p.$eval('#pl-leitura', (e) => e.classList.contains('is-duvida')), 'leitura marcada como não confiável');
  await p.screenshot({ path: path.join(CAP, '4-kcl-ag.png') });
  await p.close();
});

await caso('mesmos metais: 0 V; concentrações diferentes viram pilha de concentração', async () => {
  const p = await abrir('e1=Cu&e2=Cu');
  certo((await leitura(p)) === '0,000 V', await leitura(p));
  await p.$eval('#pl-c1', (e) => { e.value = '-2'; e.dispatchEvent(new Event('input')); });
  certo((await leitura(p)) === '+0,059 V', await leitura(p));
  await p.click('[data-peca="resumo"]');
  certo(/Pilha de concentração/.test(await ficha(p)), 'aviso de pilha de concentração');
  await p.close();
});

await caso('Nernst: diluir o Cu²⁺ e aquecer mudam a leitura como previsto', async () => {
  const p = await abrir();
  await p.$eval('#pl-c2', (e) => { e.value = '-2'; e.dispatchEvent(new Event('input')); });
  certo((await leitura(p)) === '+1,045 V', await leitura(p));
  await p.$eval('#pl-T', (e) => { e.value = '80'; e.dispatchEvent(new Event('input')); });
  certo((await leitura(p)) === '+1,034 V', await leitura(p));
  await p.click('[data-graf="T"]');
  certo(/temperatura/.test(await p.$eval('#pl-graf-nota', (e) => e.textContent)), 'nota do gráfico');
  await p.click('#pl-padrao');
  certo((await leitura(p)) === '+1,104 V', 'condições-padrão');
  await p.close();
});

await caso('painéis recolhem e reabrem; a bancada cresce', async () => {
  const p = await abrir();
  const w0 = await p.$eval('#pl-palco', (e) => e.clientWidth);
  await p.click('[data-recolher="esq"]'); await p.click('[data-recolher="dir"]');
  const w1 = await p.$eval('#pl-palco', (e) => e.clientWidth);
  certo(w1 > w0 + 400, `${w0} → ${w1}`);
  await p.screenshot({ path: path.join(CAP, '5-paineis-recolhidos.png') });
  await p.click('[data-reabrir="dir"]');
  certo(await p.$eval('#pl-dir', (e) => getComputedStyle(e).display !== 'none'), 'painel direito reaberto');
  await p.close();
});

await caso('vistas frente, topo e perspectiva', async () => {
  const p = await abrir();
  for (const v of ['frente', 'topo', 'perspectiva']) {
    await p.click(`[data-vista="${v}"]`); await p.waitForTimeout(120);
    const st = await p.evaluate(() => window.__pilhas.bancada.probe());
    certo(st.lit > 0.04, `${v}: cena vazia`);
    await p.screenshot({ path: path.join(CAP, `6-vista-${v}.png`) });
  }
  await p.close();
});

await caso('celular 390 px: sem rolagem lateral e com a bancada no alto', async () => {
  const p = await abrir('', { width: 390, height: 844 });
  const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, palco: document.getElementById('pl-palco').getBoundingClientRect(), esq: document.getElementById('pl-esq').getBoundingClientRect() }));
  certo(r.sw <= r.w, `rolagem lateral: ${r.sw} > ${r.w}`);
  certo(r.palco.top < r.esq.top && r.palco.height > 380, JSON.stringify(r.palco));
  await p.screenshot({ path: path.join(CAP, '7-celular.png'), fullPage: true });
  await p.close();
});


/* ---------- etapa 2: simulação no tempo e microscópico ---------- */
const est = (p) => p.evaluate(() => { const s = window.__pilhas.estadoSim(); return { t: s.t, c1: s.c1, c2: s.c2, n1: s.n1, n2: s.n2, I: s.I, U: s.U, E: s.E, leitura: s.leitura, carga: s.carga, fim: s.fim?.motivo || null }; });

await caso('fechar o interruptor: corrente aparece e a leitura cai para U = E − I·r', async () => {
  const p = await abrir();
  await p.click('#pl-ligado');
  const s = await est(p);
  certo(Math.abs(s.I - 1.1037 / (100 + 590.89)) < 2e-6, `I = ${s.I}`);
  certo((await leitura(p)) === '+0,160 V', await leitura(p));
  certo(/Carga e interruptor/.test(await ficha(p)) && /U = E − I·r/.test(await ficha(p)), 'ficha da carga');
  await p.close();
});

await caso('rodar a simulação: reagentes se consomem, tensão cai e vale a lei de Faraday', async () => {
  const p = await abrir('c1=0.1&c2=0.1');
  await p.click('#pl-ligado');
  await p.selectOption('#pl-vel', '86400');
  const a = await est(p);
  await p.click('#pl-iniciar');
  await p.waitForTimeout(2500);
  await p.click('#pl-pausar');
  const b = await est(p);
  certo(b.t > 86400, `tempo simulado ${b.t}`);
  certo(b.c2 < a.c2 && b.c1 > a.c1, `c1 ${a.c1}→${b.c1}, c2 ${a.c2}→${b.c2}`);
  certo(b.E < a.E, 'E deveria cair');
  const dn = b.n2 - a.n2, faraday = b.carga / (2 * 96485.33212);
  certo(Math.abs(dn - faraday) < faraday * 0.005, `Δn(Cu) ${dn} × Q/2F ${faraday}`);
  const t1 = (await est(p)).t; await p.waitForTimeout(400);
  certo((await est(p)).t === t1, 'pausado o tempo não anda');
  await p.click('[data-graf="Et"]');
  const n = await p.evaluate(() => window.__pilhas.simulacao().historico.length);
  certo(n >= 3, `amostras: ${n}`);
  await p.screenshot({ path: path.join(CAP, '8-simulacao.png') });
  await p.close();
});

await caso('pilha descarrega até o fim com Cu²⁺ diluído', async () => {
  const p = await abrir('c1=1&c2=0.01');
  await p.click('#pl-ligado');
  await p.selectOption('#pl-vel', '2592000');
  await p.click('#pl-iniciar');
  await p.waitForFunction(() => window.__pilhas.estadoSim().fim, null, { timeout: 60000 });
  const s = await est(p);
  certo(s.fim === 'cation-catodo' && s.c2 >= 0 && s.c2 < 1e-6, JSON.stringify(s));
  certo(await p.$eval('#pl-fim', (e) => !e.hidden && /descarregada/.test(e.textContent)), 'aviso de fim');
  await p.close();
});

await caso('mudar a montagem com a simulação rodando volta a t = 0', async () => {
  const p = await abrir();
  await p.click('#pl-ligado'); await p.click('#pl-iniciar'); await p.waitForTimeout(800);
  await p.click('#pl-metal2 [data-valor="Ag"]');
  const s = await est(p);
  certo(s.t === 0 && Math.abs(s.c2 - 1) < 1e-12, JSON.stringify(s));
  await p.close();
});

await caso('visão microscópica: desenha, reage à simulação e mantém a estequiometria dos elétrons (Al/Cu)', async () => {
  const p = await abrir('e1=Al&e2=Cu&c1=1&c2=1');
  await p.click('[data-modo="micro"]');
  await p.waitForTimeout(300);
  certo((await p.evaluate(() => window.__pilhas.bancada.probe())).lit > 0.03, 'micro vazio');
  await p.click('#pl-ligado'); await p.click('#pl-iniciar');
  await p.waitForTimeout(7000);
  await p.click('#pl-pausar');
  const m = await p.evaluate(() => window.__pilhas.bancada.model.stats());
  certo(m.emitidos > 0, `nenhum elétron emitido ${JSON.stringify(m)}`);
  certo(m.emitidos % 3 === 0 && m.consumidos % 2 === 0, `Al cede 3 e⁻, Cu²⁺ recebe 2: ${JSON.stringify(m)}`);
  certo(m.emitidos - m.consumidos === m.eletronsNoFio + m.poolC, `balanço de elétrons ${JSON.stringify(m)}`);
  // número de esferas segue a quantidade simulada
  const s = await est(p);
  // reduções que ainda esperam os elétrons chegarem pelo fio contam como pendentes
  certo(Math.abs(m.ions2 - m.pendentesC - s.c2 * 0.4 / m.u) <= 1.01, `esferas Cu²⁺ ${m.ions2} (pendentes ${m.pendentesC}) × ${s.c2 * 0.4 / m.u}`);
  await p.$eval('#pl-palco', (e) => e.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(CAP, '9-micro.png') });
  // clique num processo
  await clicar3d(p, [-14.8, 0, 0]);
  certo(/Oxidação no ânodo \(Al\)/.test(await ficha(p)), 'ficha da oxidação');
  await clicar3d(p, [0, 12.9, 0]);
  certo(/6 elétrons/.test(await ficha(p)), 'ficha dos elétrons com a estequiometria');
  await p.close();
});

await caso('sem erros de JavaScript', async () => { certo(!erros.length, erros.slice(0, 3).join(' / ')); });

console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${CAP}`);
await browser.close();
srv.kill();
process.exit(falhas ? 1 : 0);
