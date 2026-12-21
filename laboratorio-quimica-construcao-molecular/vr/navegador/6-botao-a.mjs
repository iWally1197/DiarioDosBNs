// Laboratório VR de Química — navegador 6/6: controle VR Box (18/12/2026).
// Teste principal do pedido (modo padrão desde 18/12: apertar A pega, apertar de novo solta): aponte o ponto branco
// para um carbono, aperte A, mexa a cabeça, o carbono acompanha a mira; posicione perto de outro átomo, aperte A de
// novo e o carbono fica exatamente onde foi solto. O modo "segurar A" também é conferido no fim. Repetido com O e H,
// com um átomo ligado (só ele se move), com B cancelando, com o 360° andando enquanto segura, e mais: toque
// rápido = selecionar, A sem alvo não faz nada, avisos de conexão, faixa de dicas e a tela "Testar o controle".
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
  window.__pad = { b: new Set(), e: [0, 0, 0, 0], ligado: true };
  const pad = () => ({ id: 'VR BOX teste', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(), buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: window.__pad.b.has(i), value: window.__pad.b.has(i) ? 1 : 0 })), axes: [...window.__pad.e] });
  Object.defineProperty(Navigator.prototype, 'getGamepads', { value: () => (window.__pad.ligado ? [pad()] : []), configurable: true });
  window.__mirar = (p) => {
    const vr = window.__cmvr, c = vr.cab.pos, d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], L = Math.hypot(...d);
    const yaw = Math.atan2(-d[0], -d[2]) - vr.sessao.corpo.rumo, pitch = Math.asin(d[1] / L), a = vr.cabeca.arraste;
    vr.cabeca.girarPor(-yaw - a.yaw, -pitch - a.pitch);
  };
  window.__mundo = (id) => { const vr = window.__cmvr, p = __cm.b.atomo(id).p, M = vr.banc.M; return [M[0] * p[0] + M[12], M[5] * p[1] + M[13], M[10] * p[2] + M[14]]; };
  /* distância (m) do centro do átomo à linha da mira */
  window.__foraDaMira = (id) => {
    const vr = window.__cmvr, p = __mundo(id), o = vr.cab.pos, f = vr.cab.fwd, d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    const t = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
    return Math.hypot(d[0] - f[0] * t, d[1] - f[1] * t, d[2] - f[2] * t);
  };
});
const page = await ctx.newPage(); ouvir(page);
const espera = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
const mirar = async (expr, ms = 450) => { await page.evaluate(`__mirar(${expr})`); await espera(ms); };
const segurar = (b) => ev((b) => window.__pad.b.add(b), b);
const soltar = (b) => ev((b) => window.__pad.b.delete(b), b);
const apertar = async (b) => { await segurar(b); await espera(130); await soltar(b); await espera(250); };
const pos = (id) => ev((id) => [...__cm.b.atomo(id).p], id);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/* gira a cabeça aos poucos (como uma pessoa), mirando pontos à direita/acima do átomo */
const virarCabeca = async (id, dx, dy, passos = 4) => {
  for (let i = 1; i <= passos; i++) await mirar(`(() => { const p = __mundo(${id}); return [p[0] + ${dx / passos}, p[1] + ${dy / passos}, p[2]]; })()`, 220);
};

/* ---------- 0) a tela "Testar o controle" da preparação ---------- */
await page.goto(BASE + '?modalidade=vr');
await page.waitForSelector('.cmvr-prep');
// o "voltar" (B do controle no Android) não tira o aluno do site
await ev(() => history.back()); await espera(500);
conferir(await ev(() => !!document.querySelector('.cmvr-prep') && /construcao-molecular/.test(location.pathname)), 'voltar na preparação: continua no site');
conferir(await ev(() => /Configurar controle VR/.test(document.querySelector('[data-item="controle"]').textContent) && /conectado/.test(document.querySelector('[data-item="controle"] span').textContent)), 'preparação: "Configurar controle VR" mostra o controle conectado');
await page.click('[data-acao="testar"]');
await page.waitForSelector('.cmvr-teste');
await espera(300);
const t0 = await ev(() => ({ estado: document.querySelector('[data-estado]').textContent, svg: !!document.querySelector('.cmvr-controle-svg [data-peca="A"]') && !!document.querySelector('[data-peca="j360"]') && !!document.querySelector('[data-peca="shoot"]') }));
conferir(/VR BOX teste/.test(t0.estado) && /17 botões, 4 eixos/.test(t0.estado), 'teste: modelo, botões e eixos reconhecidos', t0.estado);
conferir(t0.svg, 'teste: desenho do controle com 360°, A e Shoot');
await segurar(0); await espera(120);
const ta1 = await ev(() => ({ a: document.querySelector('[data-estado-a]').textContent, on: document.querySelector('[data-peca="A"]').classList.contains('is-on') }));
await espera(600);
const ta2 = await ev(() => document.querySelector('[data-estado-a]').textContent);
await soltar(0); await espera(150);
const ta3 = await ev(() => ({ a: document.querySelector('[data-estado-a]').textContent, n: document.querySelector('[data-contagem]').textContent, ok: document.querySelector('[data-teste-a-ok]').textContent, on: document.querySelector('[data-peca="A"]').classList.contains('is-on') }));
conferir(ta1.on && /pressionado|segurando/.test(ta1.a), 'teste do A: pressionar acende o A no desenho', JSON.stringify(ta1));
conferir(/segurando · 0,[5-9] s|segurando · 1/.test(ta2), 'teste do A: segurando, com o tempo', ta2);
conferir(/soltou/.test(ta3.a) && /Pressionamentos: 1 · Solturas: 1/.test(ta3.n) && /✓/.test(ta3.ok) && !ta3.on, 'teste do A: soltou; um pressionamento contado uma vez', JSON.stringify(ta3));
await apertar(2);
await ev(() => { window.__pad.e = [0, -1, 0, 0]; }); await espera(250); await ev(() => { window.__pad.e = [0, 0, 0, 0]; }); await espera(150);
const t2 = await ev(() => ({ c: document.querySelector('[data-peca="C"]').classList.contains('is-visto'), linhaC: [...document.querySelectorAll('[data-linhas] tr')].find((r) => r.querySelector('th').textContent === 'C')?.textContent, j: [...document.querySelectorAll('[data-linhas] tr')].find((r) => /360/.test(r.querySelector('th').textContent))?.textContent }));
conferir(t2.c && /funcionou/.test(t2.linhaC), 'teste: C marcado como funcionando', t2.linhaC);
conferir(/1 de 4 direções/.test(t2.j), 'teste: 360° mostra as direções já testadas', t2.j);
await ev(() => history.back()); await espera(400);
conferir(await ev(() => !!document.querySelector('.cmvr-teste') && /funcionou/.test([...document.querySelectorAll('[data-linhas] tr')].find((r) => r.querySelector('th').textContent === 'B')?.textContent || '')), 'voltar no teste: continua no site e é reconhecido como B');
await page.screenshot({ path: 'vr7-teste-controle.png', fullPage: true });
// um botão que o controle não tem aparece como não reconhecido
await ev(() => { const t = JSON.parse(localStorage.getItem('diario-bns-vr-controle') || '{}'); t['VR BOX teste'] = { '@': ['gp:b20'] }; localStorage.setItem('diario-bns-vr-controle', JSON.stringify(t)); });
await page.keyboard.press('Escape'); await espera(200);
await page.click('[data-acao="testar"]'); await page.waitForSelector('.cmvr-teste'); await espera(300);
conferir(await ev(() => /não existe neste controle/.test([...document.querySelectorAll('[data-linhas] tr')].find((r) => r.querySelector('th').textContent === '@')?.textContent)), 'teste: botão inexistente avisado claramente');
await page.click('[data-c="restaurar"]'); await espera(250);
conferir(await ev(() => !JSON.parse(localStorage.getItem('diario-bns-vr-controle') || '{}')['VR BOX teste'] && !/não existe/.test(document.querySelector('[data-linhas]').textContent)), 'teste: restaurar o mapeamento original');
await page.click('[data-c="fechar"]'); await espera(200);
conferir(await ev(() => !document.querySelector('.cmvr-teste') && !!document.querySelector('.cmvr-prep')), 'fechar o teste volta à preparação');

/* ---------- entrar no VR com C, O e H separados na bancada ---------- */
await page.click('[data-acao="entrar"]');
await page.waitForFunction(() => window.__cmvr?.fonte && window.__cmvr.cab, null, { timeout: 8000 });
await espera(500);
conferir(await ev(() => __cm.S.arrasto === 'atomo'), 'no VR, A usa a ferramenta Ajustar átomo (pega só o átomo)');
await apertar(2); // C fecha o painel Elementos: a bancada fica livre à frente

const ids = await ev(() => {
  const api = __cm.api, y = api.Y0 + 0.6, antes = new Set(__cm.b.atomos.keys());
  api.colocarAtomo(6, [-2.5, y, -1]); api.colocarAtomo(8, [2.5, y, -1]); api.colocarAtomo(1, [0, y, 2]);
  return [...__cm.b.atomos.keys()].filter((k) => !antes.has(k));
});
const [C, O, H] = ids;
await espera(900);
conferir(ids.length === 3, 'carbono, oxigênio e hidrogênio na bancada');

/* ---------- 1) teste principal: carbono ---------- */
const principal = async (id, nome, vizinho) => {
  const p0 = await pos(id), n0 = await ev(() => __cm.b.atomos.size);
  await mirar(`__mundo(${id})`, 450);
  conferir(await ev((id) => __cmvr.alvo?.tipo === 'atomo' && __cmvr.alvo.id === id && __cm.S.hover?.id === id, id), `${nome}: o ponto branco identifica e destaca o átomo`);
  await apertar(0);
  conferir(await ev((id) => __cmvr.inter.arraste?.id === id, id), `${nome}: apertar A pega o átomo (continua preso depois de soltar o botão)`);
  await virarCabeca(id, 0.6, 0.25);
  await espera(400);
  const fora = await ev((id) => __foraDaMira(id), id);
  const p1 = await pos(id);
  conferir(dist(p0, p1) > 0.5 && fora < 0.12, `${nome}: o átomo acompanha a mira ao mexer a cabeça`, `andou ${dist(p0, p1).toFixed(2)} Å · ${(fora * 100).toFixed(1)} cm fora da mira`);
  conferir(await ev(() => !!__cmvr.dicas?.texto && /A de novo para soltar/.test(__cmvr.dicas.texto)), `${nome}: dica mostra como soltar`);
  // posicionar perto do vizinho e soltar
  await mirar(`(() => { const p = __mundo(${vizinho}); return [p[0] - 0.55, p[1] + 0.15, p[2]]; })()`, 250);
  await mirar(`(() => { const p = __mundo(${vizinho}); return [p[0] - 0.5, p[1] + 0.15, p[2]]; })()`, 700);
  await apertar(0); await espera(400); // o quadro seguinte já não move nada
  const solto = await pos(id);
  await espera(1500);
  const depois = await pos(id), pv = await pos(vizinho);
  conferir(await ev(() => !__cmvr.inter.arraste && !__cm.S.drag), `${nome}: apertar A de novo solta o átomo`);
  conferir(dist(solto, depois) < 1e-6, `${nome}: fica exatamente onde foi solto`, `${dist(solto, depois).toExponential(1)} Å depois de 1,5 s`);
  conferir(await ev(() => __cm.b.atomos.size) === n0, `${nome}: nenhum átomo duplicado`);
  const rr = await ev(([a, b]) => { return [__cm.b.atomo(a).z, __cm.b.atomo(b).z]; }, [id, vizinho]);
  conferir(dist(depois, pv) > 0.7, `${nome}: perto do outro átomo, sem atravessá-lo`, `${dist(depois, pv).toFixed(2)} Å entre os centros (z ${rr.join(', ')})`);
};
await principal(C, 'Carbono', O);
await page.screenshot({ path: 'vr7-carbono.png' });
await principal(O, 'Oxigênio', H);
await principal(H, 'Hidrogênio', C);

/* ---------- 2) B cancela o movimento ---------- */
{
  const p0 = await pos(C), pilha = await ev(() => __cm.S.pilha.length), lig = await ev(() => __cm.b.ligacoes.size);
  await mirar(`__mundo(${C})`, 400);
  await apertar(0);
  await virarCabeca(C, -0.8, 0.2);
  await apertar(1); await espera(400);
  const p1 = await pos(C);
  conferir(dist(p0, p1) < 1e-9, 'B durante o movimento: o átomo volta à posição anterior', `${dist(p0, p1)} Å`);
  conferir(await ev(() => __cm.S.pilha.length) === pilha && await ev(() => __cm.b.ligacoes.size) === lig, 'cancelar não deixa passo no Desfazer nem mexe nas ligações');
  conferir(/cancelado/i.test(await ev(() => __cmvr.ultimoAviso)), 'cancelar avisa no óculos');
}

/* ---------- 3) toque rápido seleciona; A sem alvo não faz nada ---------- */
{
  const p0 = await pos(O);
  await mirar(`__mundo(${O})`, 400);
  await apertar(0); await apertar(0);
  conferir(await ev((o) => __cm.S.sel.has(o), O) && dist(p0, await pos(O)) < 1e-9, 'pegar e soltar sem mexer = selecionar, sem mover');
  await mirar('[0, 6, -3]', 400); // olhando para o alto, longe de tudo
  const n = await ev(() => __cm.b.atomos.size);
  await segurar(0); await espera(300);
  conferir(await ev(() => !__cmvr.inter.arraste && !__cmvr.inter.transporte && !__cm.S.drag), 'A sem átomo na mira não pega nada');
  await soltar(0); await espera(200);
  conferir(await ev(() => __cm.b.atomos.size) === n, 'A sem alvo não cria nada');
}

/* ---------- 4) átomo ligado: só ele se move ---------- */
{
  await ev(([o, h]) => { __cm.b.adicionarLigacao(o, h, 'covalente', 1); __cm.b.mudou(); }, [O, H]);
  await espera(1200);
  const pO = await pos(O), L0 = dist(await pos(O), await pos(H)), pH0 = await pos(H);
  await mirar(`__mundo(${H})`, 450);
  await apertar(0);
  await virarCabeca(H, 0.4, 0.4);
  await apertar(0); await espera(60);
  const pH = await pos(H), L1 = dist(await pos(O), pH);
  await espera(1500);
  const pH2 = await pos(H);
  conferir(dist(pO, await pos(O)) < 1e-6, 'átomo ligado: só ele se move (o vizinho fica)');
  conferir(Math.abs(L1 - L0) < 0.02 && dist(pH0, pH) > 0.2, 'átomo ligado: gira em volta do vizinho mantendo a ligação', `${L0.toFixed(3)} → ${L1.toFixed(3)} Å`);
  conferir(dist(pH, pH2) < 1e-6 && dist(pO, await pos(O)) < 1e-6, 'átomo ligado: continua onde foi solto depois de 1,5 s');
}

/* ---------- 5) botão 360°: anda sempre, até no teleporte e levando um átomo ---------- */
{
  await ev(() => { __cmvr.loc.modo = 'teleporte'; __cmvr.sessao.corpo.pos = [0, 0, 0]; });
  await mirar('[0, 1.4, -6]', 300);
  await ev(() => { window.__pad.e = [0, -1, 0, 0]; }); await espera(700); await ev(() => { window.__pad.e = [0, 0, 0, 0]; }); await espera(300);
  const c = await ev(() => __cmvr.sessao.corpo.pos.slice());
  conferir(c[2] < -0.3, '360° anda no modo teleporte', JSON.stringify(c.map((x) => +x.toFixed(2))));
  await ev(() => { __cmvr.loc.modo = 'continuo'; });
  const p0 = await pos(C);
  await mirar(`__mundo(${C})`, 400);
  await apertar(0);
  const corpo0 = await ev(() => __cmvr.sessao.corpo.pos.slice());
  await ev(() => { window.__pad.e = [-1, 0, 0, 0]; }); await espera(700); await ev(() => { window.__pad.e = [0, 0, 0, 0]; }); await espera(400);
  const corpo1 = await ev(() => __cmvr.sessao.corpo.pos.slice()), fora = await ev((c) => __foraDaMira(c), C);
  await apertar(0); await espera(300);
  conferir(dist(corpo0, corpo1) > 0.3 && dist(p0, await pos(C)) > 0.3 && fora < 0.12, 'segurando A, o 360° anda e o átomo vai junto na mira', `corpo ${dist(corpo0, corpo1).toFixed(2)} m`);
}

/* ---------- 6) controle desconectado e conectado de novo ---------- */
await ev(() => { window.__pad.ligado = false; }); await espera(500);
conferir(/desconectado/i.test(await ev(() => __cmvr.ultimoAviso)), 'aviso no óculos: controle desconectado');
await ev(() => { window.__pad.ligado = true; }); await espera(500);
conferir(/Controle VR Box conectado/.test(await ev(() => __cmvr.ultimoAviso)), 'aviso no óculos: "Controle VR Box conectado"');

/* ---------- 7) dicas dos botões: aparecem e dá para ocultar ---------- */
await mirar('[0, 6, -3]', 400);
conferir(await ev(() => /360° anda/.test(__cmvr.dicas.texto) && __cmvr.dicas.alfa > 0.5), 'faixa de dicas à vista');
await ev(() => { __cmvr.ajustes.dicas = false; }); await espera(600);
conferir(await ev(() => __cmvr.dicas.alfa < 0.1), 'dicas ocultáveis (Configurações)');

/* ---------- 8) voltar dentro do VR = B (fecha o painel), sem sair ---------- */
await apertar(2); // C abre o painel Elementos
const abriu = await ev(() => __cmvr.plat.categoriaAtiva === 'elementos');
await ev(() => history.back()); await espera(500);
conferir(abriu && await ev(() => document.documentElement.classList.contains('cm-vr-ativo') && !__cmvr.plat.categoriaAtiva), 'voltar no VR: continua no VR e age como B (fecha o painel)');

/* ---------- 9) modo "segurar A" (Configurações → Pegar com o A) continua funcionando ---------- */
{
  await ev(() => { __cmvr.ajustes.pegarA = 'segurar'; __cmvr.ajustes.dicas = true; });
  await mirar(`__mundo(${C})`, 450);
  const p0 = await pos(C);
  await segurar(0); await espera(90);
  const pegou = await ev((c) => __cmvr.inter.arraste?.id === c, C);
  await virarCabeca(C, 0.5, 0.2);
  await soltar(0); await espera(400);
  const p1 = await pos(C); await espera(800);
  conferir(pegou && dist(p0, p1) > 0.3 && !(await ev(() => !!__cmvr.inter.arraste)) && dist(p1, await pos(C)) < 1e-6, 'modo segurar: segurar A pega, soltar coloca e o átomo fica');
  await ev(() => { __cmvr.ajustes.pegarA = 'alternar'; });
}

/* ---------- sair: a ferramenta do computador volta ---------- */
await page.keyboard.press('Escape'); await espera(900);
conferir(await ev(() => !history.state?.cmvrTrava && !/modalidade=/.test(location.search)), 'ao sair, a entrada extra do histórico some e o endereço fica limpo', await ev(() => location.search));
conferir(await ev(() => !document.documentElement.classList.contains('cm-vr-ativo') && __cm.S.arrasto === 'estrutura'), 'ao sair, a ferramenta do computador volta a Mover');
conferir(erros.length === 0, 'nenhum erro no console', erros.slice(0, 3).join(' | '));
writeFileSync('verificar-vr7.json', JSON.stringify({ ok, falhas }, null, 1));
console.log(`OK ${ok.length} · FALHAS ${falhas.length}`);
for (const f of falhas) console.log('✗', f);
await browser.close();
