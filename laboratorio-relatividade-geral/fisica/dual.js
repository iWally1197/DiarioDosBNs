/* Diário dos BNs — números duais para diferenciação automática (modo direto).

   Um dual é um array [v, d1, …, dn]: o valor e as n derivadas parciais em relação às coordenadas escolhidas.
   As operações aceitam números comuns misturados com duais. Assim a métrica é escrita uma única vez e as
   derivadas ∂g/∂xᵏ saem exatas (precisão de máquina), sem diferenças finitas. */

const isD = Array.isArray;

export function constante(v, n) { const r = new Array(n + 1).fill(0); r[0] = v; return r; }
export function variavel(v, i, n) { const r = constante(v, n); r[i + 1] = 1; return r; }
export const valor = (a) => (isD(a) ? a[0] : a);
export const derivada = (a, i) => (isD(a) ? a[i + 1] : 0);

function mapa(a, f0, f1) { // f(a) com f'(a) conhecido
  if (!isD(a)) return f0(a);
  const r = new Array(a.length), d = f1(a[0]);
  r[0] = f0(a[0]);
  for (let i = 1; i < a.length; i++) r[i] = d * a[i];
  return r;
}

export function add(a, b) {
  if (!isD(a) && !isD(b)) return a + b;
  if (!isD(a)) [a, b] = [b, a];
  const r = a.slice();
  if (isD(b)) for (let i = 0; i < r.length; i++) r[i] += b[i]; else r[0] += b;
  return r;
}
export function sub(a, b) { return add(a, neg(b)); }
export function neg(a) { return isD(a) ? a.map((x) => -x) : -a; }
export function mul(a, b) {
  if (!isD(a) && !isD(b)) return a * b;
  if (!isD(a)) [a, b] = [b, a];
  if (!isD(b)) return a.map((x) => x * b);
  const r = new Array(a.length);
  r[0] = a[0] * b[0];
  for (let i = 1; i < r.length; i++) r[i] = a[0] * b[i] + a[i] * b[0];
  return r;
}
export function div(a, b) {
  if (!isD(b)) return isD(a) ? a.map((x) => x / b) : a / b;
  const q0 = valor(a) / b[0], r = new Array(b.length);
  r[0] = q0;
  for (let i = 1; i < r.length; i++) r[i] = (derivada(a, i - 1) - q0 * b[i]) / b[0];
  return r;
}
export const sqrt = (a) => mapa(a, Math.sqrt, (x) => 0.5 / Math.sqrt(x));
export const sin = (a) => mapa(a, Math.sin, Math.cos);
export const cos = (a) => mapa(a, Math.cos, (x) => -Math.sin(x));
export const quad = (a) => mul(a, a);
export const pow = (a, p) => mapa(a, (x) => x ** p, (x) => p * x ** (p - 1));
