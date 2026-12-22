// Laboratório VR de Química — navegador 4/5: menu D com 9 opções, configurações, calibração e tutorial no óculos, qualidade.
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

const ctx = await browser.newContext({ viewport: { width: 1280, height: 640 } });
await ctx.addInitScript(() => { window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (a.doisBotoes === undefined) { a.doisBotoes = false; localStorage.setItem(k, JSON.stringify(a)); } } catch {} /* estes roteiros testam o controle completo */ });
await ctx.addInitScript(() => {
  window.__cmvrCompleto = true; try { const k = 'diario-bns-vr-ajustes', a = JSON.parse(localStorage.getItem(k) || '{}'); if (!a.pegarA) { a.pegarA = 'segurar'; localStorage.setItem(k, JSON.stringify(a)); } } catch {} // este roteiro usa o modo "segurar A"
  window.__pad = { b: new Set(), e: [0, 0, 0, 0] };
  const pad = () => ({ id: 'VR BOX teste', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(), buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: window.__pad.b.has(i), value: window.__pad.b.has(i) ? 1 : 0 })), axes: [...window.__pad.e] });
  Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => [pad()], configurable: true });
  window.__mirar = (p) => {
    const vr = window.__cmvr, c = vr.cab.pos, d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], L = Math.hypot(...d);
    const yaw = Math.atan2(-d[0], -d[2]) - vr.sessao.corpo.rumo, pitch = Math.asin(d[1] / L), a = vr.cabeca.arraste;
    vr.cabeca.girarPor(-yaw - a.yaw, -pitch - a.pitch);
  };
  window.__mundo = (id) => { const vr = window.__cmvr, v = __cm.palco.vis.get(id), p = v ? v.p : __cm.b.atomo(id).p, M = vr.banc.M; return [M[0] * p[0] + M[12], M[5] * p[1] + M[13], M[10] * p[2] + M[14]]; };
  /* centro (no mundo) da região de um painel cujo botão satisfaz f */
  window.__regiao = (painel, f) => {
    const g = painel.regioes.find((r) => f(r.el || r.id, r));
    if (!g) return null;
    const px = (painel.p || painel.painel).px, u = (g.x + g.w / 2) / px[0] - 0.5, v = 0.5 - (g.y + g.h / 2) / px[1];
    return painel.c.map((x, i) => x + painel.direita[i] * u * painel.metros[0] + painel.cima[i] * v * painel.metros[1]);
  };
});
const page = await ctx.newPage(); ouvir(page);
const espera = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
const mirar = async (expr, ms = 450) => { await page.evaluate(`__mirar(${expr})`); await espera(ms); };
const segurar = (b) => ev((b) => window.__pad.b.add(b), b);
const soltar = (b) => ev((b) => window.__pad.b.delete(b), b);
const apertar = async (b) => { await segurar(b); await espera(130); await soltar(b); await espera(250); };
const clicarPainel = async (painelExpr, filtro, nome) => {
  // Ajustes tem mais de uma página: passa para a que tem o botão
  if (await ev(() => __cmvr.plat.menuD.aberto === 'config')) for (let k = 0; k < 3; k++) { if (await ev(`!!__regiao(${painelExpr}, ${filtro})`)) break; await ev((k) => { const m = __cmvr.plat.menuD; m.pagina = (k + (m.pagina || 0) + 1) % 2; m.painel.sujo = true; }, 0); await espera(200); }
  const p = await ev(`(() => { const r = __regiao(${painelExpr}, ${filtro}); return r; })()`);
  if (!p) { conferir(false, `botão no painel: ${nome}`, 'não encontrado'); return false; }
  await mirar(JSON.stringify(p));
  const naMira = await ev(`(() => { const a = __cmvr.alvo; return !!(a && a.tipo === 'painel' && a.regiao && (${filtro})(a.regiao)); })()`);
  conferir(naMira, `mira no botão "${nome}"`);
  await apertar(0);
  return naMira;
};

await page.goto(BASE + '?modalidade=vr');
await page.waitForSelector('.cmvr-prep');
await page.click('[data-acao="entrar"]');
await page.waitForFunction(() => window.__cmvr?.fonte && window.__cmvr.cab, null, { timeout: 8000 });
await espera(600);


const menu = '__cmvr.plat.menuD.painel';
const abrirMenu = async () => { if (!(await ev(() => __cmvr.plat.menuD.aberto === 'menu'))) { if (await ev(() => __cmvr.plat.menuD.visivel)) await apertar(3); await apertar(3); } await espera(250); };
const opcao = async (id) => { await abrirMenu(); return clicarPainel(menu, `(r) => r === "${id}"`, `menu: ${id}`); };
const plano = '(() => { const M = __cmvr.banc.M; return [M[12], __cm.api.Y0 * M[5], M[14]]; })()';

/* 1) D abre o menu com as 12 opções */
await apertar(3);
const ids = await ev(() => __cmvr.plat.menuD.painel.regioes.map((r) => r.id));
const esperadas = ['tabela', 'disponiveis', 'moleculas', 'exibir', 'ex', 'exp', 'ferramentas', 'comandos', 'propriedades', 'config', 'tutorial', 'sair'];
conferir(await ev(() => __cmvr.plat.menuD.visivel), 'D abre o menu');
conferir(esperadas.every((x) => ids.includes(x)), 'o menu tem as 12 opções', ids.join(','));
await mirar(`${menu}.c`, 500);
await page.screenshot({ path: 'vr5-menu.png' });
await apertar(1);
conferir(await ev(() => !__cmvr.plat.menuD.visivel), 'B fecha o menu');

await clicarPainel('__cmvr.plat.barra', '(r) => r === "menuD"', 'Menu (barra de cima)');
conferir(await ev(() => __cmvr.plat.menuD.aberto === 'menu'), 'sem D: o botão Menu da barra abre o menu');
await apertar(1);

/* 2) Tabela periódica e Moléculas construídas: os painéis do próprio laboratório */
await ev(() => document.querySelector('.pnl-painel .pnl-x')?.click());
await opcao('tabela');
conferir(await ev(() => __cmvr.plat.categoriaAtiva === 'elementos' && __cmvr.tabela.visivel && !__cmvr.plat.menuD.visivel), 'menu → Tabela periódica abre o painel Elementos');
await opcao('moleculas');
conferir(await ev(() => __cmvr.plat.categoriaAtiva === 'molecula'), 'menu → Moléculas construídas abre o painel Molécula');

/* 3) Elementos disponíveis: casas grandes; segurar A leva o átomo à bancada */
await opcao('disponiveis');
conferir(await ev(() => __cmvr.plat.menuD.aberto === 'disponiveis' && __cmvr.plat.menuD.painel.regioes.filter((r) => r.z).length === 23), 'Elementos disponíveis: os 23 mais usados em casas grandes');
await mirar('__cmvr.plat.menuD.centroMundo(8)');
conferir(await ev(() => __cmvr.alvo?.tipo === 'tabela' && __cmvr.alvo.z === 8 && __cmvr.alvo.fonte === __cmvr.plat.menuD), 'mirar o O nas casas grandes');
await page.screenshot({ path: 'vr5-disponiveis.png' });
const n0 = await ev(() => __cm.b.atomos.size);
await segurar(0); await espera(200);
await mirar(plano, 700);
await soltar(0); await espera(500);
const O = await ev(() => [...__cm.b.atomos.values()].find((a) => a.z === 8)?.id);
conferir(!!O && (await ev(() => __cm.b.atomos.size)) === n0 + 1, 'soltar A coloca o O na bancada');

/* 4) Propriedades dos elementos: a ficha do átomo na mira */
await opcao('propriedades');
await mirar(`__mundo(${O})`, 600);
conferir(await ev(() => __cmvr.alvo?.tipo === 'atomo' && __cmvr.plat.menuD.zFicha === 8), 'Propriedades: mirar o O mostra a ficha do oxigênio');
await mirar(`${menu}.c`, 500);
conferir(await ev(() => __cmvr.plat.menuD.zFicha === 8), 'a ficha fica ao olhar para o painel');
await page.screenshot({ path: 'vr5-propriedades.png' });

/* 5) Ferramentas químicas: os botões originais */
await apertar(1);
conferir(await ev(() => __cmvr.plat.menuD.aberto === 'menu'), 'B volta ao menu');
await opcao('ferramentas');
await page.screenshot({ path: 'vr5-ferramentas.png' });
await clicarPainel(menu, '(el) => el && el.dataset && el.dataset.modo === "polaridade"', 'Polaridade (ferramentas)');
conferir(await ev(() => __cm.api.labEl.dataset.modo === 'polaridade'), 'Ferramentas → Polaridade muda o modo do laboratório');
await clicarPainel(menu, '(el) => el && el.dataset && el.dataset.modo === "construir"', 'Geometria (ferramentas)');
const n1 = await ev(() => __cm.b.atomos.size);
await clicarPainel(menu, '(el) => el && el.id === "cm-desfazer"', 'Desfazer (ferramentas)');
conferir(await ev((n) => __cm.b.atomos.size === n - 1, n1), 'Ferramentas → Desfazer tira o O');
await clicarPainel(menu, '(el) => el && el.id === "cm-refazer"', 'Refazer (ferramentas)');
conferir(await ev((n) => __cm.b.atomos.size === n, n1), 'Ferramentas → Refazer devolve o O');
await clicarPainel(menu, '(r) => r === "ex"', 'Exemplos (ferramentas)');
conferir(await ev(() => __cmvr.plat.menu === 'ex' && !__cmvr.plat.menuD.visivel), 'Ferramentas → Exemplos abre o menu de exemplos');
await apertar(1);

/* 6) Configurações: valem na hora e ficam guardadas */
await opcao('config');
await page.screenshot({ path: 'vr5-config.png' });
await clicarPainel(menu, '(r) => r === "cfg:tamanho:+"', 'Tamanho +');
await espera(200);
conferir(await ev(() => __cmvr.ajustes.tamanho === 0.45 && __cmvr.banc.escala === 0.45), 'Tamanho + aumenta as moléculas na hora', await ev(() => __cmvr.banc.escala));
await clicarPainel(menu, '(r) => r === "cfg:andar:t"', 'Modo de andar');
conferir(await ev(() => __cmvr.loc.modo === 'teleporte'), 'Modo de andar passa a teleporte');
await clicarPainel(menu, '(r) => r === "cfg:luz:+"', 'Brilho +');
await clicarPainel(menu, '(r) => r === "cfg:reduzir:t"', 'Reduzir estímulos');
await clicarPainel(menu, '(r) => r === "cfg:sentado:t"', 'Posição');
conferir(await ev(() => __cmvr.sessao.alturaOlhos === 1.2), 'Sentado baixa a altura dos olhos');
await clicarPainel(menu, '(r) => r === "cfg:ipd:+"', 'Distância entre as lentes +');
conferir(await ev(() => Math.abs(__cmvr.sessao.ajustes.ipd - 0.066) < 1e-9), 'a distância entre as lentes muda o estéreo na hora');
const salvo = await ev(() => JSON.parse(localStorage.getItem('diario-bns-vr-ajustes')));
conferir(salvo.tamanho === 0.45 && salvo.andar === 'teleporte' && salvo.luz === 1.2 && salvo.reduzir === true && salvo.sentado === true, 'configurações guardadas no aparelho', JSON.stringify(salvo));
await clicarPainel(menu, '(r) => r === "cfg:qualidade:t"', 'Qualidade');
conferir(await ev(() => document.querySelector('#cm-qualidade').value === 'alto' && __cmvr.qualidade.nivel === 'alto'), 'Qualidade → Alto: a mesma escolha do painel Exibir do laboratório');
await clicarPainel(menu, '(r) => r === "cfg:qualidade:t"', 'Qualidade');
await clicarPainel(menu, '(r) => r === "cfg:qualidade:t"', 'Qualidade');
conferir(await ev(() => __cmvr.qualidade.nivel === 'baixo' && __cmvr.nivel === 'baixo' && __cmvr.qualidade.params.amostras === 0 && __cm.palco.dpr === Math.min(devicePixelRatio, 2)), 'Qualidade → Econômico: corta efeitos, não a resolução');
await clicarPainel(menu, '(r) => r === "cfg:qualidade:t"', 'Qualidade');
conferir(await ev(() => document.querySelector('#cm-qualidade').value === 'auto'), 'Qualidade volta a Automática');
// desfaz para as próximas verificações
for (const r of ['cfg:tamanho:-', 'cfg:andar:t', 'cfg:andar:t', 'cfg:luz:-', 'cfg:reduzir:t', 'cfg:sentado:t', 'cfg:ipd:-']) await clicarPainel(menu, `(x) => x === "${r}"`, r);
conferir(await ev(() => __cmvr.loc.modo === 'continuo' && __cmvr.ajustes.tamanho === 0.4 && !__cmvr.ajustes.sentado), 'configurações de volta ao padrão');

/* 7) Calibração dentro do óculos */
await opcao('config'); await clicarPainel(menu, '(r) => r === "calib"', 'Ajustes: calibrar o controle');
conferir(await ev(() => __cmvr.plat.menuD.calibrando && __cmvr.plat.menuD.calib.acao === 'A'), 'Calibração começa pelo A');
await espera(400);
await page.screenshot({ path: 'vr5-calib.png' });
await apertar(7); await espera(900);
conferir(await ev(() => __cmvr.plat.menuD.calib.escolhas.A === 'gp:b7' && __cmvr.plat.menuD.calib.acao === 'B'), 'botão 7 reconhecido para A; passo seguinte');
const nCal = await ev(() => __cm.b.atomos.size);
await ev(() => { __cmvr.plat.menuD.calib.espera = 300; }); // os demais passos sem resposta: avançam sozinhos
await page.waitForFunction(() => __cmvr.plat.menuD.calib.fim, null, { timeout: 15000 });
conferir(await ev((n) => __cm.b.atomos.size === n && __cmvr.plat.menuD.aberto === 'calib', nCal), 'durante a calibração nenhum botão age no laboratório');
conferir(await ev(() => __cmvr.entrada.mapa.A[0] === 'gp:b7' && !__cmvr.entrada.mapa.A.includes('gp:b0') && __cmvr.entrada.mapa.B.includes('gp:b1')), 'mapa salvo: A = botão 7; B como antes');
conferir(await ev(() => !!JSON.parse(localStorage.getItem('diario-bns-vr-controle') || '{}')['VR BOX teste']), 'calibração guardada para este controle');
await espera(300);
await page.screenshot({ path: 'vr5-calib-resumo.png' });
// o novo A (botão 7) escolhe "Restaurar o padrão"
const pr = await ev(() => __regiao(__cmvr.plat.menuD.painel, (r) => r === 'calib:padrao'));
await mirar(JSON.stringify(pr));
await apertar(7);
conferir(await ev(() => __cmvr.entrada.mapa.A[0] === 'gp:b0' && __cmvr.plat.menuD.aberto === 'menu'), 'com o novo A: Restaurar o padrão');

/* 8) Tutorial */
await clicarPainel(menu, '(r) => r === "tutorial"', 'Tutorial');
conferir(await ev(() => __cmvr.plat.tutorial.ativo && !__cmvr.plat.menuD.visivel), 'menu → Tutorial começa');
await espera(2400);
conferir(await ev(() => __cmvr.plat.tutorial.passo.titulo === 'Painel Elementos'), 'passo 1 (mira) concluído ao olhar em volta');
await mirar('__cmvr.plat.tutorial.painel.c', 500);
await page.screenshot({ path: 'vr5-tutorial.png' });
await apertar(2); await espera(2200);
conferir(await ev(() => __cmvr.plat.tutorial.passo.titulo === 'Escolha um elemento'), 'C conclui o passo 2');
if (!(await ev(() => __cmvr.plat.categoriaAtiva === 'elementos'))) await apertar(2);
await mirar('__cmvr.tabela.centroMundo(1)');
await segurar(0); await espera(200); await mirar(plano, 700); await soltar(0); await espera(2400);
conferir(await ev(() => __cmvr.plat.tutorial.passo.titulo === 'Faça uma ligação'), 'colocar um átomo conclui o passo 3');
conferir(await ev(() => __cmvr.plat.pop.visivel), 'o H caiu sobre o O: a janela de ligação do laboratório abriu');
await apertar(5); await espera(2400);
conferir(await ev(() => __cmvr.plat.tutorial.passo.titulo === 'Mova e gire'), 'R1 liga os átomos e conclui o passo 4');
await clicarPainel('__cmvr.plat.tutorial.painel', '(r) => r === "tut:pular"', 'Pular passo');
conferir(await ev(() => __cmvr.plat.tutorial.passo.titulo === 'Exemplos prontos'), 'Pular passo');
await clicarPainel('__cmvr.plat.tutorial.painel', '(r) => r === "tut:sair"', 'Sair do tutorial');
conferir(await ev(() => !__cmvr.plat.tutorial.ativo), 'Sair do tutorial');

/* 9) qualidade automática: quadros lentos baixam o nível */
await ev(() => { const q = __cmvr.qualidade; q.escolher('auto'); q.irPara(0); let t = performance.now(); for (let i = 0; i < 400; i++) { t += 40; q.desenhou(t); } });
conferir(await ev(() => __cmvr.qualidade.nivel !== 'alto' && __cmvr.nivel === __cmvr.qualidade.nivel), 'quadros lentos baixam a qualidade sozinhos', await ev(() => __cmvr.qualidade.nivel));

/* 10) Sair do VR pelo menu */
await opcao('sair');
await espera(700);
conferir(await ev(() => !document.documentElement.classList.contains('cm-vr-ativo') && !!document.querySelector('#cm-palco #cm-canvas') && __cm.palco.q === __cm.api.qualidade), 'menu → Sair do VR volta ao computador (canvas e qualidade do laboratório)');
conferir(erros.length === 0, 'nenhum erro no console', erros.slice(0, 3).join(' | '));
writeFileSync('verificar-vr5.json', JSON.stringify({ ok, falhas }, null, 1));
console.log(`OK ${ok.length} · FALHAS ${falhas.length}`);
for (const f of falhas) console.log('✗', f);
await browser.close();
