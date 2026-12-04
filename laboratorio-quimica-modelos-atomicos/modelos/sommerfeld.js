/* Modelo de Sommerfeld (1916): para o nível n há n órbitas (k = 1…n), todas com semieixo maior a = n²·a₀;
   k = n é a circular de Bohr e as outras são elipses com b = a·k/n e o núcleo num foco. O elétron percorre
   cada elipse pela equação de Kepler (mais rápido perto do núcleo). Mesmo n → mesmo período e, sem a
   relatividade, mesma energia. A precessão relativística aparece exagerada. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { SphereSet, Ribbon, drawOrbit, hex, COLORS, apply, rotY } from '../gl.js?v=modelos-20261203-1';
import { sommerfeldOrbit, keplerPosition } from '../fisica.js?v=modelos-20261203-1';

const KCOL = ['#6cc8ff', '#b08cff', '#4fd6a0', '#ff9a66'];
const SC = 0.34; // a₀ na tela

export function create(cena, state = {}) {
  const E = cena.E;
  const balls = new SphereSet(E, 12, 'mid');
  const rib = new Ribbon(E, 4096);
  const s = { n: state.n || 3, only: 0, bohr: false, prec: false, show: { nucleo: true, orbitas: true, eletrons: true, rotulos: true }, trails: [], tPrec: 0 };
  const orbits = () => Array.from({ length: s.n }, (_, i) => sommerfeldOrbit(s.n, i + 1)).filter((o) => !s.only || o.k === s.only);
  const baseAngle = (k) => Math.PI * (k - 1) / s.n + 0.2;
  const precRate = (k) => 0.35 / (k * k);
  const rotOf = (o) => rotY(baseAngle(o.k) + (s.prec ? precRate(o.k) * s.tPrec : 0));
  const meanMotion = () => 1.6 / Math.pow(s.n, 1.5); // mesmo para todos os k (3ª lei de Kepler)
  function electronPos(o, t) {
    const [x, z] = keplerPosition(o.a * SC, o.e, meanMotion() * t + o.k * 1.3);
    return apply(rotOf(o), [x, 0, z]);
  }
  const resetTrails = () => { s.trails = []; };

  return {
    animated: true,
    radius: () => { const o = sommerfeldOrbit(s.n, s.only || 1); return o.a * SC * (1 + o.e) + 0.4; },
    view: () => ({ yaw: 0.25, pitch: 0.95 }),
    controls: () => [
      { type: 'segmented', key: 'n', label: 'Nível (n)', value: s.n, options: [[1, '1'], [2, '2'], [3, '3'], [4, '4']] },
      { type: 'segmented', key: 'only', label: 'Órbitas', value: s.only, options: [[0, 'Todas'], ...Array.from({ length: s.n }, (_, i) => [i + 1, `k = ${i + 1} (${'spdf'[i]})`])] },
      { type: 'toggle', key: 'bohr', label: 'Mostrar a órbita de Bohr (comparar)', value: s.bohr },
      { type: 'toggle', key: 'prec', label: 'Precessão relativística (exagerada)', value: s.prec }
    ],
    components: () => [['nucleo', 'Núcleo', s.show.nucleo], ['orbitas', 'Órbitas', s.show.orbitas], ['eletrons', 'Elétrons', s.show.eletrons], ['rotulos', 'Rótulos', s.show.rotulos]],
    set(key, v) {
      if (key === 'n') { s.n = +v; s.only = 0; resetTrails(); cena.fit(false); cena.onEvent({ type: 'controls' }); }
      else if (key === 'only') { s.only = +v; resetTrails(); cena.fit(false); }
      else if (key === 'bohr') s.bohr = v;
      else if (key === 'prec') { s.prec = v; resetTrails(); }
      else if (key.startsWith('show:')) s.show[key.slice(5)] = v;
    },
    update(dt) {
      if (dt <= 0) return false;
      if (s.prec) {
        s.tPrec += dt;
        const t = cena.time;
        orbits().forEach((o, i) => { (s.trails[i] ||= []).push(electronPos(o, t)); if (s.trails[i].length > 900) s.trails[i].shift(); });
      }
      return false;
    },
    draw(r) {
      const model = r.model, t = r.time;
      balls.clear();
      if (s.show.nucleo) balls.add([0, 0, 0], 0.17, hex(COLORS.proton), 0.1, cena.selected === 'foco' ? 1 : 0);
      if (s.show.eletrons) for (const o of orbits()) balls.add(electronPos(o, t), 0.15, hex(KCOL[o.k - 1]), 0.35, cena.selected === `k${o.k}` ? 1 : 0);
      balls.draw(r, model, { gloss: 0.85 });
      if (s.show.orbitas) for (const o of orbits()) {
        const hi = cena.selected === `k${o.k}`;
        drawOrbit(r, { a: o.a * SC, b: o.b * SC, rot: rotOf(o), model, tube: 0.018, color: hi ? [1, 0.88, 0.6] : hex(KCOL[o.k - 1]), alpha: hi ? 0.85 : 0.42 });
      }
      if (s.bohr) drawOrbit(r, { a: s.n * s.n * SC, model, tube: 0.012, color: [0.95, 0.95, 0.95], alpha: 0.5, dash: 70 });
      rib.begin();
      if (s.prec) s.trails.forEach((tr, i) => {
        if (tr.length < 2) return;
        const c = hex(KCOL[orbits()[i]?.k - 1 || 0]);
        rib.line(r, tr.map((p) => apply(model, p)), tr.map((_, j) => [...c, 0.05 + 0.4 * j / tr.length]), 0.012);
      });
      rib.draw(r);
    },
    labels(r) {
      if (!s.show.rotulos) return [];
      const out = orbits().map((o) => {
        const [x, z] = keplerPosition(o.a * SC, o.e, Math.PI); // afélio
        return { id: `k${o.k}`, text: `k = ${o.k} · subnível ${'spdf'[o.k - 1]}${o.k === s.n ? ' (circular)' : ''}`, pos: apply(m4.multiply(r.model, rotOf(o)), [x, 0, z]), cls: 'is-small' };
      });
      if (s.show.nucleo) out.push({ id: 'foco', text: 'núcleo no foco', pos: apply(r.model, [0, 0.25, 0]), cls: 'is-small', dy: -110 });
      if (s.bohr) out.push({ id: 'bohr', text: `órbita de Bohr (n = ${s.n})`, pos: apply(r.model, [0, 0, -s.n * s.n * SC]), cls: 'is-small is-muted' });
      return out;
    },
    pick(ctx) {
      const m = ctx.model, t = ctx.time;
      let best = null;
      if (raySphere(ctx.ray, [0, 0, 0], 0.22) >= 0) return { part: 'foco', id: 'foco' };
      for (const o of orbits()) {
        const tt = raySphere(ctx.ray, apply(m, electronPos(o, t)), 0.22);
        if (tt >= 0 && (!best || tt < best.t)) best = { t: tt, part: 'elipse', id: `k${o.k}` };
      }
      if (best) return best;
      let ob = null;
      for (const o of orbits()) {
        const M = m4.multiply(m, rotOf(o));
        for (let i = 0; i < 120; i++) {
          const ang = (j) => j / 120 * Math.PI * 2;
          const P = (j) => ctx.toScreen(apply(M, [o.a * SC * Math.cos(ang(j)) - o.a * SC * o.e, 0, o.b * SC * Math.sin(ang(j))]));
          const p = P(i), q = P(i + 1), dx = q.x - p.x, dy = q.y - p.y, L = dx * dx + dy * dy || 1;
          const u = Math.max(0, Math.min(1, ((ctx.x - p.x) * dx + (ctx.y - p.y) * dy) / L));
          const d = Math.hypot(ctx.x - (p.x + dx * u), ctx.y - (p.y + dy * u));
          if (d < ctx.tol && (!ob || d < ob.d)) ob = { d, part: 'elipse', id: `k${o.k}` };
        }
      }
      if (!ob && s.bohr) return null;
      return ob;
    },
    stats: () => ({ n: s.n, orbits: orbits().map((o) => ({ k: o.k, e: o.e })), prec: s.prec }),
    dispose() { balls.release(); rib.release(); }
  };
}
