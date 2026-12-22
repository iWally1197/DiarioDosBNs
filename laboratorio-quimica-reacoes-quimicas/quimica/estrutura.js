/* Diário dos BNs — Reações Químicas 3D: modelo 3D de cada substância (sem desenho).
   As posições saem do mesmo modelo da Construção molecular (importado, não copiado): a conectividade
   vai para uma Bancada e a Geometria (VSEPR + comprimentos de ligação típicos) relaxa os átomos até parar.
   Unidades: ångström (1 Å = 100 pm). O resultado é guardado em cache por substância.
   • Molécula: átomos, ligações (ordem 1, 2 ou 3), pares isolados, geometria de cada átomo central
     (prevista e medida no modelo) e polaridade pela soma vetorial dos dipolos.
   • Composto iônico: uma "unidade de fórmula" — os íons separados, cada íon poliatômico com a própria
     geometria, e linhas de atração. No sólido real os íons formam um retículo cristalino.
   • Metal ou ametal sólido: um átomo representa a substância (a nota explica o que existe de fato). */
import { Bancada } from '../../laboratorio-quimica-construcao-molecular/quimica/bancada.js?v=construcao-20261221-3';
import { Geometria, posicoesIniciais, geometriaDoAtomo, raioBola, vet as v } from '../../laboratorio-quimica-construcao-molecular/quimica/geometria.js?v=construcao-20261221-3';
import { analisarBancada } from '../../laboratorio-quimica-construcao-molecular/quimica/analise.js?v=construcao-20261221-3';
import { dipolos, textoPolaridade } from '../../laboratorio-quimica-construcao-molecular/quimica/polaridade.js?v=construcao-20261221-3';
import { lerSpec } from '../../laboratorio-quimica-construcao-molecular/quimica/biblioteca.js?v=construcao-20261221-3';
import { zOf, byZ, raioIonico } from '../../laboratorio-quimica-construcao-molecular/quimica/dados.js?v=construcao-20261221-3';
import { ion } from './ions.js?v=reacoes-20261216-1';
import { formatar } from './formula.js?v=reacoes-20261216-1';

const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '-': '⁻', '+': '⁺' };
export const textoCarga = (q) => (Math.abs(q) > 1 ? SUP[Math.abs(q)] : '') + (q > 0 ? '⁺' : '⁻');

/* relaxa uma conectividade (com cargas por átomo) até a geometria parar de mudar */
function relaxar(spec, cargas = {}) {
  const s = lerSpec(spec);
  const zs = s.atomos.map(zOf);
  const b = new Bancada();
  const P = posicoesIniciais(zs, s.ligs, [0, 0, 0]);
  const ids = zs.map((z, i) => b.adicionarAtomo(z, P[i], { carga: cargas[i] || 0 }).id);
  for (const [i, j, o] of s.ligs) b.adicionarLigacao(ids[i], ids[j], 'covalente', o);
  const g = new Geometria();
  let A = analisarBancada(b);
  for (let it = 0; it < 4000; it++) {
    A = analisarBancada(b);
    g.preparar(b, A);
    g.passo(b, A, { iter: 3 });
    if (g.dormindo) break;
  }
  A = analisarBancada(b);
  g.preparar(b, A);
  // centraliza no centro geométrico
  const c = v.sc(ids.reduce((t, id) => v.add(t, b.atomo(id).p), [0, 0, 0]), 1 / ids.length);
  for (const id of ids) b.atomo(id).p = v.sub(b.atomo(id).p, c);
  const idx = new Map(ids.map((id, i) => [id, i]));
  const u = A.unidades[0];
  const atomos = ids.map((id) => { const a = b.atomo(id); return { z: a.z, s: byZ(a.z).symbol, p: [...a.p], r: raioBola(a.z), carga: a.carga, nox: u.nox.get(id) }; });
  const ligacoes = [...b.ligacoes.values()].map((l) => ({ a: idx.get(l.a), b: idx.get(l.b), ordem: l.ordem, tipo: 'covalente' }));
  const pares = [];
  for (const id of ids) for (const d of g.livres(id)) if (d.tipo === 'par' || d.tipo === 'livre') pares.push({ a: idx.get(id), u: [...d.u], tipo: d.tipo });
  const centros = [];
  for (const id of ids) {
    const gi = geometriaDoAtomo(b, A, id);
    if (gi) centros.push({ i: idx.get(id), nome: gi.nome, arranjo: gi.arranjo || '', angulos: gi.atuais.map((x) => Math.round(x.a * 10) / 10), previstos: gi.previstos, pares: gi.L ?? 0 });
  }
  let polar = null;
  if (ids.length > 1) {
    const d = dipolos(b, u, (id) => g.livres(id));
    polar = { polar: d.polar, mag: d.mag, resultante: d.resultante, ...textoPolaridade(u, d) };
  }
  return { atomos, ligacoes, pares, centros, polar, carga: u.carga, eletrons: u.eletrons };
}

const cacheIons = new Map();
function modeloIon(id) {
  if (cacheIons.has(id)) return cacheIons.get(id);
  const x = ion(id);
  let m;
  if (x.spec) m = relaxar(x.spec, x.cargas);
  else m = { atomos: [{ z: x.z, s: byZ(x.z).symbol, p: [0, 0, 0], r: 0.12 + 0.3 * raioIonico(x.z, x.carga) / 100, carga: x.carga, nox: x.carga }], ligacoes: [], pares: [], centros: [], polar: null };
  m.ext = Math.max(...m.atomos.map((a) => v.len(a.p) + a.r));
  cacheIons.set(id, m);
  return m;
}

/* direções para n íons em volta de um centro */
function direcoes(n) {
  if (n === 1) return [[1, 0, 0]];
  if (n === 2) return [[1, 0, 0], [-1, 0, 0]];
  if (n === 3) return [0, 1, 2].map((k) => [Math.cos(k * 2.0944), 0, Math.sin(k * 2.0944)]);
  if (n === 4) return [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(v.norm);
  return Array.from({ length: n }, (_, k) => { const y = 1 - (2 * (k + 0.5)) / n, r = Math.sqrt(1 - y * y), t = k * 2.39996; return [r * Math.cos(t), y, r * Math.sin(t)]; });
}

function modeloIonico(sub) {
  const cat = modeloIon(sub.cation), an = modeloIon(sub.anion);
  const lista = [];
  const colocar = (m, id, n, centros) => centros.slice(0, n).forEach((c) => lista.push({ m, id, c }));
  const { nc, na } = sub;
  if (nc === 1 || na === 1) {
    const [um, varios, nv] = nc === 1 ? [[cat, sub.cation], [an, sub.anion], na] : [[an, sub.anion], [cat, sub.cation], nc];
    const d = um[0].ext + varios[0].ext + 0.55;
    colocar(um[0], um[1], 1, [[0, 0, 0]]);
    colocar(varios[0], varios[1], nv, direcoes(nv).map((u) => v.sc(u, nv === 1 ? d : d)));
  } else {
    // a espécie em menor número fica num eixo; a outra, num anel em volta dele
    const [eixo, anel, ne, nr] = nc <= na ? [[cat, sub.cation], [an, sub.anion], nc, na] : [[an, sub.anion], [cat, sub.cation], na, nc];
    const s = eixo[0].ext + 0.35;
    const R = Math.max(anel[0].ext / Math.sin(Math.PI / nr) + 0.35, eixo[0].ext + anel[0].ext + 0.45);
    colocar(eixo[0], eixo[1], ne, Array.from({ length: ne }, (_, k) => [(k - (ne - 1) / 2) * 2 * s, 0, 0]));
    colocar(anel[0], anel[1], nr, Array.from({ length: nr }, (_, k) => [0, R * Math.cos(k * 2 * Math.PI / nr + 0.5), R * Math.sin(k * 2 * Math.PI / nr + 0.5)]));
  }
  const atomos = [], ligacoes = [], pares = [], centros = [], ions = [];
  for (const it of lista) {
    const base = atomos.length;
    const x = ion(it.id);
    // íon poliatômico: gira para que o átomo carregado mais afastado aponte para o centro do conjunto
    let R = null;
    if (x.spec && v.len(it.c) > 1e-6) {
      const neg = it.m.atomos.map((a, i) => [a, i]).filter(([a]) => a.carga !== 0 && v.len(a.p) > 0.1);
      if (neg.length) R = rotacao(v.norm(neg[0][0].p), v.norm(v.sc(it.c, -1)));
    }
    const pos = (p) => v.add(R ? aplicar(R, p) : p, it.c);
    it.m.atomos.forEach((a) => atomos.push({ ...a, p: pos(a.p), ion: ions.length }));
    it.m.ligacoes.forEach((l) => ligacoes.push({ ...l, a: l.a + base, b: l.b + base }));
    it.m.pares.forEach((q) => pares.push({ ...q, a: q.a + base, u: R ? aplicar(R, q.u) : q.u }));
    it.m.centros.forEach((q) => centros.push({ ...q, i: q.i + base }));
    ions.push({ id: it.id, formula: formatar(x.formula) + textoCarga(x.carga), nome: `íon ${x.nome}`, carga: x.carga, atomos: it.m.atomos.map((_, k) => base + k), centro: it.c, cation: x.carga > 0, ang: x.ang, ressonancia: x.ressonancia });
  }
  // atrações: cada íon da espécie em menor número com os íons da outra espécie mais próximos
  const ancora = (k, alvo) => { let best = ions[k].atomos[0], bd = Infinity; for (const i of ions[k].atomos) { const d = v.len(v.sub(atomos[i].p, alvo)); if (d < bd) { bd = d; best = i; } } return best; };
  const cats = ions.map((x, i) => i).filter((i) => ions[i].cation), ans = ions.map((x, i) => i).filter((i) => !ions[i].cation);
  for (const c of cats) {
    const k = Math.max(1, Math.round(ans.length / cats.length));
    const perto = [...ans].sort((p, q) => v.len(v.sub(ions[p].centro, ions[c].centro)) - v.len(v.sub(ions[q].centro, ions[c].centro))).slice(0, Math.max(k, cats.length === 1 ? ans.length : k));
    for (const a of perto) { const ia = ancora(a, ions[c].centro), ic = ancora(c, atomos[ia].p); ligacoes.push({ a: ic, b: ia, ordem: 0, tipo: 'ionica' }); }
  }
  return { atomos, ligacoes, pares, centros, polar: null, ions };
}

/* rotação mínima que leva o vetor unitário a até b (matriz 3×3 em linhas) */
function rotacao(a, b) {
  const c = v.dot(a, b);
  if (c > 0.9999) return null;
  if (c < -0.9999) { const p = Math.abs(a[0]) < 0.9 ? v.norm(v.cross(a, [1, 0, 0])) : v.norm(v.cross(a, [0, 1, 0])); return [2 * p[0] * p[0] - 1, 2 * p[0] * p[1], 2 * p[0] * p[2], 2 * p[1] * p[0], 2 * p[1] * p[1] - 1, 2 * p[1] * p[2], 2 * p[2] * p[0], 2 * p[2] * p[1], 2 * p[2] * p[2] - 1]; }
  const k = v.cross(a, b), s = 1 / (1 + c);
  return [1 - s * (k[1] * k[1] + k[2] * k[2]), -k[2] + s * k[0] * k[1], k[1] + s * k[0] * k[2],
    k[2] + s * k[0] * k[1], 1 - s * (k[0] * k[0] + k[2] * k[2]), -k[0] + s * k[1] * k[2],
    -k[1] + s * k[0] * k[2], k[0] + s * k[1] * k[2], 1 - s * (k[0] * k[0] + k[1] * k[1])];
}
const aplicar = (R, p) => [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2], R[6] * p[0] + R[7] * p[1] + R[8] * p[2]];

const cache = new Map();
/* estrutura(sub) → { tipo, atomos[{z,s,p,r,carga,ion?}], ligacoes[{a,b,ordem,tipo}], pares[{a,u,tipo}], centros[{i,nome,angulos,previstos}], polar, ions?, raio, nota } */
export function estrutura(sub) {
  if (!sub) return null;
  if (cache.has(sub.id)) return cache.get(sub.id);
  let m;
  if (sub.tipo === 'molecular') m = relaxar(sub.spec);
  else if (sub.tipo === 'ionica') m = modeloIonico(sub);
  else { const z = zOf(sub.formula); m = { atomos: [{ z, s: sub.formula, p: [0, 0, 0], r: raioBola(z) * (sub.tipo === 'metal' ? 1.15 : 1), carga: 0, nox: 0 }], ligacoes: [], pares: [], centros: [], polar: null }; }
  m.tipo = sub.tipo;
  m.nota = sub.nota || (sub.tipo === 'ionica' ? 'Representação de uma unidade de fórmula: os íons ficam unidos por atração elétrica (ligação iônica, linhas tracejadas). No sólido, milhões de íons formam um retículo cristalino — não existe uma “molécula” de composto iônico.' : '');
  m.raio = Math.max(0.6, ...m.atomos.map((a) => v.len(a.p) + a.r));
  cache.set(sub.id, m);
  return m;
}
