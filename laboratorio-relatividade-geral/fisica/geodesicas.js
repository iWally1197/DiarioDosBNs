/* Diário dos BNs — geodésicas: a trajetória de partículas livres (geodésicas temporais) e da luz (geodésicas nulas).

   Equação geodésica:  d²x^μ/dλ² + Γ^μ_αβ (dx^α/dλ)(dx^β/dλ) = 0
   - λ é o tempo próprio τ para partículas com massa (u·u = −1) e um parâmetro afim para fótons (k·k = 0).
   - Γ vem da própria métrica (metricas.js), por diferenciação automática. Nada aqui usa a forma de Newton.
   Integração: Dormand–Prince 5(4) com passo adaptativo (integradores.js). As quantidades que a métrica conserva
   (energia E, momento angular L_z, constante de Carter Q e a normalização) NÃO são impostas: servem para medir
   o erro numérico.
   Unidades geométricas, M = 1. A métrica de trabalho é kerrSchild(a): regular nos polos e ao cruzar o horizonte. */

import { aceleracaoGeodesica, metricaEm, gradRaioKS } from './metricas.js';
import { passoDP5, integrarAdaptativo } from './integradores.js';

const produto = (g, a, b) => { let s = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) s += a[i] * g[i][j] * b[j]; return s; };

/**
 * Base ortonormal de um observador estático (parado em relação às estrelas distantes) no ponto x.
 * e0 ∝ ∂t; e1, e2, e3 obtidos por Gram–Schmidt a partir dos eixos coordenados. Só existe fora da ergosfera.
 */
export function baseObservadorEstatico(metrica, x) {
  const g = metricaEm(metrica, x);
  if (!(g[0][0] < 0)) throw new RangeError('Aqui não existe observador parado: dentro da ergosfera (ou do horizonte) tudo é arrastado pela rotação.');
  const e = [[1 / Math.sqrt(-g[0][0]), 0, 0, 0]];
  for (let i = 1; i < 4; i++) {
    let w = [0, 0, 0, 0]; w[i] = 1;
    for (let j = 0; j < e.length; j++) {
      const s = j === 0 ? -1 : 1, p = produto(g, w, e[j]) / s;
      w = w.map((c, k) => c - p * e[j][k]);
    }
    const n = produto(g, w, w);
    if (!(n > 0)) throw new RangeError('Base local degenerada neste ponto.');
    e.push(w.map((c) => c / Math.sqrt(n)));
  }
  return e;
}

/**
 * Estado inicial a partir da velocidade medida por um observador estático no ponto x = [t, x, y, z].
 * v = [vx, vy, vz] em unidades de c. tipo 'temporal' exige |v| < 1; tipo 'nula' usa só a direção de v
 * (energia medida pelo observador = 1).
 */
export function estadoInicialEstatico(metrica, x, v, tipo = 'temporal') {
  const e = baseObservadorEstatico(metrica, x);
  const mod = Math.hypot(...v);
  let u;
  if (tipo === 'temporal') {
    if (!(mod < 1)) throw new RangeError('Uma partícula com massa precisa ter velocidade menor que a da luz.');
    const gama = 1 / Math.sqrt(1 - mod * mod);
    u = [0, 1, 2, 3].map((k) => gama * (e[0][k] + v[0] * e[1][k] + v[1] * e[2][k] + v[2] * e[3][k]));
  } else if (tipo === 'nula') {
    if (!(mod > 0)) throw new RangeError('O fóton precisa de uma direção de lançamento.');
    u = [0, 1, 2, 3].map((k) => e[0][k] + (v[0] * e[1][k] + v[1] * e[2][k] + v[2] * e[3][k]) / mod);
  } else throw new RangeError('tipo deve ser "temporal" ou "nula".');
  return { x: x.slice(), u, tipo };
}

/** dr/dλ no estado y = [x⁴, u⁴]. */
export function velocidadeRadial(metrica, y) {
  if (metrica.esferica) return y[5];
  const { r, grad } = gradRaioKS(metrica.a, y[1], y[2], y[3]);
  return r > 0 ? grad[0] * y[5] + grad[1] * y[6] + grad[2] * y[7] : 0;
}

/** Quantidades conservadas: E = −u_t, L_z, constante de Carter Q e a normalização N = g_μν u^μ u^ν. */
export function constantes(metrica, x, u) {
  const g = metricaEm(metrica, x);
  const p = [0, 1, 2, 3].map((i) => g[i][0] * u[0] + g[i][1] * u[1] + g[i][2] * u[2] + g[i][3] * u[3]);
  const N = produto(g, u, u), E = -p[0], a = metrica.a ?? 0;
  if (metrica.esferica) {
    const [, r, th] = x, c = Math.cos(th), s = Math.sin(th);
    const Lz = p[3], pth = p[2];
    return { E, Lz, Q: pth * pth + c * c * (a * a * (-N - E * E) + Lz * Lz / (s * s)), N };
  }
  const [, X, Y, Z] = x, r = metrica.raio(x);
  const Lz = X * p[2] - Y * p[1];
  const c = Z / r, s = Math.sqrt(Math.max(0, 1 - c * c));
  const ph = Math.atan2(Y, X) - Math.atan2(a, r);
  const dth = [(r * Math.cos(ph) - a * Math.sin(ph)) * c, (r * Math.sin(ph) + a * Math.cos(ph)) * c, -r * s];
  const pth = p[1] * dth[0] + p[2] * dth[1] + p[3] * dth[2];
  return { E, Lz, Q: pth * pth + c * c * (a * a * (-N - E * E) + (s > 0 ? Lz * Lz / (s * s) : 0)), N };
}

/** Tempo de Boyer–Lindquist (relógios muito distantes) a partir do tempo de Kerr–Schild: t = t̃ − ∫ 2r/Δ dr. */
export function tempoBL(a, tKS, r) {
  const d = Math.sqrt(1 - a * a), rp = 1 + d, rm = 1 - d;
  const I = (2 / (rp - rm)) * (rp * Math.log(Math.abs(r - rp)) - (rm > 0 ? rm * Math.log(Math.abs(r - rm)) : 0));
  return tKS - I;
}

/** Coordenadas de Boyer–Lindquist (t, r, θ, φ) de um ponto x = [t̃, x, y, z] de Kerr–Schild (fora do horizonte).
    φ = φ̃ − ∫ a/Δ dr, com φ̃ = arg(x + iy) − arg(r + ia). Constantes de integração escolhidas como zero. */
export function coordenadasBL(a, x) {
  const [tt, X, Y, Z] = x, r = metricaKSraio(a, X, Y, Z);
  const d = Math.sqrt(1 - a * a), rp = 1 + d, rm = 1 - d;
  const fiKS = Math.atan2(Y, X) - Math.atan2(a, r);
  const fi = a === 0 ? fiKS : fiKS - (a / (rp - rm)) * Math.log(Math.abs((r - rp) / (r - rm)));
  return { t: tempoBL(a, tt, r), r, theta: Math.acos(Math.max(-1, Math.min(1, Z / r))), fi };
}
const metricaKSraio = (a, X, Y, Z) => gradRaioKS(a, X, Y, Z).r;

/* Encontra, por bisseção no tamanho do passo, o ponto entre yAnt e o passo h em que g(y) muda de sinal. */
function refinar(f, yAnt, h, g) {
  let lo = 0, hi = h, gLo = g(yAnt);
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi), ym = passoDP5(f, yAnt, mid).y;
    if (Math.sign(g(ym)) === Math.sign(gLo)) lo = mid; else hi = mid;
  }
  return { dl: hi, y: passoDP5(f, yAnt, hi).y };
}

/**
 * Integra a geodésica. opcoes:
 *   lambdaMax (padrão 1e6), rMax (escape; padrão 1e4), rAlvo (para em r = rAlvo exatamente),
 *   rSuperficie (raio de um corpo com superfície: para com fim 'colidiu'),
 *   tol (1e-11), maxPassos (2e5), guardar (true: guarda os pontos), eventos: ['periastro', 'apoastro'].
 * Devolve { fim: 'capturada' | 'escapou' | 'alvo' | 'limite' | 'passoMinimo' | 'singularidade' | 'colidiu', lambda, estado, pontos, eventos }.
 */
export function integrarGeodesica(metrica, estado, opcoes = {}) {
  const { lambdaMax = 1e6, rMax = 1e4, rAlvo = null, tol = 1e-11, maxPassos = 2e5, guardar = true, eventos: quais = [], hMax = Infinity, rSuperficie = null } = opcoes;
  const f = (y) => [y[4], y[5], y[6], y[7], ...aceleracaoGeodesica(metrica, [y[0], y[1], y[2], y[3]], [y[4], y[5], y[6], y[7]])];
  // Kerr–Schild é regular no horizonte: se o alvo estiver lá dentro, a integração atravessa o horizonte
  // (só para mostrar o tempo próprio finito da queda); para perto da singularidade.
  const atravessa = metrica.regularNoHorizonte && rAlvo != null && rAlvo < metrica.horizonte;
  const rCaptura = atravessa ? 0.02 : metrica.horizonte * (metrica.regularNoHorizonte ? 1 : 1.001);
  // corpo com superfície (estrela, planeta): a geodésica externa só vale até ela
  const colide = rSuperficie != null && rSuperficie > rCaptura;
  const raio = (y) => metrica.raio(y);
  const vr = (y) => velocidadeRadial(metrica, y);
  const pontos = [], eventos = [];
  const registrar = (l, y) => { if (guardar) pontos.push({ lambda: l, x: [y[0], y[1], y[2], y[3]], u: [y[4], y[5], y[6], y[7]], r: raio(y) }); };
  const y0 = [...estado.x, ...estado.u];
  registrar(0, y0);
  let alvo = null;
  const r0 = raio(y0);
  const res = integrarAdaptativo(f, y0, {
    ate: lambdaMax, tol, maxPassos, hMax, h0: 1e-3 * Math.max(1, r0),
    aoPasso(l, y, h, yAnt) {
      for (const tipo of quais) {
        const subiu = vr(yAnt) < 0 && vr(y) >= 0, desceu = vr(yAnt) > 0 && vr(y) <= 0;
        if ((tipo === 'periastro' && subiu) || (tipo === 'apoastro' && desceu)) {
          const { dl, y: ye } = refinar(f, yAnt, h, vr);
          eventos.push({ tipo, lambda: l - h + dl, x: [ye[0], ye[1], ye[2], ye[3]], r: raio(ye), fi: Math.atan2(ye[2], ye[1]) });
        }
      }
      if (rAlvo != null && (raio(yAnt) - rAlvo) * (raio(y) - rAlvo) <= 0 && raio(yAnt) !== rAlvo) {
        const { dl, y: ye } = refinar(f, yAnt, h, (z) => raio(z) - rAlvo);
        alvo = { lambda: l - h + dl, y: ye };
      }
      registrar(l, y);
    },
    parar(l, y) {
      if (alvo) return 'alvo';
      const r = raio(y);
      if (!Number.isFinite(r)) return 'passoMinimo';
      if (colide && r < rSuperficie) return 'colidiu';
      if (r < rCaptura) return atravessa ? 'singularidade' : 'capturada';
      if (r > rMax && vr(y) > 0) return 'escapou';
      return null;
    }
  });
  let fim = res.motivo.startsWith('parada:') ? res.motivo.slice(7) : res.motivo === 'maxPassos' || res.motivo === 'fim' ? 'limite' : res.motivo;
  let lambda = res.t, y = res.y;
  if (alvo) { lambda = alvo.lambda; y = alvo.y; if (guardar) pontos[pontos.length - 1] = { lambda, x: [y[0], y[1], y[2], y[3]], u: [y[4], y[5], y[6], y[7]], r: raio(y) }; }
  return { fim, lambda, estado: { x: [y[0], y[1], y[2], y[3]], u: [y[4], y[5], y[6], y[7]], tipo: estado.tipo }, pontos, eventos };
}
