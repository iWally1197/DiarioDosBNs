/* Modelo de Thomson (1904): esfera de carga positiva uniforme com elétrons incrustados.
   Os elétrons se movem de verdade pelas forças do modelo: atração linear da esfera positiva (para o centro)
   e repulsão entre eles. Partem de posições sorteadas, acomodam-se no equilíbrio e oscilam se perturbados.
   Nenhum elétron sai da esfera (a borda reflete só a velocidade para fora) e dois elétrons nunca se atravessam.
   Não há núcleo nem órbitas. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { SphereSet, BillboardSet, drawMedium, hex, COLORS, apply, rng } from '../gl.js?v=modelos-20261203-1';
import { thomsonForces, thomsonEquilibrium } from '../fisica.js?v=modelos-20261203-1';

const R = 2.0; // raio da esfera positiva na tela
const eR = 0.17; // raio desenhado de cada elétron

export function create(cena, state = {}) {
  const E = cena.E;
  const balls = new SphereSet(E, 40, 'mid');
  const signs = new BillboardSet(E, 200);
  const s = { N: state.N || 6, show: { esfera: true, cargas: true, eletrons: true }, pos: null, vel: null, F: null, eq: null };
  const pluses = [];
  const r0 = rng(99);
  for (let i = 0; i < 70; i++) { // sinais “+” espalhados por igual no volume (cubo rejeitado fora da esfera)
    let x, y, z; do { x = r0() * 2 - 1; y = r0() * 2 - 1; z = r0() * 2 - 1; } while (x * x + y * y + z * z > 0.86);
    pluses.push([x * R, y * R, z * R]);
  }

  function reset(N) {
    s.N = N;
    s.eq = thomsonEquilibrium(N, 1);
    s.pos = new Float64Array(N * 3); s.vel = new Float64Array(N * 3); s.F = new Float64Array(N * 3);
    const rr = rng(N * 17 + 3);
    for (let i = 0; i < N * 3; i++) s.pos[i] = (rr() - 0.5) * 1.1; // começa fora do equilíbrio e se acomoda
    if (N === 2) cena.onEvent({ type: 'step', key: 'n2' });
    if (N >= 8) cena.onEvent({ type: 'step', key: 'n8' });
  }
  reset(s.N);

  /* os elétrons são desenhados com raio eR: dois deles nunca se sobrepõem. Se a repulsão (forte, mas finita no
     passo de tempo) não bastar, eles são afastados ao longo da linha que os une e trocam a componente normal da
     velocidade (choque com perda REST), como esferas rígidas. */
  const RMAX = 1 - eR / R, DMIN = 2 * eR / R, REST = 0.3;
  function separate() {
    for (let i = 0; i < s.N; i++) for (let j = i + 1; j < s.N; j++) {
      const d = [0, 1, 2].map((k) => s.pos[i * 3 + k] - s.pos[j * 3 + k]);
      const L = Math.hypot(...d);
      if (L >= DMIN) continue;
      const n = L > 1e-9 ? d.map((x) => x / L) : [1, 0, 0];
      const push = (DMIN - L) / 2;
      for (let k = 0; k < 3; k++) { s.pos[i * 3 + k] += n[k] * push; s.pos[j * 3 + k] -= n[k] * push; }
      const vrel = [0, 1, 2].reduce((acc, k) => acc + (s.vel[i * 3 + k] - s.vel[j * 3 + k]) * n[k], 0);
      if (vrel < 0) for (let k = 0; k < 3; k++) { const dv = (1 + REST) / 2 * vrel * n[k]; s.vel[i * 3 + k] -= dv; s.vel[j * 3 + k] += dv; }
    }
  }
  function step(dt) {
    // unidades com R = 1: período de pequena oscilação ~ 2–3 s; amortecimento fraco
    const sub = 4, h = dt / sub, damp = 0.55;
    for (let k = 0; k < sub; k++) {
      thomsonForces(s.pos, s.N, 1, s.F);
      for (let i = 0; i < s.N * 3; i++) {
        s.vel[i] += (s.F[i] * 1.6 - damp * s.vel[i]) * h;
        s.pos[i] += s.vel[i] * h;
      }
      separate();
      for (let i = 0; i < s.N; i++) { // não sai da esfera: só a componente radial (para fora) é refletida
        const d = Math.hypot(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]);
        if (d <= RMAX) continue;
        const n = [s.pos[i * 3] / d, s.pos[i * 3 + 1] / d, s.pos[i * 3 + 2] / d];
        for (let j = 0; j < 3; j++) s.pos[i * 3 + j] = n[j] * RMAX;
        const vn = s.vel[i * 3] * n[0] + s.vel[i * 3 + 1] * n[1] + s.vel[i * 3 + 2] * n[2];
        if (vn > 0) for (let j = 0; j < 3; j++) s.vel[i * 3 + j] -= (1 + REST) * vn * n[j];
      }
    }
  }
  const elPos = (i) => [s.pos[i * 3] * R, s.pos[i * 3 + 1] * R, s.pos[i * 3 + 2] * R];

  return {
    animated: true,
    radius: () => R * 1.12,
    view: () => ({ yaw: 0.5, pitch: 0.3 }),
    controls: () => [
      { type: 'range', key: 'N', label: 'Elétrons', value: s.N, min: 1, max: 16, step: 1 },
      { type: 'button', key: 'perturbar', label: 'Perturbar os elétrons' },
      { type: 'button', key: 'equilibrio', label: 'Ir direto ao equilíbrio' }
    ],
    components: () => [['esfera', 'Esfera positiva', s.show.esfera], ['cargas', 'Sinais de carga +', s.show.cargas], ['eletrons', 'Elétrons', s.show.eletrons]],
    set(key, v) {
      if (key === 'N') reset(+v);
      else if (key.startsWith('show:')) s.show[key.slice(5)] = v;
    },
    action(name) {
      if (name === 'perturbar') {
        const rr = rng((performance.now() | 0) + 7);
        for (let i = 0; i < s.N * 3; i++) s.vel[i] += (rr() - 0.5) * 1.6;
        cena.onEvent({ type: 'step', key: 'perturbar' });
      }
      if (name === 'equilibrio') { s.pos.set(s.eq); s.vel.fill(0); }
    },
    update(dt) { if (dt > 0) step(dt); return false; },
    draw(r) {
      const model = r.model;
      balls.clear();
      if (s.show.eletrons) for (let i = 0; i < s.N; i++) balls.add(elPos(i), eR, hex(COLORS.electron), 0.25, cena.selected === `e${i}` ? 1 : 0);
      balls.draw(r, model, { gloss: 0.85 });
      signs.clear();
      if (s.show.eletrons) for (let i = 0; i < s.N; i++) {
        const p = apply(model, elPos(i)), toCam = r.camPos.map((c, j) => c - p[j]), L = Math.hypot(...toCam);
        signs.add(p.map((x, j) => x + toCam[j] / L * eR * 1.05), eR * 0.72, [1, 1, 1, 0.95], 2);
      }
      signs.draw(r, m4.identity(), { additive: false });
      // meio positivo translúcido por cima dos elétrons (eles ficam visíveis por dentro)
      if (s.show.esfera) drawMedium(r, { model, R, color: [0.95, 0.55, 0.42], density: 0.17, rim: 0.5 });
      signs.clear();
      if (s.show.cargas) for (const p of pluses) signs.add(p, 0.06, [1, 0.66, 0.52, 0.32], 1);
      signs.draw(r, model, { additive: true });
    },
    pick(ctx) {
      let best = null;
      if (s.show.eletrons) for (let i = 0; i < s.N; i++) {
        const t = raySphere(ctx.ray, apply(ctx.model, elPos(i)), eR * 1.6);
        if (t >= 0 && (!best || t < best.t)) best = { t, part: 'eletron-thomson', id: `e${i}` };
      }
      if (best) return best;
      const t = raySphere(ctx.ray, [0, 0, 0], R);
      return t >= 0 ? { t, part: 'esfera-positiva' } : null;
    },
    stats: () => {
      let maxDev = 0;
      for (let i = 0; i < s.N; i++) maxDev = Math.max(maxDev, Math.hypot(s.vel[i * 3], s.vel[i * 3 + 1], s.vel[i * 3 + 2]));
      const radii = Array.from({ length: s.N }, (_, i) => Math.hypot(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]));
      let minSep = Infinity;
      for (let i = 0; i < s.N; i++) for (let j = i + 1; j < s.N; j++) minSep = Math.min(minSep, Math.hypot(s.pos[i * 3] - s.pos[j * 3], s.pos[i * 3 + 1] - s.pos[j * 3 + 1], s.pos[i * 3 + 2] - s.pos[j * 3 + 2]) * R);
      return { N: s.N, speedMax: maxDev, radii, minSep, eR, R };
    },
    dispose() { balls.release(); signs.release(); }
  };
}
