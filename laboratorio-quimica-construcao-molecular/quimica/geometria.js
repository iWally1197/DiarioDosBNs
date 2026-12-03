/* Diário dos BNs — Construção Molecular 3D: geometria molecular (modelo VSEPR) e organização automática.
   Domínios eletrônicos de cada átomo: ligações (uma por vizinho, qualquer que seja a ordem), pares isolados,
   “vagas” (ligações ainda por fazer, numa molécula em construção) e o elétron desemparelhado dos radicais.
   • Até 4 domínios: os domínios se repelem sobre uma esfera; pares isolados e ligações múltiplas ocupam
     mais espaço (pesos maiores). Isso reproduz as tendências medidas: H₂O ≈ 104°, NH₃ ≈ 107°, H₂C=O ≈ 117°.
   • 5 a 7 domínios: modelos-padrão do VSEPR (bipirâmide trigonal, octaedro, bipirâmide pentagonal) com as
     distorções típicas causadas pelos pares isolados (gangorra, forma de T, pirâmide quadrada…). A simples
     repulsão de pontos não acerta onde ficam os pares isolados nesses casos.
   O relaxador move os átomos aos poucos até os comprimentos de ligação e as direções previstas. */
import { comprimentoLigacao, raioIonico, raioVdW, massa, raioCovalente } from './dados.js?v=construcao-20261203-2';

const v = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  sc: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
};
export { v as vet };
export const angulo = (a, b) => Math.acos(Math.max(-1, Math.min(1, v.dot(v.norm(a), v.norm(b))))) * 180 / Math.PI;
const perp = (a) => v.norm(Math.abs(a[0]) < 0.8 ? v.cross(a, [1, 0, 0]) : v.cross(a, [0, 1, 0]));
function rodr(x, k, a) { // gira x em torno do eixo unitário k
  const c = Math.cos(a), s = Math.sin(a);
  return v.add(v.add(v.sc(x, c), v.sc(v.cross(k, x), s)), v.sc(k, v.dot(k, x) * (1 - c)));
}

export const PESO = { par: 1.3, vaga: 1.0, livre: 0.6, 1: 1.0, 1.5: 1.075, 2: 1.15, 3: 1.3, ionica: 1.0 };

/* ---------- nomes das geometrias ---------- */
const NOMES = {
  '2-0': ['linear', 'Linear', '180°'],
  '3-0': ['trigonal-plana', 'Trigonal plana', '120°'],
  '3-1': ['angular', 'Angular', 'menor que 120° (≈ 117–119°)'],
  '4-0': ['tetraedrica', 'Tetraédrica', '109,5°'],
  '4-1': ['piramidal', 'Piramidal trigonal', 'menor que 109,5° (≈ 107°)'],
  '4-2': ['angular', 'Angular', 'bem menor que 109,5° (≈ 104,5°)'],
  '5-0': ['bipiramidal-trigonal', 'Bipiramidal trigonal', '90°, 120° e 180°'],
  '5-1': ['gangorra', 'Gangorra (tetraedro distorcido)', '≈ 87° e ≈ 102° (distorcidos pelo par isolado)'],
  '5-2': ['forma-t', 'Em forma de T', 'pouco menos de 90° (≈ 87,5°) e ≈ 175°'],
  '5-3': ['linear', 'Linear', '180°'],
  '6-0': ['octaedrica', 'Octaédrica', '90° e 180°'],
  '6-1': ['piramidal-quadrada', 'Piramidal quadrada', 'pouco menos de 90° (≈ 85°)'],
  '6-2': ['quadrado-plana', 'Quadrado plana', '90° e 180°'],
  '7-0': ['bipiramidal-pentagonal', 'Bipiramidal pentagonal', '72°, 90° e 180°']
};
const ARRANJO = { 2: 'linear', 3: 'trigonal plano', 4: 'tetraédrico', 5: 'bipiramidal trigonal', 6: 'octaédrico', 7: 'bipiramidal pentagonal' };
const HIBR = { 2: 'sp', 3: 'sp²', 4: 'sp³' };
export function nomeGeometria(nViz, L, livre = 0) {
  if (nViz <= 1) return null;
  const SN = nViz + L + (livre ? 1 : 0);
  const k = `${SN}-${L + (livre ? 1 : 0)}`;
  const n = NOMES[k];
  if (!n) return { chave: 'outra', nome: `${nViz} ligações e ${L} pares isolados`, angulos: '', SN, arranjo: ARRANJO[SN] || '', hibr: null };
  const nome = livre && n[0] === 'angular' ? 'Angular (radical)' : n[1];
  return { chave: n[0], nome, angulos: livre ? 'maior que 120° (o elétron desemparelhado ocupa menos espaço que um par)' : n[2], SN, arranjo: ARRANJO[SN], hibr: HIBR[SN] || null };
}

/* ---------- direções dos domínios ---------- */
/* repulsão sobre a esfera (até 4 domínios). doms: [{u, w, fixo}] — altera u no lugar */
function repelir(doms, passos = 12, k = 0.18) {
  const n = doms.length;
  if (n < 2) return;
  for (let it = 0; it < passos; it++) {
    const F = doms.map(() => [0, 0, 0]);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const d = v.sub(doms[i].u, doms[j].u);
      const L2 = Math.max(v.dot(d, d), 1e-4);
      const f = doms[i].w * doms[j].w / (L2 * L2); // potencial ∝ 1/r²
      for (let c = 0; c < 3; c++) { F[i][c] += f * d[c]; F[j][c] -= f * d[c]; }
    }
    let mx = 0;
    for (let i = 0; i < n; i++) { const r = v.dot(F[i], doms[i].u); F[i] = v.sub(F[i], v.sc(doms[i].u, r)); mx = Math.max(mx, v.len(F[i]) / doms[i].w); }
    if (mx < 1e-6) break;
    const step = Math.min(k, 0.6 / mx);
    for (let i = 0; i < n; i++) if (!doms[i].fixo) doms[i].u = v.norm(v.add(doms[i].u, v.sc(F[i], step / doms[i].w)));
  }
}

/* modelos-padrão para 5–7 domínios: [direção, tipo] com tipo 'b' (ligação) ou 'p' (par isolado) */
const rad = (g) => g * Math.PI / 180;
const eq = (phi, tilt = 0) => [Math.cos(rad(phi)) * Math.cos(rad(tilt)), Math.sin(rad(phi)) * Math.cos(rad(tilt)), Math.sin(rad(tilt))];
function modelo(SN, L) {
  const ax = (s, tiltPhi, tilt) => v.norm([Math.sin(rad(tilt)) * Math.cos(rad(tiltPhi)), Math.sin(rad(tilt)) * Math.sin(rad(tiltPhi)), s * Math.cos(rad(tilt))]);
  if (SN === 5) {
    if (L === 0) return [[[0, 0, 1], 'b'], [[0, 0, -1], 'b'], [eq(0), 'b'], [eq(120), 'b'], [eq(240), 'b']];
    if (L === 1) return [[eq(0), 'p'], [eq(129), 'b'], [eq(231), 'b'], [ax(1, 180, 3.5), 'b'], [ax(-1, 180, 3.5), 'b']];
    if (L === 2) return [[eq(0), 'b'], [eq(120), 'p'], [eq(240), 'p'], [ax(1, 0, 2.5), 'b'], [ax(-1, 0, 2.5), 'b']];
    if (L === 3) return [[[0, 0, 1], 'b'], [[0, 0, -1], 'b'], [eq(0), 'p'], [eq(120), 'p'], [eq(240), 'p']];
  }
  if (SN === 6) {
    if (L === 0) return [[[1, 0, 0], 'b'], [[-1, 0, 0], 'b'], [[0, 1, 0], 'b'], [[0, -1, 0], 'b'], [[0, 0, 1], 'b'], [[0, 0, -1], 'b']];
    if (L === 1) return [[[0, 0, 1], 'b'], [[0, 0, -1], 'p'], [eq(0, 5), 'b'], [eq(90, 5), 'b'], [eq(180, 5), 'b'], [eq(270, 5), 'b']];
    if (L === 2) return [[[0, 0, 1], 'p'], [[0, 0, -1], 'p'], [eq(0), 'b'], [eq(90), 'b'], [eq(180), 'b'], [eq(270), 'b']];
  }
  if (SN === 7 && L === 0) return [[[0, 0, 1], 'b'], [[0, 0, -1], 'b'], ...[0, 72, 144, 216, 288].map((p) => [eq(p), 'b'])];
  return null;
}
/* melhor rotação (mínimos quadrados) que leva as direções src às dst — método do quatérnio de Horn */
function melhorRotacao(src, dst) {
  let Sxx = 0, Sxy = 0, Sxz = 0, Syx = 0, Syy = 0, Syz = 0, Szx = 0, Szy = 0, Szz = 0;
  for (let i = 0; i < src.length; i++) {
    const a = src[i], b = dst[i];
    Sxx += a[0] * b[0]; Sxy += a[0] * b[1]; Sxz += a[0] * b[2];
    Syx += a[1] * b[0]; Syy += a[1] * b[1]; Syz += a[1] * b[2];
    Szx += a[2] * b[0]; Szy += a[2] * b[1]; Szz += a[2] * b[2];
  }
  const N = [
    [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx],
    [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
    [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy],
    [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz]
  ];
  const c = src.length + 1;
  let q = [1, 0.01, 0.02, 0.03];
  for (let it = 0; it < 60; it++) {
    const r = [0, 1, 2, 3].map((i) => N[i][0] * q[0] + N[i][1] * q[1] + N[i][2] * q[2] + N[i][3] * q[3] + c * q[i]);
    const L = Math.hypot(...r) || 1;
    q = r.map((x) => x / L);
  }
  const [w, x, y, z] = q;
  const M = [w * w + x * x - y * y - z * z, 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), w * w - x * x + y * y - z * z, 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), w * w - x * x - y * y + z * z];
  return (p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[3] * p[0] + M[4] * p[1] + M[5] * p[2], M[6] * p[0] + M[7] * p[1] + M[8] * p[2]];
}
/* gira o modelo para casar com as direções atuais dos vizinhos (atribuição gulosa + rotação ótima) */
function casarModelo(tpl, nb, prev) {
  const bs = tpl.map((t, i) => [t, i]).filter(([t]) => t[1] === 'b').map(([, i]) => i);
  const m = nb.length;
  const erro = (R, atr) => atr.reduce((s2, sl, i) => { const d = v.sub(R(tpl[sl][0]), nb[i]); return s2 + v.dot(d, d); }, 0);
  const atribuir = (R) => {
    const usados = new Set(), atr = new Array(m);
    const pares = [];
    for (let i = 0; i < m; i++) for (const sl of bs) pares.push([v.dot(R(tpl[sl][0]), nb[i]), i, sl]);
    pares.sort((p, q) => q[0] - p[0]);
    const feitos = new Set();
    for (const [, i, sl] of pares) { if (feitos.has(i) || usados.has(sl)) continue; atr[i] = sl; feitos.add(i); usados.add(sl); }
    return atr;
  };
  const refinar = (atr) => {
    let R = melhorRotacao(atr.map((sl) => tpl[sl][0]), nb);
    for (let k = 0; k < 2; k++) { atr = atribuir(R); R = melhorRotacao(atr.map((sl) => tpl[sl][0]), nb); }
    return { R, atr, err: erro(R, atr) };
  };
  let best = null;
  if (prev && prev.length === m && prev.every((x) => x != null)) {
    const R = melhorRotacao(prev.map((sl) => tpl[sl][0]), nb);
    best = { R, atr: prev, err: erro(R, prev) };
  }
  if (!best || best.err > 0.15 * m) {
    // âncora: o vizinho 0 e o vizinho mais perpendicular a ele
    let j = 1, mn = Infinity;
    for (let i = 1; i < m; i++) { const d = Math.abs(v.dot(nb[0], nb[i])); if (d < mn) { mn = d; j = i; } }
    for (const s0 of bs) for (const s1 of bs) {
      if (s0 === s1) continue;
      const R0 = melhorRotacao([tpl[s0][0], tpl[s1][0]], [nb[0], nb[j]]);
      const r = refinar(atribuir(R0));
      if (!best || r.err < best.err - 1e-6) best = r;
    }
  }
  return { alvo: best.atr.map((sl) => best.R(tpl[sl][0])), pares: tpl.filter((t) => t[1] === 'p').map((t) => best.R(t[0])), atr: best.atr };
}

/* ângulos previstos pelo modelo (direções num centro isolado) — usados no painel */
const cachePrev = new Map();
export function angulosPrevistos(ordens, L, vagas = 0, livre = 0) {
  const key = `${ordens.join(',')}|${L}|${vagas}|${livre}`;
  if (cachePrev.has(key)) return cachePrev.get(key);
  const SN = ordens.length + L + vagas + livre;
  let dirs;
  const tpl = SN >= 5 && !vagas && !livre ? modelo(SN, L) : null;
  if (tpl) {
    const bs = tpl.filter((t) => t[1] === 'b').map((t) => t[0]);
    dirs = bs.slice(0, ordens.length);
  } else {
    let melhor = null;
    for (let s = 1; s <= 4; s++) {
      let seed = s * 9973;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
      const doms = [...ordens.map((o) => ({ w: PESO[o] || 1, b: true })), ...Array(L).fill(0).map(() => ({ w: PESO.par })), ...Array(vagas).fill(0).map(() => ({ w: PESO.vaga })), ...Array(livre).fill(0).map(() => ({ w: PESO.livre }))]
        .map((d) => ({ ...d, u: v.norm([rnd(), rnd(), rnd()]) }));
      repelir(doms, 900, 0.05);
      let E = 0;
      for (let i = 0; i < doms.length; i++) for (let j = i + 1; j < doms.length; j++) { const d = v.sub(doms[i].u, doms[j].u); E += doms[i].w * doms[j].w / v.dot(d, d); }
      if (!melhor || E < melhor.E) melhor = { E, dirs: doms.filter((d) => d.b).map((d) => d.u) };
    }
    dirs = melhor.dirs;
  }
  const ang = [];
  for (let i = 0; i < dirs.length; i++) for (let j = i + 1; j < dirs.length; j++) ang.push({ i, j, a: angulo(dirs[i], dirs[j]) });
  cachePrev.set(key, ang);
  return ang;
}
/* valores distintos de ângulo (arredondados a 0,5°) */
export function angulosDistintos(lista, tol = 1.2) {
  const out = [];
  for (const x of [...lista].sort((p, q) => p.a - q.a)) if (!out.some((y) => Math.abs(y - x.a) < tol)) out.push(x.a);
  return out.map((a) => Math.round(a * 2) / 2);
}

/* ---------- relaxador ---------- */
export class Geometria {
  constructor() {
    this.doms = new Map(); // id → domínios não ligantes [{tipo, u}] (direções no mundo)
    this.atr = new Map();  // id → atribuição do modelo (5–7 domínios)
    this.dormindo = false;
    this.mov = 0;
  }
  preparar(b, A) {
    if (this.rev === b.rev && this.A === A) return;
    this.rev = b.rev; this.A = A;
    this.viz = new Map();
    for (const id of b.atomos.keys()) this.viz.set(id, []);
    for (const l of b.ligacoes.values()) { this.viz.get(l.a)?.push({ id: l.b, lig: l }); this.viz.get(l.b)?.push({ id: l.a, lig: l }); }
    this.info = new Map();
    for (const u of A.unidades) for (const [id, x] of u.eletrons.info) this.info.set(id, { ...x, fechada: u.eletrons.fechada });
    // limpa domínios de átomos que mudaram
    for (const [id, d] of this.doms) {
      const x = this.info.get(id);
      if (!x) { this.doms.delete(id); continue; }
      const k = `${x.L}|${x.vagas}|${x.livre}|${x.nViz}`;
      if (d.k !== k) this.doms.delete(id);
    }
    // pares (1-2) e (1-3) de cada unidade, para a repulsão entre átomos não ligados
    this.perto = new Set();
    const chave = (a, c) => (a < c ? a * 100003 + c : c * 100003 + a);
    for (const [id, nb] of this.viz) {
      const cov = nb.filter((x) => x.lig.tipo === 'covalente');
      for (const x of cov) this.perto.add(chave(id, x.id));
      for (let i = 0; i < cov.length; i++) for (let j = i + 1; j < cov.length; j++) this.perto.add(chave(cov[i].id, cov[j].id));
    }
    this.chave = chave;
    this.ionLig = new Set([...b.ligacoes.values()].filter((l) => l.tipo !== 'covalente').map((l) => chave(l.a, l.b)));
    this.unidadeDe = A.porAtomo;
    this.zs = new Map([...b.atomos.values()].map((a) => [a.id, a.z]));
    this.aromaticas = aneisAromaticos(b, this.viz);
    this.comps = b.componentes();
    this.dormindo = false;
  }
  acordar() { this.dormindo = false; }

  /* domínios não ligantes de um átomo, mantidos entre quadros */
  dominiosLivres(b, id, cov) {
    const x = this.info.get(id);
    const k = `${x.L}|${x.vagas}|${x.livre}|${x.nViz}`;
    let d = this.doms.get(id);
    if (!d || d.k !== k) {
      const a = b.atomo(id);
      let m = [0, 0, 0];
      for (const n of cov) m = v.add(m, v.norm(v.sub(b.atomo(n.id).p, a.p)));
      let base = v.len(m) > 0.1 ? v.norm(v.sc(m, -1)) : [0, 1, 0];
      const lista = [];
      const tipos = [...Array(x.L).fill('par'), ...Array(x.vagas).fill('vaga'), ...Array(x.livre).fill('livre')];
      const p = perp(base);
      tipos.forEach((t, i) => lista.push({ tipo: t, u: v.norm(v.add(base, v.sc(rodr(p, base, i * 2.1), 0.9))) }));
      d = { k, lista };
      this.doms.set(id, d);
    }
    return d.lista;
  }

  /* direções-alvo dos vizinhos covalentes de um centro (e atualiza os domínios não ligantes) */
  alvos(b, id, cov) {
    const a = b.atomo(id), x = this.info.get(id);
    const livres = this.dominiosLivres(b, id, cov);
    const nb = cov.map((n) => v.norm(v.sub(b.atomo(n.id).p, a.p)));
    const SN = cov.length + livres.length;
    if (SN >= 5 && !x.vagas && !x.livre) {
      const tpl = modelo(SN, x.L);
      if (tpl && cov.length >= 2) {
        const r = casarModelo(tpl, nb, this.atr.get(id));
        if (r) {
          this.atr.set(id, r.atr);
          r.pares.forEach((u, i) => { if (livres[i]) livres[i].u = u; });
          return r.alvo;
        }
      }
    }
    const doms = [...cov.map((n, i) => ({ u: nb[i], w: PESO[n.lig.tipo === 'covalente' ? (this.aromaticas?.has(n.lig.id) ? 1.5 : n.lig.ordem) : 'ionica'] || 1, fixo: cov.length === 1 })), ...livres.map((l) => ({ u: l.u, w: PESO[l.tipo], ref: l }))];
    repelir(doms, cov.length <= 1 ? 6 : 3, 0.2);
    for (const d of doms) if (d.ref) d.ref.u = d.u;
    return doms.slice(0, cov.length).map((d) => d.u);
  }

  /* um quadro de organização. auto(id) diz se a unidade do átomo segue o VSEPR; fixos: átomos presos (arraste) */
  passo(b, A, { fixos = new Set(), auto = () => true, iter = 3, k = 0.22, rigidos = null } = {}) {
    this.preparar(b, A);
    if (this.dormindo && !fixos.size) return 0;
    const pos = new Map(), inv = new Map();
    for (const a of b.atomos.values()) {
      pos.set(a.id, a.p);
      const rig = a.grupo != null || fixos.has(a.id);
      inv.set(a.id, rig ? 0 : 1 / Math.sqrt(massa(a.z)));
    }
    const mover = (id, d, s = 1) => { const w = inv.get(id); if (!w) return; const p = pos.get(id); p[0] += d[0] * s; p[1] += d[1] * s; p[2] += d[2] * s; };
    let total = 0;
    const lista = [...b.atomos.values()];
    const antes = new Float64Array(lista.length * 3);
    lista.forEach((a, i) => { antes[i * 3] = a.p[0]; antes[i * 3 + 1] = a.p[1]; antes[i * 3 + 2] = a.p[2]; });
    for (let it = 0; it < iter; it++) {
      // 1) ângulos (VSEPR)
      for (const a of lista) {
        if (a.grupo != null) continue;
        const nb = this.viz.get(a.id) || [];
        const cov = nb.filter((n) => n.lig.tipo === 'covalente');
        if (!cov.length) continue;
        if (!this.info.get(a.id)) continue;
        const alvo = this.alvos(b, a.id, cov);
        if (cov.length < 2 || !auto(a.id)) continue;
        for (let i = 0; i < cov.length; i++) {
          const q = pos.get(cov[i].id);
          const r = v.len(v.sub(q, a.p));
          const t = v.add(a.p, v.sc(alvo[i], r));
          const d = v.sc(v.sub(t, q), k);
          const wj = inv.get(cov[i].id), wc = inv.get(a.id);
          if (wj + wc === 0) continue;
          mover(cov[i].id, d, wj / (wj + wc));
          mover(a.id, d, -wc / (wj + wc));
          total += v.len(d);
        }
      }
      // 2) planaridade das ligações duplas entre centros trigonais
      for (const l of b.ligacoes.values()) {
        if (l.tipo !== 'covalente' || l.ordem !== 2 || !auto(l.a)) continue;
        total += this.planar(b, l, pos, inv, k);
      }
      // 3) comprimentos das ligações (covalentes e pares iônicos)
      for (const l of b.ligacoes.values()) {
        const A1 = b.atomo(l.a), B1 = b.atomo(l.b);
        if (A1.grupo != null && A1.grupo === B1.grupo) continue;
        const r0 = this.comprimento(A1, B1, l);
        const d = v.sub(B1.p, A1.p), L = v.len(d) || 1e-6;
        const wa = inv.get(A1.id), wb = inv.get(B1.id);
        if (wa + wb === 0) continue;
        const kk = l.tipo === 'covalente' ? 0.6 : 0.25;
        const c = v.sc(d, (L - r0) / L * kk);
        mover(A1.id, c, wa / (wa + wb)); mover(B1.id, c, -wb / (wa + wb));
        total += Math.abs(L - r0) * kk;
      }
      // 4) átomos não ligados não se atravessam (e íons de mesma carga se repelem)
      total += this.afastar(b, lista, pos, inv);
    }
    // 5) nada fica abaixo da bancada: a estrutura inteira sobe
    for (const ids of this.comps) {
      let min = Infinity;
      for (const id of ids) { const a = b.atomo(id); if (a) min = Math.min(min, a.p[1] - raioBola(a.z)); }
      if (min >= 0.04 || !isFinite(min)) continue;
      const dy = Math.min(0.04 - min, 0.12);
      if (ids.some((id) => fixos.has(id))) continue;
      const gs = new Set();
      for (const id of ids) { const a = b.atomo(id); if (a.grupo != null) gs.add(a.grupo); else a.p[1] += dy; }
      for (const gid of gs) { const g = b.grupos.get(gid); if (!g) continue; g.o[1] += dy; for (const m of b.membros(gid)) m.p = b.mundo(g, m.local); }
      total += dy;
    }
    let desl = 0;
    lista.forEach((a, i) => { desl = Math.max(desl, Math.abs(a.p[0] - antes[i * 3]) + Math.abs(a.p[1] - antes[i * 3 + 1]) + Math.abs(a.p[2] - antes[i * 3 + 2])); });
    this.mov = desl;
    this.calmo = desl < 6e-4 ? (this.calmo || 0) + 1 : 0;
    if (this.calmo > 12 && !fixos.size) { this.dormindo = true; this.calmo = 0; }
    return desl;
  }

  comprimento(A1, B1, l) {
    if (l.tipo === 'ionica') return (raioIonico(A1.z, A1.carga) + raioIonico(B1.z, B1.carga)) / 100;
    if (this.aromaticas?.has(l.id)) return (comprimentoLigacao(A1.z, B1.z, 1).pm + comprimentoLigacao(A1.z, B1.z, 2).pm) / 200 - 0.05;
    return comprimentoLigacao(A1.z, B1.z, l.ordem).pm / 100;
  }

  planar(b, l, pos, inv, k) {
    const ends = [l.a, l.b].map((id) => {
      const x = this.info.get(id);
      const outros = (this.viz.get(id) || []).filter((n) => n.lig.tipo === 'covalente' && n.id !== (id === l.a ? l.b : l.a));
      const SN = outros.length + 1 + (x ? x.L + x.vagas : 0);
      return { id, outros, SN, livres: this.doms.get(id)?.lista || [] };
    });
    if (ends.some((e) => e.SN !== 3)) return 0;
    const pa = b.atomo(l.a).p, pb = b.atomo(l.b).p;
    const eixo = v.norm(v.sub(pb, pa));
    const refDe = (e) => {
      const p0 = b.atomo(e.id).p;
      if (e.outros.length) return v.sub(b.atomo(e.outros[0].id).p, p0);
      const par = e.livres.find((d) => d.tipo !== 'livre');
      return par ? par.u : null;
    };
    const ra = refDe(ends[0]), rb = refDe(ends[1]);
    if (!ra || !rb) return 0;
    const pa2 = v.sub(ra, v.sc(eixo, v.dot(ra, eixo))), pb2 = v.sub(rb, v.sc(eixo, v.dot(rb, eixo)));
    if (v.len(pa2) < 1e-3 || v.len(pb2) < 1e-3) return 0;
    const na = v.norm(pa2), nbb = v.norm(pb2);
    // ângulo de torção entre as duas referências; o alvo é 0° ou 180° (o mais próximo)
    let phi = Math.atan2(v.dot(v.cross(na, nbb), eixo), v.dot(na, nbb));
    if (phi > Math.PI / 2) phi -= Math.PI; else if (phi < -Math.PI / 2) phi += Math.PI;
    if (Math.abs(phi) < 1e-3) return 0;
    const gira = (e, centro, ang) => {
      if (e.outros.length) {
        for (const n of e.outros) {
          if (!inv.get(n.id)) continue;
          const q = pos.get(n.id), rel = v.sub(q, centro), nq = v.add(centro, rodr(rel, eixo, ang));
          q[0] = nq[0]; q[1] = nq[1]; q[2] = nq[2];
        }
      } else for (const d of e.livres) d.u = rodr(d.u, eixo, ang);
    };
    const s = k * 0.8;
    if (ends[0].outros.length && ends[1].outros.length) { gira(ends[1], pb, -phi * s / 2); gira(ends[0], pa, phi * s / 2); }
    else if (ends[1].outros.length) gira(ends[0], pa, phi * s * 2);
    else gira(ends[1], pb, -phi * s * 2);
    return Math.abs(phi) * 0.3;
  }

  afastar(b, lista, pos, inv) {
    let total = 0;
    const n = lista.length;
    // entre estruturas diferentes o empurrão desloca a molécula inteira (não deforma a geometria)
    const desl = new Map(), presa = new Set();
    for (const a of lista) if (!inv.get(a.id)) presa.add(this.unidadeDe.get(a.id));
    const somar = (u, d) => { const x = desl.get(u); if (x) { x[0] += d[0]; x[1] += d[1]; x[2] += d[2]; x[3]++; } else desl.set(u, [d[0], d[1], d[2], 1]); };
    for (let i = 0; i < n; i++) {
      const a = lista[i];
      for (let j = i + 1; j < n; j++) {
        const c = lista[j];
        if (a.grupo != null && a.grupo === c.grupo) continue;
        const wa = inv.get(a.id), wc = inv.get(c.id);
        if (wa + wc === 0) continue;
        if (this.perto.has(this.chave(a.id, c.id))) continue;
        const d = v.sub(c.p, a.p);
        const L2 = v.dot(d, d);
        const ua = this.unidadeDe.get(a.id), uc = this.unidadeDe.get(c.id);
        const mesma = ua === uc;
        let min;
        if (a.carga && c.carga && Math.sign(a.carga) === Math.sign(c.carga)) min = (raioIonico(a.z, a.carga) + raioIonico(c.z, c.carga)) / 100 * 1.9;
        else if (mesma) min = (raioVdW(a.z) + raioVdW(c.z)) / 100 * 0.78;
        else min = this.contato(a, c);
        if (L2 >= min * min) continue;
        const L = Math.sqrt(L2) || 1e-4;
        const dd = L2 < 1e-8 ? [0.01, 0.02, 0] : d;
        const ligados = this.ionLig?.has(this.chave(a.id, c.id));
        if (mesma || ligados) {
          const f = (min - L) / L * 0.08, w = wa + wc;
          const p1 = pos.get(a.id), p2 = pos.get(c.id);
          for (let k = 0; k < 3; k++) { p1[k] -= dd[k] * f * wa / w; p2[k] += dd[k] * f * wc / w; }
          total += (min - L) * f;
        } else {
          const f = (min - L) / L * 0.3;
          const pa = presa.has(ua) || !wa, pc = presa.has(uc) || !wc;
          if (pa && pc) continue;
          const [ka, kc] = pa ? [0, 1] : pc ? [1, 0] : [0.5, 0.5];
          somar(ua, [-dd[0] * f * ka, -dd[1] * f * ka, -dd[2] * f * ka]);
          somar(uc, [dd[0] * f * kc, dd[1] * f * kc, dd[2] * f * kc]);
          total += (min - L) * f;
        }
      }
    }
    if (desl.size) {
      const porU = new Map();
      for (const a of lista) { const u = this.unidadeDe.get(a.id); if (desl.has(u) && inv.get(a.id)) { if (!porU.has(u)) porU.set(u, []); porU.get(u).push(a); } }
      for (const [u, d] of desl) {
        const k = 1 / Math.max(1, Math.sqrt(d[3]));
        for (const a of porU.get(u) || []) { const p = pos.get(a.id); p[0] += d[0] * k; p[1] += d[1] * k; p[2] += d[2] * k; }
      }
    }
    return total;
  }
  /* distância mínima entre átomos de estruturas diferentes (ligação de hidrogênio permite chegar mais perto) */
  contato(a, c) {
    const NOF = (z) => z === 7 || z === 8 || z === 9;
    const doador = (h) => h.z === 1 && (this.viz.get(h.id) || []).some((n) => n.lig.tipo === 'covalente' && NOF(this.zs.get(n.id)));
    if ((doador(a) && NOF(c.z)) || (doador(c) && NOF(a.z))) return 1.65;
    return (raioVdW(a.z) + raioVdW(c.z)) / 100 * 0.74;
  }

  /* desvio da geometria atual em relação à prevista (para avisar depois de um arraste).
     Compara os ângulos atuais e os previstos pelo modelo, ambos em ordem crescente. */
  desvio(b, ids) {
    this.preparar(b, this.A);
    let pior = null;
    for (const id of ids) {
      const a = b.atomo(id);
      const cov = (this.viz.get(id) || []).filter((n) => n.lig.tipo === 'covalente');
      const x = this.info.get(id);
      if (cov.length < 2 || !x) continue;
      const ordens = cov.map((n) => (this.aromaticas?.has(n.lig.id) ? 1.5 : n.lig.ordem)).sort();
      const prev = angulosPrevistos(ordens, x.L, x.vagas, x.livre ? 1 : 0).map((q) => q.a).sort((p, q) => p - q);
      const nb = cov.map((n) => v.sub(b.atomo(n.id).p, a.p));
      const atuais = [];
      for (let i = 0; i < cov.length; i++) for (let j = i + 1; j < cov.length; j++) atuais.push({ a: angulo(nb[i], nb[j]), i: cov[i].id, j: cov[j].id });
      atuais.sort((p, q) => p.a - q.a);
      atuais.forEach((q, k) => {
        if (prev[k] == null) return;
        const d = Math.abs(q.a - prev[k]);
        if (!pior || d > pior.d) pior = { d, centro: id, i: q.i, j: q.j, atual: q.a, prev: prev[k] };
      });
      for (const l of cov) {
        const r0 = this.comprimento(a, b.atomo(l.id), l.lig), r = v.len(v.sub(b.atomo(l.id).p, a.p));
        if (Math.abs(r - r0) > 0.25 && (!pior || pior.d < 8)) pior = { d: 99, centro: id, comprimento: true, r, r0, i: l.id };
      }
    }
    return pior;
  }

  /* domínios não ligantes no mundo (para desenhar pares isolados e vagas) */
  livres(id) { return this.doms.get(id)?.lista || []; }
}

/* anéis de 6 átomos com ligações simples e duplas alternadas (como o benzeno): os elétrons π ficam
   deslocalizados e as seis ligações têm o mesmo comprimento (ressonância) */
export function aneisAromaticos(b, viz) {
  const out = new Set();
  const cov = (id) => (viz.get(id) || []).filter((n) => n.lig.tipo === 'covalente');
  for (const a of b.atomos.values()) {
    const caminho = [a.id];
    const busca = (id, prof) => {
      for (const n of cov(id)) {
        if (prof === 6) { if (n.id === a.id) fechar(); continue; }
        if (caminho.includes(n.id) || n.id < a.id) continue;
        caminho.push(n.id); busca(n.id, prof + 1); caminho.pop();
      }
    };
    const fechar = () => {
      const ligs = caminho.map((x, i) => b.entre(x, caminho[(i + 1) % 6]));
      if (ligs.some((l) => !l || l.tipo !== 'covalente' || l.ordem > 2)) return;
      const alterna = ligs.every((l, i) => l.ordem !== ligs[(i + 1) % 6].ordem);
      if (alterna && caminho.every((x) => cov(x).length === 3 || cov(x).length === 2)) ligs.forEach((l) => out.add(l.id));
    };
    busca(a.id, 1);
  }
  return out;
}

/* informação da geometria de um átomo central para o painel */
export function geometriaDoAtomo(b, A, id) {
  const ui = A.porAtomo.get(id);
  const u = A.unidades[ui];
  const x = u.eletrons.info.get(id);
  const cov = b.vizinhos(id, 'covalente');
  if (cov.length < 2) return null;
  const L = x.L, vagas = x.vagas, livre = x.livre ? 1 : 0;
  const g = vagas ? { chave: 'construcao', nome: `Em construção (faltam ${vagas} ${vagas === 1 ? 'ligação' : 'ligações'})`, angulos: '', SN: cov.length + L + vagas, arranjo: ARRANJO[cov.length + L + vagas] || '' } : nomeGeometria(cov.length, L, livre);
  const arom = aneisAromaticos(b, new Map([...b.atomos.keys()].map((k) => [k, b.vizinhos(k)])));
  const prev = angulosPrevistos(cov.map((n) => (arom.has(n.lig.id) ? 1.5 : n.lig.ordem)).sort(), L, vagas, livre);
  const a = b.atomo(id);
  const atuais = [];
  for (let i = 0; i < cov.length; i++) for (let j = i + 1; j < cov.length; j++) atuais.push({ i: cov[i].id, j: cov[j].id, a: angulo(v.sub(b.atomo(cov[i].id).p, a.p), v.sub(b.atomo(cov[j].id).p, a.p)) });
  return { ...g, L, vagas, nViz: cov.length, previstos: angulosDistintos(prev), atuais, aromatico: cov.some((n) => arom.has(n.lig.id)) };
}

/* posições iniciais de uma molécula a partir da conectividade (para inserir exemplos prontos):
   distância-alvo entre dois átomos ≈ distância no grafo; anéis viram polígonos regulares. */
export function posicoesIniciais(zs, ligs, centro = [0, 2, 0]) {
  const n = zs.length;
  const adj = zs.map(() => []);
  for (const [i, j, o] of ligs) { adj[i].push([j, o]); adj[j].push([i, o]); }
  const D = zs.map((_, i) => { const d = new Array(n).fill(Infinity); d[i] = 0; const q = [i]; while (q.length) { const x = q.shift(); for (const [y] of adj[x]) if (d[y] === Infinity) { d[y] = d[x] + 1; q.push(y); } } return d; });
  let seed = 12345;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  const P = zs.map(() => [rnd() * 3, rnd() * 3, rnd() * 3]);
  const alvo = (i, j) => { const d = D[i][j]; if (d === Infinity) return 4; if (d === 1) { const o = adj[i].find((x) => x[0] === j)[1]; return comprimentoLigacao(zs[i], zs[j], o).pm / 100; } return d === 2 ? 2.3 : 1.3 * d + 0.4; };
  for (let it = 0; it < 400; it++) {
    const t = 1 - it / 400;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const d = v.sub(P[j], P[i]), L = v.len(d) || 1e-3, r0 = alvo(i, j);
      const w = D[i][j] <= 2 ? 0.5 : 0.08 / (D[i][j] === Infinity ? 1 : D[i][j]);
      const c = v.sc(d, (L - r0) / L * w * 0.5);
      P[i] = v.add(P[i], c); P[j] = v.sub(P[j], c);
      if (t > 0.5) { P[i] = v.add(P[i], v.sc([rnd(), rnd(), rnd()], 0.02 * t)); }
    }
  }
  // achata anéis pequenos (até 8 átomos) num polígono: melhora a convergência de anéis aromáticos
  const m = P.reduce((s2, p) => v.add(s2, p), [0, 0, 0]).map((x) => x / n);
  return P.map((p) => v.add(v.sub(p, m), centro));
}

export const raioBola = (z) => 0.2 + 0.28 * raioCovalente(z) / 100;
