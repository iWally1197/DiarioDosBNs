/* Diário dos BNs — binárias compactas e ondas gravitacionais (aproximação quadrupolar, ordem newtoniana).

   Modelo: duas massas pontuais em órbita circular que perde energia por ondas gravitacionais (Peters & Mathews,
   Phys. Rev. 131, 435 (1963); Peters, Phys. Rev. 136, B1224 (1964)). Não inclui correções pós-newtonianas da fase,
   spins, nem a fusão e o "ringdown": o modelo deixa de valer quando a separação chega a ~6GM/c² (fim do inspiral).
       da/dt = −(64/5) G³ m₁ m₂ M / (c⁵ a³)        f_onda = 2 f_órbita = (1/π)√(GM/a³)
       h₀ = (4/D) (Gℳ/c²)^{5/3} (π f/c)^{2/3}      ℳ = (m₁m₂)^{3/5} / M^{1/5}  (massa de chirp)
   Para órbitas excêntricas usa-se só a derivada do período orbital (Peters 1964), comparável ao pulsar de Hulse–Taylor. */

import { K, exigirMassa, exigirPositivo } from './constantes.js';

const G = K.G, c = K.c;

export function massaChirp(m1, m2) {
  exigirMassa(m1, 'massa 1'); exigirMassa(m2, 'massa 2');
  return (m1 * m2) ** 0.6 / (m1 + m2) ** 0.2;
}
const beta = (m1, m2) => (64 / 5) * G ** 3 * m1 * m2 * (m1 + m2) / c ** 5;

/** Tempo até a coalescência (s) a partir da separação a0 (m), órbita circular. */
export function tempoCoalescencia(m1, m2, a0) {
  exigirMassa(m1, 'massa 1'); exigirMassa(m2, 'massa 2'); exigirPositivo(a0, 'A separação');
  return a0 ** 4 / (4 * beta(m1, m2));
}
/** Separação depois de um tempo t (s). */
export function separacao(m1, m2, a0, t) {
  const tc = tempoCoalescencia(m1, m2, a0);
  if (!(t >= 0 && t < tc)) throw new RangeError('O instante pedido está fora do inspiral (antes do início ou depois da coalescência).');
  return (a0 ** 4 - 4 * beta(m1, m2) * t) ** 0.25;
}
/** Taxa de encolhimento da órbita da/dt (m/s). */
export const taxaSeparacao = (m1, m2, a) => -beta(m1, m2) / a ** 3;
/** Separação em que o modelo é encerrado: 6GM/c² (ISCO de massa-teste; aproximação). */
export const separacaoFinal = (m1, m2) => 6 * G * (m1 + m2) / (c * c);

/** Frequência das ondas (Hz), o dobro da orbital, para a separação a. */
export function frequenciaOndas(m1, m2, a) {
  exigirPositivo(a, 'A separação');
  return Math.sqrt(G * (m1 + m2) / a ** 3) / Math.PI;
}
/** Frequência das ondas a um tempo τ = t_c − t da coalescência. */
export function frequenciaPorTempoRestante(Mc, tau) {
  exigirMassa(Mc, 'massa de chirp'); exigirPositivo(tau, 'O tempo restante');
  return (1 / Math.PI) * (5 / (256 * tau)) ** 0.375 * (G * Mc / c ** 3) ** -0.625;
}
/** Fase orbital acumulada (rad) entre os tempos restantes tau0 e tau (tau ≤ tau0). A fase das ondas é o dobro. */
export function faseOrbital(Mc, tau0, tau) {
  exigirMassa(Mc, 'massa de chirp');
  return (5 * G * Mc / c ** 3) ** -0.625 * (tau0 ** 0.625 - tau ** 0.625);
}
/** Amplitude h₀ (adimensional) para orientação ótima, distância D (m) e frequência das ondas f (Hz). */
export function amplitudeOndas(Mc, f, D) {
  exigirMassa(Mc, 'massa de chirp'); exigirPositivo(f, 'A frequência'); exigirPositivo(D, 'A distância');
  return (4 / D) * (G * Mc / (c * c)) ** (5 / 3) * (Math.PI * f / c) ** (2 / 3);
}
/** Polarizações h₊ e h× para inclinação ι (rad), dado h₀ e a fase das ondas Φ. */
export function polarizacoes(h0, iota, fase) {
  const ci = Math.cos(iota);
  return { mais: h0 * (1 + ci * ci) / 2 * Math.cos(fase), cruz: h0 * ci * Math.sin(fase) };
}

/** Fator de excentricidade de Peters–Mathews f(e) = (1 + 73e²/24 + 37e⁴/96)/(1 − e²)^{7/2}. */
export function fatorExcentricidade(e) {
  if (!(e >= 0 && e < 1)) throw new RangeError('A excentricidade fica em [0, 1).');
  return (1 + 73 / 24 * e * e + 37 / 96 * e ** 4) / (1 - e * e) ** 3.5;
}
/** dP/dt do período orbital por emissão de ondas (adimensional, s/s), órbita excêntrica (Peters 1964). */
export function derivadaPeriodo(m1, m2, Pb, e) {
  exigirMassa(m1, 'massa 1'); exigirMassa(m2, 'massa 2'); exigirPositivo(Pb, 'O período');
  return -(192 * Math.PI / 5) * G ** (5 / 3) / c ** 5 * (Pb / (2 * Math.PI)) ** (-5 / 3) * fatorExcentricidade(e) * m1 * m2 * (m1 + m2) ** (-1 / 3);
}

/* ---------- evolução no tempo do inspiral circular (Etapa 3) ---------- */

/** Separação em que o modelo para: max(6GM/c², R1 + R2). Corpos com superfície (estrelas de nêutrons) se tocam antes. */
export function separacaoFinalModelo(m1, m2, R1 = 0, R2 = 0) {
  return Math.max(separacaoFinal(m1, m2), (R1 || 0) + (R2 || 0));
}
/** Tempo (s) para a separação cair de a0 até a (a ≤ a0). */
export function tempoAteSeparacao(m1, m2, a0, a) {
  exigirMassa(m1, 'massa 1'); exigirMassa(m2, 'massa 2');
  if (!(a0 > 0 && a > 0 && a <= a0)) throw new RangeError('É preciso 0 < a ≤ a0.');
  return (a0 ** 4 - a ** 4) / (4 * beta(m1, m2));
}
/** Número de ciclos das ondas emitidos enquanto a separação cai de a0 até aF (o dobro do número de voltas). */
export function ciclosOnda(m1, m2, a0, aF) {
  const Mc = massaChirp(m1, m2), b = beta(m1, m2);
  return 2 * faseOrbital(Mc, a0 ** 4 / (4 * b), aF ** 4 / (4 * b)) / (2 * Math.PI);
}

/**
 * Estado do inspiral circular no instante t (s) contado a partir da separação a0 (m). Fórmulas fechadas de
 * Peters–Mathews (ordem newtoniana da fase). opções: D (m) e iota (rad) para a deformação h medida na Terra;
 * aFim (m) para encerrar o modelo (padrão 6GM/c²).
 * Devolve { t, a, dadt, tau, fOrbita, fOnda, fase (orbital, rad), h0, hMais, hCruz, terminado }.
 */
export function estadoInspiral(m1, m2, a0, t, { D = null, iota = 0, fase0 = 0, aFim = separacaoFinal(m1, m2) } = {}) {
  exigirMassa(m1, 'massa 1'); exigirMassa(m2, 'massa 2'); exigirPositivo(a0, 'A separação inicial');
  if (!(t >= 0)) throw new RangeError('O tempo precisa ser positivo.');
  if (!(aFim > 0 && aFim <= a0)) throw new RangeError('A separação final do modelo precisa ficar entre 0 e a separação inicial.');
  const b = beta(m1, m2), Mc = massaChirp(m1, m2), M = m1 + m2;
  const tFim = (a0 ** 4 - aFim ** 4) / (4 * b);
  const terminado = t >= tFim;
  const tt = Math.min(t, tFim);
  const a = (a0 ** 4 - 4 * b * tt) ** 0.25;
  const tau0 = a0 ** 4 / (4 * b), tau = a ** 4 / (4 * b);
  const fOrbita = Math.sqrt(G * M / a ** 3) / (2 * Math.PI);
  const fase = fase0 + faseOrbital(Mc, tau0, tau);
  const r = { t: tt, a, dadt: -b / a ** 3, tau, fOrbita, fOnda: 2 * fOrbita, fase, h0: null, hMais: null, hCruz: null, terminado };
  if (D) {
    r.h0 = amplitudeOndas(Mc, r.fOnda, D);
    const p = polarizacoes(r.h0, iota, 2 * fase);
    r.hMais = p.mais; r.hCruz = p.cruz;
  }
  return r;
}

/** Posições e velocidades (SI) dos dois corpos em volta do centro de massa (na origem), no plano xy. */
export function corposInspiral(m1, m2, { a, dadt, fase, fOrbita }) {
  const M = m1 + m2, w = 2 * Math.PI * fOrbita, c1 = Math.cos(fase), s1 = Math.sin(fase);
  const rel = [a * c1, a * s1, 0], vrel = [dadt * c1 - a * w * s1, dadt * s1 + a * w * c1, 0];
  return {
    x1: rel.map((q) => q * m2 / M), v1: vrel.map((q) => q * m2 / M),
    x2: rel.map((q) => -q * m1 / M), v2: vrel.map((q) => -q * m1 / M)
  };
}
