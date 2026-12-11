/* Diário dos BNs — instrumento "relógios": dois relógios (A e B) em lugares diferentes do campo de um corpo.

   Tempo próprio τ (o que cada relógio marca) × tempo coordenado t (o de relógios parados muito longe).
   Fórmulas exatas de Schwarzschild (fisica/relogios.js): parado em r → √(1 − r_s/r); em órbita circular em r →
   √(1 − 3GM/(c²r)). Valem fora do corpo (e fora do horizonte), para um corpo esférico isolado e sem rotação.
   A diferença acumulada é calculada com os desvios (1 − dτ/dt), sem subtrair números quase iguais. */

import { K } from '../fisica/constantes.js';
import { desvioRitmo } from '../fisica/relogios.js';
import { raioSchwarzschild } from '../fisica/schwarzschild.js';

/** Corpos disponíveis, com a região do laboratório e quantos segundos de simulação passam por segundo de tela. */
export const CORPOS_RELOGIO = Object.freeze({
  terra: { nome: 'Terra', tipo: 'planeta-rochoso', regiao: 'km4e4', escala: 3600, ajustes: { nome: 'Terra' } },
  sol: { nome: 'Sol', tipo: 'ana-amarela', regiao: 'mkm', escala: K.dia, ajustes: { nome: 'Sol' } },
  'ana-branca': { nome: 'Anã branca (tipo Sirius B)', tipo: 'ana-branca', regiao: 'km1e4', escala: 3600, ajustes: {} },
  'estrela-neutrons': { nome: 'Estrela de nêutrons', tipo: 'estrela-neutrons', regiao: 'km50', escala: 1, ajustes: {} },
  'buraco-negro': { nome: 'Buraco negro (10 M☉)', tipo: 'bn-schwarzschild', regiao: 'km500', escala: 1, ajustes: {} }
});

/**
 * Situações possíveis para um relógio perto de um corpo { m, R, classe }. `fator` é a distância do centro escolhida
 * no controle, em raios do corpo (ou em raios de Schwarzschild, para o buraco negro).
 */
export function situacoes(corpo, chave, fator = 2) {
  const rs = raioSchwarzschild(corpo.m), temSuperficie = corpo.classe !== 'buraco-negro';
  const unidade = temSuperficie ? corpo.R : rs;
  const lista = [{ id: 'distante', nome: 'Muito longe, parado (referência)', tipo: 'distante' }];
  if (temSuperficie) lista.push({ id: 'superficie', nome: 'Parado na superfície', tipo: 'estatico', r: corpo.R });
  lista.push({ id: 'parado', nome: `Parado a r = ${fator.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${temSuperficie ? 'raios' : 'r_s'} do centro`, tipo: 'estatico', r: fator * unidade });
  lista.push({ id: 'orbita', nome: `Em órbita circular a r = ${fator.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${temSuperficie ? 'raios' : 'r_s'}`, tipo: 'orbita', r: fator * unidade });
  if (chave === 'terra') {
    lista.push({ id: 'gps', nome: 'Em órbita como um satélite GPS (26 562 km do centro)', tipo: 'orbita', r: 26561.75e3 });
    lista.push({ id: 'iss', nome: 'Na Estação Espacial (cerca de 420 km de altitude)', tipo: 'orbita', r: corpo.R + 420e3 });
  }
  return lista;
}

/** Faixa do fator de distância no controle, para que a situação exista (fora do corpo, órbita fora de 1,5 r_s). */
export function faixaFator(corpo) {
  if (corpo.classe === 'buraco-negro') return { min: 1.01, max: 12, passo: 0.01, unidade: 'r_s' };
  return { min: 1, max: corpo.R < 1e5 ? 6 : 12, passo: 0.01, unidade: 'raios do corpo' };
}

/** Leitura de um relógio na situação `s` depois de um tempo coordenado t (s). */
export function leitura(s, M, t) {
  const desvio = desvioRitmo({ tipo: s.tipo, M, r: s.r });
  return { desvio, taxa: 1 - desvio, tau: t - desvio * t, atrasoDia: desvio * K.dia };
}

/** Comparação de dois relógios depois de um tempo coordenado t: diferença τ_A − τ_B calculada pelos desvios. */
export function comparar(sA, sB, M, t) {
  const A = leitura(sA, M, t), B = leitura(sB, M, t);
  return { A, B, diferenca: (B.desvio - A.desvio) * t, diferencaDia: (B.desvio - A.desvio) * K.dia, razao: A.taxa / B.taxa };
}

/** Período orbital medido por relógios distantes (s): em Schwarzschild, dφ/dt = √(GM/r³) exatamente. */
export function periodoOrbita(M, r) { return 2 * Math.PI * Math.sqrt(r ** 3 / (K.G * M)); }
