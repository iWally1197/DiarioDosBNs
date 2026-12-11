/* Diário dos BNs — relógios em campos gravitacionais: tempo próprio (τ, o que o relógio marca) × tempo coordenado
   (t, o tempo de relógios muito distantes e parados).

   Exato em Schwarzschild (observador estático em r, com velocidade v medida ali mesmo):
       dτ/dt = √(1 − r_s/r) · √(1 − v²/c²)
   Válido só FORA do horizonte e para essa geometria (um corpo esférico isolado).
   Campo fraco (vários corpos, velocidades pequenas): dτ/dt ≈ 1 + Φ/c² − v²/(2c²), com Φ < 0 o potencial newtoniano.
   Referência para o GPS: N. Ashby, "Relativity in the Global Positioning System", Living Rev. Relativ. 6, 1 (2003). */

import { K, exigirMassa } from './constantes.js';
import { taxaRelogioEstatico, taxaRelogioCircular } from './schwarzschild.js';

export { taxaRelogioEstatico, taxaRelogioCircular };

/** dτ/dt de um relógio em r com velocidade v (m/s) medida por um observador estático no mesmo ponto. */
export function taxaRelogioMovel(M, r, v) {
  if (!(Math.abs(v) < K.c)) throw new RangeError('A velocidade de um relógio precisa ser menor que a da luz.');
  return taxaRelogioEstatico(M, r) * Math.sqrt(1 - (v / K.c) ** 2);
}

/** Campo fraco: dτ/dt ≈ 1 + Φ/c² − v²/(2c²). Φ em J/kg (negativo), v em m/s. */
export function taxaRelogioCampoFraco(Phi, v = 0) {
  if (!(Number.isFinite(Phi) && Number.isFinite(v))) throw new RangeError('Potencial e velocidade precisam ser números.');
  return 1 + Phi / (K.c * K.c) - v * v / (2 * K.c * K.c);
}

/** Diferença acumulada de leitura (s) entre dois relógios depois de um intervalo de tempo coordenado (s). */
export function diferencaAcumulada(taxaA, taxaB, intervalo) {
  return (taxaA - taxaB) * intervalo;
}

/** Relógio em órbita circular em campo fraco: dτ/dt ≈ 1 − 3GM/(2c²r) (potencial + velocidade orbital). */
export function taxaOrbitaCircularCampoFraco(M, r) {
  exigirMassa(M);
  return 1 - 1.5 * K.G * M / (K.c * K.c * r);
}
