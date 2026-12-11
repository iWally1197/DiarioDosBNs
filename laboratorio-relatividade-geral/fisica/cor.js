/* Diário dos BNs — cor aparente de um corpo negro (estrelas) a partir da temperatura.

   Espectro de Planck integrado com as funções de cor do observador padrão CIE 1931 (2°), no ajuste analítico de
   Wyman, Sloan & Shirley, "Simple Analytic Approximations to the CIE XYZ Color Matching Functions",
   JCGT 2(2), 2013 (ajuste de múltiplos lóbulos). XYZ → sRGB linear pela matriz da IEC 61966-2-1.
   O resultado é normalizado pelo canal mais forte: indica a COR, não o brilho. */

const g = (x, mu, s1, s2) => { const t = (x - mu) / (x < mu ? s1 : s2); return Math.exp(-0.5 * t * t); };
const xBarra = (l) => 1.056 * g(l, 599.8, 37.9, 31.0) + 0.362 * g(l, 442.0, 16.0, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2);
const yBarra = (l) => 0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1);
const zBarra = (l) => 1.217 * g(l, 437.0, 11.8, 36.0) + 0.681 * g(l, 459.0, 26.0, 13.8);

const h = 6.62607015e-34, c = 299792458, kB = 1.380649e-23; // exatas (SI 2019)
const planck = (lnm, T) => { const l = lnm * 1e-9; return 1 / (l ** 5 * Math.expm1(h * c / (l * kB * T))); }; // forma, sem a constante

/** Coordenadas de cromaticidade (x, y) CIE 1931 do corpo negro à temperatura T (K). */
export function cromaticidade(T) {
  if (!(T > 0)) throw new RangeError('A temperatura precisa ser positiva (kelvin).');
  let X = 0, Y = 0, Z = 0;
  for (let l = 360; l <= 830; l += 1) { const p = planck(l, T); X += p * xBarra(l); Y += p * yBarra(l); Z += p * zBarra(l); }
  const s = X + Y + Z;
  return { x: X / s, y: Y / s, X: X / s, Y: Y / s, Z: Z / s };
}

/** Cor em sRGB linear [r, g, b] (0–1, canal mais forte = 1) e em hexadecimal sRGB com gama. */
export function corDeCorpoNegro(T) {
  const { X, Y, Z } = cromaticidade(T);
  const lin = [
    3.2406 * X - 1.5372 * Y - 0.4986 * Z,
    -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
    0.0557 * X - 0.2040 * Y + 1.0570 * Z
  ].map((v) => Math.max(0, v));
  const m = Math.max(...lin);
  const rgb = lin.map((v) => v / m);
  const gama = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  const hex = '#' + rgb.map((v) => Math.round(255 * gama(v)).toString(16).padStart(2, '0')).join('');
  return { rgb, hex };
}
