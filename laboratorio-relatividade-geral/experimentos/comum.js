/* Diário dos BNs — peças comuns dos experimentos do Laboratório de Relatividade Geral.

   Um experimento recebe um contexto `ex` (montado pela interface ou por um teste):
     ex.sim (Simulacao) · ex.registro (Registrador) · ex.estado (objeto livre do experimento em curso)
     ex.param(id) → valor atual de um controle · ex.regiao(id) · ex.modelo('newton' | '1pn') · ex.malha(modo)
     ex.vista(nome) · ex.focar(id) · ex.selecionar(id) · ex.toast(texto) · ex.acordar()
   e devolve números só a partir da física (fisica/) ou da simulação. Cada resultado leva um selo dizendo de onde vem. */

import { K } from '../fisica/constantes.js';
import { num } from '../ui/formatos.js';

export const SELOS = Object.freeze({
  exata: 'solução exata', aprox: 'aproximação', analogia: 'analogia visual', ilustr: 'ilustração',
  medida: 'medido na simulação', dado: 'dado observado'
});

/** Linha de resultado: { rotulo, valor (texto com unidade), selo (chave de SELOS), nota }. */
export const resultado = (rotulo, valor, selo = 'exata', nota = '') => ({ rotulo, valor, selo, nota });

export const MS = K.M_sol, MT = K.M_terra;
export const km = (m) => `${num(m / 1e3, 3)} km`;
export const ua = (m) => `${num(m / K.UA, 4)} UA`;
export const kms = (v) => `${num(v / 1e3, 4)} km/s`;
export const graus = (rad) => `${num(rad * 180 / Math.PI, 4)}°`;

/** Ângulo pequeno na unidade mais legível (graus, minutos, segundos, mili e microssegundos de arco). */
export function angulo(rad) {
  const a = Math.abs(rad), g = a * 180 / Math.PI;
  if (g >= 1) return `${num(rad * 180 / Math.PI, 4)}°`;
  const s = g * 3600;
  if (s >= 60) return `${num(rad * 180 / Math.PI * 60, 4)}′`;
  if (s >= 0.1) return `${num(s * Math.sign(rad), 4)}″`;
  if (s >= 1e-4) return `${num(s * 1e3 * Math.sign(rad), 4)} mas`;
  return `${num(s * 1e6 * Math.sign(rad), 4)} μas`;
}

/** Duração legível de intervalos pequenos (μs, ms, s, min, h, dias). */
export function duracao(s) {
  const a = Math.abs(s);
  if (a === 0) return '0 s';
  if (a < 1e-3) return `${num(s * 1e6, 4)} μs`;
  if (a < 1) return `${num(s * 1e3, 4)} ms`;
  if (a < 120) return `${num(s, 4)} s`;
  if (a < 7200) return `${num(s / 60, 4)} min`;
  if (a < 2 * K.dia) return `${num(s / 3600, 4)} h`;
  if (a < 2 * K.ano) return `${num(s / K.dia, 4)} dias`;
  return `${num(s / K.ano, 4)} anos`;
}

/** Insere um corpo do catálogo com ajustes; devolve o id. */
export function inserir(ex, tipo, ajustes = {}, x = [0, 0, 0], opcoes = {}) {
  const corpo = ex.sim.prepararCorpo(tipo, ajustes);
  return ex.sim.inserir(ajustes.nome ? { ...corpo, nomeFixo: true } : corpo, x, opcoes);
}

/** Região do laboratório adequada a um comprimento característico (m): o objeto ocupa ~1/10 a 1/3 da meia largura. */
export function regiaoPara(comprimento) {
  const lista = [['km50', 5e4], ['km500', 5e5], ['km2000', 2e6], ['km1e4', 1e7], ['km4e4', 4e7], ['mkm5', 5e9], ['ua05', 0.5 * K.UA], ['ua15', 1.5 * K.UA], ['ua5', 5 * K.UA], ['ua50', 50 * K.UA]];
  for (const [id, L] of lista) if (comprimento * 3 <= L) return id;
  return 'ua50';
}

/** Ponto de lançamento de um fóton que vem da esquerda, paralelo ao eixo +x, com parâmetro de impacto b (m).
    lado = +1 passa por cima (y > 0) e −1 por baixo. Devolve { posicao, direcao } em SI. */
export function fotonParalelo(ex, centro, b, lado = 1) {
  const L = ex.sim.escala.L, x0 = -0.95 * L;
  return { posicao: [centro.x[0] + x0, centro.x[1] + lado * b, centro.x[2]], direcao: [1, 0, 0] };
}

/** Texto curto de um número com unidade, para enunciados ("≈ 60 μs"). */
export const aprox = (v, u = '', casas = 2) => `${num(v, casas)}${u ? ` ${u}` : ''}`;
