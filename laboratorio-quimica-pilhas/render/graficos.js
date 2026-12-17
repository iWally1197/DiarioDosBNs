/* Diário dos BNs — Laboratório de Pilhas: gráficos calculados da equação de Nernst (canvas 2D).
   As curvas são geradas por quimica/pilha.js para a montagem atual, variando uma grandeza de cada vez.
   São curvas do modelo ideal — o gráfico diz isso. */
import { analisarPilha, fmt, fmtC } from '../quimica/pilha.js?v=pilhas-20261217-4';
import { C_MIN, C_MAX, T_MIN, T_MAX } from '../quimica/dados.js?v=pilhas-20261217-4';

/** curva(tipo 'c1' | 'c2' | 'T', cfg) → { pontos:[{x, y}], atual:{x, y}, eixoX, log } (y = leitura do voltímetro, V) */
export function curva(tipo, cfg) {
  const pontos = [];
  const N = 61;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    let c = { ...cfg, e1: { ...cfg.e1 }, e2: { ...cfg.e2 } }, x;
    if (tipo === 'T') { x = T_MIN + (T_MAX - T_MIN) * t; c.T = x; }
    else { const lg = Math.log10(C_MIN) + (Math.log10(C_MAX) - Math.log10(C_MIN)) * t; x = 10 ** lg; c[tipo === 'c1' ? 'e1' : 'e2'].c = x; }
    pontos.push({ x, y: analisarPilha(c).leituraV });
  }
  const agora = analisarPilha(cfg);
  const xa = tipo === 'T' ? agora.T : agora.entrada[tipo === 'c1' ? 'e1' : 'e2'].c;
  return { pontos, atual: { x: xa, y: agora.leituraV }, log: tipo !== 'T', eixoX: tipo === 'T' ? 'Temperatura (°C)' : `[íon da solução ${tipo === 'c1' ? 1 : 2}] (mol/L, escala log)` };
}

function cores() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n, d) => cs.getPropertyValue(n).trim() || d;
  return { texto: v('--text', '#e6ebf3'), muted: v('--muted', '#9aa4b2'), linha: v('--line', 'rgba(255,255,255,.12)'), ouro: v('--gold', '#e0b252') };
}

export function desenharGrafico(canvas, tipo, cfg) {
  const dpr = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return null;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const C = cores(), d = curva(tipo, cfg);
  const m = { l: 48, r: 12, t: 14, b: 34 };
  const xs = d.pontos.map((p) => (d.log ? Math.log10(p.x) : p.x)), ys = d.pontos.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys, d.atual.y), y1 = Math.max(...ys, d.atual.y);
  if (y1 - y0 < 0.02) { const c = (y0 + y1) / 2; y0 = c - 0.05; y1 = c + 0.05; }
  const pad = (y1 - y0) * 0.12; y0 -= pad; y1 += pad;
  const X = (x) => m.l + ((d.log ? Math.log10(x) : x) - x0) / (x1 - x0) * (W - m.l - m.r);
  const Y = (y) => H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b);
  g.font = '11px system-ui, sans-serif'; g.lineWidth = 1;
  // grade e eixos
  g.strokeStyle = C.linha; g.fillStyle = C.muted;
  const passoY = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1].find((s) => (y1 - y0) / s <= 6) || 1;
  for (let y = Math.ceil(y0 / passoY) * passoY; y <= y1 + 1e-9; y += passoY) {
    g.beginPath(); g.moveTo(m.l, Y(y)); g.lineTo(W - m.r, Y(y)); g.stroke();
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(fmt(y, passoY < 0.1 ? 2 : 1), m.l - 6, Y(y));
  }
  const ticks = d.log ? [0.001, 0.01, 0.1, 1] : [0, 20, 40, 60, 80];
  for (const t of ticks) {
    g.beginPath(); g.moveTo(X(t), m.t); g.lineTo(X(t), H - m.b); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(d.log ? fmtC(t) : String(t), X(t), H - m.b + 5);
  }
  if (y0 < 0 && y1 > 0) { g.strokeStyle = C.muted; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(m.l, Y(0)); g.lineTo(W - m.r, Y(0)); g.stroke(); g.setLineDash([]); }
  g.fillStyle = C.muted; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(d.eixoX, (m.l + W - m.r) / 2, H - 1);
  g.save(); g.translate(11, (m.t + H - m.b) / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText('Leitura (V)', 0, 0); g.restore();
  // curva
  g.strokeStyle = C.ouro; g.lineWidth = 2.2; g.beginPath();
  d.pontos.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke();
  // situação atual
  g.fillStyle = C.texto; g.beginPath(); g.arc(X(d.atual.x), Y(d.atual.y), 4.5, 0, Math.PI * 2); g.fill();
  g.textAlign = X(d.atual.x) > W * 0.6 ? 'right' : 'left'; g.textBaseline = 'bottom';
  g.fillText(`${fmt(d.atual.y, 3)} V`, X(d.atual.x) + (g.textAlign === 'left' ? 7 : -7), Y(d.atual.y) - 4);
  return d;
}

/* ---------- etapa 2: séries no tempo (dados da simulação) e comparação de pares ---------- */
export function unidadeTempo(tMax) {
  if (tMax < 120) return { k: 1, nome: 's' };
  if (tMax < 7200) return { k: 60, nome: 'min' };
  if (tMax < 172800) return { k: 3600, nome: 'h' };
  if (tMax < 3.156e7 * 2) return { k: 86400, nome: 'dias' };
  return { k: 3.156e7, nome: 'anos' };
}
function eixos(g, C, W, H, m, x0, x1, y0, y1, rotX, rotY, fmtY) {
  g.font = '11px system-ui, sans-serif'; g.lineWidth = 1; g.strokeStyle = C.linha; g.fillStyle = C.muted;
  const X = (x) => m.l + (x - x0) / (x1 - x0 || 1) * (W - m.l - m.r), Y = (y) => H - m.b - (y - y0) / (y1 - y0 || 1) * (H - m.t - m.b);
  const passo = (a, b, n) => { const r = (b - a) / n, e = 10 ** Math.floor(Math.log10(r || 1)); return [1, 2, 2.5, 5, 10].map((k) => k * e).find((s) => (b - a) / s <= n) || r; };
  const py = passo(y0, y1, 5), px = passo(x0, x1, 5);
  for (let y = Math.ceil(y0 / py) * py; y <= y1 + 1e-12; y += py) { g.beginPath(); g.moveTo(m.l, Y(y)); g.lineTo(W - m.r, Y(y)); g.stroke(); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(fmtY(y, py), m.l - 6, Y(y)); }
  for (let x = Math.ceil(x0 / px) * px; x <= x1 + 1e-12; x += px) { g.beginPath(); g.moveTo(X(x), m.t); g.lineTo(X(x), H - m.b); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(fmt(x, px < 1 ? 1 : 0), X(x), H - m.b + 5); }
  g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(rotX, (m.l + W - m.r) / 2, H - 1);
  g.save(); g.translate(11, (m.t + H - m.b) / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText(rotY, 0, 0); g.restore();
  return { X, Y };
}
function preparar(canvas) {
  const dpr = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return null;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  return { g, W, H };
}
const CORES_SERIE = ['#e0b252', '#6cc0ff', '#ff9a6a', '#7fd49a'];

/** serie(canvas, historico, campos [{chave, nome, k?}], rotY) — desenha só amostras geradas pela simulação */
export function desenharSerie(canvas, hist, campos, rotY, casasY = 3) {
  const c = preparar(canvas); if (!c) return null;
  const { g, W, H } = c, C = cores();
  if (!hist || hist.length < 2) {
    g.fillStyle = C.muted; g.font = '12px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('Sem dados ainda: feche o interruptor e inicie a simulação.', W / 2, H / 2);
    return { vazio: true };
  }
  const u = unidadeTempo(hist[hist.length - 1].t), m = { l: 52, r: 10, t: 22, b: 34 };
  const vals = campos.flatMap((f) => hist.map((h) => h[f.chave] * (f.k || 1)));
  let y0 = Math.min(...vals), y1 = Math.max(...vals);
  if (y1 - y0 < 1e-9) { y0 -= Math.abs(y0) * 0.05 + 1e-3; y1 += Math.abs(y1) * 0.05 + 1e-3; }
  const pad = (y1 - y0) * 0.08; y0 -= pad; y1 += pad;
  const { X, Y } = eixos(g, C, W, H, m, 0, hist[hist.length - 1].t / u.k, y0, y1, `Tempo simulado (${u.nome})`, rotY, (y, p) => fmt(y, p < 0.01 ? casasY : p < 0.1 ? 2 : p < 1 ? 1 : 0));
  campos.forEach((f, i) => {
    g.strokeStyle = CORES_SERIE[i]; g.lineWidth = 2; g.beginPath();
    hist.forEach((h, j) => { const x = X(h.t / u.k), y = Y(h[f.chave] * (f.k || 1)); j ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
    g.fillStyle = CORES_SERIE[i]; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(`■ ${f.nome}`, m.l + 4 + i * 120, 4);
  });
  return { amostras: hist.length };
}

/** pares: E°pilha do metal do eletrodo 1 com cada um dos 8 metais (calculado), barras com sinal */
export function desenharPares(canvas, dados) {
  const c = preparar(canvas); if (!c) return null;
  const { g, W, H } = c, C = cores(), m = { l: 44, r: 10, t: 14, b: 30 };
  const ys = dados.map((d) => d.E0);
  const y0 = Math.min(0, ...ys) - 0.1, y1 = Math.max(0, ...ys) + 0.15;
  const bw = (W - m.l - m.r) / dados.length;
  const Y = (y) => H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b);
  g.font = '11px system-ui, sans-serif'; g.strokeStyle = C.linha; g.fillStyle = C.muted;
  for (let y = Math.ceil(y0); y <= y1; y += 1) { g.beginPath(); g.moveTo(m.l, Y(y)); g.lineTo(W - m.r, Y(y)); g.stroke(); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(fmt(y, 0), m.l - 6, Y(y)); }
  g.strokeStyle = C.muted; g.beginPath(); g.moveTo(m.l, Y(0)); g.lineTo(W - m.r, Y(0)); g.stroke();
  dados.forEach((d, i) => {
    const x = m.l + i * bw + bw * 0.15, w = bw * 0.7;
    g.fillStyle = d.atual ? C.ouro : d.E0 >= 0 ? '#6cc0ff' : '#ff9a6a';
    g.fillRect(x, Math.min(Y(0), Y(d.E0)), w, Math.abs(Y(d.E0) - Y(0)) || 1);
    g.fillStyle = C.texto; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(d.rotulo, x + w / 2, H - m.b + 4);
    g.textBaseline = d.E0 >= 0 ? 'bottom' : 'top'; g.fillStyle = C.muted; g.fillText(fmt(d.E0, 2), x + w / 2, Y(d.E0) + (d.E0 >= 0 ? -2 : 2));
  });
  return { pares: dados.length };
}

/* ---------- etapa 3: gráficos comparativos (calculados para as montagens atuais) ---------- */
const CORES_CMP = ['#e0b252', '#6cc0ff', '#ff9a6a', '#7fd49a'];
export function desenharComparacao(canvas, comp, tipo, cond) {
  const c = preparar(canvas); if (!c) return null;
  const { g, W, H } = c, C = cores();
  if (tipo === 'barras') {
    const m = { l: 44, r: 10, t: 22, b: 30 }, n = comp.linhas.length;
    const vals = comp.linhas.flatMap((l) => [l.pilha.E0, l.pilha.E]);
    const y1 = Math.max(0.5, ...vals) * 1.15, y0 = 0;
    const { Y } = eixos(g, C, W, H, m, 0, 1, y0, y1, '', 'Tensão (V)', (y, p) => fmt(y, p < 1 ? 1 : 0));
    g.clearRect(m.l - 1, H - m.b + 2, W, m.b);   // o eixo x aqui é de categorias
    const bw = (W - m.l - m.r) / n;
    comp.linhas.forEach((l, i) => {
      const x = m.l + i * bw;
      [[l.pilha.E0, 'rgba(160,170,190,.75)'], [l.pilha.E, CORES_CMP[i]]].forEach(([v, cor], j) => {
        const bx = x + bw * (0.14 + j * 0.37), w = bw * 0.33;
        g.fillStyle = cor; g.fillRect(bx, Y(v), w, Y(0) - Y(v));
        g.fillStyle = C.muted; g.font = '10px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(fmt(v, 2), bx + w / 2, Y(v) - 2);
      });
      g.fillStyle = C.texto; g.font = '12px system-ui, sans-serif'; g.textBaseline = 'top'; g.fillText(`${l.letra} ${l.pilha.entrada.e1.metal}/${l.pilha.entrada.e2.metal}`, x + bw / 2, H - m.b + 6);
    });
    g.fillStyle = C.muted; g.font = '11px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText('■ cinza: E° (padrão)   ■ cor: E nas concentrações escolhidas', m.l, 4);
    return { tipo };
  }
  // curvas: E da pilha variando a concentração do cátion do cátodo de cada montagem
  const m = { l: 48, r: 10, t: 22, b: 34 };
  const series = comp.linhas.map((l) => {
    const p = l.pilha, k = p.catodo || 2;
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const cx = 10 ** (-3 + 3 * i / 40), cfg = { e1: { ...p.entrada.e1 }, e2: { ...p.entrada.e2 }, ponte: cond.ponte, T: cond.T };
      cfg[`e${k}`].c = cx;
      pts.push({ x: -3 + 3 * i / 40, y: analisarPilha(cfg).E });
    }
    return { l, pts };
  });
  const ys = series.flatMap((s) => s.pts.map((q) => q.y));
  let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = (y1 - y0) * 0.1 + 0.02; y0 -= pad; y1 += pad;
  const { X, Y } = eixos(g, C, W, H, m, -3, 0, y0, y1, 'log [íon do cátodo] (mol/L)', 'E (V)', (y, p) => fmt(y, p < 0.1 ? 2 : 1));
  series.forEach((s, i) => {
    g.strokeStyle = CORES_CMP[i]; g.lineWidth = 2; g.beginPath();
    s.pts.forEach((q, j) => (j ? g.lineTo(X(q.x), Y(q.y)) : g.moveTo(X(q.x), Y(q.y)))); g.stroke();
    g.fillStyle = CORES_CMP[i]; g.font = '11px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(`■ ${s.l.letra}`, m.l + 4 + i * 44, 4);
  });
  return { tipo };
}
