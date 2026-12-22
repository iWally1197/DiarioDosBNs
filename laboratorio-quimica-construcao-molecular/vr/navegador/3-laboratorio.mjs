// Laboratório VR de Química — navegador 3/5: o VR é o laboratório do computador (espaço, painéis espelhados, água pela janela de ligação).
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

/* 0) referência: o laboratório do computador com a água */
{
  const p = await browser.newPage({ viewport: { width: 1280, height: 640 } });
  ouvir(p);
  await p.goto(BASE + '?modalidade=padrao&exemplo=h2o');
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('.tut-btn-discreto, .tut-x')?.click(); document.querySelector('[data-categoria="elementos"].pnl-categoria')?.click(); document.querySelector('#cm-lab').scrollIntoView(); });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: 'cmp-computador.png' });
  await p.close();
}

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

/* 1) o espaço é o do laboratório: sem sala/mesa; grade no chão; painéis do laboratório em volta */
const amb = await ev(() => ({ cena: Object.keys(__cmvr.cena).filter((k) => /pecas|cubo|mesa|sala/i.test(k)), chao: __cmvr.banc.M[13], tamanho: __cmvr.banc.escala, cat: __cmvr.plat.categoriaAtiva, tabela: __cmvr.tabela.visivel, doca: __cmvr.plat.doca.visivel, ferr: __cmvr.plat.ferr.visivel, barra: __cmvr.plat.barra.visivel }));
conferir(amb.cena.length === 0, 'sem sala, mesa ou móveis no ambiente', amb.cena.join());
conferir(Math.abs(amb.chao) < 1e-6 && amb.tamanho >= 0.3, 'grade da bancada no chão, em escala gigante', `${amb.tamanho} m/Å`);
conferir(amb.cat === 'elementos' && amb.tabela && amb.doca && amb.ferr && amb.barra, 'barra, doca, painel Elementos e ferramentas à vista (como no computador)', JSON.stringify(amb));

/* 2) água pelo painel Elementos e pela janela de ligação original */
await mirar('__cmvr.tabela.centroMundo(8)');
conferir(await ev(() => __cmvr.alvo?.tipo === 'tabela' && __cmvr.alvo.z === 8), 'mirar o O na tabela completa');
await page.screenshot({ path: 'vr4-elementos.png' });
await segurar(0); await espera(200);
await mirar('(() => { const M = __cmvr.banc.M; return [M[12], __cm.api.Y0 * M[5], M[14]]; })()', 700);
conferir(await ev(() => __cmvr.inter.transporte?.valido), 'levando o O sobre a bancada (plano de colocação do laboratório)');
await soltar(0); await espera(500);
const O = await ev(() => [...__cm.b.atomos.values()].find((a) => a.z === 8)?.id);
conferir(!!O, 'soltar A coloca o O na bancada');
conferir(/Oxigênio/.test(await ev(() => __cmvr.ultimoAviso || '')), 'a mensagem do laboratório aparece dentro do óculos', await ev(() => __cmvr.ultimoAviso));
// H pelos "Mais usados"
await mirar('__cmvr.tabela.centroRapidoMundo(1)');
conferir(await ev(() => __cmvr.alvo?.tipo === 'tabela' && __cmvr.alvo.z === 1 && __cmvr.alvo.rapido), 'mirar o H em "Mais usados"');
await segurar(0); await espera(200);
await mirar(`__mundo(${O})`, 700);
await soltar(0); await espera(600);
const pop = await ev(() => ({ dom: !document.querySelector('#cm-pop').hidden, vr: __cmvr.plat.pop.visivel, txt: document.querySelector('#cm-pop').textContent.replace(/\s+/g, ' ').slice(0, 80) }));
conferir(pop.dom && pop.vr, 'soltar sobre o O abre a MESMA janela de ligação do laboratório, espelhada no óculos', pop.txt);
await mirar(`__cmvr.plat.pop.c`, 500);
await page.screenshot({ path: 'vr4-ligacao.png' });
await apertar(5); // R1: a mais adequada
conferir(await ev(() => __cm.b.ligacoes.size === 1 && document.querySelector('#cm-pop').hidden), 'R1 confirma a opção "mais adequada" da janela do laboratório');
// segundo H: escolhendo a opção com a mira + A
await mirar('__cmvr.tabela.centroMundo(1)');
await segurar(0); await espera(200);
await mirar(`__mundo(${O})`, 700);
await soltar(0); await espera(600);
await clicarPainel('__cmvr.plat.pop', '(el) => el && el.classList && el.classList.contains("cm-pop-op") && !!el.querySelector("em")', 'Covalente simples (mais adequada)');
await espera(2500);
const agua = await ev(() => ({ r: __cm.resumo()[0], ang: [...document.querySelectorAll('#cm-painel-corpo li')].map((l) => l.textContent).join(' ') }));
conferir(agua.r?.nome === 'Água' && agua.r?.formula === 'H₂O', 'água (H₂O) montada na bancada do laboratório', JSON.stringify(agua.r));
conferir(/104,5°/.test(agua.ang), 'geometria do laboratório: 104,5° na bancada');

/* 3) doca: Molécula → o painel de propriedades do laboratório */
await clicarPainel('__cmvr.plat.doca', '(el) => el && el.dataset && el.dataset.categoria === "molecula"', 'Molécula (doca)');
await espera(500);
const mol = await ev(() => ({ cat: __cmvr.plat.categoriaAtiva, vis: __cmvr.plat.categoria.visivel, tem: __cmvr.plat.categoria.regioes.length }));
conferir(mol.cat === 'molecula' && mol.vis, 'painel Molécula aberto no óculos', JSON.stringify(mol));
await mirar('__cmvr.plat.categoria.c', 600);
await page.screenshot({ path: 'vr4-molecula.png' });
// o painel é longo como no computador: joystick para baixo, mirando o painel, rola o conteúdo
const rol0 = await ev(() => __cmvr.plat.categoria.rolagem);
await ev(() => { window.__pad.e = [0, 1, 0, 0]; }); await espera(1400); await ev(() => { window.__pad.e = [0, 0, 0, 0]; }); await espera(300);
conferir(await ev((r) => __cmvr.plat.categoria.rolagem > r + 200, rol0), 'joystick sobre o painel rola o conteúdo');
// as letras são grandes: rola mais até o botão aparecer
for (let i = 0; i < 8 && !await ev(() => !!__regiao(__cmvr.plat.categoria, (el) => el && el.dataset && el.dataset.acao === 'ver-polaridade')); i++) {
  await ev(() => { window.__pad.e = [0, 1, 0, 0]; }); await espera(700); await ev(() => { window.__pad.e = [0, 0, 0, 0]; }); await espera(400);
}
// botão do painel: "Ver dipolos e cargas na bancada" → modo Polaridade (mesma função do computador)
await clicarPainel('__cmvr.plat.categoria', '(el) => el && el.dataset && el.dataset.acao === "ver-polaridade"', 'Ver dipolos e cargas na bancada');
conferir(await ev(() => __cm.S.modo === 'polaridade'), 'botão do painel Molécula muda o modo para Polaridade');
await espera(400);
// barra superior: Geometria
await clicarPainel('__cmvr.plat.barra', '(el) => el && el.dataset && el.dataset.modo === "construir"', 'Geometria (barra)');
conferir(await ev(() => __cm.S.modo === 'construir'), 'barra superior: Geometria');
await clicarPainel('__cmvr.plat.barra', '(el) => el && el.dataset && el.dataset.modo === "forcas"', 'Forças intermoleculares (barra)');
conferir(await ev(() => __cm.S.modo === 'forcas'), 'barra superior: Forças intermoleculares');
await clicarPainel('__cmvr.plat.barra', '(el) => el && el.dataset && el.dataset.modo === "construir"', 'Geometria (barra)');

/* 4) Exibir: os mesmos botões de camadas; câmera adaptada ao VR */
await clicarPainel('__cmvr.plat.doca', '(el) => el && el.dataset && el.dataset.categoria === "exibir"', 'Exibir (doca)');
await espera(400);
const pares0 = await ev(() => __cm.S.mostrarPares);
await clicarPainel('__cmvr.plat.categoria', '(el) => el && el.id === "cm-t-pares"', 'Pares de elétrons');
conferir(await ev((p0) => __cm.S.mostrarPares === !p0, pares0), 'Exibir → Pares de elétrons liga/desliga no laboratório');
await mirar('__cmvr.plat.categoria.c', 500);
await page.screenshot({ path: 'vr4-exibir.png' });
await clicarPainel('__cmvr.plat.categoria', '(el) => el && el.classList && el.classList.contains("pnl-secao-botao") && /Câmera/.test(el.textContent)', 'seção Câmera');
const t0 = await ev(() => __cmvr.ajustes.tamanho);
await clicarPainel('__cmvr.plat.categoria', '(el) => el && el.id === "cm-zoom-mais"', 'Aproximar');
conferir(await ev((t) => __cmvr.ajustes.tamanho > t, t0), 'Câmera → Aproximar aumenta as moléculas no VR');
await clicarPainel('__cmvr.plat.categoria', '(el) => el && el.id === "cm-zoom-menos"', 'Afastar');

/* 5) Exemplos (barra) → CO₂; Desfazer (ferramentas) */
await clicarPainel('__cmvr.plat.barra', '(el) => el === "ex"', 'Exemplos (barra)');
conferir(await ev(() => __cmvr.plat.menuEx.visivel), 'menu Exemplos aberto');
await mirar('__cmvr.plat.menuEx.c', 500);
await page.screenshot({ path: 'vr4-exemplos.png' });
const n0 = await ev(() => __cm.b.atomos.size);
await clicarPainel('__cmvr.plat.menuEx', '(el) => el && el.dataset && el.dataset.ex === "co2"', 'CO₂ (Exemplos)');
await espera(600);
conferir(await ev((n) => __cm.b.atomos.size === n + 3 && !__cmvr.plat.menuEx.visivel, n0), 'exemplo CO₂ inserido pela função do laboratório');
await clicarPainel('__cmvr.plat.ferr', '(el) => el && el.id === "cm-desfazer"', 'Desfazer (ferramentas)');
conferir(await ev((n) => __cm.b.atomos.size === n, n0), 'Desfazer da barra de ferramentas');
await clicarPainel('__cmvr.plat.ferr', '(el) => el && el.dataset && el.dataset.arrasto === "girar"', 'Girar (ferramentas)');
conferir(await ev(() => __cm.S.arrasto === 'girar'), 'ferramenta Girar selecionada');
await clicarPainel('__cmvr.plat.ferr', '(el) => el && el.dataset && el.dataset.arrasto === "estrutura"', 'Mover (ferramentas)');
await mirar('__cmvr.plat.ferr.c', 400);
await page.screenshot({ path: 'vr4-ferramentas.png' });

/* 6) bancada: clique (A rápido) seleciona; segurar A arrasta */
await mirar(`__mundo(${O})`, 500);
await apertar(0);
conferir(await ev((o) => __cm.S.sel.has(o), O), 'A rápido num átomo = clique do laboratório (seleciona)');
const c0 = await ev(() => { const a = [...__cm.b.atomos.values()]; return a.reduce((s, x) => s.map((k, i) => k + x.p[i] / a.length), [0, 0, 0]); });
await mirar(`__mundo(${O})`, 300);
await segurar(0); await espera(200);
for (let i = 1; i <= 3; i++) await mirar(`(() => { const p = __mundo(${O}); return [p[0] + 0.2, p[1], p[2]]; })()`, 300);
await soltar(0); await espera(400);
const c1 = await ev(() => { const a = [...__cm.b.atomos.values()]; return a.reduce((s, x) => s.map((k, i) => k + x.p[i] / a.length), [0, 0, 0]); });
conferir(c1[0] - c0[0] > 0.6, 'segurar A arrasta a molécula na bancada', `${c0[0].toFixed(2)} → ${c1[0].toFixed(2)} Å`);

/* 7) C, D e B; teleporte na grade */
await apertar(2);
conferir(await ev(() => __cmvr.plat.categoriaAtiva === 'elementos'), 'C abre o painel Elementos');
await apertar(2);
conferir(await ev(() => !__cmvr.plat.categoriaAtiva), 'C fecha o painel Elementos');
await apertar(3);
conferir(await ev(() => __cmvr.plat.menuD.visivel), 'D abre o menu do laboratório');
await apertar(3);
conferir(await ev(() => !__cmvr.plat.menuD.visivel), 'D fecha o menu');
await clicarPainel('__cmvr.plat.doca', '(id) => id === "ocultar"', 'Ocultar (doca)');
conferir(await ev(() => __cmvr.plat.oculto && !__cmvr.plat.doca.visivel), 'Ocultar esconde os painéis');
await apertar(3);
conferir(await ev(() => !__cmvr.plat.oculto && __cmvr.plat.doca.visivel && !__cmvr.plat.menuD.visivel), 'com os painéis ocultos, D mostra de novo');
await apertar(2); await apertar(1);
conferir(await ev(() => !__cmvr.plat.categoriaAtiva), 'B fecha o painel aberto');
const pos0 = await ev(() => __cmvr.sessao.corpo.pos.slice());
await mirar('[1.5, 0, -1.5]', 400);
conferir(await ev(() => !!__cmvr.tel), 'mira na grade marca o destino do teleporte');
await apertar(0); await espera(500);
const pos1 = await ev(() => __cmvr.sessao.corpo.pos.slice());
conferir(Math.hypot(pos1[0] - pos0[0], pos1[2] - pos0[2]) > 1, 'A na grade teleporta', JSON.stringify(pos1.map((x) => +x.toFixed(2))));
await ev(() => { __cmvr.sessao.corpo.pos = [0, 0, 0]; });
await ev(() => { const c = __cmvr.cabeca, a = c.arraste; c.girarPor(0 - a.yaw, 0.14 - a.pitch); });
await espera(1200);
await page.screenshot({ path: 'cmp-vr.png' });

/* 8) sair: a mesma bancada no computador */
await page.keyboard.press('Escape'); await espera(700);
conferir(await ev(() => !document.documentElement.classList.contains('cm-vr-ativo') && __cm.resumo()[0]?.nome === 'Água' && !!document.querySelector('#cm-palco #cm-canvas')), 'ao sair, a água está no laboratório do computador e o canvas voltou ao lugar');
conferir(erros.length === 0, 'nenhum erro no console', erros.slice(0, 3).join(' | '));
writeFileSync('verificar-vr4.json', JSON.stringify({ ok, falhas }, null, 1));
console.log(`OK ${ok.length} · FALHAS ${falhas.length}`);
for (const f of falhas) console.log('✗', f);
await browser.close();
