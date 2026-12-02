/* Diário dos BNs — Tabela Periódica 3D: arranjo dos núcleons.
   Até 4 núcleons: pontos de uma rede compacta em volta de um interstício tetraédrico (o hélio-4
   vira um tetraedro). Acima disso: empacotamento aleatório denso, compactado até ficar esférico. A mistura de prótons e
   nêutrons é sorteada de forma determinística (o mesmo elemento sempre tem a mesma aparência).
   Ilustrativo: o núcleo real não é um aglomerado rígido de bolinhas. */

function mulberry(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

let lattice = null;
function fccLattice(K = 6) {
  if (lattice) return lattice;
  const basis = [[0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]];
  const c = [0.25, 0.25, 0.25];
  const pts = [];
  for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) for (let k = -K; k <= K; k++) {
    for (const b of basis) {
      const p = [i + b[0] - c[0], j + b[1] - c[1], k + b[2] - c[2]];
      pts.push({ p, d: Math.hypot(p[0], p[1], p[2]) });
    }
  }
  // desempate determinístico para que a casca externa não fique “quadrada”
  const r = mulberry(12345);
  pts.forEach((q) => { q.d += r() * 1e-3; });
  pts.sort((a, b) => a.d - b.d);
  lattice = pts.map((q) => q.p);
  return lattice;
}

/* “gota”: contrai o aglomerado em direção ao centro e afasta os núcleons que se sobrepõem,
   resultando num aglomerado arredondado e orgânico. Determinístico. */
function relax(pos, A, r) {
  const target = 2 * r * 0.95, t2 = target * target;
  for (let it = 0; it < 110; it++) {
    if (it < 80) for (let i = 0; i < A * 3; i++) pos[i] *= 0.99; // últimas passadas: só separa
    for (let i = 0; i < A; i++) {
      const ix = i * 3;
      for (let j = i + 1; j < A; j++) {
        const jx = j * 3;
        const dx = pos[jx] - pos[ix], dy = pos[jx + 1] - pos[ix + 1], dz = pos[jx + 2] - pos[ix + 2];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= t2 || d2 < 1e-12) continue;
        const d = Math.sqrt(d2), k = (target - d) / d * 0.5;
        pos[ix] -= dx * k; pos[ix + 1] -= dy * k; pos[ix + 2] -= dz * k;
        pos[jx] += dx * k; pos[jx + 1] += dy * k; pos[jx + 2] += dz * k;
      }
    }
  }
}

/* devolve posições (em unidades do raio do núcleon), tipo de cada núcleon e raio do aglomerado */
export function packNucleus(protons, neutrons, nucleonRadius = 1) {
  const A = protons + neutrons;
  const pts = fccLattice();
  const spacing = 2 * nucleonRadius * 0.96 * Math.SQRT2; // vizinhos a 2r·0,96: leve sobreposição, aspecto coeso
  const pos = new Float32Array(A * 3);
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < A; i++) {
    const p = pts[i];
    pos[i * 3] = p[0] * spacing; pos[i * 3 + 1] = p[1] * spacing; pos[i * 3 + 2] = p[2] * spacing;
    cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2];
  }
  cx /= A; cy /= A; cz /= A;
  for (let i = 0; i < A; i++) { pos[i * 3] -= cx; pos[i * 3 + 1] -= cy; pos[i * 3 + 2] -= cz; }
  cx = cy = cz = 0;
  if (A > 4) {
    // empacotamento aleatório denso: posições sorteadas numa esfera e depois compactadas
    const rr = mulberry(A * 2654435761 + 17);
    const R0 = nucleonRadius * 1.25 * Math.cbrt(A) * 1.35;
    for (let i = 0; i < A; i++) {
      let x, y, z;
      do { x = rr() * 2 - 1; y = rr() * 2 - 1; z = rr() * 2 - 1; } while (x * x + y * y + z * z > 1);
      pos[i * 3] = x * R0; pos[i * 3 + 1] = y * R0; pos[i * 3 + 2] = z * R0;
    }
    relax(pos, A, nucleonRadius);
  }
  let radius = 0;
  for (let i = 0; i < A; i++) {
    pos[i * 3] -= cx; pos[i * 3 + 1] -= cy; pos[i * 3 + 2] -= cz;
    radius = Math.max(radius, Math.hypot(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
  }
  // prótons espalhados entre os nêutrons, sempre do mesmo jeito para o mesmo núcleo
  const kinds = new Uint8Array(A).fill(1);
  const order = Array.from({ length: A }, (_, i) => i);
  const r = mulberry(protons * 7919 + A * 104729);
  for (let i = A - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (let i = 0; i < protons; i++) kinds[order[i]] = 0;
  return { pos, kinds, radius: radius + nucleonRadius, count: A };
}
