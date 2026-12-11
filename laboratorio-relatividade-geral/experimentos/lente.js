/* Diário dos BNs — instrumento "lente gravitacional": bancada com observador, lente (massa pontual) e fonte.

   Modelo (aproximação identificada na tela): lente delgada de massa pontual em campo fraco, distâncias em espaço
   plano (D_LS = D_S − D_L, sem expansão do universo), fonte circular de brilho uniforme.
   Ângulos em unidades do raio de Einstein θ_E: a equação da lente fica β = θ − 1/θ (forma vetorial
   β⃗ = θ⃗ − θ⃗/|θ⃗|²). A imagem do céu é obtida por traçado inverso: para cada pixel (direção θ⃗ vista pelo
   observador) calcula-se de onde a luz veio (β⃗); se esse ponto cai dentro da fonte, o pixel acende.
   A razão entre a área acesa e a área da fonte sem lente é a ampliação total — conferida nos testes contra a
   fórmula de Paczyński. */

import { K } from '../fisica/constantes.js';
import { geometriaLente } from '../fisica/lente.js';

const kpc = 1e3 * K.pc, Mpc = 1e6 * K.pc;

export const PRESETS_LENTE = Object.freeze({
  microlente: { nome: 'Estrela da Via Láctea diante de outra (microlente)', M: 0.3 * K.M_sol, DL: 4 * kpc, DS: 8 * kpc, u: 0.5, rho: 0.08 },
  galaxia: { nome: 'Galáxia diante de um quasar (lente forte)', M: 1e12 * K.M_sol, DL: 1000 * Mpc, DS: 2000 * Mpc, u: 0.3, rho: 0.15 },
  sol: { nome: 'O Sol diante de uma estrela distante (visto da Terra)', M: K.M_sol, R: K.R_sol, DL: K.UA, DS: 1 * kpc, u: 2, rho: 0.05, fixarDL: true }
});

/** Estado completo da bancada. u = β/θ_E (≥ 0), rho = raio da fonte em θ_E; R = raio do corpo-lente (m, opcional:
    o corpo é opaco e esconde o que estiver atrás do seu disco). */
export function estadoLente({ M, DL, DS, u = 0, rho = 0.05, R = 0 }) {
  if (!(Number.isFinite(u) && u >= 0)) throw new RangeError('A posição da fonte precisa ser um número ≥ 0.');
  if (!(rho > 0)) throw new RangeError('O tamanho da fonte precisa ser positivo.');
  const g0 = geometriaLente({ M, DL, DS, beta: 0 });
  const g = geometriaLente({ M, DL, DS, beta: u * g0.thetaE });
  const anel = u < rho; // a fonte cobre a lente: imagem em anel (ou anel completo, com u = 0)
  return {
    ...g, u, rho, anel,
    forte: u < 1, // as duas imagens têm brilhos comparáveis
    imagensTheta: { mais: g.imagens.mais / g0.thetaE, menos: g.imagens.menos / g0.thetaE },
    separacao: g.imagens.mais - g.imagens.menos,
    raioLente: R > 0 ? R / DL / g0.thetaE : 0 // raio angular do corpo, em θ_E
  };
}

/**
 * Imagem do céu por traçado inverso num buffer RGBA (W×H). campo = meia largura da imagem em θ_E.
 * Devolve { acesos, fonte, ampliacaoMedida } (contagem de pixels: com lente e da fonte sem lente).
 */
export function ceu(buf, W, H, { u, rho, campo = 2.6, raioLente = 0, cor = [255, 214, 120], corLente = [70, 60, 40] }) {
  let acesos = 0, fonte = 0;
  const px = 2 * campo / W;
  for (let j = 0; j < H; j++) {
    const ty = (H / 2 - j - 0.5) * px;
    for (let i = 0; i < W; i++) {
      const tx = (i + 0.5 - W / 2) * px, t2 = tx * tx + ty * ty, k = 4 * (j * W + i);
      let aceso = false;
      if (t2 < raioLente * raioLente) { buf[k] = corLente[0]; buf[k + 1] = corLente[1]; buf[k + 2] = corLente[2]; buf[k + 3] = 255; if ((tx - u) ** 2 + ty * ty <= rho * rho) fonte++; continue; }
      if (t2 > 0) {
        const bx = tx - tx / t2, by = ty - ty / t2;
        aceso = (bx - u) ** 2 + by * by <= rho * rho;
      }
      if ((tx - u) ** 2 + ty * ty <= rho * rho) fonte++;
      if (aceso) { acesos++; buf[k] = cor[0]; buf[k + 1] = cor[1]; buf[k + 2] = cor[2]; buf[k + 3] = 255; }
      else { buf[k] = 5; buf[k + 1] = 9; buf[k + 2] = 20; buf[k + 3] = 255; }
    }
  }
  return { acesos, fonte, ampliacaoMedida: fonte ? acesos / fonte : null };
}

/**
 * Raios para a vista lateral, em coordenadas da bancada: x de 0 (observador) a 1 (plano da fonte), com a lente em
 * xL = D_L/D_S; y em unidades de θ_E·D_S (exagero transversal declarado na tela).
 * Cada raio sai do observador com ângulo θ, é desviado no plano da lente e chega ao plano da fonte em β(θ)·D_S.
 * Devolve { xL, imagens: [raio, raio], leque: [raio…], fonte: u } com raio = { pontos: [[x, y]…], aparente: [[x, y]…] }.
 */
export function raiosLaterais({ DL, DS, u, n = 11, abertura = 2.4 }) {
  const xL = DL / DS;
  const raio = (theta) => {
    const beta = theta - 1 / theta;
    return { theta, pontos: [[0, 0], [xL, theta * xL], [1, beta]], aparente: [[0, 0], [1, theta]] };
  };
  const tMais = (u + Math.sqrt(u * u + 4)) / 2, tMenos = (u - Math.sqrt(u * u + 4)) / 2;
  const leque = [];
  for (let i = 0; i < n; i++) {
    const t = -abertura + 2 * abertura * i / (n - 1);
    if (Math.abs(t) > 0.25) leque.push(raio(t));
  }
  return { xL, imagens: [raio(tMais), raio(tMenos)], leque, fonte: u };
}

export const UNIDADES_DISTANCIA = Object.freeze({ UA: K.UA, kpc, Mpc });
