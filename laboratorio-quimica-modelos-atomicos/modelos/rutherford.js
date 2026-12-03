/* Modelo de Rutherford (1911): núcleo minúsculo, denso e positivo; elétrons ao redor; quase tudo vazio.
   • Átomo: escala ilustrativa (núcleo ampliado, com o fator informado) ou proporção real (núcleo ~25 000 vezes
     menor que o átomo), com a “viagem até o núcleo” (zoom logarítmico da câmera).
   • Lâmina de ouro: partículas alfa contra uma camada de átomos de Thomson ou de Rutherford. As trajetórias
     desenhadas são integradas numericamente; a contagem usa as fórmulas exatas de desvio para muitas partículas.
     Distâncias e chance de grandes desvios estão exageradas (e avisadas) para que possam ser vistas. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { SphereSet, BillboardSet, Ribbon, drawOrbit, drawMedium, hex, COLORS, apply, rng, rotXY } from '../gl.js?v=modelos-20261202-1';
import { deflectionRutherford, deflectionThomson } from '../fisica.js?v=modelos-20261202-1';
import { packNucleus } from '../../laboratorio-quimica-tabela-periodica/nucleo.js?v=tabela-20261202-2';

/* raio atômico (pm) e número de massa; raio nuclear r ≈ 1,2 fm · A^(1/3) (próton: 0,84 fm) */
export const ATOMS = {
  1: { name: 'Hidrogênio', atomPm: 53, A: 1, nucFm: 0.84 },
  6: { name: 'Carbono', atomPm: 70, A: 12 },
  8: { name: 'Oxigênio', atomPm: 60, A: 16 },
  79: { name: 'Ouro', atomPm: 144, A: 197 }
};
const nucFm = (a) => a.nucFm ?? 1.2 * Math.cbrt(a.A);
const RA = 3.0;        // raio do átomo na tela
const D_FOIL = 0.05;   // distância de máxima aproximação na lâmina (em raios atômicos) — muito exagerada

export function create(cena, state = {}) {
  const E = cena.E;
  const nuc = new SphereSet(E, 220, 'lo'), balls = new SphereSet(E, 100, 'mid'), glow = new BillboardSet(E, 64), rib = new Ribbon(E, 12000);
  const s = {
    view: state.view || 'atomo', z: state.z || 6, scale: 'ilustrativa', foilAtoms: 'rutherford', aim: false,
    show: { nucleo: true, eletrons: true, limite: true, trajetorias: true },
    alphas: [], spawn: 0, stats: { total: 0, small: 0, mid: 0, back: 0 }, mcAcc: 0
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

  /* ---------- lâmina ---------- */
  const GRID = 5, CELL = 2.05; // átomos de raio 1 numa camada 5 × 5 (em x = 0)
  const centers = [];
  for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) centers.push([0, (i - (GRID - 1) / 2) * CELL, (j - (GRID - 1) / 2) * CELL]);
  const nearest = (p) => { let best = centers[0], bd = Infinity; for (const c of centers) { const d = (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2 + p[0] ** 2; if (d < bd) { bd = d; best = c; } } return best; };
  const V = 1.25, K = D_FOIL * V * V / 2; // m = 1: d = 2K/(m v²)
  const rr = rng(4242);
  function spawn() {
    let y, z;
    if (s.aim) { const c = centers[Math.floor(rr() * centers.length)]; const a = rr() * 6.283, b = Math.sqrt(rr()) * 0.35; y = c[1] + Math.cos(a) * b; z = c[2] + Math.sin(a) * b; }
    else { y = (rr() - 0.5) * GRID * CELL; z = (rr() - 0.5) * GRID * CELL; }
    s.alphas.push({ p: [-7, y, z], v: [V, 0, 0], trail: [[-7, y, z]], life: 0, angle: 0 });
  }
  function stepAlpha(a, dt) {
    const sub = 24, h = dt / sub;
    for (let k = 0; k < sub; k++) {
      const c = nearest(a.p);
      const d = [a.p[0] - c[0], a.p[1] - c[1], a.p[2] - c[2]], r = Math.hypot(...d);
      // dentro do átomo (raio 1): Rutherford → força K/r² do núcleo; Thomson → K·r/R³ da esfera uniforme. Fora: átomo neutro.
      let acc = [0, 0, 0];
      if (r < 1) acc = s.foilAtoms === 'rutherford' ? d.map((x) => x * K / Math.max(r * r * r, 1e-6)) : d.map((x) => x * K);
      for (let i = 0; i < 3; i++) { a.v[i] += acc[i] * h; a.p[i] += a.v[i] * h; }
    }
    a.life += dt;
    if (a.trail.length > 140) a.trail.shift();
    a.trail.push(a.p.slice());
    const sp = Math.hypot(...a.v);
    a.angle = Math.acos(Math.max(-1, Math.min(1, a.v[0] / sp)));
  }
  function monteCarlo(n) {
    // parâmetro de impacto uniforme na célula de um átomo (quadrado 2,05 × 2,05; o átomo tem raio 1)
    for (let i = 0; i < n; i++) {
      const y = (rr() - 0.5) * CELL, z = (rr() - 0.5) * CELL, b = Math.hypot(y, z);
      const th = b >= 1 ? 0 : s.foilAtoms === 'rutherford' ? deflectionRutherford(b, D_FOIL) : deflectionThomson(b, D_FOIL, 1);
      const deg = th * 180 / Math.PI;
      s.stats.total++;
      if (deg < 10) s.stats.small++; else if (deg < 90) s.stats.mid++; else s.stats.back++;
    }
    if (s.stats.back > 0 && s.foilAtoms === 'rutherford') cena.onEvent({ type: 'step', key: 'lamina-rutherford' });
    if (s.foilAtoms === 'thomson' && s.stats.total > 3000) cena.onEvent({ type: 'step', key: 'lamina-thomson' });
  }
  function resetFoil() { s.alphas = []; s.stats = { total: 0, small: 0, mid: 0, back: 0 }; }

  const api = {
    animated: true,
    radius: () => (s.view === 'atomo' ? RA * 1.1 : 7.2),
    view: () => (s.view === 'atomo' ? { yaw: 0.5, pitch: 0.3 } : { yaw: 0.5, pitch: 0.32 }),
    minDist: () => (s.view === 'atomo' ? nucR() * 2.2 : 0.8),
    controls: () => s.view === 'atomo' ? [
      { type: 'segmented', key: 'view', label: 'Ver', value: s.view, options: [['atomo', 'O átomo'], ['lamina', 'Lâmina de ouro']] },
      { type: 'select', key: 'z', label: 'Átomo', value: s.z, options: Object.entries(ATOMS).map(([z, a]) => [+z, a.name]) },
      { type: 'segmented', key: 'scale', label: 'Escala do núcleo', value: s.scale, options: [['ilustrativa', 'Ilustrativa'], ['real', 'Proporção real']] },
      { type: 'button', key: 'viagem', label: 'Viagem até o núcleo' },
      { type: 'button', key: 'voltar', label: 'Voltar à visão geral' }
    ] : [
      { type: 'segmented', key: 'view', label: 'Ver', value: s.view, options: [['atomo', 'O átomo'], ['lamina', 'Lâmina de ouro']] },
      { type: 'segmented', key: 'foilAtoms', label: 'Átomos da lâmina', value: s.foilAtoms, options: [['thomson', 'Modelo de Thomson'], ['rutherford', 'Modelo de Rutherford']] },
      { type: 'toggle', key: 'aim', label: 'Mirar o feixe perto dos núcleos (só para visualizar)', value: s.aim },
      { type: 'button', key: 'zerar', label: 'Zerar a contagem' }
    ],
    components: () => s.view === 'atomo'
      ? [['nucleo', 'Núcleo', s.show.nucleo], ['eletrons', 'Elétrons', s.show.eletrons], ['limite', 'Limite do átomo', s.show.limite], ['trajetorias', 'Trajetórias ilustrativas', s.show.trajetorias]]
      : [['nucleo', 'Núcleos', s.show.nucleo], ['limite', 'Átomos', s.show.limite], ['trajetorias', 'Rastros das partículas', s.show.trajetorias]],
    set(key, v) {
      if (key === 'view') { s.view = v; resetFoil(); cena.fit(true); cena.onEvent({ type: 'controls' }); }
      else if (key === 'z') { s.z = +v; build(); cena.fit(false); }
      else if (key === 'scale') { s.scale = v; if (v === 'real') cena.onEvent({ type: 'step', key: 'real' }); cena.onEvent({ type: 'state' }); }
      else if (key === 'foilAtoms') { s.foilAtoms = v; resetFoil(); }
      else if (key === 'aim') s.aim = v;
      else if (key.startsWith('show:')) s.show[key.slice(5)] = v;
    },
    action(name) {
      if (name === 'viagem') { s.scale = 'real'; cena.onEvent({ type: 'step', key: 'real' }); cena.onEvent({ type: 'controls' }); cena.flyTo(realNucR() * 5, 7); cena.onEvent({ type: 'step', key: 'viagem' }); }
      if (name === 'voltar') cena.flyTo(cena.fitDist, 3.5);
      if (name === 'zerar') resetFoil();
    },
    scaleInfo: () => ({ atomPm: ATOMS[s.z].atomPm, nucFm: nucFm(ATOMS[s.z]), ratio: ratio(), enlarge: enlarge(), scale: s.scale, RA, view: s.view, stats: { ...s.stats }, foilAtoms: s.foilAtoms }),
    update(dt) {
      if (s.view !== 'lamina' || dt <= 0) return false;
      s.spawn += dt * (s.aim ? 3 : 7);
      while (s.spawn > 1) { s.spawn -= 1; spawn(); }
      for (const a of s.alphas) stepAlpha(a, dt);
      s.alphas = s.alphas.filter((a) => Math.abs(a.p[0]) < 9 && Math.abs(a.p[1]) < 9 && Math.abs(a.p[2]) < 9 && a.life < 20);
      s.mcAcc += dt * 3000;
      const n = Math.floor(s.mcAcc); s.mcAcc -= n; monteCarlo(n);
      cena.onEvent({ type: 'stats' });
      return true;
    },
    draw(r) {
      const model = r.model, t = r.time;
      if (s.view === 'atomo') {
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
      } else {
        // lâmina: átomos, núcleos e partículas alfa
        nuc.clear();
        if (s.show.nucleo && s.foilAtoms === 'rutherford') for (const c of centers) nuc.add(c, 0.06, hex(COLORS.gold), 0.3, cena.selected === 'nucleo' ? 1 : 0);
        for (const a of s.alphas) nuc.add(a.p, 0.07, hex(COLORS.alpha), 0.6, 0);
        nuc.draw(r, model, { gloss: 0.7 });
        rib.begin();
        if (s.show.trajetorias) for (const a of s.alphas) {
          const deg = a.angle * 180 / Math.PI;
          const c = deg > 90 ? [1, 0.35, 0.3] : deg > 10 ? [1, 0.65, 0.3] : [1, 0.86, 0.45];
          rib.line(r, a.trail.map((p) => apply(model, p)), a.trail.map((_, j) => [...c, 0.75 * j / a.trail.length]), 0.02);
        }
        rib.draw(r);
        if (s.show.limite) for (const c of centers) drawMedium(r, { model: m4.multiply(model, m4.compose(c, 0, 0, 1)), R: 1, color: s.foilAtoms === 'thomson' ? [0.95, 0.55, 0.42] : [0.45, 0.6, 0.9], density: s.foilAtoms === 'thomson' ? 0.22 : 0.03, rim: 0.35 });
      }
    },
    labels(r) {
      const out = [];
      if (s.view === 'atomo') {
        if (s.scale === 'real' && r.dist > realNucR() * 60) out.push({ id: 'aqui', text: 'o núcleo está aqui — pequeno demais para aparecer', pos: apply(r.model, [0, 0, 0]), cls: 'is-small is-accent', dx: 12, dy: -160 });
        if (s.scale === 'ilustrativa') out.push({ id: 'amp', text: `núcleo ampliado ≈ ${Math.round(enlarge()).toLocaleString('pt-BR')} vezes`, pos: apply(r.model, [0, illusNucR() + 0.1, 0]), cls: 'is-small is-accent', dy: -130 });
        if (s.scale === 'real' && r.dist < RA * 0.08) out.push({ id: 'longe', text: `os elétrons estão a ≈ ${Math.round(ATOMS[s.z].atomPm * 1000 * 0.7).toLocaleString('pt-BR')} fm daqui, fora da vista`, pos: apply(r.model, [0, -realNucR() * 1.9, 0]), cls: 'is-small is-accent', dx: -50, dy: 0 });
        if (s.show.limite && r.dist > RA * 1.6) out.push({ id: 'lim', text: `limite do átomo (≈ ${ATOMS[s.z].atomPm} pm)`, pos: apply(r.model, [0, RA, 0]), cls: 'is-small is-muted', dy: -140 });
      } else {
        out.push({ id: 'feixe', text: 'feixe de partículas alfa →', pos: apply(r.model, [-6.2, 3.6, 0]), cls: 'is-small' });
        out.push({ id: 'lam', text: `lâmina: átomos de ${s.foilAtoms === 'thomson' ? 'Thomson' : 'Rutherford'}`, pos: apply(r.model, [0, 5.6, 0]), cls: 'is-small is-accent' });
      }
      return out;
    },
    pick(ctx) {
      const m = ctx.model;
      if (s.view === 'atomo') {
        let best = null;
        if (s.show.eletrons) orbitsE.forEach((o, i) => { const t = raySphere(ctx.ray, apply(m, ePos(o, ctx.time)), 0.16); if (t >= 0 && (!best || t < best.t)) best = { t, part: 'eletron-rutherford', id: `e${i}` }; });
        if (best) return best;
        const nr = Math.max(nucR(), ctx.dist * 0.012);
        if (raySphere(ctx.ray, [0, 0, 0], nr) >= 0) return { part: 'nucleo', id: 'nucleo' };
        if (raySphere(ctx.ray, [0, 0, 0], RA) >= 0) return { part: 'vazio' };
        return null;
      }
      for (const a of s.alphas) if (raySphere(ctx.ray, apply(m, a.p), 0.18) >= 0) return { part: 'alfa' };
      for (const c of centers) if (raySphere(ctx.ray, apply(m, c), 0.15) >= 0) return { part: s.foilAtoms === 'rutherford' ? 'nucleo' : 'esfera-positiva', id: 'nucleo' };
      for (const c of centers) if (raySphere(ctx.ray, apply(m, c), 1) >= 0) return { part: s.foilAtoms === 'rutherford' ? 'vazio' : 'esfera-positiva' };
      return null;
    },
    stats: () => ({ view: s.view, z: s.z, scale: s.scale, alphas: s.alphas.length, foil: { ...s.stats }, nucR: nucR(), electrons: orbitsE.length }),
    dispose() { nuc.release(); balls.release(); glow.release(); rib.release(); }
  };
  return api;
}
