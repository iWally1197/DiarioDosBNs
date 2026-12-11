import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K } from './constantes.js';
import * as Gr from './gravitacao.js';
import * as C from './campo.js';
import { alturaFlamm, raioSchwarzschild } from './schwarzschild.js';
import { integrarAdaptativo } from './integradores.js';

const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''}: ${a} ≠ ${b} (tol ${tol})`);
const rel = (a, b, tol, msg) => perto(a / b, 1, tol, msg);
const sub = (a, b) => a.map((x, i) => x - b[i]);

/** Dois corpos no referencial do centro de massa, no apoastro de uma órbita newtoniana (G = 1). */
function binaria(m1, m2, a, e) {
  const M = m1 + m2, ra = a * (1 + e), v = Math.sqrt(M * (1 - e) / (a * (1 + e)));
  return [
    { m: m1, x: [m2 / M * ra, 0, 0], v: [0, m2 / M * v, 0] },
    { m: m2, x: [-m1 / M * ra, 0, 0], v: [0, -m1 / M * v, 0] }
  ];
}
const copia = (cs) => cs.map((b) => ({ m: b.m, x: b.x.slice(), v: b.v.slice() }));

test('Newton/Verlet: período obedece à 3ª lei de Kepler', () => {
  const cs = binaria(0.8, 0.2, 1, 0), T = 2 * Math.PI, n = 2000;
  Gr.avancarNewton(cs, T, { G: 1, subpassos: n });
  const d = sub(cs[0].x, cs[1].x);
  perto(Math.atan2(d[1], d[0]), 0, 1e-4, 'volta completa em T = 2π√(a³/GM)');
});

test('Newton/Verlet: energia com deriva < 0,1 % em 10⁴ passos (e = 0,5)', () => {
  const cs = binaria(1, 1e-3, 1, 0.5), E0 = Gr.energia(cs, { G: 1 }), T = 2 * Math.PI / Math.sqrt(1.001);
  let pior = 0;
  for (let i = 0; i < 25; i++) {
    Gr.avancarNewton(cs, T, { G: 1, subpassos: 400 });
    pior = Math.max(pior, Math.abs(Gr.energia(cs, { G: 1 }) / E0 - 1));
  }
  assert.ok(pior < 1e-3, `deriva ${pior}`);
});

test('EIH com dois corpos = aceleração relativa de 1PN de Blanchet (2014, eq. 203)', () => {
  const G = 1, c = 10, m1 = 1.3, m2 = 0.7, M = m1 + m2, nu = m1 * m2 / M ** 2;
  const x = [1.3, -0.8, 0.3], v = [0.13, 0.14, -0.09];
  const cs = [{ m: m1, x: x.map((q) => q * m2 / M), v: v.map((q) => q * m2 / M) }, { m: m2, x: x.map((q) => -q * m1 / M), v: v.map((q) => -q * m1 / M) }];
  const aE = Gr.aceleracoesEIH(cs, { G, c }), aN = Gr.aceleracoesNewton(cs, { G });
  const pn = sub(sub(aE[0], aE[1]), sub(aN[0], aN[1]));
  const r = Math.hypot(...x), n = x.map((q) => q / r), rd = n[0] * v[0] + n[1] * v[1] + n[2] * v[2], v2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
  const k = G * M / (c * c * r * r), A = (4 + 2 * nu) * G * M / r - (1 + 3 * nu) * v2 + 1.5 * nu * rd * rd, B = (4 - 2 * nu) * rd;
  const blanchet = n.map((q, i) => k * (A * q + B * v[i]));
  const escala = Math.hypot(...blanchet);
  for (let i = 0; i < 3; i++) perto(pn[i] / escala, blanchet[i] / escala, 1e-12, `componente ${i}`);
  // c → ∞ recupera Newton
  const aInf = Gr.aceleracoesEIH(cs, { G, c: 1e12 });
  for (let i = 0; i < 3; i++) perto(aInf[0][i], aN[0][i], 1e-12 * Math.hypot(...aN[0]));
});

test('1PN: precessão do periastro = 6πGM/(c²a(1−e²)) para razões de massa 1, 0,1 e 0,001', () => {
  const G = 1, c = 30, a = 1, e = 0.3, esperado = 6 * Math.PI * G / (c * c * a * (1 - e * e));
  for (const q of [1, 0.1, 1e-3]) {
    const cs = binaria(1 / (1 + q), q / (1 + q), a, e), T = 2 * Math.PI, passos = 600, dt = T / passos;
    const amostras = [];
    for (let i = 0; i <= 6.2 * passos; i++) {
      const d = sub(cs[0].x, cs[1].x);
      amostras.push({ r: Math.hypot(...d), fi: Math.atan2(d[1], d[0]) });
      Gr.avancar1PN(cs, dt, { G, c, tol: 1e-12 });
    }
    // periastros: mínimos de r, refinados por parábola
    const fis = [];
    for (let i = 1; i < amostras.length - 1; i++) {
      const [p, m, s] = [amostras[i - 1], amostras[i], amostras[i + 1]];
      if (m.r < p.r && m.r <= s.r) {
        const d = 0.5 * (p.r - s.r) / (p.r - 2 * m.r + s.r);
        let df = s.fi - p.fi; if (df < -Math.PI) df += 2 * Math.PI;
        fis.push(m.fi + d * df / 2);
      }
    }
    assert.ok(fis.length >= 5, `periastros: ${fis.length}`);
    let total = 0;
    for (let i = 1; i < fis.length; i++) total += (((fis[i] - fis[i - 1]) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    rel(total / (fis.length - 1), esperado, 0.02, `q = ${q}`);
  }
});

test('1PN com três corpos: energia e momento de 1PN conservados com erro ∝ c⁻⁴ (Newton só ∝ c⁻²)', () => {
  const base = () => {
    const cs = [
      { m: 1, x: [0, 0, 0], v: [0, 0, 0] },
      { m: 0.5, x: [1, 0, 0], v: [0, 1.0, 0] },
      { m: 0.3, x: [0, -1.6, 0.2], v: [0.75, 0, 0.05] }
    ];
    const p = [0, 1, 2].map((k) => cs[1].m * cs[1].v[k] + cs[2].m * cs[2].v[k]);
    cs[0].v = p.map((q) => -q / cs[0].m);
    return cs;
  };
  const variacoes = (c) => {
    const cs = base(), op = { G: 1, c };
    const E0 = Gr.energia(cs, op), EN0 = Gr.energia(cs, { G: 1 }), P0 = Gr.momento(cs, op);
    let dE = 0, dEN = 0, dP = 0;
    for (let i = 0; i < 300; i++) {
      Gr.avancar1PN(cs, 0.01, { G: 1, c, tol: 1e-13 });
      dE = Math.max(dE, Math.abs(Gr.energia(cs, op) - E0));
      dEN = Math.max(dEN, Math.abs(Gr.energia(cs, { G: 1 }) - EN0));
      dP = Math.max(dP, Math.hypot(...sub(Gr.momento(cs, op), P0)));
    }
    return { dE, dEN, dP };
  };
  const a = variacoes(20), b = variacoes(40);
  const rE = a.dE / b.dE, rN = a.dEN / b.dEN, rP = a.dP / b.dP;
  assert.ok(rE > 14 && rE < 18, `energia 1PN: razão ${rE} (esperado ≈ 16)`);
  assert.ok(rN > 3.5 && rN < 4.5, `energia newtoniana: razão ${rN} (esperado ≈ 4)`);
  assert.ok(rP > 14 && rP < 18, `momento 1PN: razão ${rP} (esperado ≈ 16)`);
  // medido: razões 15,86 / 3,98 / 15,84
  assert.ok(b.dE < b.dEN / 100, 'a energia de 1PN é a grandeza conservada: varia 100× menos que a newtoniana');
});

test('corpos no mesmo ponto não geram NaN nem infinito', () => {
  const cs = [{ m: 1, x: [0, 0, 0], v: [0, 0, 0] }, { m: 2, x: [0, 0, 0], v: [1, 0, 0] }, { m: 1, x: [3, 0, 0], v: [0, 1, 0] }];
  for (const a of [...Gr.aceleracoesNewton(cs, { G: 1 }), ...Gr.aceleracoesEIH(cs, { G: 1, c: 10 })]) assert.ok(a.every(Number.isFinite));
  assert.ok(Number.isFinite(Gr.energia(cs, { G: 1, c: 10 })));
});

test('luz em campo fraco: desvio de 4GM/(c²b)', () => {
  const G = 1, c = 100, b = 1, corpos = [{ m: 1, x: [0, 0, 0] }], L = 1000;
  const f = (y) => { const ac = Gr.aceleracaoLuzCampoFraco(corpos, [y[0], y[1], y[2]], [y[3], y[4], y[5]], { G }); return [y[3], y[4], y[5], ...ac]; };
  const r = integrarAdaptativo(f, [-L, b, 0, c, 0, 0], { ate: 2 * L / c, tol: 1e-12, h0: 1e-3 });
  const alfa = Math.atan2(-r.y[4], r.y[3]);
  rel(alfa, 4 * G / (c * c * b), 1e-3);
});

test('campo: esfera uniforme contínua na superfície; traço da maré = −4πGρ dentro e 0 fora', () => {
  const B = { m: K.M_terra, x: [0, 0, 0], R: K.R_terra }, R = K.R_terra;
  rel(C.potencial([B], [R * (1 - 1e-9), 0, 0]), C.potencial([B], [R * (1 + 1e-9), 0, 0]), 1e-8, 'Φ contínuo');
  rel(C.campo([B], [R / 2, 0, 0])[0], -K.GM_terra / R ** 2 / 2, 1e-12, 'g linear dentro');
  const tr = (T) => T[0][0] + T[1][1] + T[2][2];
  perto(tr(C.tensorMare([B], [3 * R, 1e6, 0])), 0, 1e-18, 'vácuo');
  rel(tr(C.tensorMare([B], [R / 3, 0, 0])), -3 * K.GM_terra / R ** 3, 1e-12, '−4πGρ');
  const ev = C.autovaloresSimetrica(C.tensorMare([B], [2 * R, 0, 0])), k = K.GM_terra / (2 * R) ** 3;
  rel(ev[0], 2 * k, 1e-12, 'estica na radial'); rel(ev[1], -k, 1e-12); rel(ev[2], -k, 1e-12, 'comprime nas transversais');
});

test('campo: superfície embutida exata com um corpo e marcada como analogia com dois', () => {
  const M = 10 * K.M_sol, rs = raioSchwarzschild(M), bh = { m: M, x: [0, 0, 0], R: 0 };
  const um = C.profundidadeEmbutida([bh], [5 * rs, 0, 0], 50 * rs);
  assert.equal(um.exata, true);
  rel(um.profundidade, alturaFlamm(M, 0, 50 * rs) - alturaFlamm(M, 0, 5 * rs), 1e-14);
  const dentro = C.profundidadeEmbutida([bh], [0.3 * rs, 0, 0], 50 * rs);
  rel(dentro.profundidade, alturaFlamm(M, 0, 50 * rs), 1e-14, 'dentro do horizonte: valor do horizonte');
  const dois = C.profundidadeEmbutida([bh, { m: M, x: [20 * rs, 0, 0], R: 0 }], [5 * rs, 0, 0], 50 * rs);
  assert.equal(dois.exata, false);
});
