/* Modelo de Rutherford (1911): núcleo minúsculo, denso e positivo; elétrons ao redor; quase tudo vazio.
   Escala ilustrativa (núcleo ampliado, com o fator informado) ou proporção real (núcleo ~25 000 vezes menor que
   o átomo), com a “viagem até o núcleo” (zoom logarítmico da câmera).
   O experimento da lâmina de ouro saiu daqui (03/12/2026): agora é uma estação do Laboratório de Experimentos
   Atômicos (/laboratorio-quimica-experimentos-atomicos/?experimento=rutherford), com o aparelho completo. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { SphereSet, BillboardSet, drawOrbit, drawMedium, hex, COLORS, apply, rng, rotXY } from '../gl.js?v=modelos-20261203-1';
import { packNucleus } from '../../laboratorio-quimica-tabela-periodica/nucleo.js?v=tabela-20261211-1';

/* raio atômico (pm) e número de massa; raio nuclear r ≈ 1,2 fm · A^(1/3) (próton: 0,84 fm) */
export const ATOMS = {
  1: { name: 'Hidrogênio', atomPm: 53, A: 1, nucFm: 0.84 },
  6: { name: 'Carbono', atomPm: 70, A: 12 },
  8: { name: 'Oxigênio', atomPm: 60, A: 16 },
  79: { name: 'Ouro', atomPm: 144, A: 197 }
};
const nucFm = (a) => a.nucFm ?? 1.2 * Math.cbrt(a.A);
const RA = 3.0;        // raio do átomo na tela

export function create(cena, state = {}) {
  const E = cena.E;
  const nuc = new SphereSet(E, 220, 'lo'), balls = new SphereSet(E, 100, 'mid'), glow = new BillboardSet(E, 64);
  const s = {
    z: state.z || 6, scale: 'ilustrativa',
    show: { nucleo: true, eletrons: true, limite: true, trajetorias: true }
  };
  let pack, orbitsE = [];
  function build() {
    const a = ATOMS[s.z];
    pack = packNucleus(s.z, a.A - s.z, 1);
    const r = rng(s.z * 31 + 5);
    orbitsE = Array.from({ length: Math.min(s.z, 79) }, () => ({
      R: RA * (0.42 + 0.5 * Math.sqrt(r())), rot: rotXY(r() * 6.283, (r() - 0.5) * 2.6), w: 0.35 + r() * 0.5, ph: r() * 6.283
    }));
  }
  build();
  const ratio = () => { const a = ATOMS[s.z]; return a.atomPm * 1000 / nucFm(a); };
  const realNucR = () => RA / ratio();
  const illusNucR = () => 0.16 + 0.05 * Math.cbrt(ATOMS[s.z].A);
  const nucR = () => (s.scale === 'real' ? realNucR() : illusNucR());
  const enlarge = () => illusNucR() / realNucR();
  const ePos = (o, t) => apply(o.rot, [Math.cos(o.ph + o.w * t) * o.R, 0, Math.sin(o.ph + o.w * t) * o.R]);

  const api = {
    animated: true,
    radius: () => RA * 1.1,
    view: () => ({ yaw: 0.5, pitch: 0.3 }),
    minDist: () => nucR() * 2.2,
    controls: () => [
      { type: 'select', key: 'z', label: 'Átomo', value: s.z, options: Object.entries(ATOMS).map(([z, a]) => [+z, a.name]) },
      { type: 'segmented', key: 'scale', label: 'Escala do núcleo', value: s.scale, options: [['ilustrativa', 'Ilustrativa'], ['real', 'Proporção real']] },
      { type: 'button', key: 'viagem', label: 'Viagem até o núcleo' },
      { type: 'button', key: 'voltar', label: 'Voltar à visão geral' }
    ],
    components: () => [['nucleo', 'Núcleo', s.show.nucleo], ['eletrons', 'Elétrons', s.show.eletrons], ['limite', 'Limite do átomo', s.show.limite], ['trajetorias', 'Trajetórias ilustrativas', s.show.trajetorias]],
    set(key, v) {
      if (key === 'z') { s.z = +v; build(); cena.fit(false); }
      else if (key === 'scale') { s.scale = v; if (v === 'real') cena.onEvent({ type: 'step', key: 'real' }); cena.onEvent({ type: 'state' }); }
      else if (key.startsWith('show:')) s.show[key.slice(5)] = v;
    },
    action(name) {
      if (name === 'viagem') { s.scale = 'real'; cena.onEvent({ type: 'step', key: 'real' }); cena.onEvent({ type: 'controls' }); cena.flyTo(realNucR() * 5, 7); cena.onEvent({ type: 'step', key: 'viagem' }); }
      if (name === 'voltar') cena.flyTo(cena.fitDist, 3.5);
    },
    scaleInfo: () => ({ atomPm: ATOMS[s.z].atomPm, nucFm: nucFm(ATOMS[s.z]), ratio: ratio(), enlarge: enlarge(), scale: s.scale, RA, view: 'atomo' }),
    draw(r) {
      const model = r.model, t = r.time;
      const R = nucR(), nr = R / pack.radius;
      if (s.show.nucleo) {
        nuc.clear();
        for (let i = 0; i < pack.count; i++) nuc.add([pack.pos[i * 3] * nr, pack.pos[i * 3 + 1] * nr, pack.pos[i * 3 + 2] * nr], nr, hex(pack.kinds[i] ? COLORS.neutron : COLORS.proton), 0, cena.selected === 'nucleo' ? 1 : 0);
        nuc.draw(r, model, { gloss: 0.6 });
      }
      // perto do núcleo, em proporção real, os elétrons estão longe demais para entrar na vista: não são desenhados
      const deep = s.scale === 'real' && r.dist < RA * 0.08;
      balls.clear();
      if (s.show.eletrons && !deep) orbitsE.forEach((o, i) => balls.add(ePos(o, t), 0.09, hex(COLORS.electron), 0.35, cena.selected === `e${i}` ? 1 : 0));
      balls.draw(r, model, { gloss: 0.85 });
      if (s.show.trajetorias && !deep) orbitsE.forEach((o) => drawOrbit(r, { a: o.R, rot: o.rot, model, tube: 0.006, color: [0.55, 0.7, 0.95], alpha: 0.0, head: o.ph + o.w * t, trail: 0.22 }));
      glow.clear();
      // em proporção real o núcleo some: um anel marca onde ele está (quando a câmera está longe)
      if (s.scale === 'real' && r.dist > realNucR() * 60) glow.add(apply(model, [0, 0, 0]), r.dist * 0.035, [1, 0.8, 0.45, 0.85], 3);
      glow.draw(r, m4.identity(), { depthTest: false });
      if (s.show.limite && !deep) drawMedium(r, { model, R: RA, color: [0.45, 0.6, 0.9], density: 0.03, rim: 0.5 });
    },
    labels(r) {
      const out = [];
      if (s.scale === 'real' && r.dist > realNucR() * 60) out.push({ id: 'aqui', text: 'o núcleo está aqui — pequeno demais para aparecer', pos: apply(r.model, [0, 0, 0]), cls: 'is-small is-accent', dx: 12, dy: -160 });
      if (s.scale === 'ilustrativa') out.push({ id: 'amp', text: `núcleo ampliado ≈ ${Math.round(enlarge()).toLocaleString('pt-BR')} vezes`, pos: apply(r.model, [0, illusNucR() + 0.1, 0]), cls: 'is-small is-accent', dy: -130 });
      if (s.scale === 'real' && r.dist < RA * 0.08) out.push({ id: 'longe', text: `os elétrons estão a ≈ ${Math.round(ATOMS[s.z].atomPm * 1000 * 0.7).toLocaleString('pt-BR')} fm daqui, fora da vista`, pos: apply(r.model, [0, -realNucR() * 1.9, 0]), cls: 'is-small is-accent', dx: -50, dy: 0 });
      if (s.show.limite && r.dist > RA * 1.6) out.push({ id: 'lim', text: `limite do átomo (≈ ${ATOMS[s.z].atomPm} pm)`, pos: apply(r.model, [0, RA, 0]), cls: 'is-small is-muted', dy: -140 });
      return out;
    },
    pick(ctx) {
      const m = ctx.model;
      let best = null;
      if (s.show.eletrons) orbitsE.forEach((o, i) => { const t = raySphere(ctx.ray, apply(m, ePos(o, ctx.time)), 0.16); if (t >= 0 && (!best || t < best.t)) best = { t, part: 'eletron-rutherford', id: `e${i}` }; });
      if (best) return best;
      const nr = Math.max(nucR(), ctx.dist * 0.012);
      if (raySphere(ctx.ray, [0, 0, 0], nr) >= 0) return { part: 'nucleo', id: 'nucleo' };
      if (raySphere(ctx.ray, [0, 0, 0], RA) >= 0) return { part: 'vazio' };
      return null;
    },
    stats: () => ({ view: 'atomo', z: s.z, scale: s.scale, nucR: nucR(), electrons: orbitsE.length }),
    dispose() { nuc.release(); balls.release(); glow.release(); }
  };
  return api;
}
