/* Diário dos BNs — Laboratório de Pilhas: evolução das pilhas — um modelo histórico por vez sobre a mesa.
   Modelos esquemáticos (proporções simplificadas, peças ampliadas para caber na mesa), feitos com as peças de
   malha.js. Cada peça tem um id que bate com quimica/historia.js (pecas), um deslocamento para a vista explodida
   e, se for "casca", fica transparente para mostrar o interior.
   Vistas: 'inteiro' · 'transparente' (cascas de vidro) · 'explodido' (peças afastadas ao longo de um eixo). */
import { m4 } from '../../cosmos/engine.js';
import { Malha, MAT, hex } from '../../laboratorio-quimica-experimentos-atomicos/malha.js?v=atomicos-20261203-1';
import { Liquido } from './liquido.js?v=pilhas-20261217-4';
import { mesa, PecaBancada } from './pilha3d.js?v=pilhas-20261217-4';
import { HISTORIA } from '../quimica/historia.js?v=pilhas-20261217-4';

const C = {
  zinco: hex('#a9b2bb'), cobre: hex('#c9774a'), papelao: hex('#8a6a45'), madeira: hex('#6b4a2e'), vidro: hex('#dbe9f3'),
  ceramica: hex('#d8c7a6'), platina: hex('#e7e9ec'), chumbo: hex('#7c838d'), pbo2: hex('#4a3426'), tecido: hex('#e9e2cf'),
  carvao: hex('#2b2b2e'), mno2: hex('#1e1d1f'), pasta: hex('#d9d2c0'), aco: hex('#b8bec6'), rotulo: hex('#1d3557'),
  rotuloOuro: hex('#c9952c'), niquel: hex('#6f8a6a'), cadmio: hex('#9aa0a8'), separador: hex('#f1f1ec'), grafite: hex('#3a3c40'),
  lco: hex('#55585e'), latao: hex('#c9a45c'), plastico: hex('#24272d'), liga: hex('#8d8f96'), verde: hex('#3c7a4e')
};
const metal = (emit) => ({ ...MAT.metal, emit });
const fosco = (emit, pattern = 7) => ({ gloss: 0.2, metal: 0, pattern, emit });
const liso = (emit) => ({ ...MAT.liso, emit });

/* cada modelo: { raio, alvo, pecas: [{ id, casca?, explode:[x,y,z], desenhar(m, v, emit), liq?: [...] }] } */
export const MODELOS = {
  volta: () => {
    const pares = 10, h = 0.95, y0 = 1.2;
    const disco = (m, y, cor, r, e, emit, mat) => m.cilindro([0, y, 0], [0, y + e, 0], r, cor, mat(emit), { seg: 40 });
    return { raio: 13, alvo: [0, 6, 0], pecas: [
      { id: null, explode: [0, 0, 0], desenhar: (m, v) => {
        m.box([0, 0.6, 0], [12, 1.2, 12], C.madeira, { gloss: 0.3, metal: 0, pattern: 6 });
        for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; v.cilindro([Math.cos(a) * 3.4, 1.2, Math.sin(a) * 3.4], [Math.cos(a) * 3.4, y0 + pares * h + 1.2, Math.sin(a) * 3.4], 0.25, C.vidro, MAT.liso, { seg: 12 }); }
      } },
      { id: 'cobre', explode: [-6, 0, 0], desenhar: (m, v, e) => { for (let i = 0; i < pares; i++) disco(m, y0 + i * h, C.cobre, 2.6, 0.3, e, metal); } },
      { id: 'zinco', explode: [6, 0, 0], desenhar: (m, v, e) => { for (let i = 0; i < pares; i++) disco(m, y0 + i * h + 0.3, C.zinco, 2.6, 0.3, e, metal); } },
      { id: 'papelao', explode: [0, 0, 6], desenhar: (m, v, e) => { for (let i = 0; i < pares; i++) disco(m, y0 + i * h + 0.6, C.papelao, 2.5, 0.33, e, fosco); } },
      { id: 'fio', explode: [0, 0, -5], desenhar: (m, v, e) => { const t = y0 + pares * h; m.cabo([[0, t, 0], [0, t + 1.6, 0], [4.5, t + 2, 0.5], [5.5, t * 0.5, 1], [4.5, 1.5, 0.5], [2.6, y0 + 0.15, 0]], 0.12, C.cobre, metal(e), { lados: 8 }); } }
    ] };
  },
  daniell: () => ({ raio: 13, alvo: [0, 6, 0], pecas: [
    { id: 'vaso', casca: true, explode: [0, 0, 0], desenhar: (m, v, e) => { m.lathe([0, 0, 0], [0, 11, 0], [[0, 4], [1, 4]], C.cobre, metal(e), { seg: 56 }); m.anel([0, 0.02, 0], [0, 1, 0], 4, 0, C.cobre, metal(e)); m.box([4.3, 10.4, 0], [0.8, 0.8, 0.8], C.latao, MAT.latao); } },
    { id: 'solcu', explode: [0, 0, 0], liq: [{ cx: 0, cz: 0, r: 3.85, y0: 0.2, y1: 9.2, cor: [0.18, 0.5, 0.88], eps: 0.55, c: 1 }] },
    { id: 'poroso', casca: true, explode: [0, 8, 0], desenhar: (m, v, e) => { m.lathe([0, 0.6, 0], [0, 10.4, 0], [[0, 1.7], [1, 1.7]], C.ceramica, fosco(e, 4), { seg: 40 }); m.anel([0, 0.62, 0], [0, 1, 0], 1.7, 0, C.ceramica, fosco(e, 4)); } },
    { id: 'solzn', explode: [0, 8, 0], liq: [{ cx: 0, cz: 0, r: 1.6, y0: 0.7, y1: 9.4, cor: null }] },
    { id: 'zinco', explode: [0, 15, 0], desenhar: (m, v, e) => { m.cilindro([0, 1.5, 0], [0, 13, 0], 0.6, C.zinco, metal(e), { seg: 20 }); m.box([0, 13.3, 0], [0.9, 0.6, 0.9], C.latao, MAT.latao); } }
  ] }),
  grove: () => ({ raio: 13, alvo: [0, 6, 0], pecas: [
    { id: 'vaso', explode: [0, 0, 0], desenhar: (m, v) => { v.lathe([0, 0, 0], [0, 10, 0], [[0, 4.4], [1, 4.4]], C.vidro, MAT.liso, { seg: 56 }); v.anel([0, 0.02, 0], [0, 1, 0], 4.4, 0, C.vidro, MAT.liso); }, liq: [{ cx: 0, cz: 0, r: 4.25, y0: 0.2, y1: 8.4, cor: null }] },
    { id: 'zinco', casca: true, explode: [0, 9, 0], desenhar: (m, v, e) => { m.lathe([0, 0.6, 0], [0, 9.6, 0], [[0, 3.4], [1, 3.4]], C.zinco, metal(e), { seg: 48 }); m.box([3.6, 9.4, 0], [0.8, 0.8, 0.8], C.latao, MAT.latao); } },
    { id: 'poroso', casca: true, explode: [0, 17, 0], desenhar: (m, v, e) => { m.lathe([0, 0.8, 0], [0, 10.6, 0], [[0, 2], [1, 2]], C.ceramica, fosco(e, 4), { seg: 40 }); m.anel([0, 0.82, 0], [0, 1, 0], 2, 0, C.ceramica, fosco(e, 4)); } },
    { id: 'nitrico', explode: [0, 17, 0], liq: [{ cx: 0, cz: 0, r: 1.9, y0: 0.9, y1: 9.6, cor: [0.95, 0.85, 0.45], eps: 0.25, c: 1 }] },
    { id: 'platina', explode: [0, 26, 0], desenhar: (m, v, e) => { m.box([0, 6.5, 0], [2.4, 10, 0.08], C.platina, { gloss: 0.95, metal: 1, pattern: 0, emit: e }); m.box([0, 11.8, 0], [0.8, 0.8, 0.8], C.latao, MAT.latao); } }
  ] }),
  plante: () => {
    const raios = [{ id: 'negativa', r: [1.1, 2.3, 3.5] }, { id: 'positiva', r: [1.7, 2.9] }, { id: 'separador', r: [1.4, 2.0, 2.6, 3.2] }];
    const casca = (m, r, cor, mat) => m.lathe([0, 0.6, 0], [0, 9.6, 0], [[0, r], [1, r]], cor, mat, { seg: 48 });
    return { raio: 13, alvo: [0, 6, 0], pecas: [
      { id: 'caixa', casca: true, explode: [0, 0, 0], desenhar: (m, v) => { v.lathe([0, 0, 0], [0, 11, 0], [[0, 4.3], [1, 4.3]], C.vidro, MAT.liso, { seg: 56 }); v.anel([0, 0.02, 0], [0, 1, 0], 4.3, 0, C.vidro, MAT.liso); } },
      { id: 'acido', explode: [0, 0, 0], liq: [{ cx: 0, cz: 0, r: 4.15, y0: 0.2, y1: 9, cor: null }] },
      { id: 'negativa', explode: [-7, 4, 0], desenhar: (m, v, e) => { for (const r of raios[0].r) casca(m, r, C.chumbo, { ...MAT.chumbo, emit: e }); m.box([-1.4, 10.8, 0], [0.7, 2.4, 0.5], C.chumbo, MAT.chumbo); } },
      { id: 'positiva', explode: [7, 4, 0], desenhar: (m, v, e) => { for (const r of raios[1].r) casca(m, r, C.pbo2, fosco(e, 3)); m.box([1.4, 10.8, 0], [0.7, 2.4, 0.5], C.pbo2, fosco(0, 3)); } },
      { id: 'separador', explode: [0, 4, 7], desenhar: (m, v, e) => { for (const r of raios[2].r) casca(m, r, C.tecido, fosco(e, 7)); } }
    ] };
  },
  leclanche: () => ({ raio: 13, alvo: [0, 6.5, 0], pecas: [
    { id: 'zinco', casca: true, explode: [0, 0, 0], desenhar: (m, v, e) => { m.lathe([0, 0, 0], [0, 12, 0], [[0, 3.4], [1, 3.4]], C.zinco, metal(e), { seg: 56 }); m.anel([0, 0.02, 0], [0, 1, 0], 3.4, 0, C.zinco, metal(e)); } },
    { id: 'pasta', casca: true, explode: [0, 0, 7], desenhar: (m, v, e) => { m.lathe([0, 0.3, 0], [0, 10.8, 0], [[0, 3.25], [1, 3.25]], C.pasta, fosco(e), { seg: 48 }); } },
    { id: 'mno2', explode: [0, 0, 14], desenhar: (m, v, e) => { m.cilindro([0, 0.6, 0], [0, 10.4, 0], 2.7, C.mno2, fosco(e, 4), { seg: 40 }); } },
    { id: 'carvao', explode: [0, 9, 14], desenhar: (m, v, e) => { m.cilindro([0, 1.2, 0], [0, 13.2, 0], 0.45, C.carvao, { gloss: 0.4, metal: 0.2, pattern: 3, emit: e }, { seg: 18 }); m.cilindro([0, 13.2, 0], [0, 13.7, 0], 0.7, C.latao, MAT.latao, { seg: 18 }); } },
    { id: 'tampa', explode: [0, 7, 0], desenhar: (m, v, e) => { m.cilindro([0, 11, 0], [0, 12.2, 0], 3.42, C.plastico, { ...MAT.plastico, emit: e }, { seg: 48 }); } }
  ] }),
  nicd: () => rolo({ positivo: C.niquel, negativo: C.cadmio, rotulo: C.verde }),
  nimh: () => rolo({ positivo: C.niquel, negativo: C.liga, rotulo: hex('#2b6cb0') }),
  alcalina: () => ({ raio: 13, alvo: [0, 6.5, 0], pecas: [
    { id: 'invólucro', casca: true, explode: [0, 0, 0], desenhar: (m, v, e) => {
      m.lathe([0, 0.5, 0], [0, 12.4, 0], [[0, 3.4], [1, 3.4]], C.aco, metal(e), { seg: 56 });
      m.lathe([0, 0.5, 0], [0, 8, 0], [[0, 3.46], [1, 3.46]], C.plastico, { ...MAT.plastico, emit: e }, { seg: 56 });
      m.lathe([0, 8, 0], [0, 12.4, 0], [[0, 3.46], [1, 3.46]], C.rotuloOuro, { gloss: 0.7, metal: 0.6, pattern: 0, emit: e }, { seg: 56 });
      m.anel([0, 12.4, 0], [0, 1, 0], 3.46, 0, C.aco, metal(e));
      m.cilindro([0, 12.4, 0], [0, 13.2, 0], 1.0, C.aco, MAT.cromo, { seg: 24 });
    } },
    { id: 'mno2', explode: [0, 0, 7], desenhar: (m, v, e) => { m.lathe([0, 0.8, 0], [0, 12, 0], [[0, 3.3], [1, 3.3]], C.mno2, fosco(e, 4), { seg: 48 }); m.lathe([0, 0.8, 0], [0, 12, 0], [[0, 2.5], [1, 2.5]], C.mno2, fosco(e, 4), { seg: 48 }); m.anel([0, 12, 0], [0, 1, 0], 3.3, 2.5, C.mno2, fosco(e, 4)); } },
    { id: 'separador', explode: [0, 0, 13], desenhar: (m, v, e) => { m.lathe([0, 1, 0], [0, 11.8, 0], [[0, 2.4], [1, 2.4]], C.separador, fosco(e), { seg: 40 }); } },
    { id: 'zinco', explode: [0, 0, 19], desenhar: (m, v, e) => { m.cilindro([0, 1.1, 0], [0, 11.5, 0], 2.3, hex('#b7b9bd'), { gloss: 0.3, metal: 0.4, pattern: 4, emit: e }, { seg: 40 }); } },
    { id: 'prego', explode: [0, -7, 19], desenhar: (m, v, e) => { m.cilindro([0, 0.6, 0], [0, 9.5, 0], 0.18, C.latao, { ...MAT.latao, emit: e }, { seg: 12 }); } },
    { id: 'base', explode: [0, -9, 0], desenhar: (m, v, e) => { m.cilindro([0, 0, 0], [0, 0.5, 0], 3.3, C.aco, { ...MAT.cromo, emit: e }, { seg: 48 }); } }
  ] }),
  ionlitio: () => rolo({ positivo: C.lco, negativo: C.grafite, rotulo: hex('#7b2cbf'), ids: { positivo: 'catodo', negativo: 'grafite' } }),
  atuais: () => ({ raio: 17, alvo: [0, 6.5, 0], pecas: [
    { id: 'tanquePos', explode: [-5, 0, 0], desenhar: (m, v) => { v.lathe([-9, 0, 0], [-9, 11, 0], [[0, 3.6], [1, 3.6]], C.vidro, MAT.liso, { seg: 48 }); v.anel([-9, 11, 0], [0, 1, 0], 3.6, 0, C.vidro, MAT.liso); }, liq: [{ cx: -9, cz: 0, r: 3.45, y0: 0.2, y1: 9, cor: [0.95, 0.8, 0.25], eps: 0.5, c: 1 }] },
    { id: 'tanqueNeg', explode: [5, 0, 0], desenhar: (m, v) => { v.lathe([9, 0, 0], [9, 11, 0], [[0, 3.6], [1, 3.6]], C.vidro, MAT.liso, { seg: 48 }); v.anel([9, 11, 0], [0, 1, 0], 3.6, 0, C.vidro, MAT.liso); }, liq: [{ cx: 9, cz: 0, r: 3.45, y0: 0.2, y1: 9, cor: [0.55, 0.3, 0.75], eps: 0.5, c: 1 }] },
    { id: 'celula', casca: true, explode: [0, 7, 0], desenhar: (m, v, e) => {
      m.box([0, 5, 0], [6, 8, 4], hex('#3b4252'), { gloss: 0.4, metal: 0, pattern: 7, emit: e });
      m.box([0, 5, 0], [0.15, 7.4, 3.6], hex('#e9d8a6'), fosco(e));                           // membrana
      for (const x of [-2.6, 2.6]) m.box([x, 5, 0], [0.4, 7.4, 3.6], C.carvao, fosco(e, 3)); // eletrodos de feltro de carbono
    } },
    { id: 'bombas', explode: [0, 0, 6], desenhar: (m, v, e) => {
      for (const s of [-1, 1]) {
        m.cilindro([s * 5.5, 0.3, 3.4], [s * 5.5, 2.2, 3.4], 0.9, C.plastico, { ...MAT.plastico, emit: e }, { seg: 20 });
        m.cabo([[s * 9, 1, 3.5], [s * 7, 1.2, 3.6], [s * 5.5, 2.2, 3.4], [s * 4, 4, 2.4], [s * 3, 6, 1.5]], 0.3, hex('#5c6370'), MAT.borracha, { lados: 10 });
        m.cabo([[s * 3, 8, 1.5], [s * 5, 11.5, 0.5], [s * 8, 12, 0], [s * 9, 11, 0]], 0.3, hex('#5c6370'), MAT.borracha, { lados: 10 });
      }
    } }
  ] })
};
/* célula cilíndrica enrolada (NiCd, NiMH, íon-lítio): invólucro, rolo de camadas concêntricas e tampa */
function rolo({ positivo, negativo, rotulo, ids = {} }) {
  const P = ids.positivo || 'positivo', N = ids.negativo || 'negativo';
  const camada = (m, r, cor, mat) => m.lathe([0, 1, 0], [0, 11.8, 0], [[0, r], [1, r]], cor, mat, { seg: 48 });
  return { raio: 13, alvo: [0, 6.5, 0], pecas: [
    { id: 'caixa', casca: true, explode: [0, 0, 0], desenhar: (m, v, e) => {
      m.lathe([0, 0, 0], [0, 12.4, 0], [[0, 3.4], [1, 3.4]], C.aco, metal(e), { seg: 56 });
      m.lathe([0, 0.4, 0], [0, 12, 0], [[0, 3.46], [1, 3.46]], rotulo, { gloss: 0.55, metal: 0.2, pattern: 0, emit: e }, { seg: 56 });
      m.anel([0, 0.02, 0], [0, 1, 0], 3.4, 0, C.aco, metal(e));
    } },
    { id: N, explode: [-8, 0, 0], desenhar: (m, v, e) => { for (const r of [0.9, 1.9, 2.9]) camada(m, r, negativo, { gloss: 0.3, metal: 0.4, pattern: 3, emit: e }); } },
    { id: P, explode: [8, 0, 0], desenhar: (m, v, e) => { for (const r of [1.4, 2.4, 3.25]) camada(m, r, positivo, { gloss: 0.3, metal: 0.3, pattern: 4, emit: e }); } },
    { id: 'separador', explode: [0, 0, 8], desenhar: (m, v, e) => { for (const r of [1.15, 1.65, 2.15, 2.65, 3.1]) camada(m, r, C.separador, fosco(e)); } },
    { id: 'tampa', explode: [0, 7, 0], desenhar: (m, v, e) => { m.cilindro([0, 12.2, 0], [0, 12.7, 0], 3.3, C.aco, { ...MAT.cromo, emit: e }, { seg: 48 }); m.cilindro([0, 12.7, 0], [0, 13.4, 0], 1.1, C.aco, { ...MAT.cromo, emit: e }, { seg: 24 }); } }
  ] };
}

export function create(cena, estado) {
  const E = cena.E;
  let id = estado.historia || 'volta', vista = estado.vista || 'inteiro', sel = null, legendas = estado.legendas !== false;
  let pecas = [], liq = [], mesaPeca = null, t = vista === 'explodido' ? 1 : 0, modelo = null;
  const ficha = () => HISTORIA.find((h) => h.id === id);
  const nomePeca = (pid) => ficha().pecas.find((p) => p[0] === pid)?.[1] || null;

  function montar() {
    for (const p of pecas) p.pc.release(); for (const q of liq) q.l.release();
    mesaPeca?.release();
    const m0 = new Malha(); mesa(m0, 60, 40, 0);
    mesaPeca = new PecaBancada(E, { solido: m0 });
    modelo = MODELOS[id]();
    pecas = []; liq = [];
    for (const p of modelo.pecas) {
      const m = new Malha(), v = new Malha(), emit = sel && sel === p.id ? 0.28 : 0;
      const transp = p.casca && vista !== 'inteiro';
      p.desenhar?.(transp ? v : m, v, emit);
      const pts = [...m.P, ...v.P], min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < pts.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], pts[i + k]); max[k] = Math.max(max[k], pts[i + k]); }
      for (const q of p.liq || []) { min[0] = Math.min(min[0], q.cx - q.r); max[0] = Math.max(max[0], q.cx + q.r); min[1] = Math.min(min[1], q.y0); max[1] = Math.max(max[1], q.y1); min[2] = Math.min(min[2], q.cz - q.r); max[2] = Math.max(max[2], q.cz + q.r); }
      pecas.push({ def: p, pc: new PecaBancada(E, { solido: m, vidro: v }), min, max });
      for (const q of p.liq || []) {
        const l = new Liquido(E, { cx: q.cx, cz: q.cz, r: q.r, y0: q.y0, y1: q.y1 });
        l.tingir(q.cor, q.eps || 0, q.c || 0); l.sel = sel === p.id ? 1 : 0;
        liq.push({ l, def: p });
      }
    }
  }
  montar();
  /* enquadramento: caixa de todas as peças na posição final da vista (inteira ou explodida) */
  function caixa() {
    const k = vista === 'explodido' ? 1 : 0, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of pecas) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p.min[i] + p.def.explode[i] * k); max[i] = Math.max(max[i], p.max[i] + p.def.explode[i] * k); }
    return { min, max };
  }
  const desloc = (p) => p.def.explode.map((x) => x * t);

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
    get animated() { return Math.abs(t - (vista === 'explodido' ? 1 : 0)) > 1e-3; },
    radius: () => { const { min, max } = caixa(); return Math.max(modelo.raio, 0.8 * Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2])); },
    alvo: () => { if (vista !== 'explodido') return modelo.alvo; const { min, max } = caixa(); return [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]; },
    view: () => ({ yaw: 0.5, pitch: 0.38 }),
    limites: () => [0.02, 1.42],
    minDist: () => 6,
    atualizar(novo) {
      let refazer = false;
      const trocou = !!(novo.historia && novo.historia !== id);
      let enquadrar = trocou;
      if (trocou) { id = novo.historia; sel = null; refazer = true; }
      if (novo.vista && novo.vista !== vista) { vista = novo.vista; refazer = true; enquadrar = true; }
      if (novo.selecionado !== undefined && novo.selecionado !== sel) { sel = novo.selecionado; refazer = true; }
      if (novo.legendas != null) legendas = !!novo.legendas;
      if (refazer) montar();
      if (enquadrar) { const yaw = cena.yaw, pitch = cena.pitch; cena.fit(true); if (!trocou) { cena.yaw = yaw; cena.pitch = pitch; } }
      cena.dirty = true; cena.kick();
    },
    update(dt) {
      const alvoT = vista === 'explodido' ? 1 : 0;
      if (Math.abs(t - alvoT) < 1e-3) { t = alvoT; return false; }
      t += Math.sign(alvoT - t) * Math.min(Math.abs(alvoT - t), dt * 1.6);
      return true;
    },
    draw(r) {
      mesaPeca.solido(r, m4.identity());
      for (const p of pecas) p.pc.solido(r, m4.compose(desloc(p), 0, 0, 1));
      for (const q of liq) { q.l.off = q.def.explode.map((x) => x * t); }
      const camZ = (q) => Math.hypot(r.camPos[0] - q.l.cfg.cx - q.l.off[0], r.camPos[2] - q.l.cfg.cz - q.l.off[2]);
      for (const q of [...liq].sort((a, b) => camZ(b) - camZ(a))) q.l.draw(r);
      for (const p of pecas) p.pc.vidro(r, m4.compose(desloc(p), 0, 0, 1), p.def.casca && vista !== 'inteiro' ? 0.2 : 0.14);
    },
    labels() {
      const h = ficha();
      let topo = 0; for (const p of pecas) topo = Math.max(topo, p.max[1] + desloc(p)[1]);
      const out = [{ id: 'titulo', text: h.ano.length <= 9 ? `${h.nome} · ${h.ano}` : h.nome,   // anos longos já aparecem na ficha
         pos: [0, topo + 2.2, 0], cls: 'pl-l-montagem is-maior' }];
      if (!legendas) return out;
      for (const p of pecas) {
        if (!p.def.id) continue;
        const d = desloc(p), c = [0, 1, 2].map((k) => (p.min[k] + p.max[k]) / 2 + d[k]);
        // na vista inteira as peças internas não aparecem: só a selecionada ganha legenda
        if (vista === 'inteiro' && sel !== p.def.id) continue;
        // líquido: legenda no meio da coluna, para não cair em cima da legenda do recipiente
        // (líquido estreito por dentro de um largo: legenda mais alta, para as duas não se sobreporem)
        const larg = (p.max[0] - p.min[0]) / 2, alt = p.max[1] - p.min[1];
        const pos = p.def.desenhar ? [c[0], p.max[1] + d[1] + 0.6, c[2]] : [c[0], p.min[1] + d[1] + alt * (0.2 + 0.5 * Math.max(0, 1 - larg / 4)), c[2]];
        out.push({ id: `p-${p.def.id}`, text: nomePeca(p.def.id), pos, cls: `pl-l-metal${sel === p.def.id ? ' is-sel' : ''}` });
      }
      return out;
    },
    pick(r) {
      let melhor = null;
      for (const p of pecas) {
        if (!p.def.id) continue;
        const d = desloc(p), tt = raioCaixa(r.ray, p.min.map((x, k) => x + d[k]), p.max.map((x, k) => x + d[k]));
        // casca transparente não "esconde" o que está dentro: a peça interna mais próxima ganha
        const peso = p.def.casca && vista !== 'inteiro' ? 1e3 : 0;
        if (tt >= 0 && (!melhor || tt + peso < melhor.t)) melhor = { parte: p.def.id, t: tt + peso };
      }
      return melhor ? { parte: melhor.parte } : null;
    },
    stats: () => ({ historia: id, vista, pecas: pecas.filter((p) => p.def.id).map((p) => p.def.id), t, selecionado: sel }),
    dispose() { for (const p of pecas) p.pc.release(); for (const q of liq) q.l.release(); mesaPeca?.release(); }
  };
  return api;
}
