/* Diário dos BNs — Laboratório Digital 3D: geometrias procedurais com normais
   (caixa, esfera, sólido de revolução, toro, tubo, prisma, malha, nuvens de pontos) e texturas de texto. */

const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function build(engine, pos, nor, uv, idx) {
  return engine.geometry({
    attributes: { aPos: { data: new Float32Array(pos), size: 3 }, aNormal: { data: new Float32Array(nor), size: 3 }, aUv: { data: new Float32Array(uv), size: 2 } },
    index: idx
  });
}

export function boxGeo(engine) {
  const pos = [], nor = [], uv = [], idx = [];
  const faces = [
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]
  ];
  faces.forEach(([n, u, v], f) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push((n[0] + u[0] * a + v[0] * b) * 0.5, (n[1] + u[1] * a + v[1] * b) * 0.5, (n[2] + u[2] * a + v[2] * b) * 0.5);
      nor.push(...n); uv.push(a * 0.5 + 0.5, b * 0.5 + 0.5);
    }
    const o = f * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return build(engine, pos, nor, uv, idx);
}

/* plano vertical (XY) voltado para +Z, de -0.5 a 0.5 */
export function planeGeo(engine) {
  return build(engine, [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3]);
}

export function sphereGeo(engine, seg = 36, ring = 24) {
  const pos = [], uv = [], idx = [];
  for (let y = 0; y <= ring; y++) {
    const v = y / ring, th = v * Math.PI;
    for (let x = 0; x <= seg; x++) {
      const u = x / seg, ph = u * Math.PI * 2;
      pos.push(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)); uv.push(u, v);
    }
  }
  for (let y = 0; y < ring; y++) for (let x = 0; x < seg; x++) { const a = y * (seg + 1) + x, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return build(engine, pos, pos.slice(), uv, idx);
}

/* sólido de revolução em torno de Y: perfil = [[raio, y], ...] (pontos repetidos criam arestas vivas) */
export function latheGeo(engine, profile, seg = 40) {
  const n = profile.length, pos = [], nor = [], uv = [], idx = [];
  const segN = (i) => { // normal do segmento i→i+1 (0 se o comprimento for nulo)
    const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1], l = Math.hypot(dr, dy);
    return l < 1e-9 ? null : [dy / l, -dr / l];
  };
  const pn = [];
  for (let i = 0; i < n; i++) {
    const a = i > 0 ? segN(i - 1) : null, b = i < n - 1 ? segN(i) : null;
    let nr = (a ? a[0] : 0) + (b ? b[0] : 0), ny = (a ? a[1] : 0) + (b ? b[1] : 0);
    const l = Math.hypot(nr, ny) || 1; pn.push([nr / l, ny / l]);
  }
  let total = 0; const acc = [0];
  for (let i = 1; i < n; i++) { total += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]); acc.push(total); }
  for (let i = 0; i < n; i++) for (let s = 0; s <= seg; s++) {
    const a = s / seg * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
    pos.push(c * profile[i][0], profile[i][1], sn * profile[i][0]);
    nor.push(c * pn[i][0], pn[i][1], sn * pn[i][0]);
    uv.push(s / seg, total ? acc[i] / total : 0);
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) {
    const a = i * (seg + 1) + s, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return build(engine, pos, nor, uv, idx);
}

/* cilindro de raio 1 e altura 1 (de y=-0.5 a 0.5) com tampas */
export function cylinderGeo(engine, seg = 32) {
  return latheGeo(engine, [[0, -0.5], [1, -0.5], [1, -0.5], [1, 0.5], [1, 0.5], [0, 0.5]], seg);
}

/* toro; plane 'xz' (anel horizontal) ou 'xy' (arco vertical). Arco entre a0 e a1 (rad). */
export function torusGeo(engine, R = 1, r = 0.05, { seg = 64, sides = 10, plane = 'xz', a0 = 0, a1 = Math.PI * 2 } = {}) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = a0 + (a1 - a0) * i / seg, ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j <= sides; j++) {
      const b = j / sides * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b);
      const rr = R + r * cb;
      let p, n;
      if (plane === 'xz') { p = [ca * rr, r * sb, sa * rr]; n = [ca * cb, sb, sa * cb]; }
      else { p = [ca * rr, sa * rr, r * sb]; n = [ca * cb, sa * cb, sb]; }
      pos.push(...p); nor.push(...n); uv.push(i / seg, j / sides);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return build(engine, pos, nor, uv, idx);
}

/* tubo ao longo de uma polilinha (transporte paralelo do referencial); uv.x = distância acumulada */
export function tubeGeo(engine, points, r = 0.05, sides = 8, uvScale = 1) {
  const pos = [], nor = [], uv = [], idx = [], n = points.length;
  let T = norm(sub(points[1], points[0]));
  let N = norm(cross(T, Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  let len = 0;
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
    const t = norm(sub(b, a));
    const bi = norm(cross(T, t));
    if (Math.hypot(...bi) > 1e-5 && Math.hypot(...cross(T, t)) > 1e-6) { // gira o referencial junto com a curva
      const ang = Math.asin(Math.min(1, Math.hypot(...cross(T, t))));
      const k = norm(cross(T, t)); const c = Math.cos(ang), s = Math.sin(ang);
      const d = k[0] * N[0] + k[1] * N[1] + k[2] * N[2];
      const cr = cross(k, N);
      N = norm([N[0] * c + cr[0] * s + k[0] * d * (1 - c), N[1] * c + cr[1] * s + k[1] * d * (1 - c), N[2] * c + cr[2] * s + k[2] * d * (1 - c)]);
    }
    T = t;
    const B = cross(T, N);
    if (i > 0) len += Math.hypot(...sub(points[i], points[i - 1]));
    for (let j = 0; j <= sides; j++) {
      const ang = j / sides * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
      const nn = [N[0] * c + B[0] * s, N[1] * c + B[1] * s, N[2] * c + B[2] * s];
      pos.push(points[i][0] + nn[0] * r, points[i][1] + nn[1] * r, points[i][2] + nn[2] * r);
      nor.push(...nn); uv.push(len * uvScale, j / sides);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return build(engine, pos, nor, uv, idx);
}

export function helixPoints(radius, turns, height, perTurn = 20) {
  const n = Math.round(turns * perTurn), p = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * Math.PI * 2; p.push([Math.cos(a) * radius, t * height, Math.sin(a) * radius]); }
  return p;
}

/* prisma triangular equilátero (arestas vivas), eixo Y, lado 1 */
export function prismGeo(engine) {
  const R = 1 / Math.sqrt(3); const v = [0, 1, 2].map((i) => { const a = Math.PI / 2 + i * Math.PI * 2 / 3; return [Math.cos(a) * R, Math.sin(a) * R]; });
  const pos = [], nor = [], uv = [], idx = []; let o = 0;
  const quad = (p0, p1, p2, p3, n) => { pos.push(...p0, ...p1, ...p2, ...p3); for (let i = 0; i < 4; i++) nor.push(...n); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); o += 4; };
  for (let i = 0; i < 3; i++) {
    const a = v[i], b = v[(i + 1) % 3]; const n = norm([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]);
    quad([a[0], a[1], -0.5], [b[0], b[1], -0.5], [b[0], b[1], 0.5], [a[0], a[1], 0.5], [n[0], n[1], 0]);
  }
  const cap = (z, nz) => { const base = o; v.forEach((p) => { pos.push(p[0], p[1], z); nor.push(0, 0, nz); uv.push(p[0] + 0.5, p[1] + 0.5); }); o += 3; if (nz > 0) idx.push(base, base + 1, base + 2); else idx.push(base, base + 2, base + 1); };
  cap(0.5, 1); cap(-0.5, -1);
  return build(engine, pos, nor, uv, idx);
}

/* grade quadrada no plano XZ (-1..1) para campos de ondas; o deslocamento é feito no vertex shader */
export function gridGeo(engine, n = 96) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) { pos.push(x / n * 2 - 1, 0, z / n * 2 - 1); nor.push(0, 1, 0); uv.push(x / n, z / n); }
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const a = z * (n + 1) + x, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return build(engine, pos, nor, uv, idx);
}

/* ---------- nuvens de pontos para as partículas ---------- */
export function pointCloud(engine, count, fn) {
  const p = new Float32Array(count * 3), d = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) fn(i, p, d);
  return engine.geometry({ attributes: { aPos: { data: p, size: 3 }, aData: { data: d, size: 4 } }, mode: engine.gl.POINTS, count });
}

/* atrator de Lorenz integrado uma única vez (RK2), normalizado em ~[-1,1] */
export function lorenzPoints(n = 7000) {
  let x = 0.1, y = 0, z = 0; const s = 10, r = 28, b = 8 / 3, h = 0.004;
  const pts = [];
  const f = (x, y, z) => [s * (y - x), x * (r - z) - y, x * y - b * z];
  for (let i = 0; i < 2000 + n * 3; i++) {
    const k1 = f(x, y, z), k2 = f(x + h * k1[0], y + h * k1[1], z + h * k1[2]);
    x += h * (k1[0] + k2[0]) / 2; y += h * (k1[1] + k2[1]) / 2; z += h * (k1[2] + k2[2]) / 2;
    if (i >= 2000 && (i - 2000) % 3 === 0) pts.push([x / 22, (z - 25) / 22, y / 26]);
  }
  return pts;
}

/* ---------- texturas de texto (canvas 2D → WebGL) ---------- */
export function textTexture(gl, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

export function labelTexture(gl, title, sub, { color = '#9fe8ff', w = 512, h = 160 } = {}) {
  return textTexture(gl, w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 14; g.fillStyle = '#ffffff';
    g.font = '600 52px "DM Sans", system-ui, sans-serif'; g.fillText(title, w / 2, sub ? h * 0.42 : h / 2);
    g.shadowBlur = 0;
    if (sub) { g.fillStyle = color; g.globalAlpha = 0.85; g.font = '500 28px "JetBrains Mono", ui-monospace, monospace'; g.fillText(sub, w / 2, h * 0.76); g.globalAlpha = 1; }
    g.strokeStyle = color; g.globalAlpha = 0.55; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.18, h * 0.97); g.lineTo(w * 0.82, h * 0.97); g.stroke();
  });
}

const SYMBOLS = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
function cellOf(Z) {
  if (Z === 1) return [1, 1]; if (Z === 2) return [18, 1];
  if (Z <= 4) return [Z - 2, 2]; if (Z <= 10) return [Z + 8, 2];
  if (Z <= 12) return [Z - 10, 3]; if (Z <= 18) return [Z, 3];
  if (Z <= 36) return [Z - 18, 4]; if (Z <= 54) return [Z - 36, 5];
  if (Z <= 56) return [Z - 54, 6]; if (Z <= 71) return [Z - 57 + 3, 8];
  if (Z <= 86) return [Z - 68, 6]; if (Z <= 88) return [Z - 86, 7];
  if (Z <= 103) return [Z - 89 + 3, 9]; return [Z - 100, 7];
}
function categoryOf(Z) {
  if ([2, 10, 18, 36, 54, 86, 118].includes(Z)) return '#b98cff';          // gases nobres
  if ([9, 17, 35, 53, 85, 117].includes(Z)) return '#ffd25e';              // halogênios
  if ([3, 11, 19, 37, 55, 87].includes(Z)) return '#ff7a5c';               // alcalinos
  if ([4, 12, 20, 38, 56, 88].includes(Z)) return '#ffb05c';               // alcalino-terrosos
  if ((Z >= 57 && Z <= 71)) return '#66e0b5';                              // lantanídeos
  if ((Z >= 89 && Z <= 103)) return '#4fd3d8';                             // actinídeos
  if ([5, 14, 32, 33, 51, 52, 84].includes(Z)) return '#a8d86a';           // semimetais
  if ([1, 6, 7, 8, 15, 16, 34].includes(Z)) return '#6fd0ff';              // ametais
  if ((Z >= 21 && Z <= 30) || (Z >= 39 && Z <= 48) || (Z >= 72 && Z <= 80) || (Z >= 104 && Z <= 112)) return '#7da2ff'; // metais de transição
  return '#a9b8d8';                                                        // outros metais / desconhecidos
}
export function periodicTableTexture(gl) {
  const W = 1536, H = 860, cw = W / 18.6, chh = H / 10.4;
  return textTexture(gl, W, H, (g) => {
    g.clearRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    SYMBOLS.forEach((sym, i) => {
      const Z = i + 1, [col, row] = cellOf(Z);
      const x = (col - 1) * cw + cw * 0.3, y = (row - 1) * chh + chh * 0.45 + (row >= 8 ? chh * 0.5 : 0);
      const color = categoryOf(Z);
      g.fillStyle = color; g.globalAlpha = 0.16; g.fillRect(x + 3, y + 3, cw - 6, chh - 6);
      g.globalAlpha = 0.9; g.strokeStyle = color; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, cw - 6, chh - 6);
      g.globalAlpha = 1; g.fillStyle = '#fff'; g.font = '600 40px "DM Sans", system-ui, sans-serif'; g.fillText(sym, x + cw / 2, y + chh * 0.56);
      g.fillStyle = color; g.font = '500 17px "JetBrains Mono", ui-monospace, monospace'; g.textAlign = 'left'; g.fillText(String(Z), x + 9, y + 21); g.textAlign = 'center';
    });
    g.fillStyle = '#9fe8ff'; g.font = '600 34px "DM Sans", system-ui, sans-serif'; g.textAlign = 'left';
    g.fillText('Tabela periódica', cw * 3.1, chh * 0.9);
    g.font = '500 20px "JetBrains Mono", ui-monospace, monospace'; g.globalAlpha = 0.8; g.fillText('118 elementos · 18 grupos · 7 períodos', cw * 3.1, chh * 1.55);
  });
}
