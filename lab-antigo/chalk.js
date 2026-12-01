/* Diário dos BNs — Laboratório Antigo: a frase do quadro, escrita à mão com giz.
   Não usa fonte digital: cada letra é um traço cursivo desenhado à mão em coordenadas
   (altura-x = 1), ligado à letra seguinte. O giz é depositado sobre a rugosidade do quadro,
   com falhas, variação de pressão, pó e marcas antigas apagadas. */

/* ---------- alfabeto cursivo (somente as letras da frase) ---------- */
const G = {
  v: { low: [[0, 0.3], [0.12, 0.62], [0.22, 0.95]], high: [[0, 0.92], [0.15, 0.98]],
    body: [[0.27, 0.98], [0.3, 0.75], [0.38, 0.35], [0.46, 0.02], [0.56, 0.35], [0.66, 0.72], [0.74, 0.97], [0.72, 0.85], [0.8, 0.81], [0.95, 0.9]], adv: 0.95, exit: 'high' },
  i: { low: [[0, 0.3], [0.12, 0.62], [0.24, 1.0]], high: [[0, 0.92], [0.13, 0.98], [0.24, 1.0]],
    body: [[0.25, 0.62], [0.26, 0.18], [0.33, 0.01], [0.47, 0.05], [0.6, 0.3]], adv: 0.6, dot: [[0.27, 1.4], [0.31, 1.46]] },
  'í': { low: [[0, 0.3], [0.12, 0.62], [0.24, 1.0]], high: [[0, 0.92], [0.13, 0.98], [0.24, 1.0]],
    body: [[0.25, 0.62], [0.26, 0.18], [0.33, 0.01], [0.47, 0.05], [0.6, 0.3]], adv: 0.6, dot: [[0.22, 1.3], [0.33, 1.47], [0.43, 1.64]] },
  s: { low: [[0, 0.3], [0.14, 0.66], [0.3, 1.06]], high: [[0, 0.92], [0.18, 1.0], [0.3, 1.06]],
    body: [[0.36, 0.82], [0.46, 0.56], [0.47, 0.26], [0.36, 0.04], [0.2, 0.03], [0.14, 0.12], [0.24, 0.16], [0.4, 0.12], [0.6, 0.3]], adv: 0.6 },
  u: { low: [[0, 0.3], [0.1, 0.62], [0.2, 1.0]], high: [[0, 0.92], [0.12, 0.98], [0.2, 1.0]],
    body: [[0.2, 0.55], [0.23, 0.14], [0.34, 0.0], [0.5, 0.08], [0.62, 0.42], [0.7, 1.0], [0.69, 0.55], [0.7, 0.14], [0.78, 0.0], [0.92, 0.07], [1.02, 0.3]], adv: 1.02 },
  a: { low: [[0, 0.3], [0.22, 0.6], [0.52, 0.88]], high: [[0, 0.92], [0.28, 0.97], [0.52, 0.93]], lead: [[0.62, 0.84], [0.52, 0.93]],
    body: [[0.42, 0.99], [0.26, 0.96], [0.12, 0.72], [0.09, 0.38], [0.18, 0.07], [0.36, 0.01], [0.52, 0.28], [0.62, 0.98], [0.6, 0.55], [0.61, 0.14], [0.69, 0.0], [0.84, 0.06], [0.95, 0.3]], adv: 0.95 },
  l: { low: [[0, 0.3], [0.2, 0.78], [0.4, 1.5], [0.48, 1.92]], high: [[0, 0.92], [0.28, 1.3], [0.46, 1.88]],
    body: [[0.44, 2.06], [0.34, 2.0], [0.29, 1.6], [0.29, 0.7], [0.31, 0.16], [0.4, 0.0], [0.56, 0.06], [0.68, 0.3]], adv: 0.68 },
  z: { low: [[0, 0.3], [0.1, 0.7], [0.24, 1.0]], high: [[0, 0.92], [0.12, 0.98], [0.24, 1.0]],
    body: [[0.42, 1.04], [0.56, 0.9], [0.48, 0.6], [0.28, 0.22], [0.17, 0.04], [0.4, 0.07], [0.55, -0.12], [0.53, -0.46], [0.4, -0.7], [0.27, -0.58], [0.33, -0.28], [0.52, 0.02], [0.76, 0.3]], adv: 0.76 },
  n: { low: [[0, 0.3], [0.08, 0.62], [0.16, 1.0]], high: [[0, 0.92], [0.1, 0.98], [0.16, 1.0]],
    body: [[0.15, 0.55], [0.14, 0.02], [0.2, 0.5], [0.32, 0.92], [0.48, 1.0], [0.6, 0.82], [0.6, 0.4], [0.62, 0.12], [0.71, 0.0], [0.86, 0.07], [0.97, 0.3]], adv: 0.97 },
  d: { low: [[0, 0.3], [0.22, 0.6], [0.52, 0.88]], high: [[0, 0.92], [0.28, 0.97], [0.52, 0.93]], lead: [[0.62, 0.84], [0.52, 0.93]],
    body: [[0.42, 0.99], [0.26, 0.96], [0.12, 0.72], [0.09, 0.38], [0.18, 0.07], [0.36, 0.01], [0.52, 0.28], [0.64, 1.2], [0.72, 1.98], [0.68, 1.5], [0.63, 0.6], [0.63, 0.14], [0.71, 0.0], [0.86, 0.06], [0.97, 0.3]], adv: 0.97 },
  o: { low: [[0, 0.3], [0.22, 0.62], [0.5, 0.95]], high: [[0, 0.92], [0.28, 0.98], [0.5, 0.97]], lead: [[0.6, 0.88], [0.5, 0.97]],
    body: [[0.3, 1.0], [0.13, 0.82], [0.08, 0.45], [0.18, 0.1], [0.35, 0.0], [0.52, 0.12], [0.6, 0.45], [0.56, 0.8], [0.47, 0.98], [0.43, 1.07], [0.5, 1.04], [0.64, 0.94], [0.82, 0.92]], adv: 0.82, exit: 'high' },
  e: { low: [[0, 0.3], [0.28, 0.42], [0.5, 0.6]], high: [[0, 0.92], [0.15, 0.72], [0.36, 0.55], [0.52, 0.62]],
    body: [[0.56, 0.8], [0.46, 0.96], [0.3, 0.9], [0.17, 0.6], [0.18, 0.2], [0.32, 0.01], [0.5, 0.04], [0.64, 0.3]], adv: 0.64 }
};

/* gerador determinístico */
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* Catmull-Rom centrípeta reamostrada por comprimento */
function spline(pts, step) {
  if (pts.length < 2) return pts.slice();
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    const d = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(2, Math.ceil(d / step));
    const t01 = Math.pow(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1e-4, 0.5);
    const t12 = Math.pow(d || 1e-4, 0.5);
    const t23 = Math.pow(Math.hypot(p3[0] - p2[0], p3[1] - p2[1]) || 1e-4, 0.5);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const m1 = [(p2[0] - p1[0] + t12 * ((p1[0] - p0[0]) / t01 - (p2[0] - p0[0]) / (t01 + t12))), (p2[1] - p1[1] + t12 * ((p1[1] - p0[1]) / t01 - (p2[1] - p0[1]) / (t01 + t12)))];
      const m2 = [(p2[0] - p1[0] + t12 * ((p3[0] - p2[0]) / t23 - (p3[0] - p1[0]) / (t12 + t23))), (p2[1] - p1[1] + t12 * ((p3[1] - p2[1]) / t23 - (p3[1] - p1[1]) / (t12 + t23)))];
      const t2 = t * t, t3 = t2 * t;
      const a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, e = t3 - t2;
      out.push([a * p1[0] + b * m1[0] + c * p2[0] + e * m2[0], a * p1[1] + b * m1[1] + c * p2[1] + e * m2[1]]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/* Monta a frase em coordenadas do quadro (metros, origem no centro, y para cima).
   Devolve os traços na ordem em que a mão escreve, com o instante (0..1) de cada ponto. */
export function buildPhrase({ lines = ['visualizando', 'o invisível...'], unit = 0.66, baselines = [0.36, -1.24], slant = 0.2, seed = 7 } = {}) {
  const rnd = mulberry(seed);
  const strokes = [];
  lines.forEach((text, li) => {
    const words = text.split(' ');
    // largura total da linha para centralizar
    let width = 0;
    words.forEach((w, wi) => { for (const ch of w) width += ch === '.' ? 0.32 : G[ch].adv; if (wi < words.length - 1) width += 0.55; });
    let pen = -width / 2;
    words.forEach((word, wi) => {
      let main = [], prevHigh = false; const later = [];
      const flush = () => { if (main.length > 1) strokes.push({ pts: main, kind: 'main' }); main = []; };
      for (const ch of word) {
        if (ch === '.') {
          flush();
          const x = pen + 0.12; later.push([[x, 0.03], [x + 0.05, 0.08], [x + 0.02, 0.0]]);
          pen += 0.32; prevHigh = false; continue;
        }
        const g = G[ch];
        const jit = 1 + (rnd() - 0.5) * 0.06, by = (rnd() - 0.5) * 0.04;
        const start = !main.length && g.lead ? g.lead : prevHigh && main.length ? g.high.slice(1) : (main.length ? g.low.slice(1) : g.low);
        const pts = [...start, ...g.body].map(([x, y]) => [pen + x * jit, y * jit + by]);
        main.push(...pts);
        if (g.dot) later.push(g.dot.map(([x, y]) => [pen + x * jit + (rnd() - 0.5) * 0.04, y * jit + by + (rnd() - 0.5) * 0.04]));
        pen += g.adv * jit; prevHigh = g.exit === 'high';
      }
      flush();
      later.forEach((p) => strokes.push({ pts: p, kind: 'mark' }));
      pen += 0.55;
    });
    // converte para metros com inclinação e linha de base
    for (const s of strokes) if (s.line === undefined) {
      s.line = li;
      s.pts = s.pts.map(([x, y]) => [(x + y * slant) * unit, baselines[li] + y * unit]);
    }
  });
  // suaviza e mede
  let total = 0;
  for (const s of strokes) {
    s.pts = s.kind === 'mark' ? spline(s.pts, 0.004) : spline(s.pts, 0.004);
    let L = 0; s.len = [0];
    for (let i = 1; i < s.pts.length; i++) { L += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]); s.len.push(L); }
    s.L = L; total += L + 0.35; // 0,35 m de "caneta no ar" entre traços
  }
  let acc = 0;
  for (const s of strokes) { s.t0 = acc / total; acc += s.L; s.t1 = acc / total; acc += 0.35; }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of strokes) for (const [x, y] of s.pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  return { strokes, total, bbox: [minX, minY, maxX, maxY] };
}

/* ponta do giz no instante p (0..1): posição e se está encostada no quadro */
export function headAt(phrase, p) {
  const S = phrase.strokes;
  if (p <= S[0].t0) return { x: S[0].pts[0][0], y: S[0].pts[0][1], down: false, stroke: 0 };
  for (let i = 0; i < S.length; i++) {
    const s = S[i];
    if (p <= s.t1) {
      const want = (p - s.t0) / Math.max(1e-6, s.t1 - s.t0) * s.L;
      let lo = 0, hi = s.len.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s.len[m] < want) lo = m; else hi = m; }
      const k = (want - s.len[lo]) / Math.max(1e-6, s.len[hi] - s.len[lo]);
      return { x: s.pts[lo][0] + (s.pts[hi][0] - s.pts[lo][0]) * k, y: s.pts[lo][1] + (s.pts[hi][1] - s.pts[lo][1]) * k, down: true, stroke: i };
    }
    const n = S[i + 1];
    if (n && p < n.t0) { // caneta no ar, indo para o próximo traço
      const k = (p - s.t1) / Math.max(1e-6, n.t0 - s.t1);
      const a = s.pts[s.pts.length - 1], b = n.pts[0];
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * 0.05, down: false, stroke: i };
    }
  }
  const last = S[S.length - 1].pts.at(-1);
  return { x: last[0], y: last[1], down: false, stroke: S.length - 1 };
}

/* ruído de valor rápido (inteiros) para a rugosidade do quadro */
function makeNoise(seed) {
  const N = 256, perm = new Uint8Array(N * 2), val = new Float32Array(N);
  const r = mulberry(seed);
  for (let i = 0; i < N; i++) { perm[i] = i; val[i] = r(); }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < N; i++) perm[N + i] = perm[i];
  const h = (x, y) => val[perm[(perm[x & 255] + y) & 511] & 255];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

/* Desenha a textura do quadro: R = giz, G = instante da escrita, B = marcas antigas apagadas. */
export function bakeBoard(phrase, { boardW = 8.4, boardH = 3.6, W = 2048, H = 1024, seed = 11 } = {}) {
  const ppm = Math.min(W / boardW, H / boardH);
  const ox = W / 2, oy = H / 2;
  const X = (x) => ox + x * ppm, Y = (y) => oy - y * ppm;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); return [c, g]; };
  const [pc, pg] = mk(), [tc, tg] = mk(), [gc, gg] = mk(), [hc, hg] = mk();
  const rnd = mulberry(seed);
  pg.lineCap = tg.lineCap = 'round'; pg.lineJoin = tg.lineJoin = 'round';
  pg.globalCompositeOperation = 'lighten'; tg.globalCompositeOperation = 'lighten';
  const noise = makeNoise(seed + 3);
  // traços: pressão maior nas descidas, afinando nas pontas
  for (const s of phrase.strokes) {
    const n = s.pts.length;
    for (let i = 1; i < n; i++) {
      const [x0, y0] = s.pts[i - 1], [x1, y1] = s.pts[i];
      const u = s.len[i] / Math.max(1e-6, s.L);
      const taper = Math.min(1, 0.35 + s.len[i] / 0.06, 0.3 + (s.L - s.len[i]) / 0.05);
      const down = y1 < y0 ? 1 : 0;
      const wob = noise(s.len[i] * 9 + s.t0 * 300, 3.3);
      const press = Math.max(0.15, (0.6 + 0.3 * down + 0.25 * (wob - 0.5)) * taper);
      const width = (0.028 + 0.013 * down + 0.009 * wob) * (s.kind === 'mark' ? 1.3 : 1) * (0.72 + 0.28 * taper);
      const t = s.t0 + (s.t1 - s.t0) * u;
      const lv = Math.round(press * 255), tv = Math.max(1, Math.round(t * 255));
      pg.strokeStyle = `rgb(${lv},${lv},${lv})`; pg.lineWidth = width * ppm;
      pg.beginPath(); pg.moveTo(X(x0), Y(y0)); pg.lineTo(X(x1), Y(y1)); pg.stroke();
      hg.strokeStyle = 'rgba(255,255,255,0.5)'; hg.lineWidth = width * ppm * 2.6; hg.lineCap = 'round';
      hg.beginPath(); hg.moveTo(X(x0), Y(y0)); hg.lineTo(X(x1), Y(y1)); hg.stroke();
      tg.strokeStyle = `rgb(${tv},${tv},${tv})`; tg.lineWidth = width * ppm * 2.8;
      tg.beginPath(); tg.moveTo(X(x0), Y(y0)); tg.lineTo(X(x1), Y(y1)); tg.stroke();
    }
  }
  // marcas antigas: diagramas apagados e passadas de apagador
  gg.lineCap = 'round'; gg.strokeStyle = 'rgb(150,150,150)';
  const ghost = (fn) => { gg.beginPath(); fn(); gg.stroke(); };
  gg.lineWidth = 0.018 * ppm;
  ghost(() => { for (let i = 0; i <= 60; i++) { const x = -3.7 + i * 0.045, y = -1.5 + 2.2 * (1 - Math.pow((i - 30) / 30, 2)); i ? gg.lineTo(X(x), Y(y)) : gg.moveTo(X(x), Y(y)); } });
  ghost(() => { gg.arc(X(3.15), Y(1.0), 0.42 * ppm, 0, Math.PI * 2); gg.moveTo(X(3.15), Y(1.0)); gg.lineTo(X(3.5), Y(1.25)); });
  ghost(() => { for (let i = 0; i <= 80; i++) { const x = 1.6 + i * 0.03, y = -1.45 + 0.16 * Math.sin(i * 0.32); i ? gg.lineTo(X(x), Y(y)) : gg.moveTo(X(x), Y(y)); } });
  ghost(() => { gg.moveTo(X(-3.6), Y(1.35)); gg.lineTo(X(-2.7), Y(1.35)); gg.lineTo(X(-2.7), Y(0.75)); gg.closePath(); gg.moveTo(X(-2.95), Y(1.35)); gg.arc(X(-2.7), Y(1.35), 0.25 * ppm, Math.PI, Math.PI * 1.2); });
  ghost(() => { gg.moveTo(X(2.0), Y(0.9)); gg.lineTo(X(2.7), Y(1.3)); gg.moveTo(X(2.7), Y(1.3)); gg.lineTo(X(2.55), Y(1.32)); gg.moveTo(X(2.7), Y(1.3)); gg.lineTo(X(2.62), Y(1.18)); });
  gg.filter = 'blur(7px)'; gg.globalAlpha = 0.45; gg.drawImage(gc, 0, 0); gg.filter = 'none'; gg.globalAlpha = 1;
  for (let i = 0; i < 26; i++) { // passadas de apagador
    const x = rnd() * W, y = rnd() * H, w = (0.6 + rnd() * 1.4) * ppm, h = (0.1 + rnd() * 0.12) * ppm;
    const gr = gg.createLinearGradient(x, y - h, x, y + h);
    gr.addColorStop(0, 'rgba(120,120,120,0)'); gr.addColorStop(0.5, `rgba(120,120,120,${0.05 + rnd() * 0.08})`); gr.addColorStop(1, 'rgba(120,120,120,0)');
    gg.save(); gg.translate(x, y); gg.rotate((rnd() - 0.5) * 0.5); gg.fillStyle = gr; gg.fillRect(-w / 2, -h, w, h * 2); gg.restore();
  }
  // pó que escorre: cópias do halo deslocadas para baixo, cada vez mais fracas
  const dc = document.createElement('canvas'); dc.width = W; dc.height = H; const dg = dc.getContext('2d');
  for (let k = 1; k <= 6; k++) { dg.globalAlpha = 0.24 / k; dg.drawImage(hc, (rnd() - 0.5) * 0.006 * ppm, k * 0.02 * ppm); }
  // composição na CPU: o giz só fica nos picos da rugosidade do quadro
  const hb = document.createElement('canvas'); hb.width = W; hb.height = H; const hbg = hb.getContext('2d', { willReadFrequently: true });
  hbg.filter = 'blur(5px)'; hbg.drawImage(hc, 0, 0); hbg.drawImage(dc, 0, 0); hbg.filter = 'none';
  const P = pg.getImageData(0, 0, W, H).data, T = tg.getImageData(0, 0, W, H).data, Gd = gg.getImageData(0, 0, W, H).data, Hd = hbg.getImageData(0, 0, W, H).data;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const og = out.getContext('2d'); const img = og.createImageData(W, H); const D = img.data;
  // grão em escalas visíveis de longe: poros de ~1 cm, falhas de giz seco de ~3 cm e pressão de ~9 cm
  const kA = 1 / (0.011 * ppm), kB = 1 / (0.028 * ppm), kC = 1 / (0.09 * ppm), kF = 1 / (0.004 * ppm), k3 = 1 / (0.04 * ppm);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const p = P[i] / 255;
    let chalk = 0;
    const halo = Hd[i] / 255;
    if (p > 0.004) {
      const gA = noise(x * kA, y * kA * 1.6), gB = noise(x * kB + 31, y * kB * 0.55 + 7);
      const gC = noise(x * kC + 3, y * kC + 11), gF = noise(x * kF + 5, y * kF + 1);
      // traço leve (subida) falha mais; descida com pressão fica cheia; bordas irregulares
      const c = p * (0.74 + 0.4 * gC) + (gA - 0.5) * 0.66 + (gB - 0.5) * 0.48 + (gF - 0.5) * 0.22;
      chalk = Math.min(1, Math.max(0, (c - 0.24) / 0.4)) * (0.86 + 0.14 * gF) * Math.min(1, p / 0.3);
    }
    if (halo > 0.01) chalk = Math.max(chalk, halo * 0.045 * (0.5 + 0.5 * noise(x * kB + 31, y * kB * 0.55 + 7)));
    D[i] = Math.round(chalk * 255);
    D[i + 1] = chalk > 0 ? Math.max(1, T[i]) : 0;
    D[i + 2] = Math.min(255, Gd[i] * 0.75 + noise(x * k3 * 2, y * k3 * 0.5) * 12);
    D[i + 3] = 255;
  }
  // (o pó de giz fica no halo que escorre para baixo; pontos isolados viravam brilho de purpurina)
  og.putImageData(img, 0, 0);
  return { canvas: out, ppm, W, H };
}

/* versão 2D (sem WebGL): pinta o quadro com a frase completa num canvas */
export function paintFallback(canvas, baked) {
  const { canvas: src, W, H } = baked;
  canvas.width = W / 2; canvas.height = H / 2;
  const g = canvas.getContext('2d');
  const s = src.getContext('2d').getImageData(0, 0, W, H).data;
  const img = g.createImageData(W / 2, H / 2), D = img.data;
  for (let y = 0; y < H / 2; y++) for (let x = 0; x < W / 2; x++) {
    const i = ((y * 2) * W + x * 2) * 4, j = (y * (W / 2) + x) * 4;
    const c = s[i] / 255, gh = s[i + 2] / 255;
    const base = [16 + gh * 30, 34 + gh * 32, 27 + gh * 30];
    D[j] = base[0] + (222 - base[0]) * c; D[j + 1] = base[1] + (226 - base[1]) * c; D[j + 2] = base[2] + (216 - base[2]) * c; D[j + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
