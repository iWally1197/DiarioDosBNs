/* Diário dos BNs — relógios em campos gravitacionais: tempo próprio (τ, o que o relógio marca) × tempo coordenado
   (t, o tempo de relógios muito distantes e parados).

   Exato em Schwarzschild (observador estático em r, com velocidade v medida ali mesmo):
       dτ/dt = √(1 − r_s/r) · √(1 − v²/c²)
   Válido só FORA do horizonte e para essa geometria (um corpo esférico isolado).
   Campo fraco (vários corpos, velocidades pequenas): dτ/dt ≈ 1 + Φ/c² − v²/(2c²), com Φ < 0 o potencial newtoniano.
   Referência para o GPS: N. Ashby, "Relativity in the Global Positioning System", Living Rev. Relativ. 6, 1 (2003). */

import { K, exigirMassa } from './constantes.js';
import { taxaRelogioEstatico, taxaRelogioCircular, raioSchwarzschild } from './schwarzschild.js';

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

/* ---------- relógios em situações típicas (Etapa 3) ---------- */
/**
 * Quanto o ritmo do relógio fica abaixo do de um relógio distante: 1 − dτ/dt, exato em Schwarzschild.
 * Calculado na forma x/(1 + √(1 − x)) para não perder algarismos quando x é muito pequeno (Terra: x ≈ 10⁻⁹).
 * situacao = { tipo: 'distante' | 'estatico' | 'orbita', M (kg), r (m) }.
 */
export function desvioRitmo({ tipo, M, r }) {
  if (tipo === 'distante') return 0;
  exigirMassa(M);
  if (!(Number.isFinite(r) && r > 0)) throw new RangeError('A distância r precisa ser positiva.');
  const rs = raioSchwarzschild(M);
  if (r <= rs) throw new RangeError('Dentro do horizonte não existe relógio parado nem em órbita: tudo cai para o centro.');
  let x;
  if (tipo === 'estatico') x = rs / r;
  else if (tipo === 'orbita') {
    if (r <= 1.5 * rs) throw new RangeError('Não há órbita circular para um relógio em r ≤ 3GM/c² (esfera de fótons).');
    x = 1.5 * rs / r;
  } else throw new RangeError('Situação de relógio desconhecida.');
  return x / (1 + Math.sqrt(1 - x));
}
/** dτ/dt na situação dada (1 para um relógio distante). */
export const taxaRelogioSituacao = (s) => 1 - desvioRitmo(s);
/** Atraso (s) acumulado em um dia de tempo coordenado em relação a um relógio distante. */
export const atrasoPorDia = (s) => desvioRitmo(s) * K.dia;
/** Desvio gravitacional para o vermelho expresso como velocidade (m/s), v = c·z, para luz emitida da superfície
    (raio R) de um corpo de massa M e recebida muito longe. É o número que os astrônomos comparam com o medido. */
export function desvioVermelhoVelocidade(M, R) {
  const x = desvioRitmo({ tipo: 'estatico', M, r: R });
  return K.c * x / (1 - x); // z = 1/√(1 − r_s/R) − 1 = x/(1 − x)
}
