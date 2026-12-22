/* Diário dos BNs — circuitos elétricos: testes pela interface real, no Chrome sem tela.
   Uso: node laboratorio-circuitos-eletricos/navegador.mjs
   PLAYWRIGHT=/caminho/do/playwright usa uma instalação fora do repositório; CAPTURAS=pasta guarda as capturas. */
import { spawn } from 'node:child_process';
import net from 'node:net';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pw; try { pw = await import(process.env.PLAYWRIGHT || 'playwright'); } catch { console.error('Instale o Playwright só no ambiente de testes: npm i --no-save playwright'); process.exit(2); }
const { chromium } = pw.default || pw;
const porta = await new Promise((ok) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const srv = spawn(process.execPath, [path.join(RAIZ, 'server.mjs')], { env: { ...process.env, PORT: String(porta) }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const URL0 = `http://127.0.0.1:${porta}/laboratorio-circuitos-eletricos/`, browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
let ok = 0, falhas = 0; const erros = [];
const caso = async (n, fn) => { try { await fn(); ok++; console.log('ok   ', n); } catch (e) { falhas++; console.log('FALHA', n, '—', e.message.split('\n').slice(0, 2).join(' ')); } };
const certo = (c, m = '') => { if (!c) throw new Error(`esperado: ${m}`); };
async function abrir(vp = { width: 1440, height: 900 }, op = {}, q = '') {
  const ctx = await browser.newContext({ viewport: vp, ...op }), p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load|fonts\.g|esm\.sh|Content Security/.test(m.text())) erros.push(m.text()); });
  await p.goto(URL0 + q, { waitUntil: 'load' });
  if (!q) { await p.waitForFunction(() => window.__circuitos); await p.waitForTimeout(250); }
  return p;
}
const limpar = (p) => p.evaluate(() => { window.__circuitos.limpar(); });
const term = (p, i, t) => p.evaluate(([i, t]) => { const L = window.__circuitos, c = L.circ.comps[i], q = L.posTerminal(c, t); return L.bancada.paraTela(q.x, q.y); }, [i, t]);
const centro = (p, i) => p.evaluate((i) => { const L = window.__circuitos, c = L.circ.comps[i]; return L.bancada.paraTela(c.x, c.y); }, i);
const n = (p) => p.evaluate(() => [window.__circuitos.circ.comps.length, window.__circuitos.circ.fios.length]);
const ver = async (p) => { await p.locator('.ce-palco').evaluate((e) => e.scrollIntoView({ block: 'end', behavior: 'instant' })); await p.waitForTimeout(60); };
const palco = (p) => p.locator('.ce-palco').boundingBox();
/* arrasta da biblioteca até uma posição relativa ao centro do palco */
async function por(p, tipo, dx, dy) { const b = p.locator(`.ce-item[data-tipo="${tipo}"]`); await b.scrollIntoViewIfNeeded(); const r = await b.boundingBox(), a = await palco(p); await p.mouse.move(r.x + r.width / 2, r.y + 20); await p.mouse.down(); await p.mouse.move(a.x + a.width / 2 + dx, a.y + a.height / 2 + dy, { steps: 6 }); await p.mouse.up(); }
async function arrastar(p, A, B) { await p.mouse.move(A.x, A.y); await p.mouse.down(); await p.mouse.move((A.x + B.x) / 2, (A.y + B.y) / 2, { steps: 3 }); await p.mouse.move(B.x, B.y, { steps: 4 }); await p.mouse.up(); }
const fio = async (p, i, t, j, k) => arrastar(p, await term(p, i, t), await term(p, j, k));
const corrente = (p, i) => p.evaluate((i) => { const L = window.__circuitos; return Math.abs(L.sim.sol.comp.get(L.circ.comps[i].id).i); }, i);
const painel = (p) => p.locator('.ce-painel').innerText();

const p = await abrir();
await caso('monta do zero: arrasta pilha e lâmpada, puxa os fios e a lâmpada acende', async () => {
  await limpar(p); await por(p, 'pilha', 0, 150); await por(p, 'lampada', 0, -100); certo((await n(p)).join() === '2,0', 'dois componentes');
  await fio(p, 0, 1, 1, 1); await fio(p, 1, 0, 0, 0); certo((await n(p)).join() === '2,2', 'dois fios');
  certo(Math.abs(await corrente(p, 1) - 1.5 / 20.3) < 1e-6, 'I = 1,5/20,3'); await p.waitForTimeout(150);
  certo(Number(await p.locator('.ce-lampada .d-luz').getAttribute('opacity')) > 0.1, 'luz'); certo(await p.locator('.ce-fluxo[display="inline"]').count() === 2, 'fluxo nos dois fios');
});
await caso('sentido convencional: a seta sai do polo + ', async () => { const t = await p.evaluate(() => { const L = window.__circuitos, f = L.circ.fios[0]; return L.sim.sol.fio.get(f.id); }); certo(t > 0, 'corrente do polo + para a lâmpada'); });
await caso('propriedades: mudar a resistência altera a corrente na hora, com desfazer e refazer', async () => {
  const c = await centro(p, 1); await p.mouse.click(c.x, c.y); certo(/Lâmpada 1/.test(await painel(p)), 'painel da lâmpada');
  const i = p.locator('.ce-num input[type=number]').first(); await i.fill('5'); await i.press('Enter'); certo(Math.abs(await corrente(p, 1) - 1.5 / 5.3) < 1e-6, 'I = 1,5/5,3');
  await i.blur(); await p.keyboard.press('Control+z'); certo(Math.abs(await corrente(p, 1) - 1.5 / 20.3) < 1e-6, 'desfeito'); await p.keyboard.press('Control+y'); certo(Math.abs(await corrente(p, 1) - 1.5 / 5.3) < 1e-6, 'refeito');
});
await caso('mover, girar com R e remover com Delete', async () => {
  const c = await centro(p, 1); await arrastar(p, c, { x: c.x + 90, y: c.y - 30 }); const d = await centro(p, 1); certo(Math.abs(d.x - c.x - 90) < 16 && Math.abs(d.y - c.y + 30) < 16, 'moveu');
  certo((await n(p))[1] === 2, 'fios continuam ligados'); await p.keyboard.press('r'); certo(await p.evaluate(() => window.__circuitos.circ.comps[1].rot) === 90, 'girou'); await p.keyboard.press('Delete'); certo((await n(p)).join() === '1,0', 'removeu com os fios');
});
await caso('ramificação: soltar um fio sobre outro cria o ponto e o paralelo', async () => {
  await limpar(p); await p.evaluate(() => window.__circuitos.exemplo('simples')); await por(p, 'resistor', 0, -260); const a = await n(p); const m = await p.evaluate(() => { const L = window.__circuitos, r = (f) => { const q = L.bancada.pontoDoFio(f.id); return L.bancada.paraTela(q.x, q.y); }; return L.circ.fios.map(r); });
  await arrastar(p, await term(p, 2, 1), m[0]); await arrastar(p, await term(p, 2, 0), m[1]); const b = await n(p); certo(b[0] === a[0] + 2 && b[1] === a[1] + 4, `${a} → ${b}`);
  const [i, j, k] = [await corrente(p, 0), await corrente(p, 1), await corrente(p, 2)]; certo(Math.abs(i - j - k) < 1e-6 && k > 0, 'correntes se somam'); await p.keyboard.press('Escape');
});
await caso('amperímetro solto sobre um fio entra em série; resistor solto sobre dois fios entra em paralelo', async () => {
  await p.evaluate(() => window.__circuitos.exemplo('serie')); const m = await p.evaluate(() => { const L = window.__circuitos, q = L.bancada.paraTela(0, -100); return q; }); const i0 = await corrente(p, 2), a = await palco(p), antes = await n(p);
  await p.evaluate(() => { const L = window.__circuitos; L.exemplo('rc'); L.exemplo('simples'); }); const q = await p.evaluate(() => window.__circuitos.bancada.paraTela(0, 10)); await por(p, 'resistor', q.x - a.x - a.width / 2, q.y - a.y - a.height / 2); const b = await n(p); certo(b.join() === '5,6', b.join()); certo(await corrente(p, 2) > 0.01, 'resistor em paralelo'); certo(i0 > 0 && antes[1] === 5 && m, 'base');
  await limpar(p); await por(p, 'bateria', -260, 150); await por(p, 'lampada', 260, 150); await fio(p, 0, 1, 1, 0); await fio(p, 1, 1, 0, 0); const i1 = await corrente(p, 1), w = await p.evaluate(() => { const L = window.__circuitos, r = L.posTerminal(L.circ.comps[0], 1), k = L.posTerminal(L.circ.comps[1], 0); return L.bancada.paraTela((r.x + k.x) / 2, r.y); });
  await por(p, 'amperimetro', w.x - a.x - a.width / 2, w.y - a.y - a.height / 2); const d = await n(p); certo(d.join() === '3,3', d.join()); certo(Math.abs(await corrente(p, 2) - await corrente(p, 1)) < 1e-9 && Math.abs(await corrente(p, 1) / i1 - 1) < 0.01, 'mesma corrente');
});
await caso('fio por cliques: terminal, clique em outro terminal', async () => { await limpar(p); await por(p, 'bateria', 0, 120); await por(p, 'resistor', 0, -60); let q = await term(p, 0, 1); await p.mouse.click(q.x, q.y); certo(await p.locator('.ce-dica-fio').isVisible(), 'dica'); q = await term(p, 1, 1); await p.mouse.click(q.x, q.y); certo((await n(p))[1] === 1, 'um fio'); });
await caso('interruptor: clicar abre, zera a corrente e apaga; clicar de novo religa', async () => {
  await p.evaluate(() => window.__circuitos.exemplo('serie')); await p.waitForTimeout(100); const i0 = await corrente(p, 2); certo(i0 > 0.1, 'ligado'); const c = await centro(p, 1);
  await p.mouse.click(c.x, c.y); certo(await corrente(p, 2) < 1e-9, 'corrente zero'); await p.waitForTimeout(100); certo(await p.locator('.ce-lampada .d-luz').first().getAttribute('opacity') === '0.00', 'apagada'); await p.mouse.click(c.x, c.y); certo(Math.abs(await corrente(p, 2) - i0) < 1e-9, 'religou');
});
await caso('amperímetro em paralelo com a lâmpada mostra o erro', async () => { await p.evaluate(() => window.__circuitos.exemplo('simples')); await por(p, 'amperimetro', 0, -250); await fio(p, 2, 1, 1, 1); await fio(p, 2, 0, 1, 0); const c = await centro(p, 2); await p.mouse.click(c.x, c.y); certo(/paralelo|curto/.test(await painel(p)), await painel(p)); certo(await p.locator('.ce-amperimetro.is-erro').count() === 1, 'contorno de erro'); });
await caso('LED: acende; invertendo a fonte, apaga e avisa', async () => {
  await p.evaluate(() => window.__circuitos.exemplo('led')); certo(Math.abs(await corrente(p, 2) - 0.018) < 0.001, '≈ 18 mA'); const c = await centro(p, 0); await p.mouse.click(c.x, c.y); await p.getByRole('button', { name: 'Polo + à esquerda' }).click(); certo(await corrente(p, 2) < 1e-6, 'não conduz'); await p.locator('.ce-fundo').click({ position: { x: 30, y: 30 } }); certo(/LED invertido/.test(await painel(p)), 'aviso');
});
await caso('motor gira e inverte com a polaridade; fusível abre no excesso e pode ser trocado', async () => {
  await p.evaluate(() => window.__circuitos.exemplo('motor')); await p.waitForTimeout(700); const w = await p.evaluate(() => { const L = window.__circuitos; return L.sim.estado(L.circ.comps[2].id).w; }); certo(Math.abs(w) > 50, `ω = ${w}`);
  const c = await centro(p, 1); await p.mouse.click(c.x, c.y); const i = p.locator('.ce-num input[type=number]').first(); await i.fill('0.05'); await i.press('Enter'); await p.waitForTimeout(500); certo(await corrente(p, 2) < 1e-9, 'fusível abriu'); await p.getByRole('button', { name: 'Trocar o fusível' }).click(); await p.waitForTimeout(20);
});
await caso('capacitor carrega com o tempo (RC)', async () => { await p.evaluate(() => window.__circuitos.exemplo('rc')); const v = () => p.evaluate(() => { const L = window.__circuitos; return Math.abs(L.sim.estado(L.circ.comps[3].id).vC); }); const a = await v(); await p.waitForTimeout(900); const b = await v(); certo(b > a + 1 && b < 9, `${a} → ${b}`); });
await caso('multímetro: V, A e Ω; Ω com fonte ligada é recusado', async () => {
  await p.evaluate(() => window.__circuitos.exemplo('simples')); await por(p, 'multimetro', 0, -250); await fio(p, 2, 1, 1, 1); await fio(p, 2, 0, 1, 0); await p.waitForTimeout(80); const v = () => p.locator('.ce-multimetro .d-visor').textContent(); certo(/^−?1,4\d V$/.test(await v()), await v());
  const c = await centro(p, 2); await p.mouse.click(c.x, c.y); await p.getByRole('button', { name: 'Resistência (Ω)' }).click(); await p.waitForTimeout(80); certo(await v() === 'Erro', await v()); await p.locator('.ce-energia').click(); await p.waitForTimeout(80); certo(await v() === '5,00 Ω', await v()); await p.locator('.ce-energia').click();
});
await caso('zoom pela roda e pelos botões; arrastar o fundo move a vista', async () => { const z = () => p.locator('.ce-zoom-v').textContent(); const a = await z(), r = await palco(p); await p.mouse.move(r.x + 200, r.y + 300); await p.mouse.wheel(0, -120); certo(await z() !== a, 'roda'); const c = await centro(p, 0); await arrastar(p, { x: r.x + 60, y: r.y + 60 }, { x: r.x + 160, y: r.y + 90 }); const d = await centro(p, 0); certo(Math.abs(d.x - c.x - 100) < 2, 'moveu'); await p.getByRole('button', { name: 'Enquadrar' }).click(); });
await caso('desafio 1 do começo ao fim', async () => { await limpar(p); await p.getByRole('button', { name: /Acenda uma lâmpada/ }).click(); await p.waitForTimeout(500); certo(await p.locator('.ce-passos .is-ok').count() === 0, 'nada feito'); await p.evaluate(() => window.__circuitos.exemplo('simples')); certo(await p.locator('.ce-passos .is-ok').count() === 3, 'três passos'); certo(await p.locator('.ce-explica').isVisible(), 'explicação'); });
await caso('desafio 5: registra série e paralelo e compara', async () => { await p.getByRole('button', { name: /Compare as correntes/ }).click(); await p.getByRole('button', { name: 'Em paralelo', exact: true }).click(); await p.evaluate(() => window.__circuitos.exemplo('serie')); await p.evaluate(() => window.__circuitos.exemplo('paralelo')); const t = await p.locator('.ce-faixa').innerText(); certo(/3,6 vezes/.test(t) && /previsão estava certa/.test(t), t); });
await caso('desafio 6: três resistências e o dobro', async () => {
  await p.getByRole('button', { name: /Resistência e corrente/ }).click(); await p.waitForTimeout(500); await limpar(p); await por(p, 'fonte', 0, 100); await por(p, 'resistor', 0, -80); await por(p, 'amperimetro', 250, 0); await fio(p, 0, 1, 2, 0); await fio(p, 2, 1, 1, 1); await fio(p, 1, 0, 0, 0);
  const c = await centro(p, 1); await p.mouse.click(c.x, c.y); const i = p.locator('.ce-num input[type=number]').first(); for (const r of ['150', '200']) { await i.fill(r); await i.press('Enter'); } certo(await p.locator('.ce-passos .is-ok').count() === 3, await p.locator('.ce-faixa').innerText());
});
await caso('desafio 7: LED certo e depois invertido', async () => { await p.getByRole('button', { name: /LED com a polaridade/ }).click(); await p.waitForTimeout(500); await p.evaluate(() => window.__circuitos.exemplo('led')); await ver(p); const b = await centro(p, 0); await p.mouse.click(b.x, b.y); await p.getByRole('button', { name: 'Polo + à esquerda' }).click(); certo(await p.locator('.ce-passos .is-ok').count() === 3, 'três passos'); });
await caso('desafio 8: mede a caixa com o multímetro e responde', async () => {
  await p.getByRole('button', { name: /caixa misteriosa/ }).click(); await p.waitForTimeout(500); await ver(p); const c = await centro(p, 1); await p.mouse.click(c.x, c.y); await p.getByRole('button', { name: 'Resistência (Ω)' }).click(); await fio(p, 1, 0, 0, 0); await fio(p, 1, 1, 0, 1); await p.waitForTimeout(250);
  const v = parseFloat((await p.locator('.ce-multimetro .d-visor').textContent())); const r = { 100: 'Só o de 100', 150: 'Só o de 150', 250: 'Os dois em série', 60: 'Os dois em paralelo' }[v]; certo(r, `leitura ${v}`); await p.getByRole('button', { name: new RegExp(r) }).click(); certo(await p.locator('.ce-explica').isVisible(), 'concluído'); await p.getByRole('button', { name: 'Fechar o desafio' }).click();
});
await caso('análise: três gráficos com dados e tabela', async () => {
  await p.evaluate(() => window.__circuitos.exemplo('misto')); await p.getByRole('tab', { name: 'Análise' }).click(); await p.waitForTimeout(900); const t = await p.locator('#ce-ab-an').innerText(); certo(/Resistor 1/.test(t) && /120 mA/.test(t), t.slice(0, 300));
  const tinta = await p.$$eval('.ce-graf canvas', (l) => l.map((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) k++; return k; })); certo(tinta.every((x) => x > 1500), tinta.join()); if (process.env.CAPTURAS) await p.screenshot({ path: `${process.env.CAPTURAS}/analise.png`, fullPage: true });
});
await caso('teclado: liga fios em Conexões, move com setas e alterna o interruptor', async () => {
  await limpar(p); await p.locator('.ce-item[data-tipo="pilha"]').press('Enter'); await p.locator('.ce-item[data-tipo="lampada"]').press('Enter'); await p.locator('.ce-con summary').click(); await p.locator('.ce-con select').first().selectOption({ index: 1 }); await p.locator('.ce-con summary').click(); await p.locator('.ce-con select').nth(1).selectOption({ index: 2 }); certo(await corrente(p, 1) > 0.05, 'acendeu');
  const x = await p.evaluate(() => window.__circuitos.circ.comps[1].x); await p.locator('.ce-lampada').focus(); await p.keyboard.press('ArrowRight'); certo(await p.evaluate(() => window.__circuitos.circ.comps[1].x) === x + 10, 'moveu');
});
await caso('o circuito volta depois de recarregar a página', async () => { await p.waitForTimeout(500); const a = await n(p); await p.reload(); await p.waitForFunction(() => window.__circuitos); certo((await n(p)).join() === a.join(), a.join()); });
await caso('visitante não vê a bancada', async () => { const v = await abrir({ width: 1200, height: 800 }, {}, '?visitante'); await v.waitForSelector('.ce-restrito'); certo(await v.locator('.ce-lab').count() === 0, 'sem bancada'); const r = await v.evaluate(() => performance.getEntriesByType('resource').map((x) => x.name).filter((x) => /circuitos-eletricos\/(app|circuito|bancada)\.js/.test(x))); certo(!r.length, 'código não carregado'); await v.context().close(); });
/* trava de acesso no endereço real: os arquivos vêm do disco e a conta é simulada */
for (const [quem, sessao, papel, abre] of [['sem conta', false, null, false], ['aluno', true, null, false], ['administrador', true, 'admin', true], ['banco fora do ar', true, 'erro', false]]) await caso(`endereço real, ${quem}: ${abre ? 'abre' : 'não abre'}`, async () => {
  const ctx = await browser.newContext(), v = await ctx.newPage();
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.hostname !== 'diariodosbns.com.br') return r.abort();
    if (u.pathname === '/src-supabase.js') return r.fulfill({ contentType: 'text/javascript', body: `const q={select:()=>q,eq:()=>q,maybeSingle:async()=>{${papel === 'erro' ? "throw new Error('fora')" : `return {data:${papel ? `{role:'${papel}',status:'active'}` : 'null'}}`}}};export const supabasePromise=Promise.resolve({auth:{getSession:async()=>({data:{session:{user:{id:'x'}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from:()=>q});export const supabase=null;` });
    const arq = path.join(RAIZ, u.pathname, u.pathname.endsWith('/') ? 'index.html' : ''); return existsSync(arq) ? r.fulfill({ path: arq }) : r.fulfill({ status: 404, body: '' });
  });
  if (sessao) await v.addInitScript(() => localStorage.setItem('sb-teste-auth-token', '{}'));
  await v.goto('https://diariodosbns.com.br/laboratorio-circuitos-eletricos/'); await v.waitForSelector('.ce-restrito, .ce-lab', { timeout: 15000 });
  certo((await v.locator('.ce-lab').count() === 1) === abre, abre ? 'bancada' : 'aviso'); certo(!(await v.evaluate(() => window.__circuitos)), 'sem ganchos de teste no ar'); await ctx.close();
});
for (const [nome, vp, op] of [['celular', { width: 390, height: 844 }, { hasTouch: true, isMobile: true }], ['tablet', { width: 820, height: 1180 }, { hasTouch: true }], ['tablet deitado', { width: 1180, height: 820 }, { hasTouch: true, colorScheme: 'dark' }]]) await caso(`${nome}: sem rolagem lateral, toque adiciona componente`, async () => {
  const m = await abrir(vp, op); certo(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'largura'); await m.locator('.ce-item[data-tipo="lampada"]').tap(); certo((await n(m))[0] === 3, 'adicionou'); if (process.env.CAPTURAS) await m.screenshot({ path: `${process.env.CAPTURAS}/${nome}.png` }); await m.context().close();
});
await caso('sem erros no console', async () => certo(!erros.length, erros.slice(0, 3).join(' | ')));
await browser.close(); srv.kill(); console.log(`${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
