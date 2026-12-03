/* Modelo de Dalton (1808): esfera maciça, indivisível, sem estrutura interna.
   Extras: corte (mostra que o interior é uniforme) e combinação de átomos (lei das proporções múltiplas: CO e CO₂). */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { SphereSet, hex, COLORS, rotY, apply } from '../gl.js?v=modelos-20261202-1';

export function create(cena, state = {}) {
  const E = cena.E;
  const balls = new SphereSet(E, 8, 'hi');
  const s = { view: state.view || 'atomo', cut: false, show: { esfera: true }, angle: 0 };
  const C = hex(COLORS.dalton), CC = hex(COLORS.carbon), CO = hex(COLORS.oxygen);
  let objs = [];

  function layout() {
    objs = [];
    if (s.view === 'atomo') objs.push({ part: 'esfera', p: [0, 0, 0], r: 1.6, c: C });
    else {
      // CO à esquerda, CO₂ à direita (tamanhos ilustrativos)
      objs.push({ part: 'combinacao', p: [-2.6, 0, 0], r: 0.62, c: CC, label: 'C' }, { part: 'combinacao', p: [-1.42, 0, 0], r: 0.56, c: CO, label: 'O' });
      objs.push({ part: 'combinacao', p: [2.35, 0, 0], r: 0.62, c: CC, label: 'C' }, { part: 'combinacao', p: [1.17, 0, 0], r: 0.56, c: CO, label: 'O' }, { part: 'combinacao', p: [3.53, 0, 0], r: 0.56, c: CO, label: 'O' });
    }
  }
  layout();

  // na combinação, as moléculas ficam paradas e legíveis (a câmera continua livre para girar)
  const modelOf = (r) => (s.view === 'atomo' ? m4.multiply(r.model, rotY(s.angle)) : m4.identity());
  return {
    animated: true,
    radius: () => (s.view === 'atomo' ? 2.0 : 4.6),
    view: () => (s.view === 'atomo' ? { yaw: 0.4, pitch: 0.25 } : { yaw: 0.12, pitch: 0.2 }),
    controls: () => [
      { type: 'segmented', key: 'view', label: 'Mostrar', value: s.view, options: [['atomo', 'Um átomo'], ['combinacao', 'Combinação (CO e CO₂)']] },
      { type: 'toggle', key: 'cut', label: 'Cortar o átomo ao meio', value: s.cut, hidden: s.view !== 'atomo' }
    ],
    components: () => [],
    set(key, v) {
      if (key === 'view') { s.view = v; layout(); cena.fit(true); }
      if (key === 'cut') { s.cut = v; if (v) cena.onEvent({ type: 'step', key: 'corte' }); }
    },
    update(dt) { if (s.view === 'atomo') s.angle += dt * 0.35; return false; },
    draw(r) {
      balls.clear();
      for (const o of objs) balls.add(o.p, o.r, o.c, 0, cena.selected === o.part ? 1 : 0);
      const model = modelOf(r);
      // o corte fica sempre voltado para o observador, em diagonal: aparecem a casca e o interior maciço
      let clip = null;
      if (s.view === 'atomo' && s.cut) {
        const inv = m4.invert(model), loc = (v) => [inv[0] * v[0] + inv[4] * v[1] + inv[8] * v[2], inv[1] * v[0] + inv[5] * v[1] + inv[9] * v[2], inv[2] * v[0] + inv[6] * v[1] + inv[10] * v[2]];
        const c = r.camPos, L = Math.hypot(...c) || 1, toCam = loc(c.map((x) => x / L)), right = loc(cena.right);
        const n = toCam.map((x, i) => x * 0.55 + right[i] * 0.85), nl = Math.hypot(...n);
        clip = n.map((x) => x / nl);
      }
      balls.draw(r, model, { gloss: 0.55, clip, cap: [0.5, 0.4, 0.3], grain: 0.22 });
    },
    labels(r) {
      if (s.view !== 'combinacao') return [];
      const m = modelOf(r);
      const out = objs.map((o, i) => ({ id: `el${i}`, text: o.label, pos: apply(m, [o.p[0], o.p[1] + o.r + 0.25, o.p[2]]), cls: 'is-small' }));
      out.push({ id: 'co', text: 'monóxido de carbono · C : O = 1 : 1', pos: apply(m, [-2.0, -1.15, 0]) });
      out.push({ id: 'co2', text: 'dióxido de carbono · C : O = 1 : 2', pos: apply(m, [2.35, -1.15, 0]) });
      return out;
    },
    pick(ctx) {
      const m = modelOf(ctx);
      let best = null;
      for (const o of objs) {
        const t = raySphere(ctx.ray, apply(m, o.p), o.r);
        if (t >= 0 && (!best || t < best.t)) best = { t, part: s.view === 'atomo' && s.cut ? 'corte' : o.part };
      }
      return best;
    },
    stats: () => ({ view: s.view, cut: s.cut, objects: objs.length }),
    dispose() { balls.release(); }
  };
}
