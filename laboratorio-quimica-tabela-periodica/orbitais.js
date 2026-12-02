/* Diário dos BNs — Tabela Periódica 3D: nuvem eletrônica e orbitais.
   Aproximação hidrogenoide: cada subnível n,l usa a função de onda do hidrogênio com a carga
   nuclear efetiva Z* (regras de Slater). ψ(r,θ,φ) = R_nl(r) · Y_lm(θ,φ), com harmônicos esféricos
   reais (os orbitais px, dxy… dos livros). Os pontos são sorteados com probabilidade |ψ|².
   Distâncias em raios de Bohr (a₀ ≈ 52,9 pm). Sem DOM: testado em orbitais.test.mjs. */

/* polinômio de Laguerre generalizado L_k^α(x) pela recorrência de três termos */
export function laguerre(k, alpha, x) {
  if (k === 0) return 1;
  let l0 = 1, l1 = 1 + alpha - x;
  for (let i = 1; i < k; i++) {
    const l2 = ((2 * i + 1 + alpha - x) * l1 - (i + alpha) * l0) / (i + 1);
    l0 = l1; l1 = l2;
  }
  return l1;
}

/* parte radial (sem normalização): R_nl(r) ∝ e^{-ρ/2} ρ^l L_{n-l-1}^{2l+1}(ρ), ρ = 2Z*r/n */
export function radial(n, l, zeff, r) {
  const rho = 2 * zeff * r / n;
  return Math.exp(-rho / 2) * rho ** l * laguerre(n - l - 1, 2 * l + 1, rho);
}

/* raio médio exato do hidrogenoide: <r> = [3n² − l(l+1)] / (2Z*) */
export const meanRadius = (n, l, zeff) => (3 * n * n - l * (l + 1)) / (2 * zeff);

const radialTables = new Map();
/* tabela da distribuição acumulada de P(r) = r² R² para sortear raios */
function radialTable(n, l, zeff) {
  const key = `${n},${l},${zeff.toFixed(4)}`;
  if (radialTables.has(key)) return radialTables.get(key);
  const rMax = (2.2 * n * n + 6 * n + 8) / zeff;
  const N = 2400;
  const cdf = new Float64Array(N + 1);
  let acc = 0;
  for (let i = 1; i <= N; i++) {
    const r = (i - 0.5) / N * rMax;
    const R = radial(n, l, zeff, r);
    acc += r * r * R * R;
    cdf[i] = acc;
  }
  for (let i = 1; i <= N; i++) cdf[i] /= acc;
  const table = { cdf, rMax, N };
  radialTables.set(key, table);
  return table;
}
export function sampleRadius(n, l, zeff, u) {
  const { cdf, rMax, N } = radialTable(n, l, zeff);
  let lo = 0, hi = N;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cdf[mid] < u) lo = mid; else hi = mid; }
  const f = (u - cdf[lo]) / ((cdf[hi] - cdf[lo]) || 1);
  return (lo + f) / N * rMax;
}
/* raio que contém a fração “frac” da probabilidade do subnível */
export function radiusContaining(n, l, zeff, frac = 0.9) { return sampleRadius(n, l, zeff, frac); }

/* harmônicos esféricos reais (sem normalização) em função da direção unitária (x, y, z) */
export const ORBITALS = {
  0: [{ key: 's', label: 's', html: 's', f: () => 1 }],
  1: [
    { key: 'px', label: 'px', html: 'p<sub>x</sub>', f: (x) => x },
    { key: 'py', label: 'py', html: 'p<sub>y</sub>', f: (x, y) => y },
    { key: 'pz', label: 'pz', html: 'p<sub>z</sub>', f: (x, y, z) => z }
  ],
  2: [
    { key: 'dxy', label: 'dxy', html: 'd<sub>xy</sub>', f: (x, y) => x * y },
    { key: 'dyz', label: 'dyz', html: 'd<sub>yz</sub>', f: (x, y, z) => y * z },
    { key: 'dxz', label: 'dxz', html: 'd<sub>xz</sub>', f: (x, y, z) => x * z },
    { key: 'dx2y2', label: 'dx²−y²', html: 'd<sub>x²−y²</sub>', f: (x, y) => x * x - y * y },
    { key: 'dz2', label: 'dz²', html: 'd<sub>z²</sub>', f: (x, y, z) => 3 * z * z - 1 }
  ],
  3: [
    { key: 'fz3', label: 'fz³', html: 'f<sub>z³</sub>', f: (x, y, z) => z * (5 * z * z - 3) },
    { key: 'fxz2', label: 'fxz²', html: 'f<sub>xz²</sub>', f: (x, y, z) => x * (5 * z * z - 1) },
    { key: 'fyz2', label: 'fyz²', html: 'f<sub>yz²</sub>', f: (x, y, z) => y * (5 * z * z - 1) },
    { key: 'fxyz', label: 'fxyz', html: 'f<sub>xyz</sub>', f: (x, y, z) => x * y * z },
    { key: 'fzx2y2', label: 'fz(x²−y²)', html: 'f<sub>z(x²−y²)</sub>', f: (x, y, z) => z * (x * x - y * y) },
    { key: 'fx3', label: 'fx(x²−3y²)', html: 'f<sub>x(x²−3y²)</sub>', f: (x, y) => x * (x * x - 3 * y * y) },
    { key: 'fy3', label: 'fy(3x²−y²)', html: 'f<sub>y(3x²−y²)</sub>', f: (x, y) => y * (3 * x * x - y * y) }
  ]
};
export const orbitalByKey = (l, key) => ORBITALS[l].find((o) => o.key === key) || ORBITALS[l][0];

const maxCache = new Map();
function maxY2(l, key) {
  const id = `${l}:${key}`;
  if (maxCache.has(id)) return maxCache.get(id);
  const f = orbitalByKey(l, key).f;
  let m = 0;
  const N = 4000, ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const z = 1 - (2 * i + 1) / N, rr = Math.sqrt(1 - z * z), a = i * ga;
    const v = f(Math.cos(a) * rr, Math.sin(a) * rr, z);
    m = Math.max(m, v * v);
  }
  maxCache.set(id, m * 1.02);
  return m * 1.02;
}

function randomDirection(rng) {
  const z = 2 * rng() - 1, a = 2 * Math.PI * rng(), r = Math.sqrt(1 - z * z);
  return [Math.cos(a) * r, Math.sin(a) * r, z];
}

/* pontos de um orbital: posições (x,y,z em a₀, eixo z químico) e sinal da função de onda.
   trim descarta a fração de pontos de menor |ψ|² (a “névoa” externa): com trim = 0,15 os pontos
   desenham a região que contém cerca de 85% da probabilidade, como nas figuras de orbitais. */
export function sampleOrbital({ n, l, key, zeff, count, rng, trim = 0 }) {
  const f = orbitalByKey(l, key).f;
  const mx = maxY2(l, key);
  const M = Math.ceil(count / (1 - trim));
  const raw = new Float32Array(M * 3), dens = new Float64Array(M), sg = new Int8Array(M);
  for (let i = 0; i < M; i++) {
    let d, y;
    do { d = randomDirection(rng); y = f(d[0], d[1], d[2]); } while (rng() * mx > y * y);
    const r = sampleRadius(n, l, zeff, rng());
    const R = radial(n, l, zeff, r);
    raw[i * 3] = d[0] * r; raw[i * 3 + 1] = d[1] * r; raw[i * 3 + 2] = d[2] * r;
    dens[i] = (R * y) ** 2;
    sg[i] = (R * y) >= 0 ? 1 : -1;
  }
  const order = Array.from({ length: M }, (_, i) => i);
  if (trim > 0) order.sort((a, b) => dens[b] - dens[a]);
  const pos = new Float32Array(count * 3), sign = new Int8Array(count);
  for (let k = 0; k < count; k++) {
    const i = order[k];
    pos[k * 3] = raw[i * 3]; pos[k * 3 + 1] = raw[i * 3 + 1]; pos[k * 3 + 2] = raw[i * 3 + 2];
    sign[k] = sg[i];
  }
  return { pos, sign };
}

/* densidade eletrônica total: soma dos subníveis ocupados, cada um com pontos proporcionais aos
   seus elétrons. Subnível completo é esfericamente simétrico (teorema de Unsöld); para os
   incompletos usamos a média esférica — por isso a nuvem total é sempre redonda. */
export function sampleDensity({ subshells, zeffOf, count, rng }) {
  const total = subshells.reduce((a, s) => a + s.e, 0);
  const parts = subshells.map((s) => Math.max(1, Math.round(count * s.e / total)));
  const N = parts.reduce((a, b) => a + b, 0);
  const pos = new Float32Array(N * 3);
  const meta = new Uint8Array(N * 2); // [n, l] de cada ponto
  let k = 0;
  subshells.forEach((s, j) => {
    const zeff = zeffOf(s);
    for (let i = 0; i < parts[j]; i++, k++) {
      const d = randomDirection(rng);
      const r = sampleRadius(s.n, s.l, zeff, rng());
      pos[k * 3] = d[0] * r; pos[k * 3 + 1] = d[1] * r; pos[k * 3 + 2] = d[2] * r;
      meta[k * 2] = s.n; meta[k * 2 + 1] = s.l;
    }
  });
  return { pos, meta, count: N };
}

/* nós: radiais (n − l − 1) e angulares (l) */
export const nodes = (n, l) => ({ radial: n - l - 1, angular: l });
