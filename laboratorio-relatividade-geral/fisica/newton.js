/* Diário dos BNs — partícula de teste newtoniana em volta de uma massa pontual fixa (para comparar com as geodésicas).

   Mesmas unidades das geodésicas: G = M = 1 (e c = 1 quando se fala em "velocidade da luz"), distâncias em M.
   Equação: d²x/dt² = −x/r³ (lei da gravitação de Newton). Hipóteses: a massa central não se move; a partícula
   não tem massa própria; o tempo é absoluto. Integração: Dormand–Prince 5(4) com passo adaptativo (integradores.js);
   energia e momento angular NÃO são impostos e servem para medir o erro.
   Queda radial a partir do repouso em r0 (solução fechada, cicloide): r = (r0/2)(1 + cos η), t = √(r0³/8)·(η + sen η). */

import { integrarAdaptativo, passoDP5 } from './integradores.js';

const raio = (y) => Math.hypot(y[0], y[1], y[2]);

export const energiaNewton = (x, v) => (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) / 2 - 1 / Math.hypot(...x);
export const momentoAngularNewton = (x, v) => [x[1] * v[2] - x[2] * v[1], x[2] * v[0] - x[0] * v[2], x[0] * v[1] - x[1] * v[0]];

/* instante (dentro do passo h) em que g muda de sinal, por bisseção */
function refinar(f, yAnt, h, g) {
  let lo = 0, hi = h;
  const gLo = g(yAnt);
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi);
    if (Math.sign(g(passoDP5(f, yAnt, mid).y)) === Math.sign(gLo)) lo = mid; else hi = mid;
  }
  return { dt: hi, y: passoDP5(f, yAnt, hi).y };
}

/**
 * Trajetória newtoniana. x0 e v0 em unidades geométricas (v em unidades de c).
 * opções: tMax, rMin (para com 'colidiu' — superfície ou centro), rMax (para com 'escapou'), tol, maxPassos,
 * eventos: ['periastro', 'apoastro'].
 * Devolve { fim, t, pontos: [{ t, x, v, r }], eventos: [{ tipo, t, x, r, fi }] }.
 */
export function trajetoriaNewtoniana({ x0, v0, tMax = 1e6, rMin = 0, rMax = 1e4, tol = 1e-11, maxPassos = 2e5, eventos: quais = [] }) {
  if (!(Array.isArray(x0) && x0.length === 3 && Array.isArray(v0) && v0.length === 3)) throw new RangeError('Posição e velocidade iniciais precisam ter 3 componentes.');
  const r0 = Math.hypot(...x0);
  if (!(r0 > 0)) throw new RangeError('A partícula não pode começar no centro da massa.');
  if (!(r0 > rMin)) throw new RangeError('A partícula começa dentro do corpo.');
  const f = (y) => { const r = raio(y), k = -1 / (r * r * r); return [y[3], y[4], y[5], k * y[0], k * y[1], k * y[2]]; };
  const vr = (y) => (y[0] * y[3] + y[1] * y[4] + y[2] * y[5]) / raio(y);
  const pontos = [], eventos = [];
  const registrar = (t, y) => pontos.push({ t, x: [y[0], y[1], y[2]], v: [y[3], y[4], y[5]], r: raio(y) });
  const y0 = [...x0, ...v0];
  registrar(0, y0);
  let parada = null;
  const res = integrarAdaptativo(f, y0, {
    ate: tMax, tol, maxPassos, h0: 1e-3 * Math.max(1, r0) ** 1.5,
    aoPasso(t, y, h, yAnt) {
      for (const tipo of quais) {
        const subiu = vr(yAnt) < 0 && vr(y) >= 0, desceu = vr(yAnt) > 0 && vr(y) <= 0;
        if ((tipo === 'periastro' && subiu) || (tipo === 'apoastro' && desceu)) {
          const { dt, y: ye } = refinar(f, yAnt, h, vr);
          eventos.push({ tipo, t: t - h + dt, x: [ye[0], ye[1], ye[2]], r: raio(ye), fi: Math.atan2(ye[1], ye[0]) });
        }
      }
      if (rMin > 0 && raio(y) <= rMin) {
        const { dt, y: ye } = refinar(f, yAnt, h, (z) => raio(z) - rMin);
        parada = { t: t - h + dt, y: ye };
        registrar(parada.t, ye);
        return;
      }
      registrar(t, y);
    },
    parar(t, y) {
      if (parada) return 'colidiu';
      const r = raio(y);
      if (!Number.isFinite(r)) return 'passoMinimo';
      if (r > rMax && vr(y) > 0) return 'escapou';
      return null;
    }
  });
  const fim = res.motivo.startsWith('parada:') ? res.motivo.slice(7) : res.motivo === 'maxPassos' || res.motivo === 'fim' ? 'limite' : res.motivo;
  return { fim, t: parada ? parada.t : res.t, pontos, eventos };
}

/** Tempo (em GM/c³) de queda radial a partir do repouso em r0 até r (0 ≤ r ≤ r0), lei de Newton. */
export function tempoQuedaNewton(r0, r) {
  if (!(r0 > 0 && r >= 0 && r <= r0)) throw new RangeError('É preciso 0 ≤ r ≤ r0.');
  const eta = Math.acos(Math.max(-1, Math.min(1, 2 * r / r0 - 1)));
  return Math.sqrt(r0 ** 3 / 8) * (eta + Math.sin(eta));
}
