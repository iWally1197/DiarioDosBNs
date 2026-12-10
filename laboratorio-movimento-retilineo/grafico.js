/* Diário dos BNs — gráfico de linhas em <canvas> 2D (padrão de laboratorio-quimica-experimentos-atomicos/grafico.js,
   com cores do sistema de design, rótulos com grandeza em itálico e unidade, degraus, área e tangente).
   O gráfico só desenha; os números vêm do modelo.

   spec = {
     x: { simbolo: 't', unidade: 's', min, max }, y: { simbolo, unidade, min, max },
     curvas: [{ t: [], y: [], n, fim: [t, y], cor, largura = 2, tracejado = false, alfa = 1, degrau = false, fixa = false }],
       n: usa só os n primeiros pontos; fim: ponto extra no final (o instante atual exato);
       fixa: faz parte do fundo (guardado e reaproveitado enquanto spec.chaveFundo não mudar)
     area:  { t: [], y: [], n, fim, cor, alfa }  // preenchimento entre a curva e y = 0
     tangente: { x, y, inclinacao, cor }       // reta tangente que passa por (x, y)
     triangulo: { x1, x2, y1, y2, cor }        // triângulo de inclinação (Δt, Δv)
     cursor: { x, y, cor, pontos: [{ y, cor }] }, // instante atual (pontos: um por carrinho)
     inspecao: { x, ys: [y…], linhas: ['t = …', 'x = …'] },
     pontos: [{ x, y, cor, forma }],           // marcas fixas: círculo (encontro) ou 'losango' (inversão/parada)
     rotulos: [{ x, y, texto, cor }]           // nome da curva escrito junto dela (não depender só da cor)
   }
   cores = { texto, texto2, grade, eixo, zero, fundo, destaque } — cadeias CSS lidas dos tokens */

const FONTE_DADO = '12px "JetBrains Mono", ui-monospace, monospace';
const FONTE_ROTULO = '13px "DM Sans", system-ui, sans-serif';
const FONTE_VAR = 'italic 15px Fraunces, Georgia, serif';
export const MARGEM = { l: 54, r: 14, t: 12, b: 38 };

export function passoBonito(span, n = 5) {
  if (!(span > 0)) return 1;
  const bruto = span / n, mag = 10 ** Math.floor(Math.log10(bruto)), r = bruto / mag;
  return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
}
export function marcas(a, b, n = 5) {
  const s = passoBonito(b - a, n), out = [];
  for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-6; v += s) out.push(+v.toPrecision(10));
  return { passo: s, valores: out };
}
/** faixa com folga e passos bonitos; inclui o zero quando pedido */
export function faixaBonita(min, max, { comZero = true, minimo = 1 } = {}) {
  let a = Math.min(min, max), b = Math.max(min, max);
  if (comZero) { a = Math.min(a, 0); b = Math.max(b, 0); }
  if (b - a < minimo) { const c = (a + b) / 2; a = c - minimo / 2; b = c + minimo / 2; if (comZero && a > 0) { b -= a; a = 0; } }
  const s = passoBonito(b - a, 5);
  return [Math.floor(a / s + 1e-9) * s, Math.ceil(b / s - 1e-9) * s];
}
export function numero(v, casas) {
  const c = casas ?? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2);
  const n = Math.abs(v) < 0.5 * 10 ** -c ? 0 : v;
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: c }).replace('-', '−');
}
const casasDoPasso = (p) => Math.max(0, Math.min(3, -Math.floor(Math.log10(p) + 1e-9)));

/* percorre os pontos de uma curva (respeitando n e fim) sem criar listas novas */
function caminho(c, cv, X, Y, degrau) {
  const n = Math.min(cv.n ?? cv.t.length, cv.t.length);
  let ya = null, primeiro = true;
  const ponto = (t, y) => {
    const x = X(t), yy = Y(y);
    if (primeiro) { c.moveTo(x, yy); primeiro = false; } else { if (degrau) c.lineTo(x, Y(ya)); c.lineTo(x, yy); }
    ya = y;
  };
  for (let i = 0; i < n; i++) ponto(cv.t[i], cv.y[i]);
  if (cv.fim) ponto(cv.fim[0], cv.fim[1]);
  return !primeiro;
}

/* tamanho (W, H em px CSS) vem de quem chama, medido por ResizeObserver: ler clientWidth a cada quadro força o layout */
export function desenharGrafico(canvas, spec, cores, W = canvas.clientWidth || 320, H = canvas.clientHeight || 200) {
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
  if (!(W >= 2 && H >= 2)) return null; // escondido ou sem tamanho: nada a desenhar
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  if (!spec) return null;
  const m = MARGEM, pw = Math.max(10, W - m.l - m.r), ph = Math.max(10, H - m.t - m.b);
  const ax = spec.x, ay = spec.y;
  const X = (x) => m.l + (x - ax.min) / (ax.max - ax.min) * pw;
  const Y = (y) => m.t + (1 - (y - ay.min) / (ay.max - ay.min)) * ph;

  // fundo (grade, eixos, títulos e curvas fixas): desenhado uma vez e reaproveitado
  const chave = `${spec.chaveFundo ?? Math.random()}|${canvas.width}|${canvas.height}`;
  let f = canvas._fundo;
  if (!f || f.chave !== chave) {
    const cv = f?.cv || document.createElement('canvas');
    cv.width = canvas.width; cv.height = canvas.height;
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    desenharFundo(g, spec, cores, { X, Y, m, pw, ph, W, H });
    f = canvas._fundo = { chave, cv };
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(f.cv, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  desenharFrente(c, spec, cores, { X, Y, m, pw, ph, W, H });
  return { X, Y, m, pw, ph, tDe: (px) => ax.min + (px - m.l) / pw * (ax.max - ax.min) };
}

function desenharFundo(c, spec, cores, { X, Y, m, pw, ph, W, H }) {
  const ax = spec.x, ay = spec.y;

  // grade e números dos eixos
  const mx = marcas(ax.min, ax.max, Math.max(3, Math.round(pw / 80))), my = marcas(ay.min, ay.max, Math.max(3, Math.round(ph / 46)));
  c.lineWidth = 1; c.strokeStyle = cores.grade; c.fillStyle = cores.texto2; c.font = FONTE_DADO;
  c.textAlign = 'center'; c.textBaseline = 'top';
  for (const v of mx.valores) { const x = Math.round(X(v)) + 0.5; c.beginPath(); c.moveTo(x, m.t); c.lineTo(x, m.t + ph); c.stroke(); c.fillText(numero(v, casasDoPasso(mx.passo)), x, m.t + ph + 5); }
  c.textAlign = 'right'; c.textBaseline = 'middle';
  for (const v of my.valores) { const y = Math.round(Y(v)) + 0.5; c.beginPath(); c.moveTo(m.l, y); c.lineTo(m.l + pw, y); c.stroke(); c.fillText(numero(v, casasDoPasso(my.passo)), m.l - 6, y); }
  if (ay.min < 0 && ay.max > 0) { c.strokeStyle = cores.zero; c.lineWidth = 1.25; const y = Math.round(Y(0)) + 0.5; c.beginPath(); c.moveTo(m.l, y); c.lineTo(m.l + pw, y); c.stroke(); }
  c.strokeStyle = cores.eixo; c.lineWidth = 1; c.strokeRect(m.l + 0.5, m.t + 0.5, pw - 1, ph - 1);

  // títulos dos eixos: grandeza em itálico + unidade
  const titulo = (simb, unid, x, y, alinhar) => {
    c.textBaseline = 'alphabetic';
    c.font = FONTE_VAR; const w1 = c.measureText(simb).width;
    c.font = FONTE_ROTULO; const txt = ` (${unid})`, w2 = c.measureText(txt).width;
    const x0 = alinhar === 'centro' ? x - (w1 + w2) / 2 : x;
    c.fillStyle = cores.texto; c.textAlign = 'left';
    c.font = FONTE_VAR; c.fillText(simb, x0, y);
    c.font = FONTE_ROTULO; c.fillStyle = cores.texto2; c.fillText(txt, x0 + w1, y);
  };
  titulo(ax.simbolo, ax.unidade, m.l + pw / 2, H - 4, 'centro');
  c.save(); c.translate(15, m.t + ph / 2); c.rotate(-Math.PI / 2); titulo(ay.simbolo, ay.unidade, 0, 0, 'centro'); c.restore();
  c.save(); c.beginPath(); c.rect(m.l, m.t, pw, ph); c.clip();
  for (const cv of spec.curvas || []) if (cv.fixa) curva(c, cv, X, Y);
  c.restore();
}
function curva(c, cv, X, Y) {
  if (!(cv.t?.length > 0) && !cv.fim) return;
  c.globalAlpha = cv.alfa ?? 1; c.strokeStyle = cv.cor; c.lineWidth = cv.largura ?? 2; c.lineJoin = 'round'; c.lineCap = 'round';
  c.setLineDash(cv.tracejado ? [5, 5] : []);
  c.beginPath(); if (caminho(c, cv, X, Y, cv.degrau)) c.stroke();
  c.setLineDash([]); c.globalAlpha = 1;
}

/* parte que muda a cada quadro: trecho percorrido, área, tangente, cursor e inspeção */
function desenharFrente(c, spec, cores, { X, Y, m, pw, ph }) {
  const ax = spec.x;
  c.save(); c.beginPath(); c.rect(m.l, m.t, pw, ph); c.clip();
  if (spec.area && (spec.area.n ?? spec.area.t.length) + (spec.area.fim ? 1 : 0) > 1) {
    const A = spec.area, n = Math.min(A.n ?? A.t.length, A.t.length);
    const t0 = n ? A.t[0] : A.fim[0], t1 = A.fim ? A.fim[0] : A.t[n - 1];
    c.globalAlpha = A.alfa ?? 0.18; c.fillStyle = A.cor;
    c.beginPath(); c.moveTo(X(t0), Y(0)); c.lineTo(X(t0), Y(n ? A.y[0] : A.fim[1]));
    for (let i = 1; i < n; i++) { if (A.degrau) c.lineTo(X(A.t[i]), Y(A.y[i - 1])); c.lineTo(X(A.t[i]), Y(A.y[i])); }
    if (A.fim) { if (A.degrau && n) c.lineTo(X(A.fim[0]), Y(A.y[n - 1])); c.lineTo(X(A.fim[0]), Y(A.fim[1])); }
    c.lineTo(X(t1), Y(0)); c.closePath(); c.fill(); c.globalAlpha = 1;
  }
  for (const cv of spec.curvas || []) if (!cv.fixa) curva(c, cv, X, Y);
  if (spec.tangente) {
    const T = spec.tangente, a = ax.min, b = ax.max;
    c.strokeStyle = T.cor; c.lineWidth = 1.5; c.setLineDash([7, 4]);
    c.beginPath(); c.moveTo(X(a), Y(T.y + T.inclinacao * (a - T.x))); c.lineTo(X(b), Y(T.y + T.inclinacao * (b - T.x))); c.stroke(); c.setLineDash([]);
  }
  if (spec.triangulo) {
    const R = spec.triangulo; c.strokeStyle = R.cor; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(X(R.x1), Y(R.y1)); c.lineTo(X(R.x2), Y(R.y1)); c.lineTo(X(R.x2), Y(R.y2)); c.stroke();
  }
  if (spec.cursor) {
    const k = spec.cursor, x = Math.round(X(k.x)) + 0.5;
    c.strokeStyle = k.cor; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, m.t); c.lineTo(x, m.t + ph); c.stroke();
    for (const p of k.pontos || [{ y: k.y, cor: k.cor }]) {
      if (!Number.isFinite(p.y)) continue;
      c.fillStyle = p.cor; c.beginPath(); c.arc(X(k.x), Y(p.y), 4.5, 0, Math.PI * 2); c.fill(); c.strokeStyle = cores.fundo; c.lineWidth = 2; c.stroke();
    }
  }
  for (const p of spec.pontos || []) {
    const px = X(p.x), py = Y(p.y); c.strokeStyle = p.cor; c.fillStyle = cores.fundo; c.lineWidth = 2; c.beginPath();
    if (p.forma === 'losango') { c.moveTo(px, py - 6); c.lineTo(px + 6, py); c.lineTo(px, py + 6); c.lineTo(px - 6, py); c.closePath(); } else c.arc(px, py, 5, 0, Math.PI * 2);
    c.fill(); c.stroke();
  }
  if (spec.inspecao) {
    const q = spec.inspecao, x = X(q.x);
    c.strokeStyle = cores.texto2; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(x, m.t); c.lineTo(x, m.t + ph); c.stroke(); c.setLineDash([]);
    for (const y of q.ys || []) if (Number.isFinite(y)) { c.strokeStyle = cores.texto; c.lineWidth = 1.5; c.beginPath(); c.arc(x, Y(y), 4, 0, Math.PI * 2); c.stroke(); }
  }
  if (spec.rotulos?.length) { c.font = 'bold 12px "DM Sans", system-ui, sans-serif'; c.textBaseline = 'middle'; } // trocar a fonte custa: só quando há nomes
  const usados = [];
  for (const r of spec.rotulos || []) {
    const w = c.measureText(r.texto).width; let x = X(r.x) - w - 6; let y = Math.min(m.t + ph - 8, Math.max(m.t + 8, Y(r.y) - 10));
    for (const u of usados) if (Math.abs(u - y) < 16) y = u + (u > m.t + ph / 2 ? -16 : 16); // dois nomes no mesmo lugar: afasta
    usados.push(y); x = Math.max(m.l + 4, x);
    c.fillStyle = cores.fundo; c.fillRect(x - 3, y - 8, w + 6, 16); c.fillStyle = r.cor; c.textAlign = 'left'; c.fillText(r.texto, x, y);
  }
  c.restore();

  // caixa da inspeção, fora do recorte para não ser cortada
  if (spec.inspecao?.linhas?.length) {
    const q = spec.inspecao; c.font = FONTE_DADO;
    const larg = Math.max(...q.linhas.map((l) => c.measureText(l).width)) + 16, alt = q.linhas.length * 17 + 10;
    let bx = X(q.x) + 10, by = m.t + 8;
    if (bx + larg > m.l + pw) bx = X(q.x) - 10 - larg;
    c.fillStyle = cores.fundo; c.strokeStyle = cores.eixo; c.lineWidth = 1;
    c.beginPath(); c.roundRect ? c.roundRect(bx, by, larg, alt, 4) : c.rect(bx, by, larg, alt); c.fill(); c.stroke();
    c.fillStyle = cores.texto; c.textAlign = 'left'; c.textBaseline = 'top';
    q.linhas.forEach((l, i) => c.fillText(l, bx + 8, by + 6 + i * 17));
  }
}
