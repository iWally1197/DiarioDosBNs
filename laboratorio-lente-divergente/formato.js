/* Diário dos BNs — lente divergente: números em português (vírgula decimal e sinal de menos tipográfico). */
export const num = (v, casas = 1) => {
  const n = Math.abs(v) < 0.5 * 10 ** -casas ? 0 : v;
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: false }).replace('-', '−');
};
export const cm = (v, casas = 1) => `${num(v, casas)} cm`;
/** Lê um número digitado com vírgula ou ponto; NaN se não for número. */
export const lerNumero = (t) => { const s = String(t).trim().replace(/cm$/i, '').trim().replace('−', '-').replace(',', '.'); return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN; };
