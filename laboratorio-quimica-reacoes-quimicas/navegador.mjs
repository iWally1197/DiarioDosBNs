/* Diário dos BNs — Reações Químicas 3D: testes no navegador (Chrome sem tela, GPU por software).
   Cobre os testes obrigatórios da especificação pela interface real: digitar, adicionar, editar e remover
   reagentes, escolher categoria e tipo, iniciar, modelos 3D (desenho, giro, zoom, seleção), balanceamento
   manual e automático, contagem de átomos e celular. Sobe o servidor do site numa porta livre.
   Uso: node laboratorio-quimica-reacoes-quimicas/navegador.mjs
   O Playwright não faz parte do site: instale só no ambiente de testes (npm i --no-save playwright).
   CHROME=/caminho/do/chrome usa um Chrome já instalado; CAPTURAS=pasta guarda as capturas. */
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
const CAP = process.env.CAPTURAS || mkdtempSync(path.join(tmpdir(), 'reacoes-'));
const porta = await new Promise((ok) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const srv = spawn(process.execPath, [path.join(RAIZ, 'server.mjs')], { env: { ...process.env, PORT: String(porta) }, stdio: 'ignore' });
for (let i = 0; i < 100; i++) { const ok = await new Promise((r) => { const c = net.connect(porta, '127.0.0.1'); c.once('connect', () => { c.end(); r(true); }); c.once('error', () => r(false)); }); if (ok) break; await new Promise((r) => setTimeout(r, 100)); }
const URL0 = `http://127.0.0.1:${porta}/laboratorio-quimica-reacoes-quimicas/`;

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
  p.on('console', (m) => { if (m.type() === 'error' && !/Content Security Policy|ERR_TUNNEL|esm\.sh|Failed to load resource/.test(m.text())) erros.push(`${q}: ${m.text()}`); });
  await p.goto(URL0 + (q ? '?' + q + '&' : '?') + 'tutorial=0', { waitUntil: 'load' });
  await p.waitForFunction(() => globalThis.__reacoesBNs);
  await p.waitForTimeout(300);
  return p;
}
const produtos = (p) => p.$$eval('#rq-produtos .rq-f', (l) => l.map((x) => x.textContent).sort().join(' + '));
const status = (p) => p.textContent('#rq-status');
/* o canvas tem desenho (variação de cor) e devolve uma assinatura simples da imagem */
const imagem = (p, sel) => p.$eval(sel, (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0, v = 0; const m = []; for (let i = 0; i < d.length; i += 4) { s += d[i] + d[i + 1] + d[i + 2]; } const media = s / (d.length / 4); for (let i = 0; i < d.length; i += 4 * 97) { const x = d[i] + d[i + 1] + d[i + 2]; v += (x - media) ** 2; m.push(x); } return { media, desvio: Math.sqrt(v / m.length), assinatura: m.join(',') }; });
async function reacao(p, reagentes, cat, tipo) {
  for (const f of reagentes) { await p.fill('#rq-formula', f); await p.click('#rq-add'); }
  await p.selectOption('#rq-categoria', cat);
  await p.selectOption('#rq-tipo', tipo);
  await p.click('#rq-iniciar');
  await p.waitForTimeout(200);
}

await caso('formação de água digitando, com equação sem balanceamento', async () => {
  const p = await abrir();
  await reacao(p, ['H2', 'O2'], 'A', 'sintese');
  certo((await produtos(p)) === 'H₂O', await produtos(p));
  certo((await p.textContent('#rq-eq-texto')).startsWith('H₂(g) + O₂(g) → H₂O'), 'equação');
  certo((await p.$$eval('.rq-coef', (l) => l.map((x) => x.value).join())) === '1,1,1', 'coeficientes iniciais 1');
  await p.screenshot({ path: path.join(CAP, '01-agua.png'), fullPage: true });
  await p.close();
});
for (const [nome, r, cat, tipo, esperado] of [
  ['formação de amônia (condicional)', ['N2', 'H2'], 'A', 'sintese', 'NH₃'],
  ['formação de dióxido de carbono', ['C', 'O2'], 'A', 'simples', 'CO₂'],
  ['neutralização ácido-base', ['HCl', 'NaOH'], 'D', 'neutralizacao', 'H₂O + NaCl'],
  ['decomposição química', ['CaCO3'], 'B', 'termica', 'CO₂ + CaO'],
  ['reação de simples troca', ['Zn', 'CuSO4'], 'C', 'metais', 'Cu + ZnSO₄'],
  ['reação de dupla troca', ['BaCl2', 'Na2SO4'], 'D', 'troca-ionica', 'BaSO₄ + NaCl'],
  ['combustão completa', ['CH4', 'O2'], 'F', 'completa', 'CO₂ + H₂O'],
  ['combustão incompleta', ['CH4', 'O2'], 'F', 'incompleta', 'CO + H₂O'],
  ['reação de precipitação', ['AgNO3', 'NaCl'], 'D', 'precipitacao', 'AgCl + NaNO₃']
]) await caso(nome, async () => {
  const p = await abrir();
  await reacao(p, r, cat, tipo);
  certo((await produtos(p)) === esperado, `${await produtos(p)} ≠ ${esperado}`);
  if (tipo === 'sintese' && r[0] === 'N2') certo(/depende de condições/.test(await status(p)) && /catalisador/.test(await status(p)), 'condições do Haber');
  if (tipo === 'incompleta') certo(/fuligem/i.test(await status(p)), 'variante com fuligem');
  await p.close();
});

await caso('diferentes geometrias moleculares (painel da molécula)', async () => {
  for (const [f, g] of [['H2O', 'angular'], ['CO2', 'linear'], ['CH4', 'tetraédrica'], ['NH3', 'piramidal trigonal']]) {
    const p = await abrir(`r=${f}`);
    await p.click('.rq-cartao .rq-link');
    const t = await p.textContent('#rq-info');
    certo(t.toLowerCase().includes(g), `${f}: ${t.slice(0, 120)}`);
    await p.close();
  }
});
await caso('composto com íons repetidos: geometria de cada íon aparece uma vez', async () => {
  const p = await abrir('r=Al2(SO4)3');
  await p.click('.rq-cartao .rq-link');
  const t = await p.textContent('#rq-info');
  certo((t.match(/SO₄²⁻\): tetraédrica/g) || []).length === 1, t.slice(0, 300));
  await p.close();
});
await caso('fórmula inválida e elemento inexistente não entram na lista', async () => {
  const p = await abrir();
  await p.fill('#rq-formula', 'Xx2');
  certo(/inexistente/.test(await p.textContent('#rq-previa')), 'mensagem');
  await p.click('#rq-add');
  certo((await p.$$('.rq-item')).length === 0, 'não adicionou');
  await p.fill('#rq-formula', 'co2');
  certo(/CO₂/.test(await p.textContent('#rq-previa')), 'sugestão');
  await p.click('#rq-previa button');
  await p.click('#rq-add');
  certo((await p.$$eval('.rq-item b', (l) => l.map((x) => x.textContent).join())) === 'CO₂', 'sugestão aceita');
  await p.close();
});
await caso('substância não reconhecida: aviso, sem 3D e sem produto inventado', async () => {
  const p = await abrir();
  await reacao(p, ['C8H18', 'Cl2'], 'A', 'sintese');
  certo(/fora da base/.test(await p.textContent('#rq-lista')), 'aviso na lista');
  certo((await p.$$('.rq-cartao .rq-sem-3d')).length === 1, 'sem 3D');
  certo(/Não é possível determinar/.test(await status(p)), 'indeterminada');
  certo((await p.$$('#rq-produtos .rq-cartao')).length === 0, 'sem produtos');
  await p.close();
});
await caso('reação com condições específicas e reação que não ocorre', async () => {
  const p = await abrir('r=Cu,HCl&tipo=hidrogenio');
  certo(/não acontece/.test(await status(p)) && /reativ/.test(await status(p)), await status(p));
  await p.close();
});
await caso('vários reagentes, edição e remoção', async () => {
  const p = await abrir();
  for (const f of ['H2', 'Cl2', 'NaCl']) { await p.fill('#rq-formula', f); await p.press('#rq-formula', 'Enter'); }
  certo((await p.$$('.rq-item')).length === 3, 'três itens');
  certo((await p.$$('#rq-reagentes .rq-cartao')).length === 3, 'três modelos');
  await p.click('[aria-label="Remover NaCl"]');
  await p.click('[aria-label="Editar Cl₂"]');
  await p.fill('#rq-formula', 'O2');
  await p.click('#rq-add');
  certo((await p.$$eval('.rq-item b', (l) => l.map((x) => x.textContent).join())) === 'H₂,O₂', await p.$$eval('.rq-item b', (l) => l.map((x) => x.textContent).join()));
  await p.close();
});
await caso('balanceamento manual incorreto (dicas sem a resposta) e correto', async () => {
  const p = await abrir('exemplo=agua');
  await p.click('#rq-verificar');
  const d = await p.textContent('#rq-feedback');
  certo(/oxigênio ainda está diferente/.test(d) && /hidrogênio já está balanceado/.test(d), d);
  certo(!/2 H₂/.test(d), 'não revela a resposta');
  const cs = await p.$$('.rq-coef');
  await cs[0].fill('2'); await cs[2].fill('2');
  certo(/✓ balanceado.*✓ balanceado/s.test(await p.textContent('#rq-atomos')), 'tabela atualizada ao digitar');
  await p.click('#rq-verificar');
  certo(/Parabéns/.test(await p.textContent('#rq-feedback')), 'parabéns');
  await cs[0].fill('0');
  await p.click('#rq-verificar');
  certo(/inteiros maiores que zero/.test(await p.textContent('#rq-feedback')), 'coeficiente 0');
  await p.close();
});
await caso('balanceamento automático só quando pedido; coeficientes mudam a quantidade de moléculas, não a estrutura', async () => {
  const p = await abrir('r=C3H8,O2&tipo=completa');
  certo((await p.$$eval('.rq-coef', (l) => l.map((x) => x.value).join())) === '1,1,1,1', 'não balanceia sozinho');
  const antes = await p.evaluate(() => globalThis.__reacoesBNs.S.vistas.map((v) => v.modelo.atomos.length).join());
  await p.click('#rq-balancear');
  await p.waitForTimeout(300);
  certo((await p.$$eval('.rq-coef', (l) => l.map((x) => x.value).join())) === '1,5,3,4', await p.$$eval('.rq-coef', (l) => l.map((x) => x.value).join()));
  certo((await p.textContent('#rq-eq-texto')).startsWith('C₃H₈(g) + 5 O₂(g) → 3 CO₂(g) + 4 H₂O(g)'), await p.textContent('#rq-eq-texto'));
  certo(/Antes do balanceamento/.test(await p.textContent('#rq-feedback')) && /Como o balanceamento foi feito/.test(await p.textContent('#rq-feedback')), 'passos e antes/depois');
  const copias = await p.evaluate(() => globalThis.__reacoesBNs.S.vistas.map((v) => v.copias).join());
  certo(copias === '1,5,3,4', copias);
  certo((await p.$$eval('.rq-copias', (l) => l.map((x) => x.textContent).join())) === ',×5,×3,×4', 'selos ×n');
  const depois = await p.evaluate(() => globalThis.__reacoesBNs.S.vistas.map((v) => v.modelo.atomos.length).join());
  certo(antes === depois, 'estrutura igual');
  await p.click('#rq-aba-exp');
  certo(/Lavoisier/.test(await p.textContent('#rq-explicacao')), 'explicação');
  await p.screenshot({ path: path.join(CAP, '02-propano-balanceado.png'), fullPage: true });
  await p.close();
});
await caso('modelos 3D desenhados; girar e aproximar mudam a imagem; clique escolhe átomo', async () => {
  const p = await abrir('r=CH4');
  const cv = '#rq-reagentes canvas.rq-3d';
  await p.waitForTimeout(400);
  const a = await imagem(p, cv);
  certo(a.desvio > 8, `canvas sem desenho (desvio ${a.desvio.toFixed(1)})`);
  const box = await (await p.$(cv)).boundingBox();
  await p.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await p.mouse.down(); await p.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.45, { steps: 8 }); await p.mouse.up();
  await p.waitForTimeout(600);
  const b = await imagem(p, cv);
  certo(a.assinatura !== b.assinatura, 'giro não mudou a imagem');
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.wheel(0, -400);
  await p.waitForTimeout(600);
  const c = await imagem(p, cv);
  certo(b.assinatura !== c.assinatura, 'zoom não mudou a imagem');
  // clica no centro do carbono (projeta a posição pelo próprio motor)
  const pt = await p.evaluate(() => { const B = globalThis.__reacoesBNs, v = B.S.vistas[0]; const r = v.cv.getBoundingClientRect(); const cam = B.vistas.camera(v, r.width, r.height); const s = cam.project([0, 0, 0]); return [r.left + (s.x + 1) / 2 * r.width, r.top + (1 - s.y) / 2 * r.height]; });
  await p.mouse.click(pt[0], pt[1]);
  await p.waitForTimeout(200);
  const info = await p.textContent('#rq-info');
  certo(/Carbono \(C\)/.test(info) && /Número atômico/.test(info) && /Elétrons no átomo neutro/.test(info), info.slice(0, 160));
  await p.keyboard.press('ArrowLeft');
  await p.close();
});
await caso('ligação selecionável (C–H do metano) e informações da ligação', async () => {
  const p = await abrir('r=CH4');
  // a ligação mais “de lado” na tela (um átomo na frente de outro esconde a ligação, como deve ser)
  const pt = await p.evaluate(() => {
    const B = globalThis.__reacoesBNs, v = B.S.vistas[0], m = v.modelo, r = v.cv.getBoundingClientRect(), cam = B.vistas.camera(v, r.width, r.height);
    const tela = (q) => { const s = cam.project(q); return [r.left + (s.x + 1) / 2 * r.width, r.top + (1 - s.y) / 2 * r.height]; };
    let melhor = null, L = 0;
    for (const l of m.ligacoes) { const a = tela(m.atomos[l.a].p), b = tela(m.atomos[l.b].p), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > L) { L = d; melhor = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } }
    return melhor;
  });
  await p.mouse.click(pt[0], pt[1]);
  await p.waitForTimeout(200);
  const info = await p.textContent('#rq-info');
  certo(/Ligação C–H/.test(info) && /Ordem de ligação/.test(info) && /Å/.test(info), info.slice(0, 160));
  await p.close();
});
await caso('celular (390 × 844): sem rolagem lateral e modelos visíveis', async () => {
  const p = await abrir('exemplo=neutralizacao', { width: 390, height: 844 });
  const largura = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  certo(largura[0] <= largura[1] + 1, `rolagem lateral ${largura}`);
  const vis = await imagem(p, '#rq-produtos canvas.rq-3d');
  certo(vis.desvio > 8, 'modelo no celular');
  await p.screenshot({ path: path.join(CAP, '03-celular.png'), fullPage: true });
  await p.close();
});

await browser.close();
srv.kill();
if (erros.length) { falhas++; console.log('FALHA erros no console:\n  ' + [...new Set(erros)].join('\n  ')); }
console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${CAP}`);
process.exitCode = falhas ? 1 : 0;
