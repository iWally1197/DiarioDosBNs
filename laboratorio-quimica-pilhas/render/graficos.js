/* Diário dos BNs — Laboratório de Pilhas: gráficos calculados da equação de Nernst (canvas 2D).
   As curvas são geradas por quimica/pilha.js para a montagem atual, variando uma grandeza de cada vez.
   São curvas do modelo ideal — o gráfico diz isso. */
import { analisarPilha, fmt, fmtC } from '../quimica/pilha.js?v=pilhas-20261217-1';
import { C_MIN, C_MAX, T_MIN, T_MAX } from '../quimica/dados.js?v=pilhas-20261217-1';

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
