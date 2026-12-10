/* Diário dos BNs — Movimento retilíneo: os três gráficos sincronizados (x × t, v × t, a × t) e a tabela.
   Todos os pontos vêm de modelo.js (série exata, com o vértice e a parada incluídos); o cursor é o
   mesmo instante t da pista. Zoom e deslocamento valem para o eixo do tempo dos três gráficos. */
import * as M from './modelo.js?v=movimento-20261210-1';
import { desenharGrafico, faixaBonita, numero, MARGEM } from './grafico.js?v=movimento-20261210-1';

const $ = (id) => document.getElementById(id);
const GRAFICOS = [
  { k: 'x', simbolo: 'x', unidade: 'm', id: 'mr-g-x', faixa: { comZero: false, minimo: 2 } },
  { k: 'v', simbolo: 'v', unidade: 'm/s', id: 'mr-g-v', faixa: { comZero: true, minimo: 1 } },
  { k: 'a', simbolo: 'a', unidade: 'm/s²', id: 'mr-g-a', faixa: { comZero: true, minimo: 1 }, degrau: true }
];
const UNID = { x: 'm', v: 'm/s', a: 'm/s²' };
const f2 = (n) => numero(n, 2);
const fixo = (n) => (Math.abs(n) < 0.005 ? 0 : n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace('-', '−');

/**
 * @param {{ obter: () => ({ movel, op, duracao, t, tipo }), irPara: (t:number) => void, avisar: (msg:string) => void }} op
 */
export function criarGraficos({ obter, irPara, avisar }) {
  const els = GRAFICOS.map((g) => ({ ...g, canvas: $(g.id), resumo: $(`${g.id}-resumo`), analise: $(`${g.id}-analise`) }));
  let janela = null;            // { t0, t1 } ou null = experimento inteiro
  let chave = '', chaveExp = '', serie = null, faixasY = {}, desenhado = '', cores = null;
  let inspecao = null;          // { t, g } instante sob o ponteiro e o gráfico
  let completa = true, analise = false, pedido = 0, tamanhoVersao = 0;

  function lerCores() {
    const cs = getComputedStyle(document.documentElement), v = (n, r) => cs.getPropertyValue(n).trim() || r;
    cores = {
      texto: v('--bn-texto', '#ece8df'), texto2: v('--bn-texto-2', '#b0b5c2'), grade: v('--bn-borda', 'rgba(236,232,223,.12)'),
      eixo: v('--bn-borda-forte', 'rgba(236,232,223,.24)'), zero: v('--bn-texto-3', '#9198a8'), fundo: v('--bn-superficie', '#131a2a'),
      destaque: v('--bn-destaque', '#e3b65e'), serie: v('--bn-serie-1', '#5b9cf0')
    };
    desenhado = '';
  }
  const limites = (d) => (janela ? [janela.t0, janela.t1] : [0, d.duracao]);

  /* recalcula a série quando muda o experimento ou a janela de tempo */
  function preparar(d) {
    const [t0, t1] = limites(d);
    const k = JSON.stringify([d.movel, d.op, d.duracao, t0, t1]);
    if (k === chave) return;
    const exp = JSON.stringify([d.movel, d.op, d.duracao]), novoExperimento = exp !== chaveExp;
    chave = k; chaveExp = exp;
    serie = M.serie(d.movel, t0, t1, 400, d.op);
    for (const g of GRAFICOS) faixasY[g.k] = faixaBonita(Math.min(...serie[g.k]), Math.max(...serie[g.k]), g.faixa);
    if (novoExperimento) { descrever(d); tabela(d); }
    desenhado = '';
  }

  /* trecho já percorrido: os n primeiros pontos da série (t ≤ agora) e o ponto exato do instante atual */
  function ate(k, t, d) {
    const ts = serie.t; let lo = 0, hi = ts.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (ts[mid] < t) lo = mid + 1; else hi = mid; }
    const e = M.estado(d.movel, Math.min(d.duracao, Math.max(0, t)), d.op);
    return { t: ts, y: serie[k], n: lo, fim: [t, e[k]] };
  }

  function atualizar(forcar = false) {
    if (!cores) lerCores();
    const d = obter();
    preparar(d);
    const [t0, t1] = limites(d);
    const assinatura = [chave, d.t, completa, analise, inspecao?.t, inspecao?.g, tamanhoVersao].join('|');
    if (!forcar && assinatura === desenhado) return;
    desenhado = assinatura;
    const agora = M.estado(d.movel, d.t, d.op);
    const visivel = d.t >= t0 && d.t <= t1;
    for (const g of els) {
      const [ymin, ymax] = faixasY[g.k];
      const curvas = [];
      if (completa) curvas.push({ t: serie.t, y: serie[g.k], cor: cores.serie, largura: 1.5, tracejado: true, alfa: 0.45, degrau: g.degrau, fixa: true });
      if (d.t > t0) { const p = ate(g.k, Math.min(d.t, t1), d); curvas.push({ ...p, cor: cores.serie, largura: 2.5, degrau: g.degrau }); }
      const spec = { x: { simbolo: 't', unidade: 's', min: t0, max: t1 }, y: { simbolo: g.simbolo, unidade: g.unidade, min: ymin, max: ymax }, curvas, chaveFundo: `${chave}|${completa}|${cores.serie}|${cores.texto}|${cores.grade}` };
      if (visivel) spec.cursor = { x: d.t, y: agora[g.k], cor: cores.destaque };
      if (analise && d.t > 0) {
        if (g.k === 'x') spec.tangente = { x: d.t, y: agora.x, inclinacao: agora.v, cor: cores.texto };
        if (g.k === 'v') {
          spec.area = { ...ate('v', d.t, d), cor: cores.serie, alfa: 0.2 };
          const dt = Math.min(d.t, (t1 - t0) * 0.25), e1 = M.estado(d.movel, d.t - dt, d.op);
          if (Math.abs(agora.v - e1.v) > 1e-9) spec.triangulo = { x1: d.t - dt, x2: d.t, y1: e1.v, y2: agora.v, cor: cores.texto };
        }
        if (g.k === 'a') spec.area = { ...ate('a', d.t, d), cor: cores.serie, alfa: 0.2, degrau: true };
      }
      if (inspecao && inspecao.g === g.k) {
        const e = M.estado(d.movel, inspecao.t, d.op);
        spec.inspecao = { x: inspecao.t, y: e[g.k], linhas: [`t = ${fixo(inspecao.t)} s`, `${g.simbolo} = ${fixo(e[g.k])} ${g.unidade}`] };
      }
      if (!g.w) { g.w = g.canvas.clientWidth; g.h = g.canvas.clientHeight; }
      g.geo = desenharGrafico(g.canvas, spec, cores, g.w, g.h);
      g.spec = spec;
    }
    notasAnalise(d, agora);
  }
  const pedir = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; atualizar(); }); };

  /* ---------- descrições em texto (mudam só com o experimento) ---------- */
  function descrever(d) {
    const p = M.parametros(d.movel), inv = M.tempoInversao(d.movel, d.op), freio = d.op.frenagem && M.tempoParada(d.movel) !== null;
    const dentro = inv !== null && inv <= d.duracao, eInv = dentro ? M.estado(d.movel, inv, d.op) : null;
    let x, v, a;
    if (Math.abs(p.a) < 1e-12) {
      x = Math.abs(p.v0) < 1e-12 ? `Reta horizontal em x = ${f2(p.x0)} m: o carrinho está em repouso.` : `Reta: a inclinação é a velocidade, ${f2(p.v0)} m/s. Ela ${p.v0 > 0 ? 'sobe' : 'desce'} porque o carrinho vai no sentido ${p.v0 > 0 ? 'positivo' : 'negativo'}.`;
      v = `Reta horizontal em v = ${f2(p.v0)} m/s: a velocidade não muda.`;
      a = d.tipo === 'mru' ? 'Reta sobre o zero: no MRU a aceleração é nula.' : 'Reta sobre o zero: com a = 0, o MRUV vira MRU.';
    } else {
      const conc = p.a > 0 ? 'para cima (a > 0)' : 'para baixo (a < 0)';
      x = freio && dentro ? `Parábola com a concavidade ${conc} até t = ${f2(inv)} s; depois, reta horizontal em x = ${f2(eInv.x)} m: o freio segurou o carrinho.`
        : dentro ? `Parábola com a concavidade ${conc}. O vértice, em t = ${f2(inv)} s e x = ${f2(eInv.x)} m, é onde o carrinho para e inverte o sentido.`
          : `Arco de parábola com a concavidade ${conc}. A inclinação em cada ponto é a velocidade naquele instante.`;
      v = freio && dentro ? `Reta com inclinação a = ${f2(p.a)} m/s² até chegar a zero em t = ${f2(inv)} s; depois, v = 0.`
        : `Reta com inclinação a = ${f2(p.a)} m/s²${dentro ? `. Ela cruza v = 0 em t = ${f2(inv)} s: ali o sentido do movimento se inverte` : ''}.`;
      a = freio && dentro ? `Reta horizontal em a = ${f2(p.a)} m/s² até t = ${f2(inv)} s; depois, zero (parado).` : `Reta horizontal em a = ${f2(p.a)} m/s²: a aceleração é constante.`;
    }
    const txt = { x, v, a };
    for (const g of els) if (g.resumo.textContent !== txt[g.k]) g.resumo.textContent = txt[g.k];
  }
  function notasAnalise(d, e) {
    const txt = { x: '', v: '', a: '' };
    if (analise && d.t > 0) {
      txt.x = `Tangente em t = ${fixo(d.t)} s: inclinação = v = ${fixo(e.v)} m/s.`;
      txt.v = `Área sob o gráfico de 0 a ${fixo(d.t)} s = Δx = ${fixo(e.deslocamento)} m (área abaixo do zero conta negativa). No triângulo, Δv ÷ Δt = a = ${fixo(e.a)} m/s².`;
      txt.a = `Área sob o gráfico de 0 a ${fixo(d.t)} s = Δv = ${fixo(e.v - e.v0)} m/s.`;
    } else if (analise) txt.x = 'Inicie o movimento ou mova a linha do tempo para ver a tangente e as áreas.';
    for (const g of els) { if (g.analise.textContent !== txt[g.k]) g.analise.textContent = txt[g.k]; g.analise.hidden = !txt[g.k]; }
  }

  /* ---------- tabela equivalente ---------- */
  function tabela(d) {
    const passos = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 30, 60];
    const passo = passos.find((s) => d.duracao / s <= 20) || 60;
    const corpo = $('mr-tabela-corpo'), linhas = [];
    for (const t of M.instantesAmostra(d.duracao, passo, 64)) {
      const e = M.estado(d.movel, t, d.op), tr = document.createElement('tr');
      for (const [val, cab] of [[f2(t), 'th'], [f2(e.x)], [f2(e.v)], [f2(e.a)]]) { const c = document.createElement(cab || 'td'); if (cab) c.scope = 'row'; c.textContent = val; tr.append(c); }
      linhas.push(tr);
    }
    corpo.replaceChildren(...linhas);
    $('mr-tabela-passo').textContent = `Valores a cada ${numero(passo)} s, calculados pelas mesmas equações dos gráficos.`;
  }

  /* ---------- interação: inspecionar, ir ao instante, zoom e deslocamento no tempo ---------- */
  const ponteiros = new Map(); let pinca = null, arrasto = null;
  const local = (ev, cv) => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  function zoom(fator, tCentro) {
    const d = obter(), [t0, t1] = limites(d), span = Math.min(d.duracao, Math.max(0.2, (t1 - t0) * fator));
    const c = tCentro ?? (t0 + t1) / 2, frac = (c - t0) / (t1 - t0 || 1);
    let a = c - frac * span, b = a + span;
    if (a < 0) { b -= a; a = 0; } if (b > d.duracao) { a -= b - d.duracao; b = d.duracao; } a = Math.max(0, a);
    janela = span >= d.duracao - 1e-9 ? null : { t0: a, t1: b };
    $('mr-g-restaurar').disabled = !janela;
    pedir();
  }
  for (const g of els) {
    const cv = g.canvas;
    cv.addEventListener('pointerdown', (ev) => {
      ponteiros.set(ev.pointerId, local(ev, cv)); cv.setPointerCapture?.(ev.pointerId);
      if (ponteiros.size === 2) { const [p, q] = [...ponteiros.values()]; pinca = { d: Math.abs(p[0] - q[0]) || 1 }; arrasto = null; return; }
      arrasto = { x0: local(ev, cv)[0], ultimo: local(ev, cv)[0], moveu: false };
    });
    cv.addEventListener('pointermove', (ev) => {
      const [px] = local(ev, cv), d = obter();
      if (ponteiros.has(ev.pointerId)) ponteiros.set(ev.pointerId, [px, 0]);
      if (pinca && ponteiros.size === 2) {
        const [p, q] = [...ponteiros.values()], dist = Math.abs(p[0] - q[0]) || 1;
        zoom(pinca.d / dist, g.geo?.tDe((p[0] + q[0]) / 2)); pinca.d = dist; return;
      }
      if (arrasto && janela && Math.abs(px - arrasto.x0) > 4) {
        arrasto.moveu = true;
        const [t0, t1] = limites(d), dt = (px - arrasto.ultimo) / (g.geo?.pw || 1) * (t1 - t0);
        let a = t0 - dt, b = t1 - dt; if (a < 0) { b -= a; a = 0; } if (b > d.duracao) { a -= b - d.duracao; b = d.duracao; }
        janela = { t0: Math.max(0, a), t1: b }; arrasto.ultimo = px; pedir(); return;
      }
      if (ev.pointerType === 'mouse' && g.geo) {
        const t = g.geo.tDe(px), [t0, t1] = limites(d);
        inspecao = px >= MARGEM.l && t >= t0 && t <= t1 ? { t, g: g.k } : null; pedir();
      }
    });
    const soltar = (ev) => {
      const [px] = local(ev, cv), clique = arrasto && !arrasto.moveu && !pinca;
      ponteiros.delete(ev.pointerId); if (ponteiros.size < 2) pinca = null;
      if (clique && g.geo && px >= MARGEM.l) {
        const d = obter(), [t0, t1] = limites(d), t = Math.min(t1, Math.max(t0, g.geo.tDe(px)));
        irPara(Math.round(t * 100) / 100);
      }
      arrasto = null;
    };
    cv.addEventListener('pointerup', soltar);
    cv.addEventListener('pointercancel', () => { ponteiros.clear(); pinca = null; arrasto = null; });
    cv.addEventListener('pointerleave', () => { if (inspecao?.g === g.k) { inspecao = null; pedir(); } });
    // Ctrl + roda (e a pinça do touchpad, que chega assim) amplia; a roda sozinha continua rolando a página
    cv.addEventListener('wheel', (ev) => { if (!ev.ctrlKey && !ev.metaKey) return; ev.preventDefault(); zoom(Math.exp(ev.deltaY * 0.01), g.geo?.tDe(local(ev, cv)[0])); }, { passive: false });
    cv.addEventListener('keydown', (ev) => {
      const d = obter(), passo = ev.shiftKey ? 1 : 0.1;
      const acoes = {
        ArrowRight: () => irPara(Math.min(d.duracao, Math.round((d.t + passo) * 100) / 100)), ArrowLeft: () => irPara(Math.max(0, Math.round((d.t - passo) * 100) / 100)),
        '+': () => zoom(0.7, d.t), '=': () => zoom(0.7, d.t), '-': () => zoom(1 / 0.7, d.t), 0: () => { janela = null; $('mr-g-restaurar').disabled = true; pedir(); }
      };
      if (!acoes[ev.key]) return; ev.preventDefault(); acoes[ev.key]();
    });
  }
  $('mr-g-ampliar').addEventListener('click', () => zoom(0.6, obter().t));
  $('mr-g-reduzir').addEventListener('click', () => zoom(1 / 0.6, obter().t));
  $('mr-g-restaurar').addEventListener('click', () => { janela = null; $('mr-g-restaurar').disabled = true; avisar('Gráficos mostrando o experimento inteiro.'); pedir(); });
  $('mr-g-completa').addEventListener('click', (ev) => { completa = !completa; ev.currentTarget.setAttribute('aria-pressed', String(completa)); pedir(); });
  $('mr-g-analise').addEventListener('click', (ev) => { analise = !analise; ev.currentTarget.setAttribute('aria-pressed', String(analise)); pedir(); });
  const ro = new ResizeObserver((entradas) => {
    for (const en of entradas) { const g = els.find((x) => x.canvas === en.target); if (g) { g.w = Math.round(en.contentRect.width); g.h = Math.round(en.contentRect.height); } }
    tamanhoVersao++; desenhado = ''; pedir();
  });
  for (const g of els) ro.observe(g.canvas);

  return {
    atualizar,
    /** o experimento mudou: a janela de zoom volta ao experimento inteiro */
    reiniciar() { janela = null; $('mr-g-restaurar').disabled = true; chave = ''; chaveExp = ''; pedir(); },
    tema() { lerCores(); pedir(); },
    get estado() { const d = obter(), [t0, t1] = limites(d); return { t0, t1, completa, analise, faixasY: { ...faixasY }, pontos: serie?.t.length || 0 }; }
  };
}
