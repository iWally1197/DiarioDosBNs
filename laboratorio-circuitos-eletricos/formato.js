/* Diário dos BNs — circuitos elétricos: números com unidade em pt-BR. */
const PREF = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']];
const casas = (v, sig) => { const a = Math.abs(v); return a >= 1000 ? 0 : Math.max(0, Math.min(6, sig - 1 - (a > 0 ? Math.floor(Math.log10(a) + 1e-9) : 0))); };
export const num = (v, sig = 3) => (Number.isFinite(v) ? v.toLocaleString('pt-BR', { maximumFractionDigits: casas(v, sig) }) : '—').replace('-', '−');
/* 0,00342 A → "3,42 mA"; abaixo de "zero" (padrão 1 µ) mostra 0 */
export function medida(v, un, { sig = 3, zero = 1e-6 } = {}) {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) < zero) return `0 ${un}`;
  const a = Math.abs(v) * (1 + 1e-12);
  const [k, p] = PREF.find(([k]) => a >= k) || PREF[PREF.length - 1];
  return `${num(v / k, sig)} ${p}${un}`;
}
/* visor de instrumento: casas fixas, como num display digital */
export function visor(v, un) {
  if (!Number.isFinite(v)) return 'OL';
  const a = Math.abs(v), [k, p] = un === 'V' ? (a < 0.2 ? [1e-3, 'm'] : [1, '']) : un === 'Ω' ? (a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'k'] : [1, '']) : (a < 1 ? [1e-3, 'm'] : [1, '']);
  let x = v / k; if (Math.abs(x) < 0.005) x = 0;
  const m = Math.abs(x), c = m < 10 ? 2 : m < 100 ? 1 : 0;
  return `${x.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }).replace('-', '−')} ${p}${un}`;
}
