/* Diário dos BNs — circuitos elétricos: gráfico em canvas (curvas, pontos e escalas automáticas). Só desenha. */
const PREF = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ']];
const prefixo = (m) => PREF.find(([k]) => m >= k * 0.999) || PREF[PREF.length - 1];
export function passoBonito(faixa, n) { const b = faixa / n, e = 10 ** Math.floor(Math.log10(b)), m = b / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e; }
const n = (v) => (Math.abs(v) < 1e-12 ? '0' : v.toLocaleString('pt-BR', { maximumSignificantDigits: 4 }).replace('-', '−'));

/* spec: { x: { g, un, min, max }, y: { … }, curvas: [{ p: [[x, y]…], cor: '--bn-…', tracejada }], pontos: [{ x, y, cor, vazado }], vazio } */
export function desenharGrafico(canvas, spec) {
  const L = canvas.clientWidth, A = canvas.clientHeight; if (!L || !A) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(L * dpr) || canvas.height !== Math.round(A * dpr)) { canvas.width = Math.round(L * dpr); canvas.height = Math.round(A * dpr); }
  const g = canvas.getContext('2d'), est = getComputedStyle(canvas), cor = (k) => est.getPropertyValue(k).trim();
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L, A);
  const texto = cor('--bn-texto-2'), fam = cor('--bn-fonte-dados') || 'monospace', tit = cor('--bn-fonte-titulo') || 'serif';
  if (spec.vazio) {
    g.fillStyle = texto; g.font = `14px ${cor('--bn-fonte-texto') || 'sans-serif'}`; g.textAlign = 'center';
    const pal = spec.vazio.split(' '), linhas = ['']; for (const p of pal) { const t = `${linhas[linhas.length - 1]} ${p}`.trim(); if (g.measureText(t).width > L - 48) linhas.push(p); else linhas[linhas.length - 1] = t; }
    linhas.forEach((l, i) => g.fillText(l, L / 2, A / 2 + (i - (linhas.length - 1) / 2) * 20)); return;
  }
  const m = { e: 54, d: 14, t: 26, b: 40 }, w = L - m.e - m.d, h = A - m.t - m.b;
  const { x, y } = spec, X = (v) => m.e + (v - x.min) / (x.max - x.min) * w, Y = (v) => m.t + h - (v - y.min) / (y.max - y.min) * h;
  const [kx, px] = x.un === 's' ? [1, ''] : prefixo(Math.max(Math.abs(x.min), Math.abs(x.max))), [ky, py] = prefixo(Math.max(Math.abs(y.min), Math.abs(y.max)));
  g.lineWidth = 1; g.font = `12px ${fam}`; g.fillStyle = texto; g.strokeStyle = cor('--bn-borda');
  g.textAlign = 'center'; g.textBaseline = 'top';
  const sx = passoBonito((x.max - x.min) / kx, Math.max(3, w / 80));
  for (let v = Math.ceil(x.min / kx / sx - 1e-9) * sx; v <= x.max / kx + sx * 1e-6; v += sx) { const q = Math.round(X(v * kx)) + 0.5; g.beginPath(); g.moveTo(q, m.t); g.lineTo(q, m.t + h); g.stroke(); g.fillText(n(v), q, m.t + h + 6); }
  g.textAlign = 'right'; g.textBaseline = 'middle';
  const sy = passoBonito((y.max - y.min) / ky, 4);
  for (let v = Math.ceil(y.min / ky / sy - 1e-9) * sy; v <= y.max / ky + sy * 1e-6; v += sy) { const q = Math.round(Y(v * ky)) + 0.5; g.beginPath(); g.moveTo(m.e, q); g.lineTo(m.e + w, q); g.stroke(); g.fillText(n(v), m.e - 6, q); }
  // eixos que passam pelo zero
  g.strokeStyle = cor('--bn-texto-3'); g.beginPath();
  const x0 = Math.round(X(Math.max(x.min, Math.min(x.max, 0)))) + 0.5, y0 = Math.round(Y(Math.max(y.min, Math.min(y.max, 0)))) + 0.5;
  g.moveTo(x0, m.t); g.lineTo(x0, m.t + h); g.moveTo(m.e, y0); g.lineTo(m.e + w, y0); g.stroke();
  const eixo = (gr, un, cx, cy, al) => { g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = cor('--bn-texto'); g.font = `italic 15px ${tit}`; const a = g.measureText(gr).width; g.font = `12px ${fam}`; const b = g.measureText(` (${un})`).width; const ini = al === 'd' ? cx - a - b : cx; g.font = `italic 15px ${tit}`; g.fillText(gr, ini, cy); g.font = `12px ${fam}`; g.fillText(` (${un})`, ini + a, cy); };
  eixo(y.g, py + y.un, 6, 16); eixo(x.g, px + x.un, L - m.d, A - 6, 'd');
  g.save(); g.beginPath(); g.rect(m.e - 1, m.t - 1, w + 2, h + 2); g.clip();
  g.lineJoin = 'round'; g.lineWidth = 2;
  for (const c of spec.curvas || []) { g.strokeStyle = cor(c.cor); g.setLineDash(c.tracejada ? [6, 5] : []); g.beginPath(); c.p.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b)))); g.stroke(); }
  g.setLineDash([]); g.restore();
  for (const p of spec.pontos || []) { if (p.x < x.min || p.x > x.max || p.y < y.min || p.y > y.max) continue; g.beginPath(); g.arc(X(p.x), Y(p.y), p.vazado ? 3.5 : 6, 0, 7); g.fillStyle = p.vazado ? cor('--bn-superficie') : cor(p.cor); g.strokeStyle = p.vazado ? cor(p.cor) : cor('--bn-superficie'); g.lineWidth = 2; g.fill(); g.stroke(); }
}
