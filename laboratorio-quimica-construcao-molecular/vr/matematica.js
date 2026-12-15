/* Diário dos BNs — Construção molecular VR: matemática pura (sem navegador, com testes em vr.test.mjs).
   Mundo VR em metros, y para cima, piso em y = 0, aluno olhando para −z. Quatérnios [x, y, z, w].
   Matrizes como Float32Array de 16 posições, por coluna (igual ao motor do site e ao WebXR). */

export const q = {
  identidade: () => [0, 0, 0, 1],
  deEixo(e, a) { const s = Math.sin(a / 2); return [e[0] * s, e[1] * s, e[2] * s, Math.cos(a / 2)]; },
  mul(a, b) {
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
    ];
  },
  conj: (a) => [-a[0], -a[1], -a[2], a[3]],
  norm(a) { const l = Math.hypot(a[0], a[1], a[2], a[3]) || 1; return [a[0] / l, a[1] / l, a[2] / l, a[3] / l]; },
  girar(a, v) {
    // v' = v + 2w(u×v) + 2u×(u×v)
    const [x, y, z, w] = a;
    const cx = y * v[2] - z * v[1], cy = z * v[0] - x * v[2], cz = x * v[1] - y * v[0];
    const ccx = y * cz - z * cy, ccy = z * cx - x * cz, ccz = x * cy - y * cx;
    return [v[0] + 2 * (w * cx + ccx), v[1] + 2 * (w * cy + ccy), v[2] + 2 * (w * cz + ccz)];
  },
  /** rumo (giro em torno de y) da direção do olhar, em radianos; 0 = olhando para −z */
  yaw(a) { const f = q.girar(a, [0, 0, -1]); return Math.atan2(-f[0], -f[2]); },
  slerp(a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    let c = b;
    if (d < 0) { d = -d; c = [-b[0], -b[1], -b[2], -b[3]]; }
    if (d > 0.9995) return q.norm([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t, a[3] + (c[3] - a[3]) * t]);
    const th = Math.acos(d), s = Math.sin(th), ka = Math.sin((1 - t) * th) / s, kb = Math.sin(t * th) / s;
    return [a[0] * ka + c[0] * kb, a[1] * ka + c[1] * kb, a[2] * ka + c[2] * kb, a[3] * ka + c[3] * kb];
  },
  /** matriz modelo (rotação + translação) */
  paraMat4(a, p = [0, 0, 0]) {
    const [x, y, z, w] = a;
    return new Float32Array([
      1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
      2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
      2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
      p[0], p[1], p[2], 1
    ]);
  }
};
export const frente = (a) => q.girar(a, [0, 0, -1]);

const X_MENOS_90 = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2];
/** Orientação do aparelho (eventos deviceorientation: α, β, γ em graus; ângulo da tela em graus) →
    orientação da câmera no mundo VR. Convenção W3C (Z-X'-Y''); a câmera olha pela traseira do celular. */
export function orientacaoAparelho(alpha, beta, gamma, anguloTela = 0) {
  const R = Math.PI / 180;
  // Euler na ordem YXZ: (β, α, −γ) — o eixo "para cima" da Terra vira o y do mundo
  let o = q.mul(q.mul(q.deEixo([0, 1, 0], (alpha || 0) * R), q.deEixo([1, 0, 0], (beta || 0) * R)), q.deEixo([0, 0, 1], -(gamma || 0) * R));
  o = q.mul(o, X_MENOS_90); // a câmera olha para −z do aparelho
  o = q.mul(o, q.deEixo([0, 0, 1], -(anguloTela || 0) * R)); // tela em paisagem
  return q.norm(o);
}

/** Matriz que leva a bancada (Å) ao mundo (m): escala uniforme + translação até o centro da área de trabalho. */
export function matrizBancada(escala, centro) {
  const s = escala, c = centro;
  const M = new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, c[0], c[1], c[2], 1]);
  const Minv = new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, 1 / s, 0, -c[0] / s, -c[1] / s, -c[2] / s, 1]);
  return { M, Minv, escala: s, centro: [...c] };
}
/** ponto transformado por uma matriz afim (por coluna) */
export function paraQuimica(m, p) {
  return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
}
export function raioParaQuimica(Minv, ray) {
  const d = ray.dir, l = Math.hypot(d[0], d[1], d[2]) || 1;
  return { origin: paraQuimica(Minv, ray.origin), dir: [d[0] / l, d[1] / l, d[2] / l] };
}
/** interseção do raio com o plano horizontal y = y0 (só à frente) */
export function intersecaoPlanoY(ray, y0, tMax = 100) {
  if (Math.abs(ray.dir[1]) < 1e-6) return null;
  const t = (y0 - ray.origin[1]) / ray.dir[1];
  if (t <= 0 || t > tMax) return null;
  return [ray.origin[0] + ray.dir[0] * t, y0, ray.origin[2] + ray.dir[2] * t];
}

/** matriz de visão de uma câmera na posição pos com orientação o (inversa de T·R) */
export function viewDe(pos, o) {
  const R = q.paraMat4(o);
  // transposta da rotação
  const v = new Float32Array([R[0], R[4], R[8], 0, R[1], R[5], R[9], 0, R[2], R[6], R[10], 0, 0, 0, 0, 1]);
  v[12] = -(v[0] * pos[0] + v[4] * pos[1] + v[8] * pos[2]);
  v[13] = -(v[1] * pos[0] + v[5] * pos[1] + v[9] * pos[2]);
  v[14] = -(v[2] * pos[0] + v[6] * pos[1] + v[10] * pos[2]);
  return v;
}
/** os dois olhos do estéreo próprio: esquerdo primeiro */
export function olhosEstereo(pos, o, ipd = 0.064) {
  const d = q.girar(o, [1, 0, 0]), h = ipd / 2;
  return [-h, h].map((k) => { const p = [pos[0] + d[0] * k, pos[1] + d[1] * k, pos[2] + d[2] * k]; return { pos: p, view: viewDe(p, o) }; });
}
/** projeção em perspectiva (igual a m4.perspective do motor) */
export function perspectiva(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
export function mul4(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
/** posição de uma matriz de pose (coluna 3) e direções da câmera */
export function poseDeMatriz(m) {
  return { pos: [m[12], m[13], m[14]], fwd: [-m[8], -m[9], -m[10]], up: [m[4], m[5], m[6]], right: [m[0], m[1], m[2]] };
}
