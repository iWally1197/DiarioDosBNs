/* Diário dos BNs — Laboratório de Pilhas: a pilha em 3D sobre a mesa.
   Escala: 1 unidade = 1 cm. Tampo da mesa em y = 0; a frente da mesa olha para +z.
   Montagem como na imagem de referência: dois béqueres lado a lado, ponte salina em U invertido mergulhada nas
   duas soluções, chapas presas por garras jacaré e fios por cima — aqui os fios descem até um multímetro digital
   atrás, entre os béqueres (COM/preto no eletrodo 1, V/vermelho no eletrodo 2).
   O desenho só LÊ o resultado de quimica/pilha.js; nenhum valor é calculado aqui.
   Interface do modelo para a Cena: radius, alvo, view, limites, minDist, update, draw, labels, pick, atualizar,
   stats, dispose. */
import { m4 } from '../../cosmos/engine.js';
import { BillboardSet } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261203-1';
import { Malha, Peca, MAT, hex } from '../../laboratorio-quimica-experimentos-atomicos/malha.js?v=atomicos-20261203-1';
import { Liquido } from './liquido.js?v=pilhas-20261217-4';
import { METAIS, PONTES, VOLUME_L } from '../quimica/dados.js?v=pilhas-20261217-4';
import { fmt, fmtC } from '../quimica/pilha.js?v=pilhas-20261217-4';

/* ---------- medidas (cm) ---------- */
const R_INT = 4.3 - 0.16;
export const MED = {
  // béquer de 600 mL (Ø ≈ 8,6 cm); altura do líquido para VOLUME_L (400 mL) acima do fundo grosso de 0,35 cm
  bequer: { r: 4.3, h: 12, parede: 0.16, liquido: 0.37 + VOLUME_L * 1000 / (Math.PI * R_INT ** 2) },
  chapa: { w: 3, h: 15, e: 0.22, y0: 2 },                  // chapa de 3 × 15 cm, 6,5 cm mergulhados
  ponte: { r: 0.6, perna: 2.9, base: 3.2, topo: 16.5 },
  sep: 11,                                                  // centro de cada béquer em x = ±11
  volt: { z: -10.5, w: 10, h: 9, d: 6 }
};
const B = MED.bequer, CH = MED.chapa, PT = MED.ponte, V = MED.volt;
const CARGA = { x: 23, z: -3 };
const fmtR = (R) => (R >= 1000 ? `${fmt(R / 1000, R >= 10000 ? 0 : 1)} kΩ` : `${fmt(R, R < 10 ? 1 : 0)} Ω`);
const fmtCv = (c) => (c >= 0.001 ? fmtC(c) : c > 0 ? c.toExponential(1).replace('.', ',').replace('e-', '·10⁻') : '0');

/* luzes da bancada (as luminárias do teto dos Experimentos atômicos ficariam longe demais nesta escala) */
export const LUZES = { lamp: [-22, 34, 26, 26, 30, 18, 0, 22, -30], cor: [2.2, 2.12, 1.98, 1.45, 1.5, 1.62, 0.9, 0.92, 1.0], amb: 1.25 };
/* luzes para uma mesa mais larga (comparação): posições afastadas e intensidade compensada (atenuação 1/(1 + 0,0011·d²)) */
export function luzesLargas(meia) {
  const k = Math.max(1, meia / 26);
  return { lamp: [-meia * 0.85, 34 + 6 * k, 30, meia * 0.85, 32 + 6 * k, 22, 0, 26 + 4 * k, -32], cor: LUZES.cor.map((c) => c * (1 + 0.55 * (k - 1))), amb: 1.25 };
}
export class PecaBancada extends Peca {
  constructor(E, malhas, luzes = LUZES) { super(E, malhas); this.luzes = luzes; }
  uniforms(r, model) { const Lz = this.luzes; return { ...r.common, uModel: model, uLamp: Lz.lamp, uLampCol: Lz.cor, uAmb: Lz.amb }; }
}

/* ---------- curvas ---------- */
export function catmull(pts, passos = 10) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    for (let k = 0; k < passos; k++) {
      const t = k / passos, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((j) => 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}
const comprimento = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); return L; };
export function pontoNa(pts, s) {
  // s de 0 a 1 ao longo do comprimento
  const L = comprimento(pts) * Math.min(Math.max(s, 0), 1);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (acc + d >= L) { const t = d ? (L - acc) / d : 0; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    acc += d;
  }
  return pts[pts.length - 1].slice();
}

/* ---------- geometria de uma célula (x0 = centro da montagem) ---------- */
export function layout(x0 = 0) {
  const cx = { 1: x0 - MED.sep, 2: x0 + MED.sep };
  const ex = { 1: cx[1] - 1.8, 2: cx[2] + 1.8 };                    // chapas do lado de fora, ponte do lado de dentro
  const px = { 1: cx[1] + PT.perna, 2: cx[2] - PT.perna };
  const topoChapa = CH.y0 + CH.h;
  const garra = { 1: [ex[1], topoChapa + 0.4, 0], 2: [ex[2], topoChapa + 0.4, 0] };
  const jack = { 1: [x0 - 3.6, 1.7, V.z + V.d / 2 + 0.25], 2: [x0 + 3.6, 1.7, V.z + V.d / 2 + 0.25] };
  const lado = (k) => (k === 1 ? -1 : 1);
  const fio = {};
  for (const k of [1, 2]) {
    const s = lado(k), g = garra[k], j = jack[k];
    fio[k] = catmull([
      [g[0], g[1] + 1.1, g[2]], [g[0] + s * 0.3, g[1] + 4.2, g[2] - 1.2], [x0 + s * 9.5, g[1] + 5.2, -5.5],
      [x0 + s * 6.6, 9.5, V.z + 1.5], [x0 + s * 6.0, 3.2, V.z + V.d / 2 + 1.6], [j[0] + s * 0.4, j[1] + 0.2, j[2] + 1.4], [j[0], j[1], j[2] + 0.6]
    ], 12);
  }
  const ponte = catmull([
    [px[1], PT.base, 0], [px[1], PT.topo - 2.5, 0], [px[1] + 0.7, PT.topo - 0.6, 0], [px[1] + 2.4, PT.topo, 0],
    [px[2] - 2.4, PT.topo, 0], [px[2] - 0.7, PT.topo - 0.6, 0], [px[2], PT.topo - 2.5, 0], [px[2], PT.base, 0]
  ], 10);
  return { x0, cx, ex, px, garra, jack, fio, ponte, topoChapa };
}

export const VIDRO = hex('#dbe9f3');
export const PRETO = hex('#1b1d21'), VERMELHO = hex('#c4302b');

export function mesa(m, larg = 78, prof = 44, zc = -2) {
  m.box([0, -1, zc], [larg, 2, prof], hex('#3a4350'), { gloss: 0.32, metal: 0, pattern: 2 });   // tampo com grade de 6 cm
  m.box([0, -0.05, zc + prof / 2 - 0.1], [larg + 0.2, 2.1, 0.4], hex('#2a3038'), MAT.liso);       // borda frontal
  const xp = larg / 2 - 3, z0 = zc - prof / 2 + 3, z1 = zc + prof / 2 - 3;
  for (const [x, z] of [[-xp, z0], [xp, z0], [-xp, z1], [xp, z1]]) m.box([x, -32, z], [3, 60, 3], hex('#2a3038'), MAT.metal);
}
export function bequer(v, m, cx) {
  const { r, h, parede } = B;
  v.lathe([cx, 0, 0], [cx, h, 0], [[0, r], [0.97, r], [1, r + 0.12]], VIDRO, MAT.liso, { seg: 72 });
  v.lathe([cx, 0.35, 0], [cx, h, 0], [[0, r - parede], [1, r - parede]], VIDRO, MAT.liso, { seg: 72 });
  v.anel([cx, 0.02, 0], [0, 1, 0], r, 0, VIDRO, MAT.liso, { seg: 72 });
  v.anel([cx, h, 0], [0, 1, 0], r + 0.12, r - parede, VIDRO, MAT.liso, { seg: 72 });
  // bico
  v.lathe([cx - r + 0.2, h - 0.6, 0.0], [cx - r - 0.35, h + 0.15, 0], [[0, 0.5], [1, 0.75]], VIDRO, MAT.liso, { seg: 16, tampas: false });
  // graduação (100 a 500 mL) voltada para a frente
  const ang = Math.PI / 2 - 0.55;
  for (let i = 1; i <= 5; i++) {
    const y = 0.35 + i * 100 / (Math.PI * (r - parede) ** 2), x = cx + Math.cos(ang) * (r + 0.01), z = Math.sin(ang) * (r + 0.01);
    m.box([x, y, z], [1.1, 0.06, 0.02], hex('#f2f4f6'), MAT.liso, { rotY: -ang + Math.PI / 2 });
  }
}
/* chapa: parte seca (não reage) + parte mergulhada, cujo volume segue a massa calculada pela simulação.
   perda: fração da parte mergulhada já oxidada (ânodo) · ganho: metal depositado / massa inicial (cátodo) */
export function chapa(m, x, metal, sel, { perda = 0, ganho = 0 } = {}) {
  const M = METAIS[metal], yL = B.liquido;
  const mat = { gloss: M.brilho, metal: 1, pattern: 3, emit: sel ? 0.18 : 0 };
  m.box([x, (yL + CH.y0 + CH.h) / 2, 0], [CH.w, CH.y0 + CH.h - yL, CH.e], M.cor3d, mat);
  const hM = yL - CH.y0, f = Math.max(0.02, 1 - perda), k = Math.sqrt(f);       // volume ∝ f: largura e espessura × √f
  if (perda > 0.002) {
    const corr = M.cor3d.map((v) => v * (1 - Math.min(0.45, perda * 0.9)));      // superfície corroída: fosca e mais escura
    m.box([x, CH.y0 + hM / 2, 0], [CH.w * k, hM, CH.e * k], corr, { gloss: 0.18, metal: 0.6, pattern: 7, emit: mat.emit });
  } else m.box([x, CH.y0 + hM / 2, 0], [CH.w, hM, CH.e], M.cor3d, mat);
  if (ganho > 0.002) {
    const g = Math.sqrt(1 + ganho), dep = M.cor3d.map((v) => v * 0.78);          // depósito: mesmo metal, cristalino e fosco
    m.box([x, CH.y0 + hM / 2 - 0.02, 0], [CH.w * g + 0.02, hM + 0.04, CH.e * g + 0.02], dep, { gloss: 0.12, metal: 0.55, pattern: 7, emit: mat.emit });
  }
}
export function garraJacare(m, p, cor, sel) {
  const mat = { gloss: 0.85, metal: 1, pattern: 0, emit: sel ? 0.15 : 0 };
  const [x, y, z] = p;
  m.box([x, y + 0.2, z + 0.32], [1.1, 1.8, 0.18], hex('#b9bec5'), mat);
  m.box([x, y + 0.2, z - 0.32], [1.1, 1.8, 0.18], hex('#b9bec5'), mat);
  for (let i = 0; i < 4; i++) m.box([x - 0.4 + i * 0.27, y - 0.62, 0], [0.1, 0.18, 0.5], hex('#9aa0a8'), mat);
  m.cilindro([x, y + 0.9, z - 0.5], [x, y + 0.9, z + 0.5], 0.28, hex('#8d939b'), mat, { seg: 14 });
  m.cilindro([x, y + 1.1, z], [x, y + 2.3, z], 0.42, cor, { gloss: 0.4, metal: 0, pattern: 7, emit: sel ? 0.15 : 0 }, { seg: 16 });
}
export function multimetro(m, x0, sel) {
  const emit = sel ? 0.12 : 0;
  const zf = V.z + V.d / 2;
  m.box([x0, V.h / 2, V.z], [V.w, V.h, V.d], hex('#e2b13c'), { gloss: 0.4, metal: 0, pattern: 7, emit });            // capa amarela
  m.box([x0, V.h / 2, zf + 0.05], [V.w - 1, V.h - 1, 0.1], hex('#24272d'), { gloss: 0.5, metal: 0, pattern: 0, emit }); // painel
  m.box([x0, 6.6, zf + 0.13], [7.2, 2.7, 0.06], hex('#9fb09a'), { gloss: 0.7, metal: 0, pattern: 0, emit: 0.22 });     // visor de cristal líquido
  m.cilindro([x0, 3.3, zf + 0.1], [x0, 3.3, zf + 0.75], 1.25, hex('#3a3e45'), MAT.plastico, { seg: 28 });               // seletor
  m.box([x0, 3.3 + 0.75, zf + 0.78], [0.25, 1.1, 0.08], hex('#e6e8ea'), MAT.liso);
  for (const [k, cor] of [[1, PRETO], [2, VERMELHO]]) {
    const xj = x0 + (k === 1 ? -3.6 : 3.6);
    m.cilindro([xj, 1.7, zf + 0.1], [xj, 1.7, zf + 0.3], 0.55, cor, MAT.plastico, { seg: 20 });
    m.cilindro([xj, 1.7, zf + 0.3], [xj, 1.7, zf + 1.3], 0.32, cor, MAT.plastico, { seg: 16 });   // plugue banana
  }
}

/* peças de uma célula (o que muda com a montagem): chapas, garras, fios, multímetro e ponte.
   sel: parte selecionada · simu: estado da simulação (massa das chapas) · invertido: cabos trocados
   pecas: quais peças existem (montagem livre); por padrão, todas */
export function celula(m, v, L, metais, { sel = null, papeis = {}, simu = null, invertido = false, pecas = null } = {}) {
  const tem = (k) => !pecas || pecas[k] !== false;
  const tr = (k) => (!simu ? {} : papeis.anodo === k ? { perda: simu.perdaAnodo } : papeis.catodo === k ? { ganho: simu.ganhoCatodo } : {});
  const corFio = (k) => ((k === 1) !== !!invertido ? PRETO : VERMELHO);
  for (const k of [1, 2]) {
    const x = pecas?.[`x${k}`] ?? L.ex[k];
    if (tem(`eletrodo${k}`)) chapa(m, x, metais[k], sel === `eletrodo${k}`, tr(k));
    if (tem(`eletrodo${k}`) && tem(`fio${k}`)) {
      garraJacare(m, L.garra[k], corFio(k), sel === `fio${k}`);
      m.cabo(L.fio[k], sel === `fio${k}` ? 0.3 : 0.22, corFio(k), { gloss: 0.45, metal: 0, pattern: 7, emit: sel === `fio${k}` ? 0.25 : 0 }, { lados: 10 });
    }
  }
  if (tem('voltimetro')) multimetro(m, L.x0, sel === 'voltimetro');
  if (tem('ponte')) {
    // ponte salina: tubo de vidro, gel do eletrólito por dentro e tampões de algodão nas pontas
    v.cabo(L.ponte, PT.r, VIDRO, MAT.liso, { lados: 18 });
    const gel = sel === 'ponte' ? hex('#fff1c4') : hex('#e9eef2');
    m.cabo(L.ponte.slice(3, -3), PT.r - 0.16, gel, { gloss: 0.15, metal: 0, pattern: 0, emit: sel === 'ponte' ? 0.25 : 0.05 }, { lados: 12 });
    for (const k of [1, 2]) m.cilindro([L.px[k], PT.base - 0.05, 0], [L.px[k], PT.base + 0.9, 0], PT.r - 0.1, hex('#f4f2ec'), { gloss: 0.05, metal: 0, pattern: 7 }, { seg: 14 });
  }
}
/* cor e absortividade da solução de um béquer (null = incolor) */
export function corSolucao(metal, anion) {
  const M = METAIS[metal];
  return { cor: M.cor.cation ? (anion === 'cloreto' && M.cor.comCloreto ? M.cor.comCloreto : M.cor.cation) : null, eps: M.cor.eps || 0 };
}

/* caixa de resistência e interruptor de faca, em paralelo com o multímetro (ligados aos mesmos bornes) */
function carga(m, x0, ligado, sel) {
  // à direita do béquer 2, para não ficar escondida atrás dele
  const emit = sel ? 0.15 : 0, cx = x0 + CARGA.x, z = CARGA.z;
  m.box([cx, 1.6, z], [6.4, 3.2, 4.4], hex('#2e3440'), { gloss: 0.35, metal: 0, pattern: 7, emit });
  m.box([cx, 3.25, z], [6.0, 0.1, 4.0], hex('#cdd2d8'), { gloss: 0.5, metal: 0.4, pattern: 0, emit });
  m.cilindro([cx - 1.6, 3.3, z + 0.6], [cx - 1.6, 3.9, z + 0.6], 0.9, hex('#1f2228'), MAT.plastico, { seg: 24 });   // botão do valor de R
  m.box([cx - 1.6, 3.95, z + 1.2], [0.18, 0.06, 0.7], hex('#e6e8ea'), MAT.liso);
  // interruptor: base, dois contatos e a alavanca (fechada = deitada nos contatos)
  m.box([cx + 1.4, 3.4, z], [2.6, 0.25, 1.6], hex('#5a3b22'), { gloss: 0.3, metal: 0, pattern: 6, emit });
  for (const dx of [-0.8, 0.8]) m.box([cx + 1.4 + dx, 3.85, z], [0.3, 0.7, 0.5], hex('#c9a45c'), MAT.latao);
  const piv = [cx + 0.6, 3.9, z], ang = ligado ? 0.04 : 1.05, L2 = 1.9;
  m.cabo([piv, [piv[0] + Math.cos(ang) * L2, piv[1] + Math.sin(ang) * L2, z]], 0.12, hex('#c9a45c'), MAT.latao, { lados: 8 });
  m.cilindro([piv[0] + Math.cos(ang) * L2, piv[1] + Math.sin(ang) * L2, z], [piv[0] + Math.cos(ang) * (L2 + 0.9), piv[1] + Math.sin(ang) * (L2 + 0.9), z], 0.24, hex('#1b1d21'), MAT.plastico, { seg: 12 });
  // fios até os bornes do multímetro, por trás do béquer 2
  const zf = V.z + V.d / 2 + 0.25;
  m.cabo(catmull([[cx - 3.2, 2.2, z - 1.4], [cx - 6, 2.0, z - 4.5], [x0 + 9, 2.0, V.z - 1], [x0 + 6, 2.2, zf + 1.5], [x0 + 3.6, 1.7, zf + 0.9]], 10), 0.13, hex('#c4302b'), { gloss: 0.45, metal: 0, pattern: 7 }, { lados: 8 });
  m.cabo(catmull([[cx - 3.2, 2.6, z - 0.4], [cx - 6.5, 5.5, z - 5.5], [x0 + 6, 10.5, V.z - 3.6], [x0 - 5.5, 9.8, V.z - 1], [x0 - 5.6, 3.0, zf + 1.4], [x0 - 3.6, 1.7, zf + 0.9]], 12), 0.13, hex('#1b1d21'), { gloss: 0.45, metal: 0, pattern: 7 }, { lados: 8 });
}

/* ---------- o modelo da Cena ---------- */
export function create(cena, estado) {
  const E = cena.E;
  let res = estado.resultado, sel = null, fluxo = !!estado.fluxo, legendas = estado.legendas !== false;
  let simu = estado.simulacao || null;   // estado da simulação no tempo (etapa 2)
  let chaveMovel = '';
  let L = layout(0);
  let fixo = null, movel = null;
  const liq = {
    1: new Liquido(E, { cx: L.cx[1], r: B.r - B.parede - 0.02, y0: 0.37, y1: B.liquido }),
    2: new Liquido(E, { cx: L.cx[2], r: B.r - B.parede - 0.02, y0: 0.37, y1: B.liquido })
  };
  const particulas = new BillboardSet(E, 400);
  let fase = 0;

  function montarFixo() {
    fixo?.release();
    const m = new Malha(), v = new Malha();
    mesa(m);
    bequer(v, m, L.cx[1]); bequer(v, m, L.cx[2]);
    fixo = new PecaBancada(E, { solido: m, vidro: v });
  }
  function montarMovel() {
    movel?.release();
    const m = new Malha(), v = new Malha();
    const e = res.entrada;
    celula(m, v, L, { 1: e.e1.metal, 2: e.e2.metal }, { sel, papeis: { anodo: res.anodo, catodo: res.catodo }, simu, invertido: res.invertidoCabos });
    carga(m, L.x0, !!simu?.ligado, sel === 'carga');
    movel = new PecaBancada(E, { solido: m, vidro: v });
  }
  function tingir() {
    for (const k of [1, 2]) {
      const e = res.entrada[`e${k}`], { cor, eps } = corSolucao(e.metal, e.anion);
      liq[k].tingir(cor, eps, e.c);
      liq[k].sel = sel === `solucao${k}` ? 1 : 0;
    }
  }
  montarFixo(); montarMovel(); chaveMovel = ''; tingir();

  /* ---------- partículas que mostram o SENTIDO (não a quantidade) ---------- */
  function caminhoEletrons() {
    if (!res.anodo) return null;
    const a = L.fio[res.anodo], c = L.fio[res.catodo];
    return [...a, ...c.slice().reverse()];   // garra do ânodo → multímetro → garra do cátodo
  }
  const correndo = () => !!(simu?.ligado && simu.I > 0 && simu.rodando);
  const mostrarFluxo = () => (fluxo || correndo()) && !!res.anodo;
  function desenharParticulas(r) {
    particulas.clear();
    if (!mostrarFluxo()) return;
    const cam = caminhoEletrons();
    const N = 26;
    for (let i = 0; i < N; i++) {
      const s = ((i / N) + fase * 0.09) % 1;
      particulas.add(pontoNa(cam, s), 0.45, [1.0, 0.86, 0.3, 0.95], 0);
    }
    // íons da ponte: cátions para o lado do cátodo, ânions para o lado do ânodo (ponte desenhada do eletrodo 1 ao 2)
    const P = PONTES[res.entrada.ponte];
    const paraDois = res.catodo === 2;
    const M = 9;
    for (let i = 0; i < M; i++) {
      const s0 = ((i / M) + fase * 0.035) % 1;
      const sc = paraDois ? s0 : 1 - s0, sa = paraDois ? 1 - ((s0 + 0.5) % 1) : (s0 + 0.5) % 1;
      if (P.ions[0]) particulas.add(pontoNa(L.ponte, 0.08 + sc * 0.84), 0.5, [1.0, 0.55, 0.32, 1], 1);
      if (P.ions[1]) particulas.add(pontoNa(L.ponte, 0.08 + sa * 0.84), 0.5, [0.45, 0.72, 1.0, 1], 2);
    }
  }

  /* ---------- seleção por raio ---------- */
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
  /* distância entre o raio e cada segmento da curva (pontos mais próximos entre duas retas, com o segmento limitado) */
  function raioCurva(ray, pts, raio) {
    const o = ray.origin, d = ray.dir;
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    let best = -1;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], u = [pts[i][0] - a[0], pts[i][1] - a[1], pts[i][2] - a[2]], w = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
      const uu = dot(u, u), ud = dot(u, d), uw = dot(u, w), dw = dot(d, w), den = uu - ud * ud;
      let sg = den > 1e-9 ? (uw - ud * dw) / den : 0;            // parâmetro no segmento
      sg = Math.min(1, Math.max(0, sg));
      const p = [a[0] + u[0] * sg, a[1] + u[1] * sg, a[2] + u[2] * sg];
      const t = dot([p[0] - o[0], p[1] - o[1], p[2] - o[2]], d);  // parâmetro no raio
      if (t < 0) continue;
      const dist = Math.hypot(o[0] + d[0] * t - p[0], o[1] + d[1] * t - p[1], o[2] + d[2] * t - p[2]);
      if (dist < raio && (best < 0 || t < best)) best = t;
    }
    return best;
  }
  const partes = () => {
    const lista = [];
    for (const k of [1, 2]) {
      lista.push({ parte: `eletrodo${k}`, t: (ray) => raioCaixa(ray, [L.ex[k] - CH.w / 2 - 0.15, CH.y0, -0.4], [L.ex[k] + CH.w / 2 + 0.15, L.topoChapa, 0.4]), prioridade: 2 });
      lista.push({ parte: `fio${k}`, t: (ray) => Math.min(...[raioCurva(ray, L.fio[k], 0.75), raioCaixa(ray, [L.garra[k][0] - 0.7, L.garra[k][1] - 0.9, -0.6], [L.garra[k][0] + 0.7, L.garra[k][1] + 2.4, 0.6])].map((x) => (x < 0 ? Infinity : x))), prioridade: 2 });
      lista.push({ parte: `solucao${k}`, t: (ray) => raioCaixa(ray, [L.cx[k] - B.r, 0, -B.r], [L.cx[k] + B.r, B.h, B.r]), prioridade: 0 });
    }
    lista.push({ parte: 'ponte', t: (ray) => raioCurva(ray, L.ponte, 1.0), prioridade: 1 });
    lista.push({ parte: 'carga', t: (ray) => raioCaixa(ray, [L.x0 + CARGA.x - 3.3, 0, CARGA.z - 2.3], [L.x0 + CARGA.x + 3.3, 5.6, CARGA.z + 2.3]), prioridade: 1 });
    lista.push({ parte: 'voltimetro', t: (ray) => raioCaixa(ray, [L.x0 - V.w / 2, 0, V.z - V.d / 2], [L.x0 + V.w / 2, V.h, V.z + V.d / 2 + 1.4]), prioridade: 1 });
    return lista;
  };

  const api = {
    get animated() { return mostrarFluxo(); },
    radius: () => 24.5,
    alvo: () => [3, 7.5, -1.5],
    view: () => ({ yaw: 0.18, pitch: 0.3 }),
    limites: () => [0.02, 1.42],
    minDist: () => 9,
    atualizar(novo) {
      const antes = res;
      res = novo.resultado ?? res;
      if (novo.fluxo != null) fluxo = !!novo.fluxo;
      if (novo.legendas != null) legendas = !!novo.legendas;
      if (novo.selecionado !== undefined) sel = novo.selecionado;
      if (novo.simulacao !== undefined) simu = novo.simulacao;
      // reconstrói as peças móveis só quando algo visível mudou (a massa das chapas em passos de 0,2 %)
      const chave = [sel, res.entrada.e1.metal, res.entrada.e2.metal, res.invertidoCabos, res.anodo, simu?.ligado, Math.round((simu?.perdaAnodo || 0) * 500), Math.round((simu?.ganhoCatodo || 0) * 500)].join('|');
      if (chave !== chaveMovel) { chaveMovel = chave; montarMovel(); }
      tingir();
      cena.dirty = true; cena.kick();
    },
    update(dt) {
      if (!mostrarFluxo()) return false;
      // com corrente de verdade a velocidade cresce com log(I); sem corrente, ritmo fixo só para mostrar o sentido
      const v = correndo() ? Math.min(2.2, Math.max(0.35, 0.9 + 0.35 * Math.log10(simu.I / 1e-3))) : 1;
      fase += dt * v; return true;
    },
    draw(r) {
      const I = m4.identity();
      fixo.solido(r, I); movel.solido(r, I);
      // líquidos: o de trás primeiro
      const cx = r.camPos[0], ordem = Math.abs(cx - L.cx[1]) > Math.abs(cx - L.cx[2]) ? [1, 2] : [2, 1];
      for (const k of ordem) liq[k].draw(r);
      movel.vidro(r, I, 0.16); fixo.vidro(r, I, 0.1);
      desenharParticulas(r);
      particulas.draw(r, I, { additive: false });
    },
    labels() {
      const vis = api.visor();
      const out = [{ id: 'visor', text: vis.texto, pos: vis.pos, cls: `pl-visor${res.confiavel ? '' : ' is-duvida'}` }];
      if (!legendas) return out;
      const e = res.entrada;
      for (const k of [1, 2]) {
        const M = METAIS[e[`e${k}`].metal];
        const papel = res.anodo === k ? 'ânodo · oxidação' : res.catodo === k ? 'cátodo · redução' : 'sem reação';
        out.push({ id: `metal${k}`, text: `${M.sim} — ${M.nome}`, pos: [L.ex[k], L.topoChapa + 4.4, 0], cls: 'pl-l-metal' });
        out.push({ id: `papel${k}`, text: papel, pos: [L.ex[k], L.topoChapa + 3.1, 0], cls: `pl-l-papel ${res.anodo === k ? 'is-anodo' : res.catodo === k ? 'is-catodo' : ''}` });
        if (res.polos) out.push({ id: `polo${k}`, text: `polo ${res.polos[k] === '+' ? 'positivo (+)' : 'negativo (−)'}`, pos: [L.ex[k] + (k === 1 ? -3.4 : 3.4), CH.y0 + CH.h - 3, 0], cls: `pl-l-polo ${res.polos[k] === '+' ? 'is-mais' : 'is-menos'}` });
        out.push({ id: `sol${k}`, text: `${res.sais[k].formula}(aq) · [${res.sais[k].cation.formula}] = ${fmtCv(e[`e${k}`].c)} mol/L`, pos: [L.cx[k], 1.6, B.r + 0.4], cls: 'pl-l-sol', dy: 0 });
      }
      out.push({ id: 'carga', text: `Carga ${simu ? fmtR(simu.R) : ''} · ${simu?.ligado ? 'circuito fechado' : 'interruptor aberto'}`, pos: [L.x0 + CARGA.x, 7.2, CARGA.z], cls: `pl-l-carga${simu?.ligado ? ' is-ligada' : ''}` });
      out.push({ id: 'ponte', text: `Ponte salina · ${PONTES[e.ponte].formula}`, pos: [L.x0, PT.topo + 1.6, 0], cls: 'pl-l-ponte' });
      out.push({ id: 'com', text: 'COM', pos: [L.x0 - 3.6, 0.55, V.z + V.d / 2 + 0.2], cls: 'pl-l-borne' });
      out.push({ id: 'vborne', text: 'V', pos: [L.x0 + 3.6, 0.55, V.z + V.d / 2 + 0.2], cls: 'pl-l-borne' });
      if (mostrarFluxo()) {
        const cam = caminhoEletrons();
        out.push({ id: 'eletrons', text: 'e⁻ pelo fio', pos: pontoNa(cam, 0.2), cls: 'pl-l-fluxo', dy: -150 });
      }
      return out;
    },
    /* visor do multímetro: sempre visível (é a leitura, não uma legenda); 3 casas como num multímetro de 2000 contagens */
    visor() { const v = simu ? simu.leitura : res.leituraV; return { pos: [L.x0, 6.6, V.z + V.d / 2 + 0.2], texto: `${v < 0 ? '−' : ''}${fmt(Math.abs(v), 3)} V` }; },
    pick(r) {
      let melhor = null;
      for (const p of partes()) {
        const t = p.t(r.ray);
        // peças dentro do béquer (chapa, ponte) ganham do béquer; entre iguais, a mais próxima
        if (t >= 0 && t !== Infinity && (!melhor || p.prioridade > melhor.prioridade || (p.prioridade === melhor.prioridade && t < melhor.t))) melhor = { parte: p.parte, t, prioridade: p.prioridade };
      }
      return melhor ? { parte: melhor.parte } : null;
    },
    stats: () => ({ selecionado: sel, fluxo, triangulos: (fixo?.tri || 0) + (movel?.tri || 0) }),
    layout: () => L,
    dispose() { fixo?.release(); movel?.release(); liq[1].release(); liq[2].release(); particulas.release(); }
  };
  return api;
}
