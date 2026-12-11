/* Diário dos BNs — painel inferior de instrumentos do Laboratório de Relatividade Geral.
   Abas: "Gráficos" (dados registrados da simulação: posição, velocidade, energia, distância, trajetória, precessão,
   relógio) e o instrumento do experimento aberto (gráfico próprio, relógios, lente gravitacional, ondas da binária).
   Todo gráfico tem zoom, leitura de pontos, pausa, limpeza, CSV e tabela equivalente. Fica no mesmo lugar do Centro
   de Controle: abrir um fecha o outro. */

import { K } from '../fisica/constantes.js';
import { frequenciaPorTempoRestante, massaChirp, frequenciaOndas, separacaoFinalModelo } from '../fisica/ondas.js';
import { ceu, raiosLaterais } from '../experimentos/lente.js';
import { Grafico } from './grafico.js';
import { paraCsv, baixarTexto, nomeArquivo, tabelaHtml } from './dados.js';
import { h, preencher, novoId } from './dom.js';
import { num, cientifico } from './formatos.js';
import { duracao, angulo } from '../experimentos/comum.js';

/* ---------- unidades para os eixos ---------- */
export function unidadeTempo(tMax) {
  const a = Math.abs(tMax);
  if (a >= 2 * K.ano) return { nome: 'anos', fator: K.ano };
  if (a >= 2 * K.dia) return { nome: 'dias', fator: K.dia };
  if (a >= 7200) return { nome: 'h', fator: 3600 };
  if (a >= 120) return { nome: 'min', fator: 60 };
  if (a >= 2) return { nome: 's', fator: 1 };
  if (a >= 2e-3) return { nome: 'ms', fator: 1e-3 };
  return { nome: 'μs', fator: 1e-6 };
}
export const unidadeComprimento = (L) => (L >= 0.05 * K.UA ? { nome: 'UA', fator: K.UA } : { nome: 'km', fator: 1e3 });
function unidadeAtraso(v) { const a = Math.abs(v); return a >= 1 ? { nome: 's', fator: 1 } : a >= 1e-3 ? { nome: 'ms', fator: 1e-3 } : a >= 1e-6 ? { nome: 'μs', fator: 1e-6 } : { nome: 'ns', fator: 1e-9 }; }
const escalar = (arr, f) => Float64Array.from(arr, (q) => q / f);

/* ---------- peças comuns: canvas + barra de botões + resumo + tabela ---------- */
function moldura(titulo) {
  const canvas = h('canvas', { class: 'rg-grafico', role: 'img', 'aria-label': titulo });
  const leitura = h('p', { class: 'rg-sr', 'aria-live': 'polite' });
  const grafico = new Grafico(canvas, { aoLer: (t) => { leitura.textContent = t; } });
  const resumo = h('p', { class: 'rg-resumo', 'aria-live': 'polite' });
  const tabela = h('div', { class: 'rg-tabela-dados-caixa', hidden: true });
  const estado = { pausado: false, csv: null, ultimoResumo: 0 };
  const botoes = h('div', { class: 'rg-botoes rg-grafico-botoes' },
    h('button', { type: 'button', class: 'rg-btn', onclick: () => grafico.ampliar(), 'aria-label': 'Ampliar o gráfico', texto: '＋' }),
    h('button', { type: 'button', class: 'rg-btn', onclick: () => grafico.reduzir(), 'aria-label': 'Reduzir o gráfico', texto: '－' }),
    h('button', { type: 'button', class: 'rg-btn', onclick: () => grafico.verTudo(), texto: 'Ver tudo' }),
    h('button', { type: 'button', class: 'rg-btn', 'aria-pressed': 'false', onclick: (ev) => { estado.pausado = !estado.pausado; ev.target.setAttribute('aria-pressed', String(estado.pausado)); ev.target.textContent = estado.pausado ? 'Continuar gráfico' : 'Pausar gráfico'; }, texto: 'Pausar gráfico' }),
    h('button', { type: 'button', class: 'rg-btn', onclick: () => { if (!estado.csv) return; baixarTexto(`${nomeArquivo(estado.csv.titulo)}.csv`, paraCsv(estado.csv.colunas, { notas: estado.csv.notas })); }, texto: 'Baixar dados (CSV)' }),
    h('button', { type: 'button', class: 'rg-btn', 'aria-expanded': 'false', onclick: (ev) => { tabela.hidden = !tabela.hidden; ev.target.setAttribute('aria-expanded', String(!tabela.hidden)); preencherTabela(); }, texto: 'Ver tabela' }));
  function preencherTabela() {
    if (tabela.hidden || !estado.csv) return;
    tabela.innerHTML = tabelaHtml(estado.csv.colunas, { legenda: estado.csv.titulo });
  }
  return {
    canvas, grafico, resumo, tabela, botoes, leitura, estado,
    /** Desenha o spec, guarda o CSV e atualiza o resumo (no máximo a cada 3 s, para leitores de tela). */
    mostrar(spec, csv, textoResumo) {
      if (estado.pausado) return;
      grafico.definir(spec);
      estado.csv = csv;
      const agora = performance.now();
      if (textoResumo && agora - estado.ultimoResumo > 3000) { resumo.textContent = textoResumo; estado.ultimoResumo = agora; }
      if (!tabela.hidden && agora - (estado.ultimaTabela || 0) > 2000) { estado.ultimaTabela = agora; preencherTabela(); }
    },
    destruir() { grafico.destruir(); }
  };
}

/* ---------- aba "Gráficos" (dados registrados) ---------- */
const GRANDEZAS = [
  ['distancia', 'Distância radial × tempo'], ['x', 'Posição (x) × tempo'], ['velocidade', 'Velocidade × tempo'], ['energia', 'Energia total × tempo'],
  ['trajetoria', 'Trajetória orbital (plano xy)'], ['precessao', 'Precessão do periastro'], ['atraso', 'Dilatação do tempo: relógio levado pelo corpo']
];
function painelGraficos(ctx) {
  const { sim } = ctx;
  const m = moldura('Gráfico dos dados da simulação');
  const idG = novoId('graf'), idC = novoId('graf'), idR = novoId('graf');
  const selG = h('select', { id: idG }, GRANDEZAS.map(([v, t]) => h('option', { value: v, texto: t })));
  const selC = h('select', { id: idC }), selR = h('select', { id: idR });
  const sugestoes = h('div', { class: 'rg-chips', role: 'group', 'aria-label': 'Gráficos sugeridos pelo experimento' });
  const raiz = h('div', { class: 'rg-dock-graficos' },
    sugestoes,
    h('div', { class: 'rg-grafico-controles' },
      h('label', { class: 'rg-campo', for: idG }, 'Grandeza', selG),
      h('label', { class: 'rg-campo', for: idC }, 'Corpo', selC),
      h('label', { class: 'rg-campo', for: idR }, 'Em relação a', selR),
      h('button', { type: 'button', class: 'rg-btn', onclick: () => { ctx.registro.limpar(); m.grafico.verTudo(); }, texto: 'Limpar dados' })),
    m.botoes, m.canvas, m.leitura, m.resumo, m.tabela);
  let versao = -1, chaveCorpos = '';
  const corpos = () => sim.mundo.lista();
  function opcoesCorpos() {
    const lista = corpos(), chave = lista.map((c) => `${c.id}:${c.nome}`).join('|');
    if (chave === chaveCorpos) return;
    chaveCorpos = chave;
    const c0 = selC.value, r0 = selR.value;
    preencher(selC, lista.map((c) => h('option', { value: c.id, texto: c.nome })));
    preencher(selR, h('option', { value: '', texto: 'Referencial da simulação (estrelas distantes)' }), lista.map((c) => h('option', { value: c.id, texto: c.nome })));
    if (lista.some((c) => c.id === c0)) selC.value = c0;
    if (r0 === '' || lista.some((c) => c.id === r0)) selR.value = r0;
    if (!selR.value && lista.length > 1 && !r0) { const dom = [...lista].sort((a, b) => b.m - a.m)[0]; if (dom.id !== selC.value) selR.value = dom.id; }
  }
  function sugerir(series, ex) {
    preencher(sugestoes, (series || []).map((s) => h('button', { type: 'button', class: 'rg-chip', onclick: () => aplicar(s, ex), texto: GRANDEZAS.find(([v]) => v === s.grandeza)?.[1] || s.grandeza })));
    if (series?.length) aplicar(series[0], ex);
  }
  function aplicar(s, ex) {
    opcoesCorpos();
    selG.value = s.grandeza;
    const id = (k) => (k && ex?.estado?.[k]) || '';
    if (s.corpo) selC.value = id(s.corpo);
    selR.value = s.referencia ? id(s.referencia) : '';
    m.grafico.verTudo(); versao = -1; atualizar(true);
  }
  for (const s of [selG, selC, selR]) s.addEventListener('change', () => { m.grafico.verTudo(); versao = -1; atualizar(true); });

  function atualizar(forcar = false) {
    opcoesCorpos();
    if (!forcar && ctx.registro.versao === versao) return;
    versao = ctx.registro.versao;
    const g = selG.value, corpo = selC.value || null, ref = selR.value || null, reg = ctx.registro;
    const nomeC = sim.mundo.obter(corpo)?.nome || '—', nomeR = ref ? sim.mundo.obter(ref)?.nome : 'referencial da simulação';
    const uL = unidadeComprimento(sim.escala.L);
    const vazio = 'Aperte ▶ para registrar dados.';
    if (g === 'trajetoria') {
      const s = reg.serie('trajetoria', { corpo, referencia: ref });
      const x = escalar(s.y, uL.fator), y = escalar(s.y2, uL.fator);
      m.mostrar({ chave: `traj|${corpo}|${ref}|${uL.nome}`, igualEscala: true, vazio, x: { simbolo: 'x', unidade: uL.nome }, y: { simbolo: 'y', unidade: uL.nome },
        curvas: [{ x, y, rotulo: `${nomeC} em relação a ${nomeR}` }], pontos: ref ? [{ x: 0, y: 0, rotulo: nomeR, cor: '#b49cff' }] : [] },
      { titulo: `trajetoria-${nomeC}`, colunas: [{ titulo: 't', unidade: 's', valores: s.t }, { titulo: 'x', unidade: uL.nome, valores: x }, { titulo: 'y', unidade: uL.nome, valores: y }], notas: [`Trajetória de ${nomeC} em relação a ${nomeR}`, `Modelo: ${sim.mundo.modelo === '1pn' ? 'Newton + 1PN' : 'Newton'}`] },
      s.n ? `Trajetória de ${nomeC} em relação a ${nomeR}: ${s.n} pontos registrados.` : '');
      return;
    }
    if (g === 'precessao') {
      if (!ref) { m.mostrar({ chave: 'prec-sem-ref', vazio: 'Escolha um corpo de referência (por exemplo, a estrela).', x: { simbolo: 'n', unidade: '' }, y: { simbolo: 'Δφ', unidade: '°' }, curvas: [] }, null, ''); return; }
      const p = reg.periastros(corpo, ref), L = p.lista;
      const sentido = L.length > 1 ? Math.sign(L[1].fi - L[0].fi) || 1 : 1;
      const adv = L.map((q, k) => (q.fi - L[0].fi) * sentido - 2 * Math.PI * k);
      const maxAdv = Math.max(0, ...adv.map(Math.abs)), emArcsec = maxAdv < Math.PI / 1800;
      const fator = emArcsec ? Math.PI / 180 / 3600 : Math.PI / 180, uni = emArcsec ? '″' : '°';
      const tU = unidadeTempo(L.length ? L[L.length - 1].t : 1);
      const xs = L.map((q) => q.t / tU.fator), ys = adv.map((a) => a / fator);
      m.mostrar({ chave: `prec|${corpo}|${ref}|${uni}|${tU.nome}`, vazio: 'Ainda não há dois periastros: deixe a simulação rodar algumas voltas.', x: { simbolo: 't', unidade: tU.nome, zero: true, crescente: true }, y: { simbolo: 'Δφ', unidade: uni, zero: true },
        curvas: [{ x: xs, y: ys, rotulo: 'avanço acumulado do periastro', marcadores: true }] },
      { titulo: `precessao-${nomeC}`, colunas: [{ titulo: 't', unidade: tU.nome, valores: xs }, { titulo: 'avanço acumulado', unidade: uni, valores: ys }], notas: [`Periastros de ${nomeC} em volta de ${nomeR}`, 'Mínimos da distância refinados por parábola'] },
      p.precessao !== null && L.length > 1 ? `Avanço medido: ${angulo(p.precessao)} por volta (${L.length} periastros, excentricidade ${num(p.excentricidade, 3)}).` : '');
      return;
    }
    const s = reg.serie(g === 'x' ? 'x' : g, { corpo, referencia: ref, componente: 0 });
    const tU = unidadeTempo(s.n ? s.t[s.n - 1] : 1), t = escalar(s.t, tU.fator);
    let y, simbolo, uni, titulo;
    if (g === 'distancia' || g === 'x') { y = escalar(s.y, uL.fator); simbolo = g === 'x' ? 'x' : 'r'; uni = uL.nome; titulo = g === 'x' ? `posição x de ${nomeC}` : `distância de ${nomeC} a ${nomeR}`; }
    else if (g === 'velocidade') { y = escalar(s.y, 1e3); simbolo = 'v'; uni = 'km/s'; titulo = `velocidade de ${nomeC} em relação a ${nomeR}`; }
    else if (g === 'energia') { y = Float64Array.from(s.y); simbolo = '(E − E₀)/|E₀|'; uni = ''; titulo = 'variação relativa da energia total'; }
    else { const u = unidadeAtraso(s.n ? s.y[s.n - 1] : 1e-9); y = escalar(s.y, u.fator); simbolo = 'Δτ'; uni = u.nome; titulo = `atraso do relógio de ${nomeC} (campo fraco)`; }
    const ultimo = s.n ? `${num(y[s.n - 1], 4)}${uni ? ` ${uni}` : ''}` : '—';
    m.mostrar({ chave: `${g}|${corpo}|${ref}|${tU.nome}|${uni}`, vazio, x: { simbolo: 't', unidade: tU.nome, zero: true, crescente: true }, y: { simbolo, unidade: uni, zero: g !== 'x' && g !== 'energia' },
      curvas: [{ x: t, y, rotulo: titulo }] },
    { titulo: titulo, colunas: [{ titulo: 't', unidade: tU.nome, valores: t }, { titulo: simbolo, unidade: uni, valores: y }], notas: [titulo, `Modelo: ${sim.mundo.modelo === '1pn' ? 'Newton + 1PN' : 'Newton'}${g === 'atraso' ? '; relógio: campo fraco, 1 + Φ/c² − v²/(2c²)' : ''}`] },
    s.n ? `${titulo[0].toUpperCase()}${titulo.slice(1)}: valor atual ${ultimo}, ${s.n} amostras.` : '');
  }
  return { raiz, atualizar, sugerir, destruir: () => m.destruir(), redesenhar: () => m.grafico.desenhar() };
}

/* ---------- gráfico próprio do experimento ---------- */
function painelProprio(ctx, exp, ex) {
  const m = moldura(exp.titulo);
  const titulo = h('h3', { class: 'rg-dock-sub' });
  const raiz = h('div', {}, titulo, m.botoes, m.canvas, m.leitura, m.resumo, m.tabela);
  let ultimo = 0;
  function atualizar(forcar = false) {
    const agora = performance.now();
    if (!forcar && agora - ultimo < 400) return;
    ultimo = agora;
    let spec;
    try { spec = exp.grafico(ex); } catch (erro) { spec = null; m.resumo.textContent = erro.message; }
    if (!spec) { m.mostrar({ chave: 'vazio', vazio: 'Nada para mostrar ainda.', x: { simbolo: 'x', unidade: '' }, y: { simbolo: 'y', unidade: '' }, curvas: [] }, null, ''); return; }
    titulo.textContent = spec.titulo || '';
    const csv = spec.csv ? { titulo: spec.csv.titulo, colunas: spec.csv.colunas.map(([t, u, v]) => ({ titulo: t, unidade: u, valores: v })), notas: [spec.titulo || exp.titulo] } : null;
    const pontos = spec.curvas.reduce((s, c) => s + (c.x?.length || 0), 0);
    m.mostrar({ chave: `${exp.id}|${spec.titulo}`, ...spec }, csv, `${spec.titulo}: ${spec.curvas.map((c) => c.rotulo).filter(Boolean).join('; ')} (${pontos} pontos).`);
  }
  return { raiz, atualizar, destruir: () => m.destruir(), redesenhar: () => m.grafico.desenhar() };
}

/* ---------- relógios ---------- */
function painelRelogios(ctx, exp, ex) {
  const m = moldura('Diferença acumulada entre os relógios A e B');
  const cartao = (nome, cor) => { const c = { titulo: h('h4', { texto: nome }), sit: h('p', { class: 'rg-nota' }), tau: h('p', { class: 'rg-relogio-grande' }), extra: h('p', { class: 'rg-nota' }) }; c.raiz = h('div', { class: `rg-cartao-relogio ${cor}` }, c.titulo, c.sit, c.tau, c.extra); return c; };
  const A = cartao('Relógio A', 'is-a'), B = cartao('Relógio B', 'is-b');
  const tc = h('p', { class: 'rg-nota', 'aria-live': 'off' });
  const raiz = h('div', {}, h('div', { class: 'rg-relogios' }, A.raiz, B.raiz), tc, m.botoes, m.canvas, m.leitura, m.resumo, m.tabela);
  const serie = { t: [], d: [], t0: null };
  let ultimo = 0;
  function atualizar(forcar = false) {
    const agora = performance.now();
    if (!forcar && agora - ultimo < 200) return;
    ultimo = agora;
    const L = exp.leituraRelogios(ex);
    if (!L) return;
    if (L.erro) { A.sit.textContent = L.sitA?.nome || ''; B.sit.textContent = L.sitB?.nome || ''; A.tau.textContent = '—'; B.tau.textContent = '—'; m.resumo.textContent = L.erro; return; }
    if (serie.t0 !== ex.estado.t0) { serie.t = []; serie.d = []; serie.t0 = ex.estado.t0; m.grafico.verTudo(); }
    if (!serie.t.length || L.t > serie.t[serie.t.length - 1]) { serie.t.push(L.t); serie.d.push(L.diferenca); if (serie.t.length > 3000) { serie.t.splice(0, 1000); serie.d.splice(0, 1000); } }
    for (const [c, s, r] of [[A, L.sitA, L.A], [B, L.sitB, L.B]]) {
      c.sit.textContent = s.nome;
      c.tau.textContent = `τ = ${duracao(r.tau)}`;
      c.extra.textContent = `ritmo ${num(r.taxa, 10)} · atrasou ${duracao(r.desvio * L.t)} em relação a um relógio distante`;
    }
    tc.textContent = `Tempo coordenado t (relógios distantes) desde o início: ${duracao(L.t)}. Diferença acumulada τ_A − τ_B = ${duracao(L.diferenca)}.`;
    const tU = unidadeTempo(L.t || 1), dU = unidadeAtraso(L.diferenca || 1e-9);
    const xs = serie.t.map((q) => q / tU.fator), ys = serie.d.map((q) => q / dU.fator);
    m.mostrar({ chave: `rel|${serie.t0}|${tU.nome}|${dU.nome}`, vazio: 'Aperte ▶: a diferença cresce com o tempo.', x: { simbolo: 't', unidade: tU.nome, zero: true, crescente: true }, y: { simbolo: 'τ_A − τ_B', unidade: dU.nome, zero: true }, curvas: [{ x: xs, y: ys, rotulo: 'diferença acumulada' }] },
      { titulo: 'relogios-A-e-B', colunas: [{ titulo: 't', unidade: tU.nome, valores: xs }, { titulo: 'tau_A - tau_B', unidade: dU.nome, valores: ys }], notas: [`A: ${L.sitA.nome}`, `B: ${L.sitB.nome}`, 'Schwarzschild exato'] },
      `A ${L.diferencaDia >= 0 ? 'adianta' : 'atrasa'} ${duracao(Math.abs(L.diferencaDia))} por dia em relação a B.`);
  }
  return { raiz, atualizar, destruir: () => m.destruir(), redesenhar: () => m.grafico.desenhar() };
}

/* ---------- lente gravitacional ---------- */
function painelLente(ctx, exp, ex) {
  const lateral = h('canvas', { class: 'rg-lente-lateral', role: 'img', 'aria-label': 'Vista lateral: observador, lente e fonte, com os raios de luz' });
  const ceuC = h('canvas', { class: 'rg-lente-ceu', role: 'img', 'aria-label': 'O céu visto pelo observador' });
  const descricao = h('p', { class: 'rg-resumo', 'aria-live': 'polite' });
  const raiz = h('div', { class: 'rg-lente' },
    h('div', { class: 'rg-lente-grade' },
      h('figure', {}, lateral, h('figcaption', { texto: 'Vista lateral (a distância transversal está muito exagerada). Arraste a fonte (estrela) para cima e para baixo e a lente para os lados.' })),
      h('figure', {}, ceuC, h('figcaption', { texto: 'O que o observador vê: imagens calculadas por traçado inverso. Círculo tracejado: raio de Einstein.' }))),
    descricao);
  const W = 260, buf = new Uint8ClampedArray(W * W * 4);
  let arraste = null, ultimoTexto = '';
  const geo = () => exp.estadoBancada(ex);

  function desenharLateral(g) {
    const dpr = Math.min(devicePixelRatio || 1, 2), Wc = lateral.clientWidth || 420, Hc = lateral.clientHeight || 220;
    if (lateral.width !== Math.round(Wc * dpr)) { lateral.width = Math.round(Wc * dpr); lateral.height = Math.round(Hc * dpr); }
    const c = lateral.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, Wc, Hc);
    const m = 28, X = (x) => m + x * (Wc - 2 * m), escY = (Hc / 2 - 20) / 3.2, Y = (y) => Hc / 2 - y * escY;
    const xL = g.DL / g.DS, rl = raiosLaterais({ DL: g.DL, DS: g.DS, u: g.u, n: 15 });
    c.strokeStyle = 'rgba(143,159,189,.25)'; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(1), Y(0)); c.stroke();
    c.beginPath(); c.moveTo(X(1), Y(1)); c.lineTo(X(1) - 6, Y(1)); c.moveTo(X(1), Y(-1)); c.lineTo(X(1) - 6, Y(-1)); c.stroke(); c.setLineDash([]);
    c.lineWidth = 1; c.strokeStyle = 'rgba(95,212,255,.18)';
    for (const r of rl.leque) { c.beginPath(); r.pontos.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.stroke(); }
    rl.imagens.forEach((r, i) => {
      c.strokeStyle = i ? '#ffc061' : '#5fd4ff'; c.lineWidth = 2;
      c.beginPath(); r.pontos.forEach(([x, y], k) => (k ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.stroke();
      c.setLineDash([5, 4]); c.lineWidth = 1.2; c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(1), Y(r.theta)); c.stroke(); c.setLineDash([]);
      c.fillStyle = c.strokeStyle; c.font = '12px "DM Sans", system-ui, sans-serif'; c.textAlign = 'right'; c.fillText(i ? 'imagem −' : 'imagem +', X(1) - 8, Y(r.theta) + (i ? 14 : -6));
    });
    c.fillStyle = '#e8eefc'; c.beginPath(); c.arc(X(0), Y(0), 6, 0, 2 * Math.PI); c.fill(); c.font = '12px "DM Sans", system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('observador', X(0) - 10, Y(0) + 20);
    c.fillStyle = '#b49cff'; c.beginPath(); c.arc(X(xL), Y(0), 8, 0, 2 * Math.PI); c.fill(); c.textAlign = 'center'; c.fillText('lente', X(xL), Y(0) + 24);
    c.fillStyle = '#ffd678'; c.beginPath(); c.arc(X(1), Y(g.u), Math.max(4, g.rho * escY), 0, 2 * Math.PI); c.fill(); c.textAlign = 'right'; c.fillText('fonte', X(1) - 10, Y(g.u) - 10);
    c.fillStyle = 'rgba(169,184,214,.9)'; c.textAlign = 'left'; c.fillText('θ_E', X(1) + 2, Y(1) + 4);
    return { X, Y, xL, escY };
  }
  function desenharCeu(g) {
    const dpr = Math.min(devicePixelRatio || 1, 2), L = ceuC.clientWidth || 220;
    if (ceuC.width !== Math.round(L * dpr)) { ceuC.width = Math.round(L * dpr); ceuC.height = Math.round(L * dpr); }
    const c = ceuC.getContext('2d'), campo = 2.6;
    const r = ceu(buf, W, W, { u: g.u, rho: g.rho, campo, raioLente: Math.min(g.raioLente || 0, 10) });
    const img = new ImageData(buf, W, W), tmp = desenharCeu.tmp || (desenharCeu.tmp = document.createElement('canvas'));
    tmp.width = W; tmp.height = W; tmp.getContext('2d').putImageData(img, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(tmp, 0, 0, ceuC.width, ceuC.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const P = (t) => L / 2 + t / campo * (L / 2);
    c.strokeStyle = 'rgba(180,156,255,.85)'; c.setLineDash([5, 4]); c.beginPath(); c.arc(L / 2, L / 2, L / 2 / campo, 0, 2 * Math.PI); c.stroke();
    c.strokeStyle = 'rgba(255,214,120,.6)'; c.beginPath(); c.arc(P(g.u), L / 2, Math.max(2, g.rho / campo * L / 2), 0, 2 * Math.PI); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#b49cff'; c.beginPath(); c.arc(L / 2, L / 2, 3, 0, 2 * Math.PI); c.fill();
    c.fillStyle = '#c9d4ea'; c.font = '11px "DM Sans", system-ui, sans-serif'; c.fillText('θ_E', L / 2 + L / 2 / campo * 0.72, L / 2 - L / 2 / campo * 0.72);
    return r;
  }
  function atualizar() {
    let g;
    try { g = geo(); } catch (erro) { descricao.textContent = erro.message; return; }
    const t = desenharLateral(g);
    raiz.__t = t;
    const r = desenharCeu(g);
    const texto = g.anel ? `A fonte está atrás da lente: o observador vê um anel de raio ${angulo(g.thetaE)}.`
      : `Duas imagens, em lados opostos da lente, a ${angulo(g.imagens.mais)} e ${angulo(Math.abs(g.imagens.menos))} dela; ampliação total ${g.ampliacoes ? num(g.ampliacoes.total, 3) : '—'} (pixels: ${r.ampliacaoMedida ? num(r.ampliacaoMedida, 3) : '—'}).`;
    if (texto !== ultimoTexto) { descricao.textContent = texto; ultimoTexto = texto; }
  }
  lateral.addEventListener('pointerdown', (e) => {
    const t = raiz.__t; if (!t) return;
    const g = geo(), dFonte = Math.hypot(e.offsetX - t.X(1), e.offsetY - t.Y(g.u)), dLente = Math.hypot(e.offsetX - t.X(t.xL), e.offsetY - t.Y(0));
    arraste = dFonte < 30 ? 'fonte' : dLente < 30 ? 'lente' : null;
    if (arraste) { lateral.setPointerCapture(e.pointerId); e.preventDefault(); }
  });
  lateral.addEventListener('pointermove', (e) => {
    const t = raiz.__t; if (!arraste || !t) return;
    if (arraste === 'fonte') ctx.mudarParametro('u', Math.max(0, Math.min(3, Math.abs((lateral.clientHeight / 2 - e.offsetY) / t.escY))));
    else ctx.mudarParametro('xL', Math.max(0.05, Math.min(0.95, (e.offsetX - 28) / (lateral.clientWidth - 56))));
    atualizar();
  });
  const fim = () => { if (arraste) { arraste = null; ctx.mudarParametro(null); } };
  lateral.addEventListener('pointerup', fim); lateral.addEventListener('pointercancel', fim);
  return { raiz, atualizar, destruir() {}, redesenhar: atualizar, grande: true };
}

/* ---------- binária: ondas gravitacionais ---------- */
function painelBinaria(ctx, exp, ex) {
  const m = moldura('Ondas gravitacionais da binária');
  const vivo = h('p', { class: 'rg-nota', 'aria-live': 'off' });
  let qual = 'h';
  const chips = h('div', { class: 'rg-chips', role: 'group', 'aria-label': 'Escolha do gráfico' },
    [['h', 'Amplitude h₊(t)'], ['f', 'Frequência f(t)'], ['a', 'Separação a(t)'], ['comparar', 'Comparar binárias f(τ)']].map(([v, t]) =>
      h('button', { type: 'button', class: 'rg-chip', 'aria-pressed': String(v === qual), onclick: (ev) => { qual = v; chips.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === ev.target))); m.grafico.verTudo(); atualizar(true); }, texto: t })));
  const raiz = h('div', {}, chips, vivo, m.botoes, m.canvas, m.leitura, m.resumo, m.tabela);
  let ultimo = 0;
  function atualizar(forcar = false) {
    const agora = performance.now();
    if (!forcar && agora - ultimo < 120) return;
    ultimo = agora;
    const r = ex.estado.roteiro;
    if (!r) { m.resumo.textContent = ex.estado.erro || ''; return; }
    const e = r.estado;
    vivo.textContent = `Agora: separação ${num(e.a / 1e3, 4)} km · ondas a ${num(e.fOnda, 4)} Hz · amplitude h₊ na Terra = ${cientifico(r.hAgora, 2)} · na tela, 1 s = ${duracao(ctx.sim.escalaTempo)} de tempo físico${r.terminado ? ' · fim do modelo (a fusão não é simulada)' : ''}.`;
    if (qual === 'comparar') {
      const curvas = [];
      for (const [nome, m1, m2] of exp.instrumento.comparar) {
        const M1 = m1 * K.M_sol, M2 = m2 * K.M_sol, Mc = massaChirp(M1, M2), fFim = frequenciaOndas(M1, M2, separacaoFinalModelo(M1, M2, m1 < 3 ? 12e3 : 0, m2 < 3 ? 12e3 : 0));
        const tau = [], f = [];
        for (let i = 0; i <= 120; i++) { const t = 10 ** (-4 + 7 * i / 120), q = frequenciaPorTempoRestante(Mc, t); if (q <= fFim) { tau.push(t); f.push(q); } }
        curvas.push({ x: tau, y: f, rotulo: nome });
      }
      const tauAgora = Math.max(1e-4, r.tFim - r.t + 0);
      m.mostrar({ chave: 'comparar', x: { simbolo: 'τ', unidade: 's', log: true }, y: { simbolo: 'f', unidade: 'Hz', log: true }, curvas, pontos: [{ x: tauAgora, y: e.fOnda, rotulo: 'esta binária', cor: '#ffffff' }] },
        { titulo: 'comparar-binarias', colunas: curvas.flatMap((c) => [{ titulo: `${c.rotulo} — tau`, unidade: 's', valores: c.x }, { titulo: `${c.rotulo} — f`, unidade: 'Hz', valores: c.y }]), notas: ['f(τ) de Peters–Mathews (ordem newtoniana), até o fim do modelo', 'τ: tempo até a coalescência'] },
        'Frequência das ondas em função do tempo que falta para a coalescência: binárias mais leves "cantam" mais tempo e terminam mais agudas.');
      return;
    }
    const s = r.serie(qual), env = qual === 'h' ? r.serie('envoltoria') : null;
    const tU = unidadeTempo(s.n ? s.t[s.n - 1] : 1), t = escalar(s.t, tU.fator);
    const spec = qual === 'h'
      ? { simbolo: 'h₊', unidade: '', curvas: [{ x: t, y: s.y, rotulo: 'h₊ (polarização +)' }, { x: t, y: env.y, rotulo: 'amplitude', traco: 1, largura: 1.2 }] }
      : qual === 'f' ? { simbolo: 'f', unidade: 'Hz', curvas: [{ x: t, y: s.y, rotulo: 'frequência das ondas' }] }
        : { simbolo: 'a', unidade: 'km', curvas: [{ x: t, y: escalar(s.y, 1e3), rotulo: 'separação' }] };
    m.mostrar({ chave: `bin|${qual}|${tU.nome}`, vazio: 'Aperte ▶ para começar o inspiral.', x: { simbolo: 't', unidade: tU.nome, zero: true, crescente: true }, y: { simbolo: spec.simbolo, unidade: spec.unidade, zero: qual !== 'h' }, curvas: spec.curvas },
      { titulo: `binaria-${qual}`, colunas: [{ titulo: 't', unidade: tU.nome, valores: t }, { titulo: spec.simbolo, unidade: spec.unidade, valores: qual === 'a' ? spec.curvas[0].y : s.y }], notas: ['Inspiral de Peters–Mathews (órbita circular, quadrupolo)', `Distância ${num(r.D / (1e6 * K.pc), 4)} Mpc; inclinação ${num(r.iota * 180 / Math.PI, 3)}°`] },
      s.n ? `${spec.curvas[0].rotulo}: ${s.n} amostras; agora f = ${num(e.fOnda, 4)} Hz.` : '');
  }
  return { raiz, atualizar, destruir: () => m.destruir(), redesenhar: () => m.grafico.desenhar() };
}

/* ---------- o painel ---------- */
export function criarDock(ctx) {
  const dock = document.querySelector('#rg-dock'), abas = document.querySelector('#rg-dock-abas'), conteudo = document.querySelector('#rg-dock-conteudo');
  const botaoAbrir = document.querySelector('#rg-abrir-dock'), maior = document.querySelector('#rg-dock-maior');
  const geral = painelGraficos(ctx);
  const st = { aba: 'graficos', inst: null, exp: null };
  function montarAbas() {
    const lista = [['graficos', 'Gráficos'], ...(st.inst ? [['instrumento', { 'grafico-proprio': 'Gráfico do experimento', relogios: 'Relógios', lente: 'Lente gravitacional', binaria: 'Ondas gravitacionais' }[st.exp.instrumento.tipo] || 'Instrumento']] : [])];
    preencher(abas, lista.map(([k, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(st.aba === k), onclick: () => mostrar(k), texto: t })));
  }
  function mostrar(aba) {
    st.aba = aba === 'instrumento' && st.inst ? 'instrumento' : 'graficos';
    const p = st.aba === 'instrumento' ? st.inst : geral;
    preencher(conteudo, p.raiz);
    dock.classList.toggle('is-grande', Boolean(p.grande) || maior?.getAttribute('aria-pressed') === 'true');
    montarAbas();
    requestAnimationFrame(() => { p.redesenhar?.(); p.atualizar(true); });
  }
  function abrir(aba = st.aba) {
    ctx.fecharCentro?.();
    dock.hidden = false;
    botaoAbrir?.setAttribute('aria-expanded', 'true');
    mostrar(aba);
  }
  function fechar() { dock.hidden = true; botaoAbrir?.setAttribute('aria-expanded', 'false'); }
  function definirExperimento(exp, ex) {
    st.inst?.destruir?.();
    st.inst = null; st.exp = exp;
    const t = exp?.instrumento?.tipo;
    if (t === 'grafico-proprio') st.inst = painelProprio(ctx, exp, ex);
    else if (t === 'relogios') st.inst = painelRelogios(ctx, exp, ex);
    else if (t === 'lente') st.inst = painelLente(ctx, exp, ex);
    else if (t === 'binaria') st.inst = painelBinaria(ctx, exp, ex);
    geral.sugerir(t === 'graficos' ? exp.instrumento.series : [], ex);
    st.aba = st.inst ? 'instrumento' : 'graficos'; // ao abrir o painel (inclusive no celular), começa pelo instrumento do experimento
    if (exp?.instrumento && !matchMedia('(max-width: 900px)').matches) abrir(st.inst ? 'instrumento' : 'graficos');
    else if (!dock.hidden) mostrar(st.inst ? 'instrumento' : 'graficos');
    else montarAbas();
  }
  botaoAbrir?.addEventListener('click', () => (dock.hidden ? abrir() : fechar()));
  document.querySelector('#rg-fechar-dock')?.addEventListener('click', fechar);
  maior?.addEventListener('click', () => { const v = maior.getAttribute('aria-pressed') !== 'true'; maior.setAttribute('aria-pressed', String(v)); dock.classList.toggle('is-grande', v || Boolean(st.aba === 'instrumento' && st.inst?.grande)); ctx.acordar(); });
  // No computador o painel fica por cima da cena: a área desenhada encolhe até a borda dele,
  // para o universo continuar centrado na parte visível (no celular o painel é uma folha inferior).
  const palco = document.querySelector('#rg-palco');
  function ajustarPalco() {
    if (!palco) return;
    let h = 0;
    if (!dock.hidden && getComputedStyle(dock).position === 'absolute') {
      const rp = palco.getBoundingClientRect(), rd = dock.getBoundingClientRect();
      h = Math.max(0, Math.min(rp.bottom - rd.top, rp.height - 140));
    }
    const v = `${Math.round(h)}px`;
    if (palco.style.getPropertyValue('--rg-dock-h') !== v) { palco.style.setProperty('--rg-dock-h', v); ctx.acordar(); }
  }
  new ResizeObserver(() => { if (!dock.hidden) (st.aba === 'instrumento' ? st.inst : geral)?.redesenhar?.(); ajustarPalco(); }).observe(dock);
  new MutationObserver(ajustarPalco).observe(dock, { attributes: true, attributeFilter: ['hidden', 'class'] });
  if (palco) new ResizeObserver(ajustarPalco).observe(palco);
  montarAbas();
  return {
    abrir, fechar, definirExperimento,
    get aberto() { return !dock.hidden; },
    /** Chamado a cada quadro: cada painel decide se precisa redesenhar. */
    quadro() { if (dock.hidden) return; (st.aba === 'instrumento' ? st.inst : geral)?.atualizar(); },
    atualizarAgora() { if (!dock.hidden) (st.aba === 'instrumento' ? st.inst : geral)?.atualizar(true); }
  };
}
