/* Diário dos BNs — malha do espaço-tempo: alturas e cores da grade nos modos de visualização.

   A malha é uma REPRESENTAÇÃO de uma seção da geometria, não uma membrana que afunda. Os números vêm da física:
   - 'plano'       : referência sem curvatura;
   - 'curvatura'   : profundidade ∝ −Φ/c² (campo fraco): a parte temporal da métrica, que governa órbitas lentas;
   - 'embutida'    : superfície embutida (paraboloide de Flamm) da seção espacial; exata com um corpo, soma de
                     perfis (analogia visual) com vários;
   - 'campo'       : malha plana colorida pela intensidade do campo |g| (escala logarítmica);
   - 'geodesicas'  : superfície embutida suave, para destacar as trajetórias calculadas;
   - 'comparacao'  : a malha plana e a curvada juntas.
   A ampliação visual só muda o desenho: os números da física não dependem dela. */

import { K } from '../fisica/constantes.js';
import { METADE } from './escala.js';

export const MODOS = Object.freeze({
  plano: 'Espaço aproximadamente plano',
  curvatura: 'Curvatura gravitacional (Φ/c²)',
  embutida: 'Superfície espacial embutida',
  campo: 'Intensidade do campo gravitacional',
  geodesicas: 'Visualização de geodésicas',
  comparacao: 'Comparação plano × curvo'
});
export const PROFUNDIDADE_ALVO = 3;   // unidades de cena da maior depressão, na intensidade 1×
export const PROFUNDIDADE_MAX = 7;

const G = K.G, c2 = K.c * K.c;

/** Grandezas físicas de um corpo usadas pela malha. */
function preparar(corpos) {
  return corpos.map((b) => {
    const rs = 2 * G * b.m / c2;
    const buraco = b.classe === 'buraco-negro' || (b.R ?? 0) <= rs;
    return { x: b.x, m: b.m, rs, R: buraco ? rs : Math.max(b.R ?? 0, rs), buraco };
  });
}

const zExt = (rs, r) => 2 * Math.sqrt(rs * Math.max(0, r - rs));
function zFlamm(b, r) {
  if (b.buraco) return zExt(b.rs, Math.max(r, b.rs));
  if (r >= b.R) return zExt(b.rs, r);
  const A = Math.sqrt(b.R ** 3 / b.rs);
  return zExt(b.rs, b.R) - A * (Math.sqrt(1 - b.rs * r * r / b.R ** 3) - Math.sqrt(1 - b.rs / b.R));
}

/** Valores físicos crus num ponto (m, física): { phi (J/kg), g (m/s²), flamm (m, profundidade até rBorda) }. */
export function amostrar(prep, p, rBorda) {
  let phi = 0, gx = 0, gy = 0, gz = 0, flamm = 0;
  for (const b of prep) {
    const dx = p[0] - b.x[0], dy = p[1] - b.x[1], dz = p[2] - b.x[2];
    const r = Math.hypot(dx, dy, dz);
    if (r >= b.R) { phi -= G * b.m / r; const k = -G * b.m / (r * r * r); gx += k * dx; gy += k * dy; gz += k * dz; }
    else { phi -= G * b.m * (3 * b.R * b.R - r * r) / (2 * b.R ** 3); const k = -G * b.m / b.R ** 3; gx += k * dx; gy += k * dy; gz += k * dz; }
    flamm += zFlamm(b, Math.max(rBorda, r)) - zFlamm(b, r);
  }
  return { phi, g: Math.hypot(gx, gy, gz), flamm };
}

/**
 * Calcula a malha N×N (vértices em x, z de cena de −METADE a METADE).
 * Devolve { alturas (cena, ≤ 0), cores (rgb), ampliacao, legenda, exata }.
 */
export function calcularMalha({ corpos, escala, modo = 'embutida', N = 81, intensidade = 1 }) {
  const n = N * N, alturas = new Float32Array(n), cores = new Float32Array(n * 3);
  const prep = preparar(corpos);
  const rBorda = 2 * escala.L;
  const bruto = new Float64Array(n), gs = new Float64Array(n);
  let maxBruto = 0, gMin = Infinity, gMax = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    const xc = -METADE + 2 * METADE * i / (N - 1), zc = -METADE + 2 * METADE * j / (N - 1);
    const a = amostrar(prep, escala.fisica([xc, 0, zc]), rBorda);
    const v = modo === 'curvatura' ? -a.phi / c2 : a.flamm * escala.s; // Φ/c² (adimensional) ou metros → cena
    bruto[k] = v; gs[k] = a.g;
    if (v > maxBruto) maxBruto = v;
    if (a.g > 0) { gMin = Math.min(gMin, a.g); gMax = Math.max(gMax, a.g); }
  }
  const usaProfundidade = ['curvatura', 'embutida', 'geodesicas', 'comparacao'].includes(modo) && prep.length > 0;
  const fatorModo = modo === 'geodesicas' ? 0.5 : 1;
  const ampliacao = usaProfundidade && maxBruto > 0 ? PROFUNDIDADE_ALVO * fatorModo * intensidade / maxBruto : 0;
  let minimo = Infinity;
  for (let k = 0; k < n; k++) minimo = Math.min(minimo, bruto[k]);
  for (let k = 0; k < n; k++) {
    const prof = usaProfundidade ? Math.min(PROFUNDIDADE_MAX, (bruto[k] - minimo) * ampliacao) : 0;
    alturas[k] = -prof;
    let rgb;
    if (modo === 'campo' && gMax > 0) {
      const t = gMax > gMin ? (Math.log10(Math.max(gs[k], gMin)) - Math.log10(gMin)) / (Math.log10(gMax) - Math.log10(gMin)) : 0;
      rgb = mapaCor(t);
    } else {
      const t = usaProfundidade ? Math.min(1, prof / PROFUNDIDADE_ALVO) : 0;
      rgb = [0.25 + 0.35 * t, 0.62 + 0.1 * t, 0.95];
    }
    cores.set(rgb, 3 * k);
  }
  const legenda = modo === 'curvatura'
    ? { tipo: 'phi', texto: `Profundidade proporcional a −Φ/c². Maior valor na malha: ${formatar(maxBruto)}.`, maximo: maxBruto }
    : modo === 'campo'
      ? { tipo: 'campo', texto: gMax > 0 ? `Cor: |g| de ${formatar(gMin)} a ${formatar(gMax)} m/s² (escala logarítmica).` : 'Sem massa: campo nulo.', gMin, gMax }
      : usaProfundidade
        ? { tipo: 'embutida', texto: ampliacao >= 1 ? `Profundidade da superfície ampliada ${formatar(ampliacao)}× em relação às distâncias reais.` : `Profundidade da superfície reduzida a ${formatar(ampliacao)}× da real, para caber na tela.`, ampliacao }
        : { tipo: 'plano', texto: 'Malha de referência, sem curvatura.' };
  return { alturas, cores, ampliacao, legenda, exata: (modo !== 'embutida' && modo !== 'geodesicas') || !prep.length ? null : prep.length === 1, N };
}

/** Escala de cor sequencial (azul-escuro → ciano → amarelo-claro) para t ∈ [0, 1]. */
export function mapaCor(t) {
  const a = [0.12, 0.18, 0.45], b = [0.15, 0.75, 0.85], c = [1.0, 0.92, 0.55];
  const m = (u, v, s) => u.map((q, i) => q + (v[i] - q) * s);
  return t < 0.5 ? m(a, b, t * 2) : m(b, c, (t - 0.5) * 2);
}

function formatar(x) {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(x)));
  if (e >= -2 && e < 5) return x.toLocaleString('pt-BR', { maximumSignificantDigits: 3 });
  return `${(x / 10 ** e).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}·10^${e}`;
}
