/* Diário dos BNs — Laboratório de Pilhas: montagem livre em 3D.
   Desenha só as peças que o aluno colocou (quimica/montagem.js descreve a montagem): béqueres vazios, com água
   ou com solução; chapas sobre a mesa ou mergulhadas; ponte; voltímetro; fios ligados ou soltos. Vagas vazias
   aparecem marcadas, e cada problema do diagnóstico ganha um alerta preso à peça correspondente. */
import { m4 } from '../../cosmos/engine.js';
import { Malha, MAT, hex } from '../../laboratorio-quimica-experimentos-atomicos/malha.js?v=atomicos-20261203-1';
import { Liquido } from './liquido.js?v=pilhas-20261217-3';
import { MED, layout, mesa, bequer, chapa, garraJacare, multimetro, celula, corSolucao, PecaBancada, catmull, PRETO, VERMELHO } from './pilha3d.js?v=pilhas-20261217-3';
import { METAIS, PONTES, sal } from '../quimica/dados.js?v=pilhas-20261217-3';
import { fmt, fmtC } from '../quimica/pilha.js?v=pilhas-20261217-3';

const B = MED.bequer, CH = MED.chapa, PT = MED.ponte, V = MED.volt;
const L = layout(0);
const CX = { A: L.cx[1], B: L.cx[2] };
const JACK = { 0: [-3.6, 1.7, V.z + V.d / 2 + 0.25], 1: [3.6, 1.7, V.z + V.d / 2 + 0.25] };
const NA_MESA = { 0: [-8, 13], 1: [8, 13] };
const rotuloSol = (b) => { try { const s = sal(b.metal, b.anion); return `${s.formula}(aq) · [${s.cation.formula}] ${fmtC(b.c)}`; } catch { return 'solução impossível'; } };

/* onde fica cada chapa: na mesa (deitada, à frente) ou em pé num béquer */
function posicoes(m) {
  const out = {};
  m.eletrodos.forEach((e, i) => {
    if (!e.local) { out[i] = { mesa: true, x: NA_MESA[i][0], z: NA_MESA[i][1] }; return; }
    const outro = m.eletrodos[1 - i], cx = CX[e.local], fora = e.local === 'A' ? -1.8 : 1.8;
    const segundo = outro.local === e.local && i === 1;
    out[i] = { mesa: false, x: segundo ? cx + (e.local === 'A' ? 0.7 : -0.7) : cx + fora, z: 0 };
  });
  return out;
}
function caminhoFio(p, i, solto) {
  const j = JACK[i], s = i === 0 ? -1 : 1;
  if (solto) return catmull([[j[0], j[1], j[2] + 0.6], [j[0] + s * 1.5, 1.2, j[2] + 3], [j[0] + s * 5, 0.35, j[2] + 7], [j[0] + s * 7, 0.35, j[2] + 9]], 8);
  const g = p.mesa ? [p.x, 0.9, p.z] : [p.x, CH.y0 + CH.h + 0.4, 0];
  if (p.mesa) return catmull([[g[0], g[1] + 0.4, g[2]], [g[0] + s * 2, 2.5, g[2] - 6], [j[0] + s * 3, 3, j[2] + 3], [j[0], j[1], j[2] + 0.6]], 10);
  return catmull([[g[0], g[1] + 1.1, 0], [g[0] + s * 0.3, g[1] + 4.2, -1.2], [g[0] * 0.75, g[1] + 5.2, -5.5], [s * 6.6, 9.5, V.z + 1.5], [s * 6.0, 3.2, V.z + V.d / 2 + 1.6], [j[0] + s * 0.4, j[1] + 0.2, j[2] + 1.4], [j[0], j[1], j[2] + 0.6]], 12);
}
const ALVO = { 'eletrodo-fora': (P, i) => (P[i] ? [P[i].x, 2, P[i].z] : null), 'mesmo-bequer': (P) => [P[1].x, 18, 0], 'sem-ponte': () => [0, PT.topo + 1, 0], 'ponte-sem-par': () => [0, PT.topo + 1, 0], 'ponte-incompativel': () => [0, PT.topo + 1, 0], 'sem-voltimetro': () => [0, 5, V.z], 'fio-solto': (P, i) => [JACK[i][0], 3, JACK[i][2]] };

export function create(cena, estado) {
  const E = cena.E;
  let mont = estado.montagem, diag = estado.diagnostico, sel = null, legendas = estado.legendas !== false;
  let fixo = null, movel = null;
  const liq = { A: new Liquido(E, { cx: CX.A, r: B.r - B.parede - 0.02, y0: 0.37, y1: B.liquido }), B: new Liquido(E, { cx: CX.B, r: B.r - B.parede - 0.02, y0: 0.37, y1: B.liquido }) };

  (function montarFixo() {
    const m = new Malha(), v = new Malha();
    mesa(m); bequer(v, m, CX.A); bequer(v, m, CX.B);
    fixo = new PecaBancada(E, { solido: m, vidro: v });
  })();

  function pecas() {
    movel?.release();
    const m = new Malha(), v = new Malha(), P = posicoes(mont);
    mont.eletrodos.forEach((e, i) => {
      const p = P[i], s = sel === `eletrodo${i + 1}`;
      if (p.mesa) {
        const M = METAIS[e.metal];
        m.box([p.x, 0.12, p.z], [CH.w, 0.22, CH.h], M.cor3d, { gloss: M.brilho, metal: 1, pattern: 3, emit: s ? 0.2 : 0 });
      } else chapa(m, p.x, e.metal, s);
    });
    if (mont.ponte) celula(m, v, L, { 1: 'Zn', 2: 'Cu' }, { sel: sel === 'ponte' ? 'ponte' : null, pecas: { eletrodo1: false, eletrodo2: false, voltimetro: false, ponte: true } });
    if (mont.voltimetro) {
      multimetro(m, 0, sel === 'voltimetro');
      mont.eletrodos.forEach((e, i) => {
        const p = P[i], liga = mont.fios[i], cor = i === 0 ? PRETO : VERMELHO, s = sel === `fio${i + 1}`;
        const pts = caminhoFio(p, i, !liga);
        m.cabo(pts, s ? 0.3 : 0.22, cor, { gloss: 0.45, metal: 0, pattern: 7, emit: s ? 0.25 : 0 }, { lados: 10 });
        if (liga) garraJacare(m, p.mesa ? [p.x, 0.9, p.z] : [p.x, CH.y0 + CH.h + 0.4, 0], cor, s);
        else garraJacare(m, pts[pts.length - 1].map((c, k) => (k === 1 ? 0.9 : c)), cor, s);
      });
    } else {
      // vaga do voltímetro: moldura no tampo
      const c = hex('#d9a441');
      for (const [x, z, w, d] of [[0, V.z - V.d / 2, V.w, 0.15], [0, V.z + V.d / 2, V.w, 0.15], [-V.w / 2, V.z, 0.15, V.d], [V.w / 2, V.z, 0.15, V.d]]) m.box([x, 0.04, z], [w, 0.08, d], c, { gloss: 0, metal: 0, pattern: 0, emit: 0.6 });
    }
    if (!mont.ponte) {
      const c = hex('#d9a441');
      for (let k = 0; k < 9; k++) m.box([-7 + k * 1.75, PT.topo, 0], [0.9, 0.12, 0.12], c, { gloss: 0, metal: 0, pattern: 0, emit: 0.6 });   // vaga da ponte, tracejada
    }
    movel = new PecaBancada(E, { solido: m, vidro: v });
    for (const k of ['A', 'B']) {
      const b = mont.bequer[k];
      if (b && !b.agua) { const { cor, eps } = corSolucao(b.metal, b.anion); liq[k].tingir(cor, eps, b.c); }
      else liq[k].tingir(null, 0, 0);
      liq[k].sel = sel === `bequer${k}` ? 1 : 0;
    }
  }
  pecas();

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

  return {
    animated: false,
    radius: () => 23,
    alvo: () => [0, 6.5, 0],
    view: () => ({ yaw: 0.12, pitch: 0.42 }),
    limites: () => [0.02, 1.42],
    minDist: () => 9,
    atualizar(novo) {
      if (novo.montagem) mont = novo.montagem;
      if (novo.diagnostico) diag = novo.diagnostico;
      if (novo.legendas != null) legendas = !!novo.legendas;
      if (novo.selecionado !== undefined) sel = novo.selecionado;
      pecas();
      cena.dirty = true; cena.kick();
    },
    draw(r) {
      const I = m4.identity();
      fixo.solido(r, I); movel.solido(r, I);
      for (const k of (r.camPos[0] > 0 ? ['A', 'B'] : ['B', 'A'])) if (mont.bequer[k]) liq[k].draw(r);
      movel.vidro(r, I, 0.16); fixo.vidro(r, I, 0.1);
    },
    labels() {
      const out = [], P = posicoes(mont);
      if (mont.voltimetro) out.push({ id: 'visor', text: diag.leitura == null ? '– – –' : `${diag.leitura < 0 ? '−' : diag.leitura > 0 ? '+' : ''}${fmt(Math.abs(diag.leitura), 3)} V`, pos: [0, 6.6, V.z + V.d / 2 + 0.2], cls: 'pl-visor' });
      // alertas do diagnóstico presos às peças
      let n = 0;
      for (const p of diag.problemas) {
        const i = /(\d)/.exec(p.titulo)?.[1] - 1, f = ALVO[p.codigo] || (() => { const k = /[Bb]équer ([AB])/.exec(p.titulo)?.[1]; return k ? [CX[k], B.h + 1.2, B.r] : null; });
        const pos = f(P, Number.isFinite(i) ? i : 0);
        if (pos) out.push({ id: `p${n++}`, text: `⚠ ${p.titulo}`, pos, cls: `pl-l-problema is-${p.nivel}` });
      }
      if (!legendas) return out;
      for (const k of ['A', 'B']) {
        const b = mont.bequer[k];
        out.push({ id: `b${k}`, text: `Béquer ${k} · ${!b ? 'vazio' : b.agua ? 'água destilada' : rotuloSol(b)}`, pos: [CX[k], 1.4, B.r + 0.4], cls: 'pl-l-sol', dy: 0 });
      }
      mont.eletrodos.forEach((e, i) => out.push({ id: `e${i}`, text: `Eletrodo ${i + 1}: ${METAIS[e.metal].sim}${P[i].mesa ? ' (sobre a mesa)' : ''}`, pos: P[i].mesa ? [P[i].x, 1.4, P[i].z + CH.h / 2 + 1] : [P[i].x, CH.y0 + CH.h + 3.4, 0], cls: 'pl-l-metal' }));
      out.push({ id: 'ponte', text: mont.ponte ? `Ponte salina · ${PONTES[mont.ponte].formula}` : 'vaga da ponte salina', pos: [0, PT.topo + 1.8, 0], cls: 'pl-l-ponte' });
      if (!mont.voltimetro) out.push({ id: 'vaga-v', text: 'vaga do voltímetro', pos: [0, 0.6, V.z], cls: 'pl-l-ponte' });
      return out;
    },
    pick(r) {
      const P = posicoes(mont), cand = [];
      mont.eletrodos.forEach((e, i) => {
        const p = P[i];
        cand.push([`eletrodo${i + 1}`, p.mesa ? raioCaixa(r.ray, [p.x - CH.w / 2, 0, p.z - CH.h / 2], [p.x + CH.w / 2, 0.6, p.z + CH.h / 2]) : raioCaixa(r.ray, [p.x - CH.w / 2 - 0.15, CH.y0, -0.4], [p.x + CH.w / 2 + 0.15, CH.y0 + CH.h, 0.4]), 2]);
      });
      for (const k of ['A', 'B']) cand.push([`bequer${k}`, raioCaixa(r.ray, [CX[k] - B.r, 0, -B.r], [CX[k] + B.r, B.h, B.r]), 0]);
      cand.push(['ponte', raioCaixa(r.ray, [-8.5, PT.topo - 1.6, -0.8], [8.5, PT.topo + 0.8, 0.8]), 1]);
      cand.push(['voltimetro', raioCaixa(r.ray, [-V.w / 2, 0, V.z - V.d / 2], [V.w / 2, V.h, V.z + V.d / 2 + 1.4]), 1]);
      let melhor = null;
      for (const [parte, t, pr] of cand) if (t >= 0 && (!melhor || pr > melhor.pr || (pr === melhor.pr && t < melhor.t))) melhor = { parte, t, pr };
      return melhor ? { parte: melhor.parte } : null;
    },
    stats: () => ({ selecionado: sel, estado: diag.estado }),
    dispose() { fixo?.release(); movel?.release(); liq.A.release(); liq.B.release(); }
  };
}
