// Laboratório VR de Química — navegador 8/8: visão limpa (padrão), desempenho e recuperação.
// Só o experimento à vista; o A traz e fecha os menus onde o aluno está olhando; os painéis saem da frente quando ele
// leva um átomo; uma molécula inteira é montada só com A e Pular. Depois: enviar menos à placa de vídeo, olhar para os
// botões sem redesenhar painéis, perder e recuperar a placa de vídeo, erros num quadro, uso longo e saída limpa.
import { chromium } from 'playwright';

const BASE = `http://127.0.0.1:${process.env.PORTA || 4173}/laboratorio-quimica-construcao-molecular/`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const falhas = [], ok = [], erros = [];
const conferir = (c, nome, extra = '') => { (c ? ok : falhas).push(nome + (extra ? ` (${extra})` : '')); if (!c && process.env.DEPURAR) console.error('✗ ' + nome + (extra ? ` (${extra})` : '')); };
const ouvir = (page) => {
  page.on('pageerror', (e) => erros.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/esm\.sh|supabase|Failed to load resource|net::/i.test(m.text())) erros.push(m.text()); });
};
const A = 0, PULAR = 4;

const ctx = await browser.newContext({ viewport: { width: 1280, height: 640 } });
await ctx.addInitScript(() => {
  try { for (const k of ['diario-tutorial-visto-construcao-molecular', 'tut-visto-construcao-molecular']) localStorage.setItem(k, '1'); } catch {}
  window.__pad = { b: new Set(), e: [0, 0, 0, 0], ligado: true };
  const pad = () => ({ id: 'VR BOX teste', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(), buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: window.__pad.b.has(i), value: window.__pad.b.has(i) ? 1 : 0 })), axes: [...window.__pad.e] });
  Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => (window.__pad.ligado ? [pad()] : []), configurable: true });
  window.__mirar = (p) => {
    const vr = window.__cmvr, c = vr.cab.pos, d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], L = Math.hypot(...d);
    const yaw = Math.atan2(-d[0], -d[2]) - vr.sessao.corpo.rumo, pitch = Math.asin(d[1] / L), a = vr.cabeca.arraste;
    vr.cabeca.girarPor(-yaw - a.yaw, -pitch - a.pitch);
  };
  window.__mundo = (id) => { const vr = window.__cmvr, p = __cm.b.atomo(id).p, M = vr.banc.M; return [M[0] * p[0] + M[12], M[5] * p[1] + M[13], M[10] * p[2] + M[14]]; };
  /* o centro de uma região de um painel (barra de comandos, janela de ligação…) no mundo */
  window.__regiao = (painel, id) => {
    const r = painel.regioes.find((x) => (x.id ?? x.el?.id) === id || x.el === id);
    if (!r) return null;
    const px = painel.p.px, u = (r.x + r.w / 2) / px[0] - 0.5, v = 0.5 - (r.y + r.h / 2) / px[1];
    return [0, 1, 2].map((i) => painel.c[i] + painel.direita[i] * u * painel.metros[0] + painel.cima[i] * v * painel.metros[1]);
  };
});
await ctx.addInitScript(() => { try { localStorage.removeItem('diario-bns-vr-ajustes'); } catch {} });
const page = await ctx.newPage(); ouvir(page);
const espera = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
const mirar = async (expr, ms = 450) => { await page.evaluate(`__mirar(${expr})`); await espera(ms); };
/* a barra tem três abas: abre a do comando antes de mirar */
const mirarBotao = async (id, ms = 450) => { await ev((i) => { const b = __cmvr.plat.comandos, g = { ver: ['aproximar', 'afastar', 'girar-e', 'girar-d', 'centralizar', 'reiniciar'], editar: ['adicionar', 'remover', 'criar-lig', 'remover-lig', 'tipo-lig', 'refazer'], tela: ['tabela', 'informacoes', 'geometria', 'polaridade', 'ferramentas', 'menu', 'esconder'] }; const aba = Object.keys(g).find((k) => g[k].includes(i)); if (aba && b.aba !== aba) { b.aba = aba; b.barra.sujo = true; } }, id); await espera(200); await mirar(`__regiao(__cmvr.plat.comandos.barra, ${JSON.stringify(id)})`, ms); };
const segurar = (b) => ev((b) => window.__pad.b.add(b), b);
const soltar = (b) => ev((b) => window.__pad.b.delete(b), b);
const apertar = async (b) => { await segurar(b); await espera(130); await soltar(b); await espera(260); };
const menu = () => ev(() => __cmvr.plat.menuD.aberto);
const n = () => ev(() => __cm.b.atomos.size);
const pos = (id) => ev((id) => [...__cm.b.atomo(id).p], id);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);


const vis = () => ev(() => { const p = __cmvr.plat; return { barra: p.barra.visivel, doca: p.doca.visivel, ferr: p.ferr.visivel, comandos: p.comandos.barra.visivel, chip: p.comandos.chip.visivel, tabela: p.tabela.visivel, categoria: p.categoria.visivel, menu: p.menuD.aberto }; });
const nada = (v) => !v.barra && !v.doca && !v.ferr && !v.comandos && !v.chip && !v.tabela && !v.categoria && !v.menu;
const M = '__cmvr.plat.menuD.painel';
const clicarMenu = async (id, ms = 450) => { await mirar(`__regiao(${M}, ${JSON.stringify(id)})`, ms); await apertar(PULAR); await espera(200); };
const angulo = (expr) => ev(`(() => { const c = ${expr}, v = __cmvr.cab, d = [c[0] - v.pos[0], c[1] - v.pos[1], c[2] - v.pos[2]], L = Math.hypot(...d); return Math.acos((d[0] * v.fwd[0] + d[1] * v.fwd[1] + d[2] * v.fwd[2]) / L) * 180 / Math.PI; })()`);

await page.goto(BASE + '?modalidade=vr');
await page.waitForSelector('.cmvr-prep');
conferir(await ev(() => /recomendado/.test(document.querySelector('[data-qualidade]').textContent) && document.querySelectorAll('[data-qualidade] option').length === 4), 'preparação: três níveis de qualidade e a recomendação automática');
await page.click('[data-acao="entrar"]');
await page.waitForFunction(() => window.__cmvr?.fonte && window.__cmvr.cab, null, { timeout: 8000 });
await espera(900);

/* ---------- 1) menus só quando pedidos ---------- */
conferir(nada(await vis()), 'começa só com o experimento: nenhum painel à vista', JSON.stringify(await vis()));
await mirar('[2.4, 1.6, -1.6]', 400); // olhando para o lado
await apertar(A);
conferir((await vis()).menu === 'menu', 'A abre o menu');
conferir(await angulo(M + '.c') < 12, 'o menu abre onde o aluno está olhando', `${(await angulo(M + '.c')).toFixed(1)}° do centro`);
await apertar(A);
conferir(nada(await vis()), 'A de novo: tudo some');
await mirar('[0, 1.4, -3]', 400);

/* ---------- 2) montar uma molécula só com A e Pular ---------- */
await apertar(A); await clicarMenu('disponiveis');
conferir((await vis()).menu === 'disponiveis', 'menu → ÁTOMOS');
const n0 = await n();
await mirar('__cmvr.plat.menuD.centroMundo(8)', 450); await apertar(PULAR); await espera(300);
conferir(await ev(() => __cmvr.inter.transporte?.z === 8) && !(await vis()).menu, 'pegar o oxigênio fecha o menu sozinho');
conferir((await vis()).chip && await ev(() => __cmvr.plat.comandos.chip.regioes[0].id === 'cancelar'), 'levando um átomo, só o botão CANCELAR aparece');
await apertar(A);
conferir(!(await menu()) && await ev(() => !!__cmvr.inter.transporte), 'levando um átomo, o A não abre menus');
await mirar('[0, 0, -3]', 700); await apertar(PULAR); await espera(600);
conferir(await n() === n0 + 1 && !(await vis()).chip, 'Pular coloca o oxigênio; o CANCELAR some');
const O = await ev(() => [...__cm.b.atomos.keys()].pop());
for (let k = 0; k < 2; k++) {
  await apertar(A); if (await menu() !== 'menu') await apertar(A);
  await clicarMenu('tabela'); await espera(300);
  if (!k) conferir((await vis()).tabela && !(await vis()).menu, 'menu → TABELA abre só a tabela');
  await mirar('__cmvr.tabela.centroRapidoMundo(1)', 450); await apertar(PULAR); await espera(300);
  if (!k) conferir(await ev(() => __cmvr.inter.transporte?.z === 1) && !(await vis()).tabela, 'pegar o hidrogênio tira a tabela da frente');
  await mirar(`__mundo(${O})`, 700); await apertar(PULAR); await espera(700);
  await mirar(`__regiao(__cmvr.plat.pop, __cmvr.plat.pop.regioes.find((x) => x.el?.classList?.contains('cm-pop-op') && !x.desligado).el)`, 500);
  await apertar(PULAR); await espera(700);
  await apertar(A); // fecha a tabela, que voltou
  conferir(nada(await vis()), `depois do ${k + 1}º hidrogênio, o A deixa a visão limpa`, JSON.stringify(await vis()));
}
conferir(await ev(() => /H₂O/.test(__cm.api.resumo ? JSON.stringify(__cm.api.resumo()) : '') || (__cm.b.atomos.size === 3 && __cm.b.ligacoes.size === 2)), 'água montada só com A e Pular');
/* cancelar pelo botão (folga de 0,2 Å: a água recém-montada ainda se acomoda no ângulo; o átomo andou ~4 Å) */
{
  const p0 = await pos(O);
  await mirar(`__mundo(${O})`, 450); await apertar(PULAR); await espera(450);
  conferir(await ev(() => !!__cmvr.inter.arraste), 'Pular pega o oxigênio da bancada');
  await mirar('[0.8, 1, -3]', 400);
  await mirar('__regiao(__cmvr.plat.comandos.chip, "cancelar")', 500); await apertar(PULAR); await espera(500);
  conferir(await ev(() => !__cmvr.inter.arraste) && dist(p0, await pos(O)) < 0.2, 'CANCELAR devolve o átomo ao lugar');
}
/* todas as funções continuam ao alcance */
await mirar('[0, 1.4, -3]', 300);
for (const [id, ok] of [['moleculas', () => __cmvr.plat.categoriaAtiva === 'molecula'], ['exibir', () => __cmvr.plat.categoriaAtiva === 'exibir'], ['ex', () => __cmvr.plat.menuEx.visivel], ['exp', () => __cmvr.plat.menuExp.visivel]]) {
  await apertar(A); if (await menu() !== 'menu') await apertar(A);
  await clicarMenu(id); await espera(300);
  conferir(await ev(ok), `menu → ${id} abre`);
  await apertar(A); await espera(150);
  conferir(nada(await vis()), `A fecha ${id}`, JSON.stringify(await vis()));
}
await apertar(A); await clicarMenu('comandos'); await espera(300);
conferir((await vis()).comandos, 'menu → BOTÕES mostra os comandos (perto, longe, girar, ligar…)');
await ev(() => __cmvr.plat.comandos.esconder(true)); await espera(200);
conferir(nada(await vis()), 'OCULTAR esconde os comandos');
/* Ajustes → painéis sempre à vista */
await ev(() => { __cmvr.ajustes.paineis = true; }); await espera(300);
conferir(await ev(() => __cmvr.plat.barra.visivel && __cmvr.plat.doca.visivel && __cmvr.plat.ferr.visivel), 'Ajustes → Painéis: Sim traz todos os painéis de volta');

/* ---------- 3) olhar para botões não redesenha nem envia nada; a cena parada não reenvia texturas ---------- */
const gpu = await ev(async () => {
  const gl = __cmvr.sessao.gl, N = { tex: 0 }, t0 = gl.texSubImage2D, t1 = gl.texImage2D;
  gl.texSubImage2D = function (...a) { N.tex++; return t0.apply(this, a); }; gl.texImage2D = function (...a) { N.tex++; return t1.apply(this, a); };
  await new Promise((r) => setTimeout(r, 1500)); N.tex = 0;
  const vistos = new Set();
  for (const id of ['ex', 'exp', 'menuD', 'recentrar', 'sair', 'ex', 'menuD']) { __mirar(__regiao(__cmvr.plat.barra, id)); await new Promise((r) => setTimeout(r, 350)); vistos.add(__cmvr.alvo?.regiao); }
  delete gl.texSubImage2D; delete gl.texImage2D;
  return { tex: N.tex, vistos: vistos.size };
});
conferir(gpu.vistos >= 4 && gpu.tex <= 1, 'passar o olhar por vários botões não reenvia painéis', JSON.stringify(gpu));

/* ---------- 4) perder e recuperar a placa de vídeo sem sair do VR ---------- */
await ev(() => { window.__ext = __cmvr.sessao.gl.getExtension('WEBGL_lose_context'); __ext.loseContext(); });
await espera(900);
conferir(await ev(() => !!window.__cmvr && __cm.palco.perdido === true), 'placa de vídeo perdida: a sessão espera');
await ev(() => __ext.restoreContext());
await page.waitForFunction(() => window.__cmvr && !__cm.palco.perdido && __cmvr.cena.E === __cm.palco.E, null, { timeout: 8000 });
await espera(1500);
const brilho = () => ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => {
  const s = __cmvr.sessao, gl = s.gl; s.quadroEstereo(performance.now()); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let a = 0, b = 0; for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const v = px[(y * w + x) * 4 + 1]; if (v > 40) x < w / 2 ? a++ : b++; } r([a, b, gl.getError()]); }))));
await mirar('__cmvr.plat.barra.c', 600);
const br = await brilho();
conferir(br[0] > 200 && br[1] > 200 && br[2] === 0 && await n() === n0 + 3, 'placa de vídeo recuperada: os dois olhos voltam a desenhar, bancada intacta', br.join());

/* ---------- 5) um erro num quadro não derruba a sessão ---------- */
await ev(() => { const s = __cmvr.sessao, f = s.atualizar; let k = 0; window.__err = console.error; console.error = () => {}; s.atualizar = (q) => { if (k++ < 5) throw new Error('teste'); s.atualizar = f; f(q); }; });
await espera(1500);
conferir(await ev(() => { console.error = window.__err; return !!window.__cmvr && __cmvr.sessao.falhas === 0 && __cmvr.sessao.ativa; }), 'cinco quadros com erro: o VR continua');

/* ---------- 6) uso contínuo: nada se acumula ---------- */
const conta = () => ev(() => ({ recursos: __cm.palco.E.resources.size, nos: document.getElementsByTagName('*').length, dicas: __cmvr.dicas.paineis.size }));
const uso = async (k) => { for (let i = 0; i < k; i++) { await ev((i) => { const p = __cmvr.plat; p.menuD.abrir(['menu', 'disponiveis', 'ferramentas', 'config', 'propriedades'][i % 5]); }, i); await espera(120); await ev(() => __cmvr.plat.menuD.fechar()); await espera(60); } };
await uso(10); const c0 = await conta(); await uso(40); const c1 = await conta();
conferir(c1.recursos === c0.recursos && c1.nos <= c0.nos + 2, 'abrir e fechar menus 40 vezes não acumula recursos', `${JSON.stringify(c0)} → ${JSON.stringify(c1)}`);
/* painéis fechados devolvem a memória */
await ev(() => { __cmvr.ajustes.paineis = false; const p = __cmvr.plat; p.fecharCategoria(); }); await espera(300);
await ev(() => { const p = __cmvr.plat; for (const x of [p.barra, p.doca, p.ferr, p.tabela, p.menuD.painel]) x.usado = -1e6; p.proximaLimpeza = 0; }); await espera(400);
conferir(await ev(() => !__cmvr.plat.barra.p.ocupado && !__cmvr.plat.tabela.painel.ocupado && !__cmvr.plat.menuD.painel.p.ocupado), 'painéis fechados há tempo devolvem imagem e textura');
await apertar(A); await espera(500); await mirar(M + '.c', 400);
conferir(await ev(() => __cmvr.plat.menuD.painel.p.ocupado && !!__cmvr.plat.menuD.painel.p.tex), 'e são refeitos ao reabrir');

/* ---------- 7) sair: tudo volta ---------- */
await ev(() => __cmvr.sair()); await page.waitForFunction(() => !window.__cmvr, null, { timeout: 8000 }); await espera(500);
conferir(await ev(() => !document.documentElement.classList.contains('cm-vr-ativo') && !__cm.palco.fita.traco && __cm.palco.sombras.limite === undefined && document.querySelector('.pnl-painel').hidden === true), 'ao sair, o laboratório do computador volta como estava');

conferir(erros.length === 0, 'sem erros no console', erros.slice(0, 3).join(' | '));
console.log(`OK ${ok.length} · FALHAS ${falhas.length}`);
for (const f of falhas) console.log('✗', f);
await browser.close();
