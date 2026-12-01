/* Diário dos BNs — Laboratório Antigo: geometria procedural.
   As peças nascem na CPU (posição, normal, uv) e depois vão para a GPU sozinhas
   (objetos animados) ou fundidas em lotes estáticos por material (poucas chamadas de desenho). */

const TAU = Math.PI * 2;

export class Mesh {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.idx = []; }
  get count() { return this.pos.length / 3; }
  v(px, py, pz, nx, ny, nz, u, w) { this.pos.push(px, py, pz); this.nor.push(nx, ny, nz); this.uv.push(u, w); return this.count - 1; }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  append(m) {
    const o = this.count;
    for (let i = 0; i < m.pos.length; i++) { this.pos.push(m.pos[i]); this.nor.push(m.nor[i]); }
    for (let i = 0; i < m.uv.length; i++) this.uv.push(m.uv[i]);
    for (let i = 0; i < m.idx.length; i++) this.idx.push(m.idx[i] + o);
    return this;
  }
}

/* cubo unitário centrado (-0.5..0.5), uv 0..1 em cada face */
export function box() {
  const m = new Mesh();
  const F = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
  for (const [n, u, w] of F) {
    const o = m.count;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      m.v((n[0] + u[0] * a + w[0] * b) * 0.5, (n[1] + u[1] * a + w[1] * b) * 0.5, (n[2] + u[2] * a + w[2] * b) * 0.5, n[0], n[1], n[2], a * 0.5 + 0.5, b * 0.5 + 0.5);
    }
    m.quad(o, o + 1, o + 2, o + 3);
  }
  return m;
}

/* caixa com arestas arredondadas, em medidas reais (a curvatura não deforma com a escala) */
export function bevelBox(w, h, d, b = 0.02) {
  const H = [w / 2, h / 2, d / 2];
  b = Math.min(b, H[0] * 0.95, H[1] * 0.95, H[2] * 0.95);
  const I = [H[0] - b, H[1] - b, H[2] - b];
  const steps = (hh) => [-hh, -hh + 0.5858 * b, -hh + b, hh - b, hh - 0.5858 * b, hh];
  const m = new Mesh();
  const F = [[2, 0, 1, 1], [2, 0, 1, -1], [0, 2, 1, 1], [0, 2, 1, -1], [1, 0, 2, 1], [1, 0, 2, -1]];
  for (const [na, ua, wa, s] of F) {
    // eixos tangentes com orientação anti-horária vista de fora
    const uSign = (na === 2 ? s : na === 0 ? -s : 1), wSign = (na === 1 ? -s : 1);
    const us = steps(H[ua]), ws = steps(H[wa]);
    const o = m.count;
    for (let j = 0; j < ws.length; j++) for (let i = 0; i < us.length; i++) {
      const q = [0, 0, 0];
      q[na] = H[na] * s; q[ua] = us[i] * uSign; q[wa] = ws[j] * wSign;
      const c = [Math.max(-I[0], Math.min(I[0], q[0])), Math.max(-I[1], Math.min(I[1], q[1])), Math.max(-I[2], Math.min(I[2], q[2]))];
      let nx = q[0] - c[0], ny = q[1] - c[1], nz = q[2] - c[2];
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      m.v(c[0] + nx * b, c[1] + ny * b, c[2] + nz * b, nx, ny, nz, i / (us.length - 1), j / (ws.length - 1));
    }
    const n = us.length;
    for (let j = 0; j < ws.length - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = o + j * n + i;
      m.quad(a, a + 1, a + n + 1, a + n);
    }
  }
  return m;
}

/* plano vertical (XY) voltado para +Z, de -0.5 a 0.5 */
export function plane() {
  const m = new Mesh();
  m.v(-0.5, -0.5, 0, 0, 0, 1, 0, 0); m.v(0.5, -0.5, 0, 0, 0, 1, 1, 0); m.v(0.5, 0.5, 0, 0, 0, 1, 1, 1); m.v(-0.5, 0.5, 0, 0, 0, 1, 0, 1);
  m.quad(0, 1, 2, 3);
  return m;
}

/* grade XY de x=0..1, y=-0.5..0.5 (páginas que viram) */
export function grid(nx = 16, ny = 4) {
  const m = new Mesh();
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) m.v(i / nx, j / ny - 0.5, 0, 0, 0, 1, i / nx, j / ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; m.quad(a, a + 1, a + nx + 2, a + nx + 1); }
  return m;
}

/* sólido de revolução em torno de Y: perfil [[raio, y], ...] de baixo para cima pelo lado de fora.
   Pontos repetidos criam arestas vivas. */
export function lathe(profile, seg = 32) {
  const n = profile.length, m = new Mesh();
  const segN = (i) => {
    const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1], l = Math.hypot(dr, dy);
    return l < 1e-9 ? null : [dy / l, -dr / l];
  };
  const pn = [];
  for (let i = 0; i < n; i++) {
    const a = i > 0 ? segN(i - 1) : null, b = i < n - 1 ? segN(i) : null;
    const nr = (a ? a[0] : 0) + (b ? b[0] : 0), ny = (a ? a[1] : 0) + (b ? b[1] : 0);
    const l = Math.hypot(nr, ny) || 1; pn.push([nr / l, ny / l]);
  }
  let total = 0; const acc = [0];
  for (let i = 1; i < n; i++) { total += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]); acc.push(total); }
  for (let i = 0; i < n; i++) for (let s = 0; s <= seg; s++) {
    const a = s / seg * TAU, c = Math.cos(a), sn = Math.sin(a);
    m.v(c * profile[i][0], profile[i][1], sn * profile[i][0], c * pn[i][0], pn[i][1], sn * pn[i][0], s / seg, total ? acc[i] / total : 0);
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) {
    const a = i * (seg + 1) + s, b = a + seg + 1;
    m.idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return m;
}

/* cilindro de raio 1 e altura 1 (y de -0.5 a 0.5) com tampas */
export const cylinder = (seg = 24) => lathe([[0, -0.5], [1, -0.5], [1, -0.5], [1, 0.5], [1, 0.5], [0, 0.5]], seg);

/* cilindro com bordas arredondadas (botões, botões giratórios, tampas) */
export function roundCyl(r, h, b = 0.1, seg = 28) {
  const p = [[0, 0]];
  for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + i / 4 * Math.PI / 2; p.push([r - b + Math.cos(a) * b, b + Math.sin(a) * b]); }
  for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; p.push([r - b + Math.cos(a) * b, h - b + Math.sin(a) * b]); }
  p.push([0, h]);
  return lathe(p, seg);
}

export function sphere(seg = 28, ring = 18) {
  const m = new Mesh();
  for (let y = 0; y <= ring; y++) {
    const v = y / ring, th = v * Math.PI;
    for (let x = 0; x <= seg; x++) {
      const u = x / seg, ph = u * TAU;
      const px = -Math.cos(ph) * Math.sin(th), py = Math.cos(th), pz = Math.sin(ph) * Math.sin(th);
      m.v(px, py, pz, px, py, pz, u, v);
    }
  }
  for (let y = 0; y < ring; y++) for (let x = 0; x < seg; x++) { const a = y * (seg + 1) + x, b = a + seg + 1; m.idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return m;
}

/* toro: plane 'xz' (anel deitado) ou 'xy' (arco em pé); arco entre a0 e a1 */
export function torus(R = 1, r = 0.05, { seg = 48, sides = 10, plane = 'xz', a0 = 0, a1 = TAU } = {}) {
  const m = new Mesh();
  for (let i = 0; i <= seg; i++) {
    const a = a0 + (a1 - a0) * i / seg, ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j <= sides; j++) {
      const b = j / sides * TAU, cb = Math.cos(b), sb = Math.sin(b), rr = R + r * cb;
      if (plane === 'xz') m.v(ca * rr, r * sb, sa * rr, ca * cb, sb, sa * cb, i / seg, j / sides);
      else m.v(ca * rr, sa * rr, r * sb, ca * cb, sa * cb, sb, i / seg, j / sides);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    if (plane === 'xz') m.idx.push(a, a + 1, b, b, a + 1, b + 1); else m.idx.push(a, b, a + 1, b, b + 1, a + 1); // faces para fora
  }
  return m;
}

/* tubo ao longo de uma polilinha (referencial transportado); uv.x = comprimento acumulado */
export function tube(points, r = 0.05, sides = 8) {
  const m = new Mesh(), n = points.length;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  let T = nrm(sub(points[1], points[0]));
  let N = nrm(cross(T, Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  let len = 0;
  for (let i = 0; i < n; i++) {
    const t = nrm(sub(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]));
    // remove de N a componente ao longo da nova tangente (transporte paralelo aproximado)
    const d = N[0] * t[0] + N[1] * t[1] + N[2] * t[2];
    N = nrm([N[0] - t[0] * d, N[1] - t[1] * d, N[2] - t[2] * d]);
    T = t;
    const B = cross(T, N);
    if (i > 0) len += Math.hypot(...sub(points[i], points[i - 1]));
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * TAU, c = Math.cos(a), s = Math.sin(a);
      const nn = [N[0] * c + B[0] * s, N[1] * c + B[1] * s, N[2] * c + B[2] * s];
      m.v(points[i][0] + nn[0] * r, points[i][1] + nn[1] * r, points[i][2] + nn[2] * r, nn[0], nn[1], nn[2], len, j / sides);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; m.idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return m;
}

export function helix(radius, turns, height, perTurn = 24) {
  const k = Math.round(turns * perTurn), p = [];
  for (let i = 0; i <= k; i++) { const t = i / k, a = t * turns * TAU; p.push([Math.cos(a) * radius, t * height, Math.sin(a) * radius]); }
  return p;
}

/* engrenagem no plano XY (eixo Z), espessura total = thick */
export function gear(teeth = 12, rOut = 1, rIn = 0.82, thick = 0.2) {
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a0 = i / teeth * TAU, s = TAU / teeth;
    pts.push([rIn, a0], [rOut, a0 + s * 0.16], [rOut, a0 + s * 0.42], [rIn, a0 + s * 0.58]);
  }
  const xy = pts.map(([r, a]) => [Math.cos(a) * r, Math.sin(a) * r]);
  const m = new Mesh(), h = thick / 2, n = xy.length;
  for (const z of [h, -h]) {
    const nz = z > 0 ? 1 : -1, c = m.v(0, 0, z, 0, 0, nz, 0.5, 0.5), o = m.count;
    xy.forEach(([x, y]) => m.v(x, y, z, 0, 0, nz, x * 0.5 + 0.5, y * 0.5 + 0.5));
    for (let i = 0; i < n; i++) { const a = o + i, b = o + (i + 1) % n; if (z > 0) m.idx.push(c, a, b); else m.idx.push(c, b, a); }
  }
  for (let i = 0; i < n; i++) {
    const [x0, y0] = xy[i], [x1, y1] = xy[(i + 1) % n];
    let nx = y1 - y0, ny = -(x1 - x0); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const o = m.count;
    m.v(x0, y0, -h, nx, ny, 0, 0, 0); m.v(x1, y1, -h, nx, ny, 0, 1, 0); m.v(x1, y1, h, nx, ny, 0, 1, 1); m.v(x0, y0, h, nx, ny, 0, 0, 1);
    m.quad(o, o + 1, o + 2, o + 3);
  }
  return m;
}

/* vidro abaulado de tubo de raios catódicos: w x h, voltado para +Z */
export function bulge(w, h, depth = 0.05, seg = 18) {
  const m = new Mesh();
  for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
    const X = i / seg * 2 - 1, Y = j / seg * 2 - 1;
    const z = depth * (1 - X * X) * (1 - Y * Y);
    const dzx = depth * (-2 * X) * (1 - Y * Y) * (2 / w), dzy = depth * (1 - X * X) * (-2 * Y) * (2 / h);
    const l = Math.hypot(dzx, dzy, 1);
    m.v(X * w / 2, Y * h / 2, z, -dzx / l, -dzy / l, 1 / l, i / seg, j / seg);
  }
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i; m.quad(a, a + 1, a + seg + 2, a + seg + 1); }
  return m;
}

/* aplica uma matriz (coluna-maior) a uma malha e devolve uma cópia */
export function transformed(mesh, M) {
  const out = new Mesh();
  out.uv = mesh.uv.slice(); out.idx = mesh.idx.slice();
  for (let i = 0; i < mesh.pos.length; i += 3) {
    const x = mesh.pos[i], y = mesh.pos[i + 1], z = mesh.pos[i + 2];
    out.pos.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
    const nx = mesh.nor[i], ny = mesh.nor[i + 1], nz = mesh.nor[i + 2];
    const tx = M[0] * nx + M[4] * ny + M[8] * nz, ty = M[1] * nx + M[5] * ny + M[9] * nz, tz = M[2] * nx + M[6] * ny + M[10] * nz;
    const l = Math.hypot(tx, ty, tz) || 1; out.nor.push(tx / l, ty / l, tz / l);
  }
  return out;
}

/* ---------- envio à GPU ---------- */
export function upload(engine, mesh) {
  return engine.geometry({
    attributes: {
      aPos: { data: new Float32Array(mesh.pos), size: 3 }, aNormal: { data: new Float32Array(mesh.nor), size: 3 },
      aUv: { data: new Float32Array(mesh.uv), size: 2 }, aLocal: { data: new Float32Array(mesh.pos), size: 3 }
    },
    index: mesh.idx
  });
}

/* Lote estático: várias peças já posicionadas no mundo viram uma só geometria.
   aLocal guarda a posição local (com escala) para os veios de madeira seguirem cada peça. */
export class Batch {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.loc = []; this.idx = []; }
  get empty() { return this.idx.length === 0; }
  add(mesh, M, s3 = [1, 1, 1]) {
    const o = this.pos.length / 3, P = mesh.pos, N = mesh.nor;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      this.pos.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
      const nx = N[i] / s3[0], ny = N[i + 1] / s3[1], nz = N[i + 2] / s3[2];
      const tx = M[0] * nx + M[4] * ny + M[8] * nz, ty = M[1] * nx + M[5] * ny + M[9] * nz, tz = M[2] * nx + M[6] * ny + M[10] * nz;
      const l = Math.hypot(tx, ty, tz) || 1; this.nor.push(tx / l, ty / l, tz / l);
      this.loc.push(x * s3[0], y * s3[1], z * s3[2]);
    }
    for (let i = 0; i < mesh.uv.length; i++) this.uv.push(mesh.uv[i]);
    for (let i = 0; i < mesh.idx.length; i++) this.idx.push(mesh.idx[i] + o);
  }
  upload(engine) {
    return engine.geometry({
      attributes: {
        aPos: { data: new Float32Array(this.pos), size: 3 }, aNormal: { data: new Float32Array(this.nor), size: 3 },
        aUv: { data: new Float32Array(this.uv), size: 2 }, aLocal: { data: new Float32Array(this.loc), size: 3 }
      },
      index: this.idx
    });
  }
}

/* ---------- texturas a partir de canvas 2D ---------- */
export function canvasTexture(gl, canvas, { mips = true, wrap = false } = {}) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const w = wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext && mips) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return tex;
}
export function refreshTexture(gl, tex, canvas, mips = false) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
}
export function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
