/* Óptica da visão: módulos, experiências guiadas e desafios resolvidos pelo próprio cálculo. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as O from './optica.js';
import * as M from './modulos.js?v=visao-20261230-1';
import { CONTEUDO, frase } from './conteudo.js?v=visao-20261230-1';

const VER = { raios: [true, true, true, true, true], fantasma: false };
const ctx = (m, e, vista = 'lado', ver = VER) => ({ e, m, vista, ver, av: new Proxy({}, { get: (_, p) => M.resolver(m, e, [p])[p].av }) });
const paineis = (m) => [...new Set(m.vistas.flatMap((v) => v.paineis))];

test('sete módulos na ordem pedida, cada um com guiado, desafios e fundamentação', () => {
  assert.deepEqual(M.MODULOS.map((m) => m.nome), ['Miopia', 'Hipermetropia', 'Astigmatismo', 'Presbiopia', 'Anisometropia', 'Afacia', 'Ceratocone']);
  for (const m of M.MODULOS) { const c = CONTEUDO[m.id]; assert.ok(c.fund.length >= 4 && c.guia.length >= 4 && c.desafios.length === 2 && c.eq.length, m.id); for (const g of c.guia) { assert.ok(m.vistas.some((v) => v.id === g.vista), g.t); assert.ok(g.q ? g.q.op[g.q.c] : g.ok && g.faz, g.t); } for (const d of c.desafios) assert.ok(m.vistas.some((v) => v.id === d.vista)); }
});
test('controles nos extremos: tudo finito, e o valor lido é o valor posto', () => {
  for (const m of M.MODULOS) for (const c of m.controles) {
    const lista = c.tipo === 'dist' ? [0, 15] : c.tipo === 'chave' ? [true, false] : c.tipo === 'escolha' ? c.op.map((o) => o[0]) : [c.min, c.max];
    for (const v of lista) { const e = m.inicio(); c.por(e, v); if (!['k1', 'k2', 'dif'].includes(c.id)) { const l = c.ler(e); if (typeof v === 'number') assert.ok(Math.abs(l - v) < 1e-6, `${m.id}.${c.id}`); else assert.equal(l, v); }
      const r = M.resolver(m, e, paineis(m)); assert.doesNotMatch(frase(m, r), /NaN|undefined/); for (const p in r) { assert.ok(Number.isFinite(r[p].av.borrao.maior) && Number.isFinite(r[p].av.escala), `${m.id}.${c.id}=${v}`); assert.ok(M.estado(r[p].av, true)); } }
  }
});
test('começa corrigido, e "Ajustar" corrige depois de mudar o olho', () => {
  for (const m of M.MODULOS) { const e = m.inicio(); for (const p of paineis(m).filter((x) => x.startsWith('com'))) assert.ok(M.resolver(m, e, [p])[p].av.borrao.maior < 7, m.id); }
  for (const g of [-9.3, -2.1]) { const m = M.porId('miopia'), e = m.inicio(); M.porGrau(e, g, 'refrativa'); m.ajustar(e); assert.ok(Math.abs(M.resolver(m, e, ['com']).com.av.erro.max) < 0.2); }
});
test('trocar de tipo mantém a lente dentro do que existe nela', () => {
  for (const [a] of M.LENTES) for (const [b] of M.LENTES) { const l = { tipo: a, esf: -2, cil: 1.5, eixo: 20, add: 1, olhar: 0 }; M.trocarTipo(l, b); for (const c of M.camposLente(l)) { const v = c.ler(); assert.ok(v >= c.min && v <= c.max, `${a}→${b} ${c.id}=${v}`); } assert.ok(M.textoLente(l)); }
});
/* como o estudante resolveria cada etapa com tarefa */
const longe = M.DIST.length - 1, perto = M.DIST.indexOf(0.25), aj = (c) => c.m.ajustar(c.e);
const RESOLVE = {
  miopia: { 1: (c) => M.porGrau(c.e, -8, 'axial'), 2: aj, 3: (c) => { c.ver = { ...VER, fantasma: true }; }, 4: (c) => { c.e.i = perto; } },
  hipermetropia: { 1: (c) => { c.e.acom = 4.25; }, 2: (c) => { c.e.i = perto; }, 3: aj },
  astigmatismo: { 1: (c) => { c.e.lente.esf = -0.5; }, 2: aj, 3: (c) => { c.e.lente.eixo = 115; }, 4: (c) => { c.e.eixo = 45; } },
  presbiopia: { 0: (c) => { c.e.i = perto; }, 2: aj, 3: (c) => { c.e.i = longe; }, 4: (c) => { c.e.lente.olhar = -10; } },
  anisometropia: { 1: aj, 2: (c) => { M.porGrau(c.e.oe, -8, 'refrativa'); aj(c); }, 3: (c) => { c.e.corr = 'contato'; aj(c); } },
  afacia: { 1: aj, 2: (c) => { c.e.corr = 'lio'; aj(c); }, 3: (c) => { c.e.i = perto; } },
  ceratocone: { 1: (c) => { c.e.dk = 18; }, 2: (c) => { c.e.lente.esf = -3; }, 3: (c) => { c.e.corr = 'escleral'; aj(c); } }
};
test('guiado: cada tarefa começa por fazer, tem solução e a explicação se monta', () => {
  for (const m of M.MODULOS) { const e = m.inicio(); CONTEUDO[m.id].guia.forEach((g, i) => { g.ap?.(e); const c = ctx(m, e, g.vista); if (g.ok) { assert.ok(!g.ok(c), `${m.id} ${i}: já começa pronta`); assert.ok(RESOLVE[m.id][i], `${m.id} ${i}`); RESOLVE[m.id][i](c); assert.ok(g.ok(c), `${m.id} ${i}: solução não aceita`); } const t = typeof g.ex === 'function' ? g.ex(c) : g.ex; assert.doesNotMatch(t, /NaN|undefined|Infinity/); }); }
});
test('desafios: nunca começam resolvidos, dão dica e aceitam a solução em todos os sorteios', () => {
  for (const m of M.MODULOS) CONTEUDO[m.id].desafios.forEach((d, i) => { for (let s = 0; s < 6; s++) {
    const e = m.inicio(); d.ini(e, (n) => s % n); const c = ctx(m, e), a = d.ok(c); assert.equal(typeof a, 'string', `${m.id} ${i} sorteio ${s}: começa resolvido`); assert.ok(a.length > 20);
    if (d.semLente) e.acom = M.arred(-c.av.sem.erro.media, 0.25);
    else {
      if (m.id === 'astigmatismo' && i) M.trocarTipo(e.lente, 'cilindrica'); else if (m.id === 'presbiopia') M.trocarTipo(e.lente, i ? 'progressiva' : 'convergente'); else if (m.id === 'ceratocone') { if (i) e.corr = 'rgp'; else M.trocarTipo(e.lente, 'torica'); } else if (m.id === 'afacia') { if (i) e.corr = 'lio'; else M.trocarTipo(e.lente, 'convergente'); } else if (m.id === 'anisometropia' && i) e.corr = e.origem === 'axial' ? 'oculos' : 'contato'; else if (e.lente && m.id !== 'astigmatismo' && !m.dois) M.trocarTipo(e.lente, m.id === 'miopia' ? 'divergente' : 'convergente');
      if (m.dois) for (const [o, l] of [['od', 'lod'], ['oe', 'loe']]) e[l].tipo = M.grau(e[o]) < 0 ? 'divergente' : 'convergente';
      m.ajustar(e);
    }
    const r = d.ok(c); assert.equal(r, true, `${m.id} ${i} sorteio ${s}: ${r}`); assert.doesNotMatch(d.ex(c), /NaN|undefined/);
  } });
});
test('conteúdo: aviso de limite e ceratocone sem promessa de lente esférica', () => {
  const t = JSON.stringify(CONTEUDO.ceratocone.fund); assert.match(t, /esférica comum não resolve/); assert.match(JSON.stringify(CONTEUDO.presbiopia.fund), /Não é uma mudança do comprimento do olho/);
});
