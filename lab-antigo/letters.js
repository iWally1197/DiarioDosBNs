/* Diário dos BNs — Laboratório Antigo: letras tridimensionais que caem, se partem e se reconstroem.
   Cada glifo vira um campo de distância assinado (atlas); o volume é a extrusão desse campo,
   desenhado por marcha de raios. A queda é uma simulação de corpos rígidos feita UMA vez,
   de forma determinística, e guardada quadro a quadro: a rolagem só escolhe o instante.
   Por isso a reconstrução ao voltar a rolagem é exata. */

function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* transformada de distância euclidiana (Felzenszwalb) em 1D e 2D */
function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
function edt(grid, w, h) {
  const f = new Float64Array(Math.max(w, h)), d = new Float64Array(Math.max(w, h)), v = new Int32Array(Math.max(w, h)), z = new Float64Array(Math.max(w, h) + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; edt1d(f, h, d, v, z); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; edt1d(f, w, d, v, z); for (let x = 0; x < w; x++) grid[y * w + x] = d[x]; }
}

/* Atlas de campos de distância para um conjunto de caracteres. */
export function buildGlyphAtlas(chars, { family = 'Fraunces, Georgia, "Times New Roman", serif', weight = 700, cell = 128, capPx = 74, range = 14 } = {}) {
  const uniq = [...new Set(chars)].filter((c) => c.trim());
  const cols = 8, rows = Math.ceil(uniq.length / cols);
  const W = cols * cell, H = rows * cell;
  const atlas = new Uint8Array(W * H).fill(255);
  const c = document.createElement('canvas'); c.width = cell; c.height = cell;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = `${weight} 100px ${family}`;
  const capM = g.measureText('H'); const cap100 = (capM.actualBoundingBoxAscent || 70);
  const fontPx = 100 * capPx / cap100;
  g.font = `${weight} ${fontPx}px ${family}`;
  const baseY = Math.round(cell * 0.8);
  const glyphs = new Map();
  uniq.forEach((ch, idx) => {
    const cx = (idx % cols) * cell, cy = Math.floor(idx / cols) * cell;
    g.clearRect(0, 0, cell, cell);
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    const mw = g.measureText(ch).width;
    const ox = Math.round(cell / 2 - mw / 2);
    g.fillText(ch, ox, baseY);
    const a = g.getImageData(0, 0, cell, cell).data;
    const inside = new Uint8Array(cell * cell);
    let x0 = cell, y0 = cell, x1 = 0, y1 = 0, area = 0;
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const on = a[(y * cell + x) * 4 + 3] > 127 ? 1 : 0;
      inside[y * cell + x] = on;
      if (on) { area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    const fo = new Float64Array(cell * cell), fi = new Float64Array(cell * cell);
    for (let i = 0; i < cell * cell; i++) { fo[i] = inside[i] ? 0 : 1e20; fi[i] = inside[i] ? 1e20 : 0; }
    edt(fo, cell, cell); edt(fi, cell, cell);
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const i = y * cell + x;
      const sd = inside[i] ? -(Math.sqrt(fi[i]) - 0.5) : (Math.sqrt(fo[i]) - 0.5);
      atlas[(cy + y) * W + cx + x] = Math.max(0, Math.min(255, Math.round((sd / (2 * range) + 0.5) * 255)));
    }
    glyphs.set(ch, { ch, cx, cy, inside, area, ink: [x0, y0, x1, y1], inkC: [(x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2], ox, adv: mw });
  });
  return { atlas, W, H, cell, capPx, range, baseY, glyphs, fontPx, family };
}

/* ---------- quatérnios e matrizes ---------- */
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qnorm = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const qaxis = (ax, a) => { const s = Math.sin(a / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)]; };
function qmat(q) { // matriz de rotação 3x3 (linha-maior)
  const [x, y, z, w] = q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}
const mv = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
const mtv = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* Conjunto de letras de uma palavra (ou duas linhas), com simulação gravada. */
export class LetterSet {
  constructor(atlas, { lines, cap = 0.8, depth = 0.2, origin = [0, 0, 0], rotY = 0, floorY = 0, walls = [], boxes = [], shatter = 0.4, seed = 3, lineGap = 1.35, release = [0.25, 0.09] }) {
    this.atlas = atlas; this.cap = cap; this.halfD = depth / 2; this.origin = origin; this.rotY = rotY;
    this.floorY = floorY; this.walls = walls; this.boxes = boxes; this.seed = seed;
    this.mPerPx = cap / atlas.capPx;
    const rnd = mulberry(seed);
    this.pieces = []; this.letters = [];
    const cr = Math.cos(rotY), sr = Math.sin(rotY);
    const toWorld = (lx, ly, lz) => [origin[0] + lx * cr + lz * sr, origin[1] + ly, origin[2] - lx * sr + lz * cr];
    lines.forEach((text, li) => {
      // largura da linha (centralizada)
      let width = 0; for (const ch of text) width += (ch === ' ' ? atlas.glyphs.get('O').adv * 0.45 : atlas.glyphs.get(ch).adv) * this.mPerPx * 1.04;
      let pen = -width / 2; const baseY = -li * cap * lineGap;
      for (const ch of text) {
        if (ch === ' ') { pen += atlas.glyphs.get('O').adv * 0.45 * this.mPerPx * 1.04; continue; }
        const gl = atlas.glyphs.get(ch);
        const inkCxM = (gl.inkC[0] - gl.ox) * this.mPerPx, inkCyM = (atlas.baseY - gl.inkC[1]) * this.mPerPx;
        const hw = (gl.ink[2] - gl.ink[0] + 1) * this.mPerPx / 2, hh = (gl.ink[3] - gl.ink[1] + 1) * this.mPerPx / 2;
        const pos = toWorld(pen + inkCxM, baseY + inkCyM, 0);
        const L = { ch, gl, pos, half: [hw, hh, this.halfD], index: this.letters.length, shatter: rnd() < shatter && hw > 0.12, pieceIdx: this.pieces.length, frags: [] };
        this.letters.push(L);
        this.pieces.push({ letter: L.index, gl, seedIdx: -1, off: [0, 0], box: [[-hw - 0.02, -hh - 0.02, -this.halfD - 0.01], [hw + 0.02, hh + 0.02, this.halfD + 0.01]], half: [hw, hh, this.halfD] });
        pen += gl.adv * this.mPerPx * 1.04;
      }
    });
    // fragmentos (células de Voronoi dentro do glifo)
    for (const L of this.letters) if (L.shatter) this.fracture(L, rnd);
    this.bake();
  }

  fracture(L, rnd) {
    const gl = L.gl, cell = this.atlas.cell, m = this.mPerPx;
    const insidePts = [];
    for (let y = gl.ink[1]; y <= gl.ink[3]; y++) for (let x = gl.ink[0]; x <= gl.ink[2]; x++) if (gl.inside[y * cell + x]) insidePts.push([x, y]);
    let K = 5 + Math.floor(rnd() * 3), seeds, owners;
    for (let attempt = 0; attempt < 6; attempt++) {
      seeds = []; for (let k = 0; k < K; k++) seeds.push(insidePts[Math.floor(rnd() * insidePts.length)]);
      owners = seeds.map(() => ({ n: 0, sx: 0, sy: 0, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }));
      for (const [x, y] of insidePts) {
        let best = 0, bd = 1e18;
        for (let k = 0; k < K; k++) { const dx = x - seeds[k][0], dy = y - seeds[k][1], d = dx * dx + dy * dy; if (d < bd) { bd = d; best = k; } }
        const o = owners[best]; o.n++; o.sx += x; o.sy += y; o.x0 = Math.min(o.x0, x); o.y0 = Math.min(o.y0, y); o.x1 = Math.max(o.x1, x); o.y1 = Math.max(o.y1, y);
      }
      if (owners.every((o) => o.n > insidePts.length * 0.05)) break;
      K = Math.max(3, K - 1);
    }
    const toG = (px, py) => [(px - gl.inkC[0]) * m, (gl.inkC[1] - py) * m];
    L.seeds = seeds.map(([x, y]) => toG(x, y));
    owners.forEach((o, k) => {
      if (!o.n) return;
      const c = toG(o.sx / o.n, o.sy / o.n);
      const a = toG(o.x0, o.y1 + 1), b = toG(o.x1 + 1, o.y0);
      const piece = { letter: L.index, gl, seedIdx: k, seeds: L.seeds, off: c, frag: true,
        box: [[a[0] - c[0] - 0.02, a[1] - c[1] - 0.02, -this.halfD - 0.01], [b[0] - c[0] + 0.02, b[1] - c[1] + 0.02, this.halfD + 0.01]],
        half: [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2, this.halfD], area: o.n };
      L.frags.push(this.pieces.length); this.pieces.push(piece);
    });
  }

  /* simulação determinística, gravada a 60 quadros por segundo */
  bake() {
    const rnd = mulberry(this.seed * 31 + 7);
    const FPS = 60, SUB = 4, dt = 1 / (FPS * SUB), T = 5.2;
    const nF = Math.round(T * FPS) + 1, nP = this.pieces.length;
    this.fps = FPS; this.T = T; this.nF = nF;
    this.frames = new Float32Array(nF * nP * 8);
    const qY = qaxis([0, 1, 0], this.rotY);
    const bodies = this.pieces.map((pc) => {
      const [hx, hy, hz] = pc.half; const mass = Math.max(0.05, 8 * hx * hy * hz * 7.5);
      const I = [mass / 3 * (hy * hy + hz * hz), mass / 3 * (hx * hx + hz * hz), mass / 3 * (hx * hx + hy * hy)];
      const corners = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) corners.push([sx * hx, sy * hy, sz * hz]);
      return { pc, mass, inv: 1 / mass, Iinv: I.map((v) => 1 / v), corners, x: [0, 0, 0], q: qY.slice(), v: [0, 0, 0], w: [0, 0, 0], active: !pc.frag, kin: !pc.frag, sleep: 0, radius: Math.min(hx, hy) * 0.9 };
    });
    // instantes de soltura escalonados
    const rel = this.letters.map((L, i) => 0.15 + i * 0.075 + rnd() * 0.12);
    this.letters.forEach((L) => { bodies[L.pieceIdx].x = L.pos.slice(); });
    this.shatterAt = this.letters.map(() => Infinity);
    const g = -9.81;
    const applyImpulse = (b, R, r, J) => {
      b.v[0] += J[0] * b.inv; b.v[1] += J[1] * b.inv; b.v[2] += J[2] * b.inv;
      const tl = mtv(R, cross(r, J)); const dw = mv(R, [tl[0] * b.Iinv[0], tl[1] * b.Iinv[1], tl[2] * b.Iinv[2]]);
      b.w[0] += dw[0]; b.w[1] += dw[1]; b.w[2] += dw[2];
    };
    const effMass = (b, R, r, n) => { const rn = cross(r, n); const l = mtv(R, rn); const iw = mv(R, [l[0] * b.Iinv[0], l[1] * b.Iinv[1], l[2] * b.Iinv[2]]); return b.inv + dot(n, cross(iw, r)); };
    const contact = (b, R, r, n, depth, ti) => {
      const vp = [b.v[0] + b.w[1] * r[2] - b.w[2] * r[1], b.v[1] + b.w[2] * r[0] - b.w[0] * r[2], b.v[2] + b.w[0] * r[1] - b.w[1] * r[0]];
      const vn = dot(vp, n);
      if (vn < 0) {
        const e = vn < -1.2 ? 0.28 : 0.0;
        const jn = -(1 + e) * vn / effMass(b, R, r, n);
        applyImpulse(b, R, r, [n[0] * jn, n[1] * jn, n[2] * jn]);
        const vt = [vp[0] - n[0] * vn, vp[1] - n[1] * vn, vp[2] - n[2] * vn]; const lt = Math.hypot(...vt);
        if (lt > 1e-5) {
          const t = [vt[0] / lt, vt[1] / lt, vt[2] / lt];
          let jt = -lt / effMass(b, R, r, t); jt = Math.max(-0.55 * jn, Math.min(0.55 * jn, jt));
          applyImpulse(b, R, r, [t[0] * jt, t[1] * jt, t[2] * jt]);
        }
        // a letra marcada se parte no primeiro impacto forte
        const L = this.letters[b.pc.letter];
        if (!b.pc.frag && L.shatter && vn < -2.2 && this.shatterAt[L.index] === Infinity) this.shatterAt[L.index] = ti;
      }
      b.x[0] += n[0] * depth * 0.5; b.x[1] += n[1] * depth * 0.5; b.x[2] += n[2] * depth * 0.5;
    };
    const record = (fi) => {
      bodies.forEach((b, k) => {
        const o = (fi * nP + k) * 8; const F = this.frames;
        F[o] = b.x[0]; F[o + 1] = b.x[1]; F[o + 2] = b.x[2]; F[o + 3] = b.q[0]; F[o + 4] = b.q[1]; F[o + 5] = b.q[2]; F[o + 6] = b.q[3]; F[o + 7] = b.active ? 1 : 0;
      });
    };
    let time = 0;
    record(0);
    for (let fi = 1; fi < nF; fi++) {
      for (let s = 0; s < SUB; s++) {
        time += dt;
        this.letters.forEach((L, i) => {
          const b = bodies[L.pieceIdx];
          if (b.kin) {
            if (time >= rel[i]) { // solta: começa a girar devagar
              b.kin = false;
              const side = (rnd() - 0.5) * 2;
              b.w = mv(qmat(b.q), [(rnd() - 0.5) * 1.6, (rnd() - 0.5) * 1.2, side * 2.2]);
              b.v = [(rnd() - 0.5) * 0.25, 0.15, (rnd() - 0.2) * 0.5];
            } else { // perde a estabilidade: tremor crescente antes de soltar
              const k = Math.max(0, 1 - (rel[i] - time) / 0.35);
              const a = Math.sin(time * 38 + i * 2.1) * 0.05 * k * k;
              b.q = qmul(qaxis([0, 0, 1], a), qY); b.x = [L.pos[0], L.pos[1] - 0.04 * k * k, L.pos[2]];
            }
          }
          // troca a letra pelos fragmentos no instante do impacto
          if (b.active && L.shatter && this.shatterAt[i] <= time && L.frags.length) {
            b.active = false;
            const R = qmat(b.q);
            for (const pi of L.frags) {
              const f = bodies[pi]; const off = [f.pc.off[0], f.pc.off[1], 0];
              const r = mv(R, off);
              f.x = [b.x[0] + r[0], b.x[1] + r[1], b.x[2] + r[2]]; f.q = b.q.slice();
              const vr = cross(b.w, r); const dir = Math.hypot(r[0], r[2]) > 1e-4 ? [r[0], 0, r[2]] : [rnd() - 0.5, 0, rnd() - 0.5]; const dl = Math.hypot(...dir) || 1;
              const kick = 0.8 + rnd() * 1.6;
              f.v = [b.v[0] * 0.4 + vr[0] + dir[0] / dl * kick, Math.abs(b.v[1]) * 0.25 + 0.8 + rnd() * 1.2, b.v[2] * 0.4 + vr[2] + dir[2] / dl * kick];
              f.w = [b.w[0] + (rnd() - 0.5) * 9, b.w[1] + (rnd() - 0.5) * 9, b.w[2] + (rnd() - 0.5) * 9];
              f.active = true;
            }
          }
        });
        for (const b of bodies) {
          if (!b.active || b.kin || b.sleep > 90) continue;
          b.v[1] += g * dt;
          b.x[0] += b.v[0] * dt; b.x[1] += b.v[1] * dt; b.x[2] += b.v[2] * dt;
          const wq = [b.w[0], b.w[1], b.w[2], 0]; const dq = qmul(wq, b.q);
          b.q = qnorm([b.q[0] + dq[0] * dt / 2, b.q[1] + dq[1] * dt / 2, b.q[2] + dq[2] * dt / 2, b.q[3] + dq[3] * dt / 2]);
          b.w = b.w.map((v) => v * 0.9995); b.v = b.v.map((v) => v * 0.9998);
          for (let it = 0; it < 2; it++) {
            const R = qmat(b.q);
            for (const c of b.corners) {
              const r = mv(R, c); const p = [b.x[0] + r[0], b.x[1] + r[1], b.x[2] + r[2]];
              if (p[1] < this.floorY) contact(b, R, r, [0, 1, 0], this.floorY - p[1], time);
              for (const W of this.walls) { const d = dot(p, W.n) - W.d; if (d < 0) contact(b, R, r, W.n, -d, time); }
              for (const B of this.boxes) {
                if (p[0] > B[0][0] && p[0] < B[1][0] && p[1] > B[0][1] && p[1] < B[1][1] && p[2] > B[0][2] && p[2] < B[1][2]) {
                  const pens = [[p[1] - B[0][1], [0, -1, 0]], [B[1][1] - p[1], [0, 1, 0]], [p[0] - B[0][0], [-1, 0, 0]], [B[1][0] - p[0], [1, 0, 0]], [p[2] - B[0][2], [0, 0, -1]], [B[1][2] - p[2], [0, 0, 1]]];
                  pens.sort((a, b2) => a[0] - b2[0]); contact(b, R, r, pens[0][1], pens[0][0], time);
                }
              }
            }
          }
          const sp = Math.hypot(...b.v) + Math.hypot(...b.w) * 0.2;
          b.sleep = sp < 0.05 ? b.sleep + 1 : 0;
          if (b.sleep > 90) { b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
        }
        // colisões simples entre peças (esferas internas)
        for (let a = 0; a < bodies.length; a++) {
          const A = bodies[a]; if (!A.active || A.kin) continue;
          for (let c = a + 1; c < bodies.length; c++) {
            const B = bodies[c]; if (!B.active || B.kin) continue;
            const d = [B.x[0] - A.x[0], B.x[1] - A.x[1], B.x[2] - A.x[2]]; const l = Math.hypot(...d); const min = A.radius + B.radius;
            if (l < min && l > 1e-5) {
              const n = [d[0] / l, d[1] / l, d[2] / l]; const pen = (min - l) * 0.5;
              const ta = A.inv / (A.inv + B.inv), tb = 1 - ta;
              A.x = A.x.map((v, i) => v - n[i] * pen * ta); B.x = B.x.map((v, i) => v + n[i] * pen * tb);
              const rv = dot([B.v[0] - A.v[0], B.v[1] - A.v[1], B.v[2] - A.v[2]], n);
              if (rv < 0) { const j = -1.1 * rv / (A.inv + B.inv); A.v = A.v.map((v, i) => v - n[i] * j * A.inv); B.v = B.v.map((v, i) => v + n[i] * j * B.inv); A.sleep = B.sleep = 0; }
            }
          }
        }
      }
      record(fi);
    }
  }

  /* pose de cada peça no instante tau (segundos da simulação) */
  poses(tau, out = []) {
    const nP = this.pieces.length, F = this.frames;
    const f = Math.max(0, Math.min(this.nF - 1.001, tau * this.fps));
    const i0 = Math.floor(f), k = f - i0, i1 = Math.min(this.nF - 1, i0 + 1);
    for (let p = 0; p < nP; p++) {
      const a = (i0 * nP + p) * 8, b = (i1 * nP + p) * 8;
      if (F[a + 7] < 0.5) { out[p] = null; continue; }
      const pos = [F[a] + (F[b] - F[a]) * k, F[a + 1] + (F[b + 1] - F[a + 1]) * k, F[a + 2] + (F[b + 2] - F[a + 2]) * k];
      let q1 = [F[b + 3], F[b + 4], F[b + 5], F[b + 6]]; const q0 = [F[a + 3], F[a + 4], F[a + 5], F[a + 6]];
      if (dot4(q0, q1) < 0) q1 = q1.map((v) => -v);
      const q = qnorm([q0[0] + (q1[0] - q0[0]) * k, q0[1] + (q1[1] - q0[1]) * k, q0[2] + (q1[2] - q0[2]) * k, q0[3] + (q1[3] - q0[3]) * k]);
      out[p] = { pos, q };
    }
    return out;
  }
}
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];

/* matriz modelo (coluna-maior) a partir de posição e quatérnio, com deslocamento opcional */
export function modelFrom(pos, q, out = new Float32Array(16)) {
  const R = qmat(q);
  out[0] = R[0]; out[1] = R[3]; out[2] = R[6]; out[3] = 0;
  out[4] = R[1]; out[5] = R[4]; out[6] = R[7]; out[7] = 0;
  out[8] = R[2]; out[9] = R[5]; out[10] = R[8]; out[11] = 0;
  out[12] = pos[0]; out[13] = pos[1]; out[14] = pos[2]; out[15] = 1;
  return out;
}
export { qmul, qaxis, qnorm };
