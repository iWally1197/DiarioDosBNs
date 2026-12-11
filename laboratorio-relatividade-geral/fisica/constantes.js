/* Diário dos BNs — Laboratório de Relatividade Geral · constantes físicas e conversões.

   Fontes:
   - G: CODATA 2018 (6,67430·10⁻¹¹ m³ kg⁻¹ s⁻²). c, σ: exatos no SI desde 2019.
   - Sol e Terra: valores nominais da Resolução B3 da IAU 2015 (GM☉, R☉, L☉, T☉, GM⊕, R⊕ equatorial).
   - UA (IAU 2012, exata) e parsec (IAU 2015, exato a partir da UA).
   As massas são obtidas de GM/G: GM é conhecido com muito mais precisão que G.

   Unidades geométricas (G = c = 1): para uma massa M, o comprimento natural é GM/c² e o tempo natural é GM/c³.
   O integrador de geodésicas trabalha nessas unidades; a conversão para o SI fica nas funções abaixo. */

const G = 6.67430e-11;                 // m³ kg⁻¹ s⁻²
const c = 299792458;                   // m/s
const GM_sol = 1.3271244e20;           // m³/s²
const GM_terra = 3.986004e14;          // m³/s²
const UA = 149597870700;               // m
const dia = 86400;                     // s
const ano = 365.25 * dia;              // s (ano juliano)

export const K = Object.freeze({
  G, c,
  GM_sol, M_sol: GM_sol / G,           // kg
  R_sol: 6.957e8,                      // m
  L_sol: 3.828e26,                     // W
  T_sol: 5772,                         // K (temperatura efetiva)
  GM_terra, M_terra: GM_terra / G,     // kg
  R_terra: 6.3781e6,                   // m (raio equatorial nominal)
  UA,
  pc: UA * 648000 / Math.PI,           // m
  dia, ano,
  anoLuz: c * ano,                     // m
  sigma: 5.670374419e-8                // W m⁻² K⁻⁴ (Stefan–Boltzmann)
});

/** GM/c² em metros: a unidade de comprimento geométrica de uma massa M (kg). */
export function comprimentoGeometrico(M) {
  exigirMassa(M);
  return K.G * M / (K.c * K.c);
}
/** GM/c³ em segundos: a unidade de tempo geométrica de uma massa M (kg). */
export function tempoGeometrico(M) {
  exigirMassa(M);
  return K.G * M / (K.c * K.c * K.c);
}

export const radParaArcsec = (x) => x * 180 / Math.PI * 3600;
export const arcsecParaRad = (x) => x / 3600 * Math.PI / 180;

export function exigirMassa(M, nome = 'massa') {
  if (!(Number.isFinite(M) && M > 0)) throw new RangeError(`A ${nome} precisa ser um número positivo (recebido: ${M}).`);
}
export function exigirPositivo(x, nome) {
  if (!(Number.isFinite(x) && x > 0)) throw new RangeError(`${nome} precisa ser um número positivo (recebido: ${x}).`);
}
