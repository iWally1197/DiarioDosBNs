/* Modelo de Bohr (1913): núcleo, órbitas circulares permitidas (rₙ = n²·a₀ no hidrogênio) e transições.
   No hidrogênio, o elétron pode ser selecionado e levado a outro nível: a absorção chega como um fóton que
   some no elétron; na emissão, o fóton sai. O salto é instantâneo — nada de espiral entre órbitas. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { SphereSet, BillboardSet, Ribbon, drawOrbit, hex, COLORS, apply, rng } from '../gl.js?v=modelos-20261203-1';
import { transitionH, energyH, bohrShells } from '../fisica.js?v=modelos-20261203-1';
import { packNucleus } from '../../laboratorio-quimica-tabela-periodica/nucleo.js?v=tabela-20261211-1';
import { byZ } from '../../laboratorio-quimica-tabela-periodica/elementos.js?v=tabela-20261211-1';

const SHELL = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];
const fmt = (x, d = 2) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

export function create(cena, state = {}) {
  const E = cena.E;
  const balls = new SphereSet(E, 120, 'mid');
  const nuc = new SphereSet(E, 100, 'mid');
  const glow = new BillboardSet(E, 64);
  const rib = new Ribbon(E, 2048);
  const s = {
    z: state.z || 1, scale: 'real', level: 1, selected: false, ionized: false, photon: null, flashes: [],
    show: { nucleo: true, orbitas: true, eletrons: true, rotulos: true }, maxN: 4, angle0: 0.6, escape: null
  };
  let pack, shells, radii, nucR;

  function build() {
    const el = byZ(s.z);
    const A = el.isotope.A;
    pack = packNucleus(s.z, A - s.z, 1);
    shells = s.z === 1 ? [1] : bohrShells(s.z);
    const nucleonR = 0.07;
    nucR = pack.radius * nucleonR;
    const kR = s.z === 1 ? 0.2 : 0.42;
    radii = Array.from({ length: 7 }, (_, i) => { const n = i + 1; return Math.max(nucR + 0.25, s.scale === 'real' ? kR * n * n : kR * 2.2 * n); });
    s.nucleonR = nucleonR;
  }
  build();

  const isH = () => s.z === 1;
  const shownLevels = () => (isH() ? s.maxN : shells.length);
  const omega = (n) => 1.3 / Math.pow(n, 1.5);
  const angleOf = (n, j, k, t) => s.angle0 + j / k * Math.PI * 2 + omega(n) * t;
  const onOrbit = (n, a) => [Math.cos(a) * radii[n - 1], 0, Math.sin(a) * radii[n - 1]];

  function electrons(t) {
    const out = [];
    if (isH()) {
      if (s.ionized) { if (s.escape) out.push({ p: s.escape.p, n: 0, j: 0, id: 'e0' }); return out; }
      out.push({ p: onOrbit(s.level, angleOf(s.level, 0, 1, t)), n: s.level, j: 0, id: 'e0' });
      return out;
    }
    shells.forEach((k, i) => { for (let j = 0; j < k; j++) out.push({ p: onOrbit(i + 1, angleOf(i + 1, j, k, t)), n: i + 1, j, id: `e${i}-${j}` }); });
    return out;
  }

  function startTransition(nf) {
    if (!isH() || s.photon || nf === s.level) return null;
    const ni = s.ionized ? Infinity : s.level;
    const tr = transitionH(ni, nf);
    const t = cena.time;
    const ePos = s.ionized ? [0, 0, radii[0]] : onOrbit(s.level, angleOf(s.level, 0, 1, t));
    if (tr.kind === 'absorcao') {
      // o fóton vem de fora em direção ao elétron
      const dir = [-0.8, 0.35, 0.5], L = Math.hypot(...dir);
      const from = ePos.map((x, i) => x - dir[i] / L * 9);
      s.photon = { kind: 'in', tr, from, to: ePos, t: 0, dur: 1.4, nf };
    } else {
      // emissão: o salto acontece já; o fóton sai do elétron para longe
      jump(nf, tr);
      const p = onOrbit(nf, angleOf(nf, 0, 1, t));
      const out = [p[0] + 0.4, p[1] + 0.25, p[2] + 0.9], L = Math.hypot(...out);
      s.photon = { kind: 'out', tr, from: ePos, to: ePos.map((x, i) => x + out[i] / L * 10), t: 0, dur: 2.2 };
    }
    return tr;
  }
  function jump(nf, tr) {
    const old = s.ionized ? null : onOrbit(s.level, angleOf(s.level, 0, 1, cena.time));
    if (nf === Infinity) { s.ionized = true; s.escape = { p: old, v: old.map((x) => x / Math.hypot(...old) * 1.2), life: 3 }; }
    else {
      s.ionized = false; s.escape = null;
      // mantém o ângulo atual na nova órbita (o salto é instantâneo, sem trajetória)
      const a = old ? Math.atan2(old[2], old[0]) : 0.6;
      s.level = nf;
      s.angle0 = a - omega(nf) * cena.time;
      s.flashes.push({ p: onOrbit(nf, a), t: 0 });
    }
    if (old) s.flashes.push({ p: old, t: 0 });
    cena.onEvent({ type: 'transition', tr });
    if (tr.kind === 'absorcao') cena.onEvent({ type: 'step', key: 'absorver' });
    else {
      if (tr.from === 3 && tr.to === 2) cena.onEvent({ type: 'step', key: 'balmer-vermelho' });
      if (tr.to === 1) cena.onEvent({ type: 'step', key: 'lyman' });
    }
  }

  function photonPath(ph) {
    const pts = [], cols = [], tr = ph.tr;
    const [r, g, b] = tr.rgb;
    const head = ph.t / ph.dur;
    const dir = ph.to.map((x, i) => x - ph.from[i]);
    const L = Math.hypot(...dir), u = dir.map((x) => x / L);
    const side = [u[2], 0, -u[0]], sl = Math.hypot(...side) || 1;
    const sd = side.map((x) => x / sl);
    // comprimento de onda na tela cresce com λ (escala logarítmica, só ilustrativa)
    const wl = 0.16 + 0.22 * Math.log10(Math.max(tr.lambda, 80) / 80);
    const len = 2.4, amp = 0.16;
    const c0 = head * L;
    for (let i = 0; i <= 90; i++) {
      const sAlong = c0 - len + (i / 90) * len;
      if (sAlong < 0 || sAlong > L) continue;
      const env = Math.sin(Math.PI * i / 90);
      const w = Math.sin((sAlong / wl) * Math.PI * 2 - ph.t * 18) * amp * env;
      pts.push([ph.from[0] + u[0] * sAlong + sd[0] * w, ph.from[1] + u[1] * sAlong + w * 0.4, ph.from[2] + u[2] * sAlong + sd[2] * w]);
      const a = env * Math.min(1, (1 - Math.max(0, head - 0.85) / 0.15)) * (ph.kind === 'out' ? Math.min(1, 1.4 - head) : 1);
      cols.push([r, g, b, Math.max(0, a)]);
    }
    return { pts, cols, tip: ph.from.map((x, i) => x + u[i] * Math.min(c0, L)) };
  }

  return {
    animated: true,
    radius: () => radii[shownLevels() - 1] + 0.6,
    view: () => ({ yaw: 0.35, pitch: 0.62 }),
    minDist: () => nucR * 4,
    controls: () => [
      { type: 'select', key: 'z', label: 'Átomo', value: s.z, options: Array.from({ length: 20 }, (_, i) => [i + 1, `${byZ(i + 1).name} (${byZ(i + 1).symbol})`]) },
      { type: 'segmented', key: 'scale', label: 'Raios das órbitas', value: s.scale, options: [['real', 'Proporcionais a n²'], ['ilustrativa', 'Comprimidos']] },
      ...(isH() ? [{ type: 'range', key: 'maxN', label: 'Níveis mostrados', value: s.maxN, min: 3, max: 6, step: 1 }] : [])
    ],
    components: () => [['nucleo', 'Núcleo', s.show.nucleo], ['orbitas', 'Órbitas', s.show.orbitas], ['eletrons', 'Elétrons', s.show.eletrons], ['rotulos', 'Rótulos dos níveis', s.show.rotulos]],
    set(key, v) {
      if (key === 'z') { s.z = +v; s.level = 1; s.ionized = false; s.photon = null; s.selected = false; s.escape = null; build(); cena.fit(false); cena.onEvent({ type: 'state' }); }
      else if (key === 'scale') { s.scale = v; build(); cena.fit(false); }
      else if (key === 'maxN') { s.maxN = +v; if (s.level > s.maxN && !s.ionized) s.level = s.maxN; cena.fit(false); }
      else if (key.startsWith('show:')) s.show[key.slice(5)] = v;
    },
    action(name, arg) {
      if (name === 'select') { s.selected = arg ?? !s.selected; if (s.selected) cena.onEvent({ type: 'step', key: 'selecionar' }); cena.onEvent({ type: 'state' }); return s.selected; }
      if (name === 'transition') return startTransition(arg);
      return null;
    },
    state: () => ({ z: s.z, level: s.level, ionized: s.ionized, selected: s.selected, busy: !!s.photon, isH: isH(), shells, maxN: s.maxN }),
    update(dt, realDt) {
      let moving = false;
      if (s.photon) {
        const ph = s.photon;
        ph.t += realDt;
        if (ph.kind === 'in' && ph.t >= ph.dur) { const { nf, tr } = ph; s.photon = null; jump(nf, tr); }
        else if (ph.kind === 'out' && ph.t >= ph.dur) s.photon = null;
        moving = true;
        if (!s.photon) cena.onEvent({ type: 'state' });
      }
      if (s.escape) { s.escape.p = s.escape.p.map((x, i) => x + s.escape.v[i] * realDt); s.escape.life -= realDt; if (s.escape.life <= 0) s.escape.p = null; if (!s.escape.p) s.escape = null; moving = true; }
      s.flashes.forEach((f) => { f.t += realDt; });
      s.flashes = s.flashes.filter((f) => f.t < 0.9);
      if (s.flashes.length) moving = true;
      return moving;
    },
    draw(r) {
      const model = r.model, t = r.time;
      const sel = cena.selected;
      // núcleo
      if (s.show.nucleo) {
        nuc.clear();
        for (let i = 0; i < pack.count; i++) nuc.add([pack.pos[i * 3] * s.nucleonR, pack.pos[i * 3 + 1] * s.nucleonR, pack.pos[i * 3 + 2] * s.nucleonR], s.nucleonR, hex(pack.kinds[i] ? COLORS.neutron : COLORS.proton), 0, sel === 'nucleo' ? 1 : 0);
        nuc.draw(r, model, { gloss: 0.6 });
      }
      // elétrons
      const els = electrons(t);
      balls.clear();
      if (s.show.eletrons) for (const e of els) if (e.p) balls.add(e.p, isH() ? 0.15 : 0.11, hex(COLORS.electron), 0.3, (isH() && s.selected) || sel === e.id ? 1 : 0);
      balls.draw(r, model, { gloss: 0.85 });
      // órbitas permitidas (vazias mais apagadas)
      if (s.show.orbitas) for (let n = 1; n <= shownLevels(); n++) {
        const occupied = isH() ? (!s.ionized && n === s.level) : true;
        const hi = cena.selected === `n${n}`;
        drawOrbit(r, { a: radii[n - 1], model, tube: 0.012 + radii[n - 1] * 0.0025, color: hi ? [1, 0.86, 0.55] : occupied ? [0.6, 0.74, 0.95] : [0.45, 0.52, 0.66], alpha: hi ? 0.8 : occupied ? 0.35 : 0.13, dash: occupied ? 0 : 80 });
      }
      // brilhos: elétron selecionado, clarões do salto, ponta do fóton
      glow.clear();
      if (isH() && s.selected && !s.ionized && els[0]?.p) glow.add(apply(model, els[0].p), 0.36, [1, 0.88, 0.5, 0.9], 3);
      for (const f of s.flashes) glow.add(apply(model, f.p), 0.25 + f.t * 0.9, [1, 0.95, 0.8, 1 - f.t / 0.9], 0);
      rib.begin();
      if (s.photon) {
        const { pts, cols, tip } = photonPath(s.photon);
        rib.line(r, pts.map((p) => apply(model, p)), cols, 0.035);
        if (pts.length) glow.add(apply(model, tip), 0.28, [...s.photon.tr.rgb, 0.8], 0);
      }
      rib.draw(r);
      glow.draw(r, m4.identity());
    },
    labels(r) {
      if (!s.show.rotulos) return [];
      const out = [];
      for (let n = 1; n <= shownLevels(); n++) {
        const txt = isH() ? `n = ${n}` : `${SHELL[n - 1]} · n = ${n}`;
        const a = 0.55 + 0.42 * n; // rótulos espalhados ao redor, para não se amontoarem perto do núcleo
        out.push({ id: `n${n}`, text: txt, pos: apply(r.model, [Math.cos(a) * radii[n - 1], 0.02, Math.sin(a) * radii[n - 1]]), cls: 'is-small', dx: -50, dy: -130 });
      }
      if (s.photon) {
        const tr = s.photon.tr;
        const { tip } = photonPath(s.photon);
        out.push({ id: 'ph', text: `fóton · ${fmt(tr.energy)} eV · ${tr.lambda === Infinity ? '' : Math.round(tr.lambda) + ' nm'}`, pos: apply(r.model, tip), cls: 'is-photon', dx: 10, dy: -120 });
      }
      return out;
    },
    pick(ctx) {
      const m = ctx.model;
      let best = null;
      for (const e of electrons(ctx.time)) {
        if (!e.p) continue;
        const t = raySphere(ctx.ray, apply(m, e.p), 0.22);
        if (t >= 0 && (!best || t < best.t)) best = { t, part: 'eletron-bohr', id: e.id };
      }
      if (best) return best;
      if (raySphere(ctx.ray, [0, 0, 0], Math.max(nucR, 0.12)) >= 0) return { part: 'nucleo', id: 'nucleo' };
      // órbita mais próxima na tela
      let ob = null;
      for (let n = 1; n <= shownLevels(); n++) {
        for (let k = 0; k < 96; k++) {
          const a = k / 96 * Math.PI * 2, b = (k + 1) / 96 * Math.PI * 2;
          const p = ctx.toScreen(apply(m, onOrbit(n, a))), q = ctx.toScreen(apply(m, onOrbit(n, b)));
          const dx = q.x - p.x, dy = q.y - p.y, L = dx * dx + dy * dy || 1;
          const u = Math.max(0, Math.min(1, ((ctx.x - p.x) * dx + (ctx.y - p.y) * dy) / L));
          const d = Math.hypot(ctx.x - (p.x + dx * u), ctx.y - (p.y + dy * u));
          if (d < ctx.tol && (!ob || d < ob.d)) ob = { d, part: 'orbita', id: `n${n}`, n };
        }
      }
      return ob;
    },
    /* para testes: posição do elétron e de uma órbita na tela */
    screenOf(what, ctx) {
      if (what === 'e0') { const e = electrons(cena.time)[0]; return e?.p ? ctx.toScreen(apply(ctx.model, e.p)) : null; }
      if (what.startsWith('n')) { const n = +what.slice(1); let best = null; for (let k = 0; k < 48; k++) { const p = ctx.toScreen(apply(ctx.model, onOrbit(n, k / 48 * Math.PI * 2))); if (!best || p.z < best.z) best = p; } return best; }
      return null;
    },
    stats: () => ({ z: s.z, level: s.level, ionized: s.ionized, selected: s.selected, photon: !!s.photon, electrons: electrons(cena.time).filter((e) => e.p).length, nucleons: pack.count, radii: radii.slice(0, shownLevels()) }),
    dispose() { balls.release(); nuc.release(); glow.release(); rib.release(); }
  };
}
