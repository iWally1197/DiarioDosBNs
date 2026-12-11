/* Diário dos BNs — integrador de Dormand–Prince 5(4) com passo adaptativo.

   Usado nas geodésicas (parâmetro afim λ ou tempo próprio τ) e na gravitação pós-newtoniana (forças que
   dependem da velocidade, onde o Verlet deixa de ser simplético). O sistema é autônomo: y' = f(y).
   Coeficientes: Dormand & Prince (1980), J. Comput. Appl. Math. 6, 19–26. */

const A = [
  [],
  [1 / 5],
  [3 / 40, 9 / 40],
  [44 / 45, -56 / 15, 32 / 9],
  [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
  [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]
];
const B5 = [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0];
const E = [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40]; // b5 − b4

/** Um passo de tamanho h. Devolve a solução de 5ª ordem e a estimativa do erro local (diferença 5ª − 4ª). */
export function passoDP5(f, y, h) {
  const n = y.length, k = new Array(7);
  const t = new Float64Array(n);
  k[0] = f(y);
  for (let s = 1; s < 7; s++) {
    for (let i = 0; i < n; i++) {
      let acc = y[i];
      for (let j = 0; j < s; j++) acc += h * A[s][j] * k[j][i];
      t[i] = acc;
    }
    k[s] = f(t);
  }
  const y5 = new Float64Array(n), erro = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let a = 0, e = 0;
    for (let s = 0; s < 7; s++) { a += B5[s] * k[s][i]; e += E[s] * k[s][i]; }
    y5[i] = y[i] + h * a;
    erro[i] = h * e;
  }
  return { y: y5, erro };
}

/** Norma do erro relativa a tol: ≤ 1 aceita o passo. escala(i, y, yNovo) permite tolerâncias por componente. */
export function normaErro(erro, y, yNovo, tol, escala) {
  let m = 0;
  for (let i = 0; i < erro.length; i++) {
    const s = escala ? escala(i, y, yNovo) : 1 + Math.max(Math.abs(y[i]), Math.abs(yNovo[i]));
    m = Math.max(m, Math.abs(erro[i]) / (tol * s));
  }
  return m;
}

/**
 * Integra de 0 até `ate` (ou até `parar` devolver um motivo). Cada passo aceito chama aoPasso(t, y, h).
 * Devolve { t, y, h, passos, motivo } com motivo ∈ 'fim' | 'parada:<texto>' | 'maxPassos' | 'passoMinimo'.
 */
export function integrarAdaptativo(f, y0, { ate = Infinity, h0 = 1e-3, tol = 1e-10, hMax = Infinity, hMin = 0, maxPassos = 1e6, escala, parar, aoPasso } = {}) {
  let y = Float64Array.from(y0), t = 0, h = Math.min(h0, hMax), passos = 0;
  while (passos < maxPassos) {
    if (t >= ate) return { t, y, h, passos, motivo: 'fim' };
    if (t + h > ate) h = ate - t;
    const { y: yN, erro } = passoDP5(f, y, h);
    const en = normaErro(erro, y, yN, tol, escala);
    if (!(en <= 1)) { // rejeita (inclui erro NaN) e tenta um passo menor
      h *= Number.isFinite(en) ? Math.max(0.1, 0.9 * en ** -0.2) : 0.1;
      if (h <= Math.max(hMin, 1e-13 * Math.max(1, Math.abs(t)))) return { t, y, h, passos, motivo: 'passoMinimo' };
      continue;
    }
    const yAnt = y;
    y = yN; t += h; passos++;
    if (aoPasso) aoPasso(t, y, h, yAnt);
    const motivo = parar ? parar(t, y, yAnt) : null;
    if (motivo) return { t, y, h, passos, motivo: `parada:${motivo}` };
    h = Math.min(hMax, h * Math.min(5, Math.max(0.2, 0.9 * (en > 0 ? en ** -0.2 : 5))));
  }
  return { t, y, h, passos, motivo: 'maxPassos' };
}
