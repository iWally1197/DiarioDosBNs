// Laboratório VR de Química — navegador 7/7: esquema de DOIS BOTÕES (A = menus, Pular = clique universal).
// Cobre os 18 cenários do pedido: A abre/fecha o menu (e submenu → menu → fechado), Pular pega e solta um elemento
// com a mira, aciona botões virtuais, abre e fecha a tabela, constrói uma molécula usando só os dois botões, sem
// cliques duplicados e sem o menu atrapalhar os átomos. O controle simulado tem 17 botões; só b0 (A) e b4 (Pular) são
// usados — qualquer outro botão apertado não faz nada neste esquema.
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
/* este roteiro cobre os painéis fixos (Ajustes → Painéis: Sim); a visão limpa, que é o padrão, está no 8 */
await ctx.addInitScript(() => { try { localStorage.setItem('diario-bns-vr-ajustes', JSON.stringify({ paineis: true })); } catch {} });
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

await page.goto(BASE + '?modalidade=vr');
await page.waitForSelector('.cmvr-prep');
conferir(await ev(() => !document.querySelector('[data-ajuste="doisBotoes"]')), 'preparação: não há escolha de mapeamento, só os dois botões');
await page.click('[data-acao="entrar"]');
await page.waitForFunction(() => window.__cmvr?.fonte && window.__cmvr.cab, null, { timeout: 8000 });
await espera(600);
conferir(await ev(() => __cmvr.ajustes.doisBotoes === true && __cmvr.inter.alternar === true), 'no VR: esquema de dois botões, pegar alternando');
conferir(await ev(() => __cmvr.plat.comandos.barra.visivel), 'a barra de comandos virtual está à vista');

/* ---------- 1–5) botão A: menus ---------- */
conferir(!(await menu()), 'menus fechados no começo');
await apertar(A);
conferir(await menu() === 'menu', 'A com tudo fechado abre o menu principal');
await apertar(A);
conferir(!(await menu()), 'A de novo fecha o menu');
await ev(() => __cmvr.plat.menuD.abrir('config')); await espera(200);
await apertar(A);
conferir(await menu() === 'menu', 'A num submenu volta ao menu principal');
await apertar(A);
conferir(!(await menu()), 'A de novo fecha o menu principal');
// um aperto = uma ação, mesmo segurando o botão
await segurar(A); await espera(1200); await soltar(A); await espera(250);
conferir(await menu() === 'menu', 'segurar A por 1,2 s abre o menu uma vez só');
await apertar(A);
// outros botões do controle não fazem nada
for (const b of [1, 2, 3, 5, 8]) await apertar(b);
await ev(() => { window.__pad.e = [0, -1, 0, 0]; }); await espera(400); await ev(() => { window.__pad.e = [0, 0, 0, 0]; }); await espera(200);
conferir(!(await menu()) && await ev(() => Math.hypot(...__cmvr.sessao.corpo.pos) < 0.01), 'B, C, D, R1, @ e o 360° não fazem nada');
// Pular não mexe nos menus
await apertar(PULAR);
conferir(!(await menu()), 'Pular sem alvo não abre nem fecha menus');

/* ---------- 6–11) Pular: pegar um elemento da tabela, mover a cabeça, soltar ---------- */
conferir(await ev(() => __cmvr.plat.categoriaAtiva === 'elementos'), 'a tabela periódica está aberta');
const n0 = await n();
await mirar('__cmvr.tabela.centroMundo(6)', 500);
conferir(await ev(() => __cmvr.alvo?.tipo === 'tabela' && __cmvr.alvo.z === 6), 'a mira reconhece o carbono na tabela');
await apertar(PULAR);
conferir(await ev(() => __cmvr.inter.transporte?.z === 6), 'Pular pega o carbono (primeiro clique)');
await mirar('[0.6, 0.4, -3.4]', 500);
conferir(await ev(() => __cm.S.fantasma?.z === 6 && __cmvr.inter.transporte), 'o elemento acompanha a mira');
await mirar('[0, 0, -3.2]', 700);
await apertar(PULAR);
await espera(500);
conferir(await ev(() => !__cmvr.inter.transporte) && await n() === n0 + 1, 'Pular de novo solta: um átomo novo na bancada, nenhum a mais', `${n0} → ${await n()}`);
const C = await ev(() => [...__cm.b.atomos.keys()].pop());
const pC = await pos(C);
await espera(1200);
conferir(dist(pC, await pos(C)) < 1e-6, 'o elemento fica exatamente onde foi solto');

/* ---------- 12–14) botão virtual: mira + Pular ---------- */
const t0 = await ev(() => __cmvr.ajustes.tamanho);
await mirarBotao('aproximar', 500);
conferir(await ev(() => __cmvr.alvo?.tipo === 'painel' && __cmvr.alvo.regiao === 'aproximar'), 'a mira reconhece o botão Aproximar');
await apertar(PULAR);
conferir(await ev((t) => __cmvr.ajustes.tamanho > t * 1.15, t0), 'Pular no botão Aproximar aumenta as moléculas');
await segurar(PULAR); await espera(1000); await soltar(PULAR); await espera(300);
conferir(await ev((t) => __cmvr.ajustes.tamanho < t * 1.5, t0), 'segurar Pular 1 s aciona o botão uma vez só', `${t0} → ${await ev(() => __cmvr.ajustes.tamanho)}`);
await mirarBotao('afastar', 400); await apertar(PULAR); await apertar(PULAR);
await espera(200);
// girar em volta das moléculas mantém a posição relativa
const antes = await ev(() => { const c = __cmvr.sessao.corpo, b = __cmvr.banc.centro; return Math.hypot(c.pos[0] - b[0], c.pos[2] - b[2]); });
await mirarBotao('girar-d', 400); await apertar(PULAR); await espera(300);
const depois = await ev(() => { const c = __cmvr.sessao.corpo, b = __cmvr.banc.centro; return Math.hypot(c.pos[0] - b[0], c.pos[2] - b[2]); });
conferir(Math.abs(antes - depois) < 0.02 && await ev(() => Math.abs(__cmvr.sessao.corpo.rumo) > 0.4), 'Girar ▶ anda em arco em volta das moléculas (mesma distância)', `${antes.toFixed(2)} → ${depois.toFixed(2)} m`);
await mirarBotao('reiniciar', 400); await apertar(PULAR); await espera(300);
conferir(await ev((t) => __cmvr.ajustes.tamanho === 0.4 && Math.abs(__cmvr.sessao.corpo.rumo) < 1e-6, t0), 'Reiniciar vista volta ao tamanho e à posição iniciais');
await ev(() => { __cmvr.cabeca.rumo0 = 0; }); // o roteiro mira pelo arraste da cabeça: realinha depois do recentrar
await espera(200);

/* ---------- 15) abrir e fechar a tabela periódica ---------- */
await mirarBotao('tabela', 400); await apertar(PULAR); await espera(300);
conferir(await ev(() => __cmvr.plat.categoriaAtiva !== 'elementos'), 'botão Tabela periódica fecha a tabela');
await mirarBotao('tabela', 400); await apertar(PULAR); await espera(300);
conferir(await ev(() => __cmvr.plat.categoriaAtiva === 'elementos'), 'botão Tabela periódica abre a tabela de novo');

/* ---------- 16) construir uma molécula só com os dois botões: H sobre o C ---------- */
const pontoC = `__mundo(${C})`;
await mirar('__cmvr.tabela.centroMundo(1)', 500);
await apertar(PULAR);
conferir(await ev(() => __cmvr.inter.transporte?.z === 1), 'pega o hidrogênio da tabela');
await mirar(pontoC, 700);
conferir(await ev((c) => __cm.S.fantasma?.alvo === c, C), 'o hidrogênio sobre o carbono mostra o alvo da ligação');
await apertar(PULAR);
await espera(600);
conferir(await ev(() => __cmvr.plat.pop.visivel), 'soltar sobre outro átomo abre a janela de ligação');
const opcao = await ev(() => { const r = __cmvr.plat.pop.regioes.find((x) => x.el && x.el.classList?.contains('cm-pop-op') && !x.desligado); return r ? r.el.id || r.el.dataset.tipo || 'op' : null; });
const ligs0 = await ev(() => __cm.b.ligacoes.size);
await mirar(`(() => { const P = __cmvr.plat.pop, r = P.regioes.find((x) => x.el && x.el.classList?.contains('cm-pop-op') && !x.desligado); const px = P.p.px, u = (r.x + r.w / 2) / px[0] - 0.5, v = 0.5 - (r.y + r.h / 2) / px[1]; return [0, 1, 2].map((i) => P.c[i] + P.direita[i] * u * P.metros[0] + P.cima[i] * v * P.metros[1]); })()`, 600);
conferir(await ev(() => __cmvr.alvo?.tipo === 'painel'), 'a mira reconhece uma opção da janela de ligação');
await apertar(PULAR); await espera(700);
conferir(await ev(() => __cm.b.ligacoes.size) === ligs0 + 1, 'Pular na opção cria a ligação', `${ligs0} → ${await ev(() => __cm.b.ligacoes.size)}`);
conferir(await ev(() => !__cmvr.plat.pop.visivel), 'a janela de ligação fecha depois de escolher');

/* ---------- 17) sem cliques duplicados: nenhum átomo a mais, nenhum menu aberto ---------- */
conferir(await n() === n0 + 2, 'sem cliques duplicados: C e H, mais nada', `${await n()} átomos`);

/* ---------- 18) o menu não atrapalha a manipulação dos átomos ---------- */
{
  const p0 = await pos(C), tot = await n();
  await apertar(A); // abre o menu
  conferir(await menu() === 'menu', 'menu aberto com átomos na bancada');
  await apertar(A); // fecha
  conferir(!(await menu()) && await n() === tot && dist(p0, await pos(C)) < 1e-6, 'abrir e fechar o menu não mexe em átomos nem em ligações');
  // pegar um átomo e apertar A: nada acontece com ele nem com os menus
  await mirar(`__mundo(${C})`, 450);
  await apertar(PULAR);
  conferir(await ev(() => !!__cmvr.inter.arraste), 'Pular pega um átomo da bancada');
  await apertar(A);
  conferir(!(await menu()) && await ev(() => !!__cmvr.inter.arraste), 'levando um átomo, o A não abre o menu nem solta o átomo');
  /* levando o átomo, mirar o botão Cancelar e usar Pular desfaz o movimento (não solta) */
  await mirar('[0.9, 0.9, -3]', 450);
  const pMov = await pos(C);
  await mirarBotao('cancelar', 600);
  await apertar(PULAR); await espera(500);
  conferir(await ev(() => !__cmvr.inter.arraste && !__cm.S.drag), 'Cancelar (botão virtual) encerra o movimento');
  conferir(dist(p0, await pos(C)) < 1e-6, 'Cancelar devolve o átomo à posição anterior', `${dist(p0, await pos(C)).toExponential(1)} Å`);
  conferir(await n() === tot, 'Cancelar não duplica nem apaga átomos');
}

/* ---------- barra escondida ---------- */
await mirarBotao('esconder', 400); await apertar(PULAR); await espera(300);
conferir(await ev(() => !__cmvr.plat.comandos.barra.visivel && __cmvr.plat.comandos.chip.visivel), 'Esconder barra: sobra só o botão pequeno');
await mirar('__regiao(__cmvr.plat.comandos.chip, "abrir")', 500);
await apertar(PULAR); await espera(300);
conferir(await ev(() => __cmvr.plat.comandos.barra.visivel && !__cmvr.plat.comandos.chip.visivel), 'o botão pequeno reabre a barra');

/* ---------- grade do chão: Pular teleporta ---------- */
await ev(() => { __cmvr.sessao.corpo.pos = [0, 0, 0]; });
await mirar('[2.5, 0, -2]', 500);
const tel = await ev(() => !!__cmvr.tel);
await apertar(PULAR); await espera(900);
const c1 = await ev(() => __cmvr.sessao.corpo.pos.slice());
conferir(tel && Math.hypot(c1[0] - 2.5, c1[2] + 2) < 0.6, 'Pular no chão teleporta até a mira', JSON.stringify(c1.map((x) => +x.toFixed(2))));

/* ---------- configurações e calibração ---------- */
await mirar('[0, 5, -3]', 300);
await apertar(A);
await ev(() => __cmvr.plat.menuD.abrir('config')); await espera(300);
conferir(await ev(() => !__cmvr.plat.menuD.painel.regioes.some((r) => r.id === 'cfg:doisBotoes:t')), 'Configurações não oferece o controle completo');
await ev(() => __cmvr.plat.menuD.abrir('calib')); await espera(300);
conferir(await ev(() => __cmvr.plat.menuD.calib.passos.join() === 'A,L1'), 'a calibração no óculos pede só A e Pular', await ev(() => __cmvr.plat.menuD.calib.passos.join()));
await ev(() => __cmvr.plat.menuD.fechar());

/* ---------- dois cliques rápidos no Pular: a aba Ligações Químicas ---------- */
const duplo = async () => { await segurar(PULAR); await espera(100); await soltar(PULAR); await espera(70); await segurar(PULAR); await espera(100); await soltar(PULAR); await espera(600); };
const aberta = () => ev(() => __cmvr.plat.ligacoes.aberta);
const retrato = () => ev(() => JSON.stringify([[...__cm.api.S.sel], __cm.b.instantaneo().atomos.map((a) => a.p)]));
await mirar(`__mundo(${C})`, 450);
const antesDuplo = await retrato();
await duplo();
conferir(await aberta(), 'dois cliques rápidos abrem a aba Ligações Químicas');
conferir(await retrato() === antesDuplo && await ev(() => !__cmvr.inter.arraste && !__cmvr.inter.transporte), 'o duplo clique não seleciona, não pega e não move nada');
conferir(await ev(() => __cmvr.plat.ligacoes.dados.selecionados.some((x) => x.simbolo === 'C') && __cmvr.plat.ligacoes.dados.linhas.length > 0), 'a aba mostra o elemento e as possibilidades');
await mirar('__regiao(__cmvr.plat.ligacoes.painel, "lig:fechar")', 500); await apertar(PULAR); await espera(300);
conferir(!(await aberta()), 'o botão Voltar à construção fecha a aba');
await mirar('[0, 0.1, -1]', 300); await duplo(); await apertar(A);
conferir(!(await aberta()) && !(await menu()), 'A fecha a aba sem abrir o menu');
await mirar(`__mundo(${C})`, 450); await apertar(PULAR); await espera(300);
conferir(await ev(() => !!__cmvr.inter.arraste) && !(await aberta()), 'um clique continua pegando o átomo');
await apertar(PULAR); await espera(300);

conferir(erros.length === 0, 'sem erros no console', erros.slice(0, 3).join(' | '));
await page.screenshot({ path: 'vr8-dois-botoes.png' });
console.log(`OK ${ok.length} · FALHAS ${falhas.length}`);
for (const f of falhas) console.log('✗', f);
await browser.close();
