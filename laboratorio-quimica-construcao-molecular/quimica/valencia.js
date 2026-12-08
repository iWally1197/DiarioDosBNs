/* Diário dos BNs — Construção Molecular 3D: valências e ordens de ligação permitidas.
   base: número de ligações que completa a camada de valência do átomo neutro (octeto; dueto no H).
   oct: máximo de ligações sem expandir a camada de valência (N com 4 e O com 3 ficam com carga formal +1,
        como no NH₄⁺, no H₃O⁺, no CO e no O₃; o B com 4 fica com −1, como no BF₄⁻).
   set + hiper: estados com camada de valência expandida (elementos do 3º período em diante), permitidos só
        com ligantes muito eletronegativos — ex.: SF₆ existe, SH₆ não. hiper[X] = valência máxima com o ligante X. */
import { byZ, classe, eletronsValencia } from './dados.js?v=construcao-20261208-1';

export const VAL = {
  H: { base: 1, oct: 1 },
  B: { base: 3, oct: 4 },
  C: { base: 4, oct: 4 },
  N: { base: 3, oct: 4 },
  O: { base: 2, oct: 3 },
  F: { base: 1, oct: 1 },
  Si: { base: 4, oct: 4 },
  Ge: { base: 4, oct: 4 },
  P: { base: 3, oct: 4, set: [3, 5], hiper: { F: 5, O: 5, Cl: 5, Br: 5, S: 5 } },
  As: { base: 3, oct: 3, set: [3, 5], hiper: { F: 5, O: 5, Cl: 5 } },
  Sb: { base: 3, oct: 3, set: [3, 5], hiper: { F: 5, O: 5, Cl: 5 } },
  S: { base: 2, oct: 3, set: [2, 4, 6], hiper: { F: 6, O: 6, Cl: 4 } },
  Se: { base: 2, oct: 2, set: [2, 4, 6], hiper: { F: 6, O: 6, Cl: 4, Br: 4 } },
  Te: { base: 2, oct: 2, set: [2, 4, 6], hiper: { F: 6, O: 6, Cl: 4, Br: 4, I: 4 } },
  Cl: { base: 1, oct: 1, set: [1, 3, 5, 7], hiper: { F: 5, O: 7 } },
  Br: { base: 1, oct: 1, set: [1, 3, 5, 7], hiper: { F: 5, O: 7 } },
  I: { base: 1, oct: 1, set: [1, 3, 5, 7], hiper: { F: 7, O: 7, Cl: 3 } },
  Kr: { base: 2, oct: 0, set: [2], hiper: { F: 2 }, soHiper: true },
  Xe: { base: 2, oct: 0, set: [2, 4, 6, 8], hiper: { F: 6, O: 8 }, soHiper: true },
  At: { base: 1, oct: 1 },
  // metais cujas ligações com H, halogênios e C têm caráter covalente acentuado
  Be: { base: 2, oct: 2, metal: true }, Al: { base: 3, oct: 3, metal: true }, Ga: { base: 3, oct: 3, metal: true },
  Sn: { base: 2, oct: 4, set: [2, 4], metal: true }, Pb: { base: 2, oct: 4, set: [2, 4], metal: true },
  Ti: { base: 4, oct: 4, metal: true }, Hg: { base: 2, oct: 2, metal: true }, Bi: { base: 3, oct: 3, metal: true }
};
export const PARCEIROS_METAL_COV = new Set(['H', 'F', 'Cl', 'Br', 'I', 'C']);
export const simb = (z) => byZ(z).symbol;
export const valencia = (z) => VAL[simb(z)] || null;

/* maior número de ligações (soma das ordens) que o átomo pode fazer com estes ligantes */
export function maxValencia(z, parceiros) {
  const v = valencia(z);
  if (!v) return 0;
  let m = v.oct;
  if (v.hiper) {
    if (v.soHiper && parceiros.some((p) => v.hiper[p] == null)) return 0;
    for (const p of parceiros) if (v.hiper[p] != null) m = Math.max(m, v.hiper[p]);
  }
  return m;
}
/* soma das ordens com ligantes eletronegativos que permitem expandir a camada de valência */
export function ordensHiper(z, ligs) {
  const v = valencia(z);
  if (!v?.hiper) return 0;
  return ligs.reduce((s, [p, o]) => s + (v.hiper[p] != null ? o : 0), 0);
}
/* ligs: [[símbolo do ligante, ordem], …] — devolve null se pode, ou o motivo */
export function checarValencia(z, ligs) {
  const v = valencia(z), s = simb(z), nome = byZ(z).name.toLowerCase();
  if (!v) return `O ${nome} não forma ligações covalentes nesta bancada.`;
  const S = ligs.reduce((t, [, o]) => t + o, 0);
  const parceiros = ligs.map(([p]) => p);
  const lista = (o) => Object.keys(o).map((x) => byZ({ F: 9, O: 8, Cl: 17, Br: 35, S: 16, I: 53 }[x]).name.toLowerCase());
  if (v.soHiper && parceiros.some((p) => v.hiper[p] == null)) return `O ${nome} só forma compostos com ${lista(v.hiper).join(' e ')} (e mesmo assim poucos).`;
  if (S <= v.oct) return null;
  const n = (k) => `${k} ${k === 1 ? 'ligação' : 'ligações'}`;
  if (!v.hiper) {
    const extra = v.oct > v.base ? ` (o normal são ${v.base}; com ${v.oct}, ele fica com carga formal ${s === 'B' ? '−1, como no BF₄⁻' : `+1, como no ${s === 'N' ? 'NH₄⁺' : 'H₃O⁺'}`})` : '';
    return `O ${nome} já está no limite: faz no máximo ${n(v.oct)}${extra}.`;
  }
  const max = maxValencia(z, parceiros);
  if (S > max) return max > v.oct
    ? `Com esses ligantes, o ${nome} chega no máximo a ${n(max)}.`
    : `O ${nome} só passa de ${n(v.oct)} (expandindo a camada de valência) com átomos muito eletronegativos, como ${lista(v.hiper).slice(0, 2).join(' ou ')}.`;
  if (ordensHiper(z, ligs) < S - v.base) return `Para o ${nome} fazer ${n(S)}, a maior parte delas precisa ser com átomos muito eletronegativos (${lista(v.hiper).slice(0, 2).join(', ')}).`;
  return null;
}

const CNO = new Set(['C', 'N', 'O']);
const HAL = new Set(['Cl', 'Br', 'I']);
/* maior ordem de ligação possível entre dois elementos */
export function ordemMaxPar(za, zb) {
  const a = simb(za), b = simb(zb);
  const par = (x, y) => (a === x && b === y) || (a === y && b === x);
  if (a === 'H' || b === 'H' || a === 'F' || b === 'F') return 1;
  if (CNO.has(a) && CNO.has(b)) return par('O', 'O') || par('N', 'O') ? 2 : 3;
  if (HAL.has(a) || HAL.has(b)) return HAL.has(a) && b === 'O' || HAL.has(b) && a === 'O' ? 2 : 1;
  if (par('Xe', 'O')) return 2;
  if (par('S', 'O') || par('S', 'C') || par('Se', 'O') || par('Se', 'C') || par('Te', 'O') || par('P', 'O') || par('P', 'S') || par('As', 'O') || par('Sb', 'O')) return 2;
  return 1;
}
export function motivoOrdem(za, zb, ordem) {
  const a = simb(za), b = simb(zb);
  if (a === 'H' || b === 'H') return 'O hidrogênio só tem um elétron para compartilhar: faz apenas ligações simples.';
  if (a === 'F' || b === 'F') return 'O flúor faz apenas ligações simples.';
  if ([a, b].some((s) => ['Si', 'Ge', 'B'].includes(s))) return `${['Si', 'Ge', 'B'].includes(a) ? a : b} não forma ligações π estáveis com esse elemento: só ligações simples (no SiO₂, por exemplo, cada Si faz 4 ligações simples com O).`;
  if (ordem === 3 && (a === 'O' && b === 'O')) return 'O–O chega no máximo à ligação dupla (como no O₂).';
  if (ordem === 3 && ((a === 'N' && b === 'O') || (a === 'O' && b === 'N'))) return 'N e O formam no máximo ligação dupla (como no NO).';
  return `Elementos do 3º período em diante raramente formam ligações ${ordem === 3 ? 'triplas' : 'duplas'} com ${b === a ? 'eles mesmos' : 'esse elemento'}: as ligações π ficam fracas.`;
}

/* carga formal de “camada fechada” com soma de ordens S (null: estado intermediário, sem camada fechada) */
export function cargaFechada(z, S) {
  const s = simb(z), v = VAL[s], V = eletronsValencia(z);
  if (!v) return classe(z) === 'gas-nobre' && S === 0 ? 0 : null;
  if (s === 'H') return S === 1 ? 0 : S === 0 ? -1 : null;
  if (v.metal) return (v.set || [v.base]).includes(S) ? 0 : null;
  if (s === 'B') return S === 3 ? 0 : S === 4 ? -1 : null;
  if (v.set && v.set.includes(S) && S > v.oct) return 0;
  if (S > v.oct) return null;
  return V - 8 + S; // regra do octeto
}
