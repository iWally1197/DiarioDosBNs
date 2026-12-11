/* Diário dos BNs — formatação de números para os painéis (vírgula decimal, notação científica legível). */

export function num(x, casas = 3) {
  if (x == null || !Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1e-3 && a < 1e6) return x.toLocaleString('pt-BR', { maximumSignificantDigits: casas + 1 });
  return cientifico(x, casas);
}
export function cientifico(x, casas = 3) {
  if (!Number.isFinite(x)) return '—';
  const [m, e] = x.toExponential(casas).split('e');
  const sup = { '-': '⁻', '+': '', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  return `${m.replace('.', ',').replace('-', '−')} × 10${[...e].map((c) => sup[c]).join('')}`;
}
export const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
