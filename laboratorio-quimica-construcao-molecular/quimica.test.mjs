/* Testes da química do Laboratório de Construção Molecular (node --test) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Bancada } from './quimica/bancada.js';
import { analisarBancada } from './quimica/analise.js';
import { opcoesLigacao, podeFormarMetal } from './quimica/regras.js';
import { Geometria, geometriaDoAtomo, posicoesIniciais, vet } from './quimica/geometria.js';
import { dipolos, cargasParciais } from './quimica/polaridade.js';
import { interacoes, forcaPredominante } from './quimica/intermolecular.js';
import { cristalIonico, tipoCristal, sitiosMetal } from './quimica/cristais.js';
import { MOLECULAS, lerSpec, molecula } from './quimica/biblioteca.js';
import { zOf, corHex, raioCovalente, estruturaMetal, ELEMENTS } from './quimica/dados.js';

function inserir(b, id, centro = [0, 3, 0]) {
  const s = lerSpec(molecula(id).spec);
  const zs = s.atomos.map(zOf);
  const P = posicoesIniciais(zs, s.ligs, centro);
  const ids = zs.map((z, i) => b.adicionarAtomo(z, P[i]).id);
  for (const [i, j, o] of s.ligs) b.adicionarLigacao(ids[i], ids[j], 'covalente', o);
  return ids;
}
function organizar(b, max = 900) {
  const A = analisarBancada(b), g = new Geometria();
  for (let n = 0; n < max; n++) { g.passo(b, A); if (g.dormindo) break; }
  return { A, g };
}
function ligarIonica(b, a, c) {
  const o = opcoesLigacao(b, a, c).opcoes.find((x) => x.tipo === 'ionica');
  assert.ok(o, 'deveria oferecer ligação iônica');
  b.adicionarLigacao(a, c, 'ionica', 0, { transf: o.transf, doador: o.doador });
  return o;
}

test('dados: 118 elementos com cor e raio', () => {
  assert.equal(ELEMENTS.length, 118);
  for (const e of ELEMENTS) { assert.match(corHex(e.z), /^[0-9a-f]{6}$/); assert.ok(raioCovalente(e.z) > 0); }
  assert.equal(estruturaMetal(26).tipo, 'ccc');
  assert.equal(estruturaMetal(29).tipo, 'cfc');
  assert.equal(estruturaMetal(12).tipo, 'hc');
});

test('todas as moléculas da biblioteca são reconhecidas e completas (ou radicais conhecidos)', () => {
  for (const m of MOLECULAS) {
    const b = new Bancada();
    inserir(b, m.id);
    const u = analisarBancada(b).unidades[0];
    if (m.ion) assert.equal(u.estado, 'excesso', `${m.id}: neutro não é estável`);
    else if (m.radical) assert.equal(u.estado, 'radical-estavel', m.id);
    else assert.equal(u.estado, 'completa', m.id);
    if (!m.ion) assert.equal(u.nome, m.nome, m.id);
  }
});

test('pares isolados e cargas formais', () => {
  const casos = { h2o: [2, 0, 0], nh3: [1, 0, 0, 0], co2: [0, 2, 2], xef4: [2, 3, 3, 3, 3], sf4: [1, 3, 3, 3, 3], clf3: [2, 3, 3, 3] };
  for (const [id, L] of Object.entries(casos)) {
    const b = new Bancada(); const ids = inserir(b, id);
    const u = analisarBancada(b).unidades[0];
    assert.deepEqual(ids.map((x) => u.eletrons.info.get(x).L), L, id);
  }
  const b = new Bancada(); const ids = inserir(b, 'co');
  const u = analisarBancada(b).unidades[0];
  assert.deepEqual(ids.map((x) => u.eletrons.info.get(x).f), [-1, 1]);
});

test('estruturas incompletas e combinações impossíveis são explicadas', () => {
  const b = new Bancada();
  const c = b.adicionarAtomo(6, [0, 2, 0]).id;
  for (let i = 0; i < 3; i++) b.adicionarLigacao(c, b.adicionarAtomo(1, [1, 2, i]).id, 'covalente', 1);
  const u = analisarBancada(b).unidades[0];
  assert.equal(u.estado, 'incompleta');
  assert.match(u.motivo, /C pode fazer mais 1 ligação/);
  b.adicionarLigacao(c, b.adicionarAtomo(1, [1, 3, 0]).id, 'covalente', 1);
  const h5 = b.adicionarAtomo(1, [3, 2, 0]).id;
  const op = opcoesLigacao(b, c, h5);
  assert.equal(op.opcoes.length, 0);
  assert.ok(op.indisponiveis.some((x) => /no máximo 4/.test(x.motivo)));
  const ne = b.adicionarAtomo(10, [0, 5, 0]).id, f = b.adicionarAtomo(9, [1, 5, 0]).id;
  assert.match(opcoesLigacao(b, ne, f).aviso, /gás nobre/);
  const s = b.adicionarAtomo(16, [5, 5, 0]).id;
  for (let i = 0; i < 3; i++) b.adicionarLigacao(s, b.adicionarAtomo(1, [5, 6, i]).id, 'covalente', 1);
  assert.equal(analisarBancada(b).unidades.find((x) => x.ids.includes(s)).estado, 'excesso', 'SH₃ neutro tem um elétron a mais');
  const h = b.adicionarAtomo(1, [6, 5, 0]).id;
  assert.equal(opcoesLigacao(b, s, h).opcoes.length, 0, 'SH₄ não existe');
});

test('ordens de ligação permitidas', () => {
  const ops = (x, y) => { const b = new Bancada(); const a = b.adicionarAtomo(zOf(x), [0, 0, 0]).id, c = b.adicionarAtomo(zOf(y), [2, 0, 0]).id; return opcoesLigacao(b, a, c).opcoes.map((o) => o.tipo + (o.ordem || '')); };
  assert.deepEqual(ops('H', 'H'), ['covalente1']);
  assert.deepEqual(ops('N', 'N'), ['covalente1', 'covalente2', 'covalente3']);
  assert.deepEqual(ops('O', 'O'), ['covalente1', 'covalente2']);
  assert.deepEqual(ops('Na', 'Cl'), ['ionica']);
  assert.deepEqual(ops('Fe', 'Fe'), ['metalica']);
  assert.deepEqual(ops('Na', 'C'), []);
});

test('ligação iônica: transferência de elétrons, cargas e fórmula', () => {
  let b = new Bancada();
  const na = b.adicionarAtomo(11, [0, 2, 0]).id, cl = b.adicionarAtomo(17, [3, 2, 0]).id;
  assert.equal(ligarIonica(b, na, cl).transf, 1);
  assert.equal(b.atomo(na).carga, 1);
  assert.equal(b.atomo(cl).carga, -1);
  let e = analisarBancada(b).estruturas[0];
  assert.equal(e.formula, 'NaCl'); assert.equal(e.nome, 'cloreto de sódio');
  b = new Bancada();
  const mg = b.adicionarAtomo(12, [0, 2, 0]).id, c1 = b.adicionarAtomo(17, [3, 2, 0]).id, c2 = b.adicionarAtomo(17, [-3, 2, 0]).id;
  ligarIonica(b, mg, c1);
  e = analisarBancada(b).estruturas.find((x) => x.tipo === 'ionico');
  assert.equal(e.completo, false);
  ligarIonica(b, mg, c2);
  e = analisarBancada(b).estruturas[0];
  assert.equal(e.formula, 'MgCl₂'); assert.equal(b.atomo(mg).carga, 2);
  // desfazer a ligação devolve os elétrons
  b.removerLigacao([...b.ligacoes.values()][0].id);
  assert.equal(b.atomo(mg).carga, 1);
  // NH₄ cede o elétron extra ao cloro
  b = new Bancada();
  const ids = inserir(b, 'nh4');
  const cl2 = b.adicionarAtomo(17, [4, 3, 0]).id;
  ligarIonica(b, ids[0], cl2);
  e = analisarBancada(b).estruturas[0];
  assert.equal(e.formula, 'NH₄Cl'); assert.equal(e.nome, 'cloreto de amônio');
});

test('geometria VSEPR: ângulos medidos depois da organização automática', () => {
  const esperado = { h2o: [104.5, 2], nh3: [107, 2], ch4: [109.5, 1], co2: [180, 1], bf3: [120, 1], sf6: [90, 2], xef4: [90, 2], xef2: [180, 1] };
  for (const [id, [ang, tol]] of Object.entries(esperado)) {
    const b = new Bancada(); const ids = inserir(b, id);
    const { A } = organizar(b);
    const g = geometriaDoAtomo(b, A, ids[0]);
    const menor = Math.min(...g.atuais.map((x) => x.a));
    assert.ok(Math.abs(menor - ang) < tol, `${id}: ${menor.toFixed(1)}° (esperado ≈ ${ang}°)`);
  }
  const nomes = { h2o: 'Angular', nh3: 'Piramidal trigonal', ch4: 'Tetraédrica', co2: 'Linear', bf3: 'Trigonal plana', pcl5: 'Bipiramidal trigonal', sf6: 'Octaédrica', sf4: 'Gangorra (tetraedro distorcido)', clf3: 'Em forma de T', xef4: 'Quadrado plana', brf5: 'Piramidal quadrada' };
  for (const [id, nome] of Object.entries(nomes)) {
    const b = new Bancada(); const ids = inserir(b, id);
    const { A } = organizar(b, 300);
    assert.equal(geometriaDoAtomo(b, A, ids[0]).nome, nome, id);
  }
});

test('benzeno fica plano, com as seis ligações C–C iguais', () => {
  const b = new Bancada(); const ids = inserir(b, 'c6h6');
  organizar(b);
  const P = ids.map((i) => b.atomo(i).p);
  const n = vet.norm(vet.cross(vet.sub(P[1], P[0]), vet.sub(P[2], P[0])));
  for (const p of P) assert.ok(Math.abs(vet.dot(vet.sub(p, P[0]), n)) < 0.03);
  const cc = [0, 1, 2, 3, 4, 5].map((i) => vet.len(vet.sub(P[i], P[(i + 1) % 6])));
  assert.ok(Math.max(...cc) - Math.min(...cc) < 0.02);
});

test('polaridade pela soma vetorial (não só pela presença de ligações polares)', () => {
  const pol = (id) => { const b = new Bancada(); inserir(b, id); const { A, g } = organizar(b); return dipolos(b, A.unidades[0], (x) => g.livres(x)); };
  for (const id of ['h2o', 'nh3', 'hcl', 'chcl3', 'so2', 'sf4']) assert.equal(pol(id).polar, true, id);
  for (const id of ['co2', 'ch4', 'bf3', 'ccl4', 'sf6', 'xef4', 'pcl5', 'c6h6']) assert.equal(pol(id).polar, false, id);
  assert.ok(pol('nf3').mag < pol('nh3').mag, 'NF₃ é menos polar que NH₃');
});

test('forças intermoleculares: ligação de hidrogênio entre duas águas', () => {
  const b = new Bancada();
  const w1 = inserir(b, 'h2o', [0, 3, 0]), w2 = inserir(b, 'h2o', [4, 3, 0]);
  const { A, g } = organizar(b, 300);
  const O1 = b.atomo(w1[0]).p, H1 = b.atomo(w1[1]).p;
  const dir = vet.norm(vet.sub(H1, O1)), alvo = vet.add(H1, vet.sc(dir, 1.9)), sh = vet.sub(alvo, b.atomo(w2[0]).p);
  for (const id of w2) b.atomo(id).p = vet.add(b.atomo(id).p, sh);
  const pol = new Map(A.unidades.map((u, i) => [i, { d: dipolos(b, u, (x) => g.livres(x)), q: cargasParciais(b, u) }]));
  const imf = interacoes(b, A, pol);
  assert.ok(imf.some((x) => x.tipo === 'lig-h'));
  assert.ok(imf.some((x) => x.tipo === 'london'));
  const pred = (id) => { const bb = new Bancada(); inserir(bb, id); const r = organizar(bb, 200); const u = r.A.unidades[0]; return forcaPredominante(bb, u, { d: dipolos(bb, u, (x) => r.g.livres(x)) }); };
  assert.equal(pred('h2o'), 'lig-h'); assert.equal(pred('nh3'), 'lig-h'); assert.equal(pred('hcl'), 'dipolo');
  assert.equal(pred('co2'), 'london'); assert.equal(pred('ch4'), 'london'); assert.equal(pred('ch3och3'), 'dipolo');
});

test('cristais iônicos respeitam a proporção; metais têm o número de coordenação certo', () => {
  for (const [c, a, qc, qa, nc, na, tipo] of [['Na', 'Cl', 1, -1, 1, 1, 'sal-gema'], ['Cs', 'Cl', 1, -1, 1, 1, 'cscl'], ['Ca', 'F', 2, -1, 1, 2, 'fluorita'], ['Na', 'O', 1, -2, 2, 1, 'antifluorita'], ['Ti', 'O', 4, -2, 1, 2, 'rutilo'], ['Zn', 'S', 2, -2, 1, 1, 'blenda']]) {
    const t = tipoCristal(c, a, nc, na);
    assert.equal(t.tipo, tipo, c + a);
    for (const tam of [1, 2, 3]) {
      const cr = cristalIonico(t.tipo, zOf(c), qc, zOf(a), qa, tam);
      assert.equal(cr.cations.length * na, cr.anions.length * nc, `${c}${a} tamanho ${tam}`);
    }
  }
  assert.equal(tipoCristal('Mg', 'Cl', 1, 2).tipo, null);
  assert.ok(Math.abs(cristalIonico('sal-gema', 11, 1, 17, -1, 1).a - 5.64) < 0.1, 'a(NaCl) ≈ 5,64 Å');
  for (const [tipo, nc] of [['ccc', 8], ['cfc', 12], ['hc', 12], ['cs', 6]]) {
    const s = sitiosMetal(tipo, 1.28, 40).sitios;
    const d = s.slice(1).map((p) => vet.len(vet.sub(p, s[0])));
    const min = Math.min(...d);
    assert.equal(d.filter((x) => x < min * 1.05).length, nc, tipo);
  }
});

test('metais: só átomos de metal isolados formam a estrutura metálica', () => {
  const b = new Bancada();
  const f1 = b.adicionarAtomo(26, [0, 2, 0]).id, f2 = b.adicionarAtomo(26, [3, 2, 0]).id, o = b.adicionarAtomo(8, [5, 2, 0]).id;
  assert.equal(podeFormarMetal(b, [f1, f2]).ok, true);
  assert.equal(podeFormarMetal(b, [f1, o]).ok, false);
});

test('instantâneos para desfazer e refazer', () => {
  const b = new Bancada();
  inserir(b, 'h2o');
  const s = b.instantaneo();
  const ids = [...b.atomos.keys()];
  b.duplicar(ids, [3, 0, 0]);
  assert.equal(b.atomos.size, 6); assert.equal(b.ligacoes.size, 4);
  b.restaurar(s);
  assert.equal(b.atomos.size, 3); assert.equal(b.ligacoes.size, 2);
  assert.equal(analisarBancada(b).unidades[0].nome, 'Água');
});
