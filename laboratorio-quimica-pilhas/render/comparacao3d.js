/* Diário dos BNs — Laboratório de Pilhas: modo comparação — 2 a 4 pilhas lado a lado na mesma mesa.
   Cada célula usa as mesmas peças da bancada (pilha3d.js), a 40 cm uma da outra. O desenho só lê o resultado de
   compararPilhas (quimica/comparacao.js). */
import { m4 } from '../../cosmos/engine.js';
import { BillboardSet } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261203-1';
import { Malha } from '../../laboratorio-quimica-experimentos-atomicos/malha.js?v=atomicos-20261203-1';
import { Liquido } from './liquido.js?v=pilhas-20261217-4';
import { MED, layout, mesa, bequer, celula, corSolucao, PecaBancada, luzesLargas, pontoNa } from './pilha3d.js?v=pilhas-20261217-4';
import { METAIS } from '../quimica/dados.js?v=pilhas-20261217-4';
import { fmt, fmtC } from '../quimica/pilha.js?v=pilhas-20261217-4';

const PASSO = 40, FILA = 34;
/* até 2 montagens: uma fila; 3 ou 4: grade 2 × 2 (A e B na frente, C e D atrás) */
function grade(n) {
  const cols = n <= 2 ? n : 2, filas = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => {
    const c = i % cols, f = Math.floor(i / cols);
    return { x: (c - (cols - 1) / 2) * PASSO, z: filas === 1 ? 0 : (f === 0 ? FILA / 2 : -FILA / 2) };
  });
}
const mover = (p, z) => [p[0], p[1], p[2] + z];
const B = MED.bequer, CH = MED.chapa, PT = MED.ponte, V = MED.volt;
const sinal = (v) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${fmt(Math.abs(v), 3)} V`;

export function create(cena, estado) {
  const E = cena.E;
  let comp = estado.comparacao, sel = null, fluxo = !!estado.fluxo, legendas = estado.legendas !== false;
  let fixo = null, movel = [], liq = [], Ls = [], Gs = [];
  const particulas = new BillboardSet(E, 600);
  let fase = 0;
  const N = () => comp.linhas.length;
  const cols = () => (N() <= 2 ? N() : 2), filas = () => Math.ceil(N() / cols());
  const meia = () => (cols() * PASSO) / 2 + 4;
  const luzes = () => luzesLargas(meia());

  /* cada célula é desenhada em z = 0 e deslocada para a sua fila pela matriz do modelo */
  function montar() {
    fixo?.release(); for (const p of movel) p.pc.release(); for (const l of liq) l.release();
    Gs = grade(N());
    Ls = Gs.map((g) => layout(g.x));
    const m = new Malha();
    mesa(m, cols() * PASSO + 14, filas() === 1 ? 44 : 44 + FILA, filas() === 1 ? -2 : -2);
    fixo = new PecaBancada(E, { solido: m }, luzes());
    liq = Ls.flatMap((L, i) => [1, 2].map((k) => new Liquido(E, { cx: L.cx[k], cz: Gs[i].z, r: B.r - B.parede - 0.02, y0: 0.37, y1: B.liquido })));
    pecas();
  }
  function pecas() {
    for (const p of movel) p.pc.release();
    movel = comp.linhas.map((l, i) => {
      const m = new Malha(), v = new Malha(), L = Ls[i], p = l.pilha, s = sel && sel.celula === i ? sel.parte : null;
      bequer(v, m, L.cx[1]); bequer(v, m, L.cx[2]);
      celula(m, v, L, { 1: p.entrada.e1.metal, 2: p.entrada.e2.metal }, { sel: s, papeis: { anodo: p.anodo, catodo: p.catodo } });
      return { pc: new PecaBancada(E, { solido: m, vidro: v }, luzes()), M: m4.compose([0, 0, Gs[i].z], 0, 0, 1) };
    });
    comp.linhas.forEach((l, i) => {
      for (const k of [1, 2]) {
        const e = l.pilha.entrada[`e${k}`], { cor, eps } = corSolucao(e.metal, e.anion), q = liq[i * 2 + k - 1];
        q.tingir(cor, eps, e.c); q.sel = sel && sel.celula === i && sel.parte === `solucao${k}` ? 1 : 0;
      }
    });
  }
  montar();

  function raioCaixa(ray, min, max) {
    let t0 = -Infinity, t1 = Infinity;
    for (let i = 0; i < 3; i++) {
      const o = ray.origin[i], d = ray.dir[i];
      if (Math.abs(d) < 1e-9) { if (o < min[i] || o > max[i]) return -1; continue; }
      let a = (min[i] - o) / d, b = (max[i] - o) / d; if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    }
    return t1 >= Math.max(t0, 0) ? Math.max(t0, 0) : -1;
  }

  const api = {
    get animated() { return fluxo; },
    radius: () => (filas() > 1 ? 44 : Math.max(24, meia() * 0.92)),
    alvo: () => [0, 6.5, filas() > 1 ? -3 : -1.5],
    view: () => ({ yaw: 0, pitch: filas() > 1 ? 0.62 : 0.34 }),
    limites: () => [0.02, 1.42],
    minDist: () => 9,
    atualizar(novo) {
      if (novo.comparacao) comp = novo.comparacao;
      if (novo.fluxo != null) fluxo = !!novo.fluxo;
      if (novo.legendas != null) legendas = !!novo.legendas;
      if (novo.selecionado !== undefined) sel = novo.selecionado;
      if (Ls.length !== N()) { montar(); cena.fit(true); } else pecas();
      cena.dirty = true; cena.kick();
    },
    update(dt) { if (fluxo) { fase += dt; return true; } return false; },
    draw(r) {
      const I = m4.identity();
      fixo.solido(r, I); for (const p of movel) p.pc.solido(r, p.M);
      const ordem = liq.map((q) => ({ q, d: Math.hypot(r.camPos[0] - q.cfg.cx, r.camPos[2] - q.cfg.cz) })).sort((a, b) => b.d - a.d);
      for (const { q } of ordem) q.draw(r);
      // vidros de trás para a frente
      for (const p of [...movel].sort((a, b) => a.M[14] - b.M[14])) p.pc.vidro(r, p.M, 0.16);
      particulas.clear();
      if (fluxo) comp.linhas.forEach((l, i) => {
        const p = l.pilha; if (!p.anodo) return;
        const cam = [...Ls[i].fio[p.anodo], ...Ls[i].fio[p.catodo].slice().reverse()];
        for (let j = 0; j < 18; j++) particulas.add(mover(pontoNa(cam, ((j / 18) + fase * 0.09) % 1), Gs[i].z), 0.42, [1.0, 0.86, 0.3, 0.95], 0);
      });
      particulas.draw(r, I, { additive: false });
    },
    labels() {
      const out = [];
      comp.linhas.forEach((l, i) => {
        const L = Ls[i], p = l.pilha, z = Gs[i].z, push = (o) => out.push({ ...o, pos: mover(o.pos, z) });
        push({ id: `v${i}`, text: sinal(p.leituraV), pos: [L.x0, 6.6, V.z + V.d / 2 + 0.2], cls: `pl-visor${p.confiavel ? '' : ' is-duvida'}` });
        push({ id: `t${i}`, text: `${l.letra} · ${p.entrada.e1.metal}/${p.entrada.e2.metal}`, pos: [L.x0, PT.topo + 4.6, 0], cls: `pl-l-montagem${l.letra === comp.maior && comp.linhas.length > 1 ? ' is-maior' : ''}` });
        if (!legendas) return;
        for (const k of [1, 2]) {
          const M = METAIS[p.entrada[`e${k}`].metal];
          const papel = p.anodo === k ? 'ânodo (−)' : p.catodo === k ? 'cátodo (+)' : '';
          push({ id: `m${i}${k}`, text: `${M.sim}${papel ? ' · ' + papel : ''}`, pos: [L.ex[k], L.topoChapa + 3.2, 0], cls: `pl-l-papel ${p.anodo === k ? 'is-anodo' : p.catodo === k ? 'is-catodo' : ''}` });
          push({ id: `s${i}${k}`, text: `[${p.sais[k].cation.formula}] ${fmtC(p.entrada[`e${k}`].c)}`, pos: [L.cx[k], 1.4, B.r + 0.4], cls: 'pl-l-sol', dy: 0 });
        }
      });
      return out;
    },
    pick(r) {
      let melhor = null;
      Ls.forEach((L, i) => {
        const ray = { origin: mover(r.ray.origin, -Gs[i].z), dir: r.ray.dir }, R0 = { ...r, ray };
        const cand = [];
        for (const k of [1, 2]) {
          cand.push([`eletrodo${k}`, raioCaixa(R0.ray, [L.ex[k] - CH.w / 2 - 0.15, CH.y0, -0.4], [L.ex[k] + CH.w / 2 + 0.15, L.topoChapa, 0.4]), 2]);
          cand.push([`solucao${k}`, raioCaixa(R0.ray, [L.cx[k] - B.r, 0, -B.r], [L.cx[k] + B.r, B.h, B.r]), 0]);
        }
        const tubo = [raioCaixa(R0.ray, [L.px[1] - 0.8, PT.topo - 1.6, -0.8], [L.px[2] + 0.8, PT.topo + 0.8, 0.8]), ...[1, 2].map((k) => raioCaixa(R0.ray, [L.px[k] - 0.8, PT.base, -0.8], [L.px[k] + 0.8, PT.topo, 0.8]))].filter((t) => t >= 0);
        cand.push(['ponte', tubo.length ? Math.min(...tubo) : -1, 1]);
        cand.push(['voltimetro', raioCaixa(R0.ray, [L.x0 - V.w / 2, 0, V.z - V.d / 2], [L.x0 + V.w / 2, V.h, V.z + V.d / 2 + 1.4]), 1]);
        for (const [parte, t, pr] of cand) if (t >= 0 && (!melhor || pr > melhor.pr || (pr === melhor.pr && t < melhor.t))) melhor = { parte, celula: i, t, pr };
      });
      return melhor ? { parte: melhor.parte, celula: melhor.celula } : null;
    },
    stats: () => ({ celulas: N(), selecionado: sel }),
    layouts: () => Ls,
    filas: () => Gs.map((g) => g.z),
    dispose() { fixo?.release(); for (const p of movel) p.pc.release(); for (const l of liq) l.release(); particulas.release(); }
  };
  return api;
}
