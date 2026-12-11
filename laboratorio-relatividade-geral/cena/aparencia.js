/* Diário dos BNs — aparência de cada tipo de corpo (só desenho).
   Estrelas, anãs brancas e estrelas de nêutrons: cor de corpo negro pela temperatura (fisica/cor.js).
   Planetas e corpos menores: cores representativas, não medidas. */

import { corDeCorpoNegro } from '../fisica/cor.js';

const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const PLANETAS = {
  'planeta-rochoso': { tipo: 0, cor: '#5d8fc4' }, 'gigante-gasoso': { tipo: 1, cor: '#d8b48a' }, 'gigante-gelo': { tipo: 2, cor: '#7fc8e0' },
  'planeta-anao': { tipo: 0, cor: '#b9a58f' }, exoplaneta: { tipo: 0, cor: '#c4734f' }, 'planeta-hipotetico': { tipo: 0, cor: '#9a86d8' },
  lua: { tipo: 6, cor: '#a8a8a8' }, asteroide: { tipo: 6, cor: '#7d7368' }, cometa: { tipo: 6, cor: '#c9d6de' }
};
export const CENARIO = {
  nebulosa: { tipo: 0, cor: [0.55, 0.25, 0.8], cor2: [0.15, 0.55, 0.75] },
  galaxia: { tipo: 1, cor: [1.0, 0.9, 0.7], cor2: [0.45, 0.6, 1.0] },
  aglomerado: { tipo: 2, cor: [0.85, 0.9, 1.0], cor2: [0.85, 0.9, 1.0] }
};

let semente = 1;
const memoria = new Map();

export function aparencia(c) {
  const chave = `${c.tipo}|${c.T}|${c.classe}`;
  if (memoria.has(chave)) return memoria.get(chave);
  let a;
  if (c.classe === 'buraco-negro') a = { tipo: 4, cor: [0, 0, 0], emissivo: 0 };
  else if (c.classe === 'estrela') a = { tipo: 3, cor: corDeCorpoNegro(c.T).rgb, emissivo: 1 };
  else if (c.classe === 'ana-branca' || c.classe === 'estrela-neutrons') a = { tipo: 5, cor: corDeCorpoNegro(Math.min(c.T, 40000)).rgb, emissivo: 1 };
  else { const p = PLANETAS[c.tipo] || { tipo: 0, cor: '#999999' }; a = { tipo: p.tipo, cor: lin(p.cor), emissivo: 0 }; }
  a.semente = (semente++ * 7.13) % 50;
  memoria.set(chave, a);
  return a;
}

/** Cor CSS para pontos da interface (lista, rótulos). */
export function corCss(c) {
  const a = aparencia(c);
  if (a.tipo === 4) return '#000000';
  return '#' + a.cor.map((v) => Math.round(255 * Math.min(1, v) ** (1 / 2.2)).toString(16).padStart(2, '0')).join('');
}
