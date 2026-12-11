/* Diário dos BNs — gravitação de vários corpos para o Construtor do Universo.

   Dois modelos, sempre identificados na tela:
   1. Newton: a_a = −Σ G m_b n_ab / r_ab². Integrador: Verlet de velocidade (simplético), passo fixo dentro do
      passo do quadro.
   2. Newton + correção pós-newtoniana de 1ª ordem (1PN), equações de Einstein–Infeld–Hoffmann (calibre harmônico),
      obtidas da lagrangiana de Landau & Lifshitz (Teoria Clássica dos Campos, §106, eq. 106.17):
        L = Σ ½m v² + Σ m v⁴/(8c²) + ½ΣΣ' G m_a m_b/r_ab
            + ΣΣ' G m_a m_b/(4c² r_ab) [6v_a² − 7 v_a·v_b − (v_a·n_ab)(v_b·n_ab)] − ΣΣ'Σ' G² m_a m_b m_c/(2c² r_ab r_ac)
      com as acelerações dos termos de 1PN trocadas pelas newtonianas (redução de ordem). É uma aproximação de campo
      fraco e movimento lento: erros de ordem (v/c)⁴ e (GM/(c²r))². Não inclui spins nem emissão de ondas.
      Integrador: Dormand–Prince 5(4) adaptativo (as forças dependem da velocidade).
   Conferências (gravitacao.test.mjs): dois corpos = aceleração relativa de Blanchet (Living Rev. Relativ. 17, 2 (2014),
   eq. 203); precessão 6πGM/(c²a(1−e²)); energia e momento de 1PN conservados com erro ∝ c⁻⁴.
   Corpos: { m (kg), x: [3] (m), v: [3] (m/s) }. Unidades SI por padrão; G e c podem ser trocados nos testes. */

import { K } from './constantes.js';
import { integrarAdaptativo } from './integradores.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const esc = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const soma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Pares (a, b) com a separação e a direção n_ab = (x_a − x_b)/r. Corpos no mesmo ponto não interagem
    (o mundo físico funde corpos que se tocam antes disso). */
function geometria(corpos) {
  const n = corpos.length, r = [], u = [];
  for (let a = 0; a < n; a++) { r.push(new Array(n).fill(0)); u.push(new Array(n).fill(null)); }
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const d = sub(corpos[a].x, corpos[b].x), s = Math.hypot(...d);
    r[a][b] = r[b][a] = s;
    if (s > 0) { u[a][b] = esc(d, 1 / s); u[b][a] = esc(d, -1 / s); }
  }
  return { r, u };
}

export function aceleracoesNewton(corpos, { G = K.G } = {}, geo = geometria(corpos)) {
  return corpos.map((_, a) => {
    let ac = [0, 0, 0];
    corpos.forEach((B, b) => { if (b !== a && geo.u[a][b]) ac = soma(ac, esc(geo.u[a][b], -G * B.m / geo.r[a][b] ** 2)); });
    return ac;
  });
}

/** Acelerações de Einstein–Infeld–Hoffmann (Newton + 1PN). */
export function aceleracoesEIH(corpos, { G = K.G, c = K.c } = {}) {
  const geo = geometria(corpos), { r, u } = geo, N = corpos.length, c2 = c * c;
  const aN = aceleracoesNewton(corpos, { G }, geo);
  const U = corpos.map((_, a) => corpos.reduce((s, B, b) => (b !== a && r[a][b] > 0 ? s + G * B.m / r[a][b] : s), 0));
  return corpos.map((A, a) => {
    const va = A.v, va2 = dot(va, va);
    let d = soma(esc(aN[a], -0.5 * va2 - U[a]), esc(va, -dot(va, aN[a])));
    for (let b = 0; b < N; b++) {
      if (b === a || !u[a][b]) continue;
      const B = corpos[b], vb = B.v, n = u[a][b], R = r[a][b], Gm = G * B.m;
      const vab = sub(va, vb), rp = dot(n, vab), nvb = dot(n, vb), nva = dot(n, va);
      const ndot = esc(sub(vab, esc(n, rp)), 1 / R);
      const W = sub(sub(esc(va, 6), esc(vb, 7)), esc(n, nvb));
      const S = 3 * va2 + 3 * dot(vb, vb) - 7 * dot(va, vb) - nva * nvb;
      // − d/dt[ (G m_b/2r)(6v_a − 7v_b − n(n·v_b)) ]
      const dentro = sub(sub(sub(sub(esc(aN[a], 6), esc(aN[b], 7)), esc(ndot, nvb)), esc(n, dot(ndot, vb))), esc(n, dot(n, aN[b])));
      d = soma(d, esc(W, Gm * rp / (2 * R * R)));
      d = soma(d, esc(dentro, -Gm / (2 * R)));
      // + ∂/∂x_a do termo de velocidades
      const proj = soma(esc(sub(va, esc(n, nva)), nvb), esc(sub(vb, esc(n, nvb)), nva));
      d = soma(d, esc(soma(esc(n, S), proj), -Gm / (2 * R * R)));
      // + parte do termo de três corpos (a outra, −U_a a_a^N, já entrou acima)
      d = soma(d, esc(n, Gm * U[b] / (R * R)));
    }
    return soma(aN[a], esc(d, 1 / c2));
  });
}

/** Energia total conservada: newtoniana (c = Infinity) ou de 1PN (da lagrangiana acima). */
export function energia(corpos, { G = K.G, c = Infinity } = {}) {
  const { r, u } = geometria(corpos), N = corpos.length, ic2 = c === Infinity ? 0 : 1 / (c * c);
  let E = 0;
  for (let a = 0; a < N; a++) {
    const A = corpos[a], v2 = dot(A.v, A.v);
    E += 0.5 * A.m * v2 + ic2 * 0.375 * A.m * v2 * v2;
    let Ua = 0;
    for (let b = 0; b < N; b++) {
      if (b === a || !u[a][b]) continue;
      const B = corpos[b], k = G * A.m * B.m / r[a][b];
      E -= 0.5 * k;
      E += ic2 * 0.25 * k * (6 * v2 - 7 * dot(A.v, B.v) - dot(A.v, u[a][b]) * dot(B.v, u[a][b]));
      Ua += G * B.m / r[a][b];
    }
    E += ic2 * 0.5 * A.m * Ua * Ua;
  }
  return E;
}

/** Momento linear total conservado (newtoniano ou de 1PN: Σ ∂L/∂v_a). */
export function momento(corpos, { G = K.G, c = Infinity } = {}) {
  const { r, u } = geometria(corpos), ic2 = c === Infinity ? 0 : 1 / (c * c);
  let P = [0, 0, 0];
  corpos.forEach((A, a) => {
    P = soma(P, esc(A.v, A.m * (1 + 0.5 * ic2 * dot(A.v, A.v))));
    corpos.forEach((B, b) => {
      if (b === a || !u[a][b] || !ic2) return;
      const n = u[a][b], k = ic2 * G * A.m * B.m / (2 * r[a][b]);
      P = soma(P, esc(sub(sub(esc(A.v, 6), esc(B.v, 7)), esc(n, dot(n, B.v))), k));
    });
  });
  return P;
}

/** Passo de tempo dinâmico: η · min √(r³ / (G(m_a + m_b))). */
export function passoDinamico(corpos, { G = K.G, eta = 0.01 } = {}) {
  let t = Infinity;
  for (let a = 0; a < corpos.length; a++) for (let b = a + 1; b < corpos.length; b++) {
    const s = Math.hypot(...sub(corpos[a].x, corpos[b].x));
    if (s > 0) t = Math.min(t, Math.sqrt(s ** 3 / (G * (corpos[a].m + corpos[b].m))));
  }
  return eta * t;
}

/** Verlet de velocidade (chute–deriva–chute), n subpassos iguais de dt/n. Altera os corpos. */
export function avancarNewton(corpos, dt, { G = K.G, subpassos = 1 } = {}) {
  const h = dt / subpassos;
  let ac = aceleracoesNewton(corpos, { G });
  for (let s = 0; s < subpassos; s++) {
    corpos.forEach((B, i) => { B.v = soma(B.v, esc(ac[i], h / 2)); B.x = soma(B.x, esc(B.v, h)); });
    ac = aceleracoesNewton(corpos, { G });
    corpos.forEach((B, i) => { B.v = soma(B.v, esc(ac[i], h / 2)); });
  }
}

/** Avança o sistema de 1PN por dt com Dormand–Prince adaptativo. Altera os corpos; devolve o nº de passos aceitos. */
export function avancar1PN(corpos, dt, { G = K.G, c = K.c, tol = 1e-12 } = {}) {
  const n = corpos.length;
  const pacote = (y) => corpos.map((B, i) => ({ m: B.m, x: [y[6 * i], y[6 * i + 1], y[6 * i + 2]], v: [y[6 * i + 3], y[6 * i + 4], y[6 * i + 5]] }));
  const escalaX = Math.max(...corpos.map((B) => Math.hypot(...B.x))) || 1;
  const escalaV = Math.max(...corpos.map((B) => Math.hypot(...B.v))) || 1;
  const f = (y) => {
    const ac = aceleracoesEIH(pacote(y), { G, c }), d = new Float64Array(6 * n);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { d[6 * i + k] = y[6 * i + 3 + k]; d[6 * i + 3 + k] = ac[i][k]; }
    return d;
  };
  const y0 = new Float64Array(6 * n);
  corpos.forEach((B, i) => { y0.set(B.x, 6 * i); y0.set(B.v, 6 * i + 3); });
  const res = integrarAdaptativo(f, y0, {
    ate: dt, tol, h0: Math.min(dt, passoDinamico(corpos, { G })),
    escala: (i, y, yN) => (i % 6 < 3 ? escalaX + Math.abs(yN[i]) : escalaV + Math.abs(yN[i]))
  });
  if (res.motivo !== 'fim') throw new RangeError(`A integração pós-newtoniana não conseguiu avançar (${res.motivo}).`);
  corpos.forEach((B, i) => { B.x = Array.from(res.y.slice(6 * i, 6 * i + 3)); B.v = Array.from(res.y.slice(6 * i + 3, 6 * i + 6)); });
  return res.passos;
}

/** Aceleração de um fóton em campo fraco (vários corpos): a = −2[∇Φ − n(n·∇Φ)] (desvio 4GM/(c²b)). */
export function aceleracaoLuzCampoFraco(corpos, x, v, { G = K.G } = {}) {
  let g = [0, 0, 0];
  for (const B of corpos) {
    const d = sub(x, B.x), s = Math.hypot(...d);
    if (s > 0) g = soma(g, esc(d, -G * B.m / s ** 3));
  }
  const n = esc(v, 1 / Math.hypot(...v));
  return esc(sub(g, esc(n, dot(n, g))), 2);
}
