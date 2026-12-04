/* Diário dos BNs — Laboratório de Experimentos Atômicos: gráficos simples em <canvas>.
   spec = { titulo, x: { rotulo, min, max, log }, y: { rotulo, min, max, log }, curvas: [{ pts: [[x, y]], rotulo, tracejado }],
            pontos: [{ x, y, erro }], linhasH: [{ y, rotulo }], marcador: { x, y }, vazio: 'texto' } */
const COR = { eixo: '#8b95a7', grade: 'rgba(139,149,167,.16)', texto: '#c9d1de', curva: '#f5c35c', curva2: '#7cc4ff', ponto: '#ff7b6b', marcador: '#7dffb0', linha: 'rgba(124,196,255,.55)' };

function passoBonito(span, n = 5) {
  const raw = span / n, mag = 10 ** Math.floor(Math.log10(raw)), r = raw / mag;
  return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
}
const fmt = (v) => {
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e5)) { const e = Math.floor(Math.log10(a)); return `${(v / 10 ** e).toFixed(1).replace('.', ',')}e${e}`; }
  return (+v.toPrecision(4)).toLocaleString('pt-BR');
};

export function desenharGrafico(canvas, spec) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = canvas.clientWidth || 320, H = canvas.clientHeight || 200;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  if (!spec) return;
  const m = { l: 50, r: 12, t: 14, b: 36 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const ax = spec.x, ay = spec.y;
  const tx = (x) => ax.log ? (Math.log10(x) - Math.log10(ax.min)) / (Math.log10(ax.max) - Math.log10(ax.min)) : (x - ax.min) / (ax.max - ax.min);
  const ty = (y) => ay.log ? (Math.log10(Math.max(y, ay.min)) - Math.log10(ay.min)) / (Math.log10(ay.max) - Math.log10(ay.min)) : (y - ay.min) / (ay.max - ay.min);
  const X = (x) => m.l + tx(x) * pw, Y = (y) => m.t + (1 - ty(y)) * ph;
  c.font = '11px "DM Sans", system-ui, sans-serif';
  c.lineWidth = 1;
  // grade e marcas
  c.strokeStyle = COR.grade; c.fillStyle = COR.texto; c.textAlign = 'center'; c.textBaseline = 'top';
  const marcasX = ax.log ? decadas(ax.min, ax.max) : passos(ax.min, ax.max);
  for (const v of marcasX) { const x = X(v); c.beginPath(); c.moveTo(x, m.t); c.lineTo(x, m.t + ph); c.stroke(); c.fillText(fmt(v), x, m.t + ph + 4); }
  c.textAlign = 'right'; c.textBaseline = 'middle';
  const marcasY = ay.log ? decadas(ay.min, ay.max) : passos(ay.min, ay.max);
  for (const v of marcasY) { const y = Y(v); c.beginPath(); c.moveTo(m.l, y); c.lineTo(m.l + pw, y); c.stroke(); c.fillText(fmt(v), m.l - 5, y); }
  c.strokeStyle = COR.eixo; c.strokeRect(m.l + 0.5, m.t + 0.5, pw, ph);
  // zero
  if (!ay.log && ay.min < 0 && ay.max > 0) { c.strokeStyle = 'rgba(200,210,230,.35)'; c.beginPath(); c.moveTo(m.l, Y(0)); c.lineTo(m.l + pw, Y(0)); c.stroke(); }
  // rótulos dos eixos
  c.fillStyle = COR.texto; c.textAlign = 'center'; c.textBaseline = 'bottom';
  c.fillText(ax.rotulo, m.l + pw / 2, H - 2);
  c.save(); c.translate(11, m.t + ph / 2); c.rotate(-Math.PI / 2); c.textBaseline = 'middle'; c.fillText(ay.rotulo, 0, 0); c.restore();
  c.save(); c.beginPath(); c.rect(m.l, m.t, pw, ph); c.clip();
  for (const L of spec.linhasH || []) {
    const y = Y(L.y); c.strokeStyle = COR.linha; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(m.l, y); c.lineTo(m.l + pw, y); c.stroke(); c.setLineDash([]);
    if (L.rotulo) { c.fillStyle = COR.curva2; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(L.rotulo, m.l + 4, y - 1); }
  }
  (spec.curvas || []).forEach((cv, i) => {
    if (!cv.pts?.length) return;
    c.strokeStyle = cv.cor || (i ? COR.curva2 : COR.curva); c.lineWidth = 2; c.setLineDash(cv.tracejado ? [6, 4] : []);
    c.beginPath(); cv.pts.forEach(([x, y], k) => (k ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.stroke(); c.setLineDash([]);
  });
  for (const p of spec.pontos || []) {
    if (p.erro) { c.strokeStyle = COR.ponto; c.lineWidth = 1.2; c.beginPath(); c.moveTo(X(p.x), Y(Math.max(p.y - p.erro, ay.log ? ay.min : -Infinity))); c.lineTo(X(p.x), Y(p.y + p.erro)); c.stroke(); }
    c.fillStyle = p.cor || COR.ponto; c.beginPath(); c.arc(X(p.x), Y(p.y), 3.6, 0, Math.PI * 2); c.fill();
  }
  if (spec.marcador && Number.isFinite(spec.marcador.y)) { c.strokeStyle = COR.marcador; c.lineWidth = 2; c.beginPath(); c.arc(X(spec.marcador.x), Y(spec.marcador.y), 6, 0, Math.PI * 2); c.stroke(); }
  c.restore();
  // legenda
  const leg = [...(spec.curvas || []).filter((cv) => cv.rotulo).map((cv, i) => [cv.cor || (i ? COR.curva2 : COR.curva), cv.rotulo, 'l']), ...(spec.pontos?.length ? [[COR.ponto, spec.rotuloPontos || 'medidas', 'p']] : []), ...(spec.marcador ? [[COR.marcador, 'agora', 'm']] : [])];
  c.textAlign = 'left'; c.textBaseline = 'middle';
  let lx = m.l + 8, ly = m.t + 10;
  for (const [cor, txt, tipo] of leg) {
    c.strokeStyle = cor; c.fillStyle = cor; c.lineWidth = 2;
    if (tipo === 'l') { c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + 14, ly); c.stroke(); } else if (tipo === 'p') { c.beginPath(); c.arc(lx + 7, ly, 3.4, 0, Math.PI * 2); c.fill(); } else { c.beginPath(); c.arc(lx + 7, ly, 5, 0, Math.PI * 2); c.stroke(); }
    c.fillStyle = COR.texto; c.fillText(txt, lx + 19, ly);
    lx += 26 + c.measureText(txt).width;
    if (lx > m.l + pw - 60) { lx = m.l + 8; ly += 15; }
  }
  if (spec.vazio && !(spec.pontos || []).length && !(spec.curvas || []).some((cv) => cv.pts?.length)) { c.fillStyle = COR.texto; c.textAlign = 'center'; c.fillText(spec.vazio, m.l + pw / 2, m.t + ph / 2); }
}
function passos(a, b) { const s = passoBonito(b - a); const out = []; for (let v = Math.ceil(a / s) * s; v <= b + s * 1e-6; v += s) out.push(+v.toPrecision(10)); return out; }
function decadas(a, b) { const out = []; for (let e = Math.ceil(Math.log10(a)); e <= Math.floor(Math.log10(b)); e++) out.push(10 ** e); return out; }
