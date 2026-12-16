/* Diário dos BNs — Reações Químicas 3D: testes da química (sem desenho). node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerFormula, massaMolar, formatar, textoContagem } from './formula.js';

const obj = (m) => Object.fromEntries([...m].sort());

test('fórmula: índices simples e subscritos Unicode', () => {
  assert.deepEqual(obj(lerFormula('H2O').contagem), { H: 2, O: 1 });
  assert.deepEqual(obj(lerFormula('H₂O').contagem), { H: 2, O: 1 });
  assert.equal(lerFormula('H2O').bonita, 'H₂O');
  assert.equal(lerFormula(' NaCl ').normal, 'NaCl');
});

test('fórmula: parênteses, colchetes e hidratos', () => {
  assert.deepEqual(obj(lerFormula('Ca(OH)2').contagem), { Ca: 1, H: 2, O: 2 });
  assert.deepEqual(obj(lerFormula('Al2(SO4)3').contagem), { Al: 2, O: 12, S: 3 });
  assert.deepEqual(obj(lerFormula('K4[Fe(CN)6]').contagem), { C: 6, Fe: 1, K: 4, N: 6 });
  assert.deepEqual(obj(lerFormula('CuSO4·5H2O').contagem), { Cu: 1, H: 10, O: 9, S: 1 });
  assert.deepEqual(obj(lerFormula('CuSO4.5H2O').contagem), { Cu: 1, H: 10, O: 9, S: 1 });
  assert.deepEqual(obj(lerFormula('CH3COOH').contagem), { C: 2, H: 4, O: 2 });
});

test('fórmula: elemento inexistente', () => {
  const r = lerFormula('Xx2');
  assert.equal(r.ok, false);
  assert.match(r.erro, /inexistente/);
  assert.equal(r.posicao, 0);
});

test('fórmula: minúscula ambígua ganha sugestão, nunca interpretação silenciosa', () => {
  const r = lerFormula('co2');
  assert.equal(r.ok, false);
  assert.equal(r.sugestao, 'CO₂');
  const n = lerFormula('nacl');
  assert.equal(n.ok, false);
  assert.equal(n.sugestao, 'NaCl');
});

test('fórmula: erros de estrutura', () => {
  assert.equal(lerFormula('').ok, false);
  assert.match(lerFormula('H2O)').erro, /parêntese/);
  assert.match(lerFormula('(OH').erro, /parêntese/);
  assert.match(lerFormula('H0').erro, /índice/);
  assert.match(lerFormula('H2O!').erro, /caractere/);
  assert.match(lerFormula('2H2O').erro, /coeficiente/);
});

test('fórmula: massa molar e formatação', () => {
  assert.ok(Math.abs(massaMolar(lerFormula('H2O').contagem) - 18.015) < 0.01);
  assert.ok(Math.abs(massaMolar(lerFormula('CaCO3').contagem) - 100.09) < 0.02);
  assert.equal(formatar('Al2(SO4)3'), 'Al₂(SO₄)₃');
});

/* ---------- Task 2: base de substâncias e modelos 3D ---------- */
import { SUBSTANCIAS, substancia, reconhecer, porId } from './substancias.js';
import { solubilidade } from './ions.js';
import { estrutura } from './estrutura.js';

const centro = (id) => estrutura(porId(id)).centros[0];
const contar = (m) => { const c = new Map(); for (const a of m.atomos) c.set(a.s, (c.get(a.s) || 0) + 1); return c; };

test('base: reconhecimento pela fórmula digitada', () => {
  assert.equal(reconhecer('H2O').sub.nome, 'Água');
  assert.equal(reconhecer('NaCl').sub.nome, 'Cloreto de sódio');
  assert.equal(reconhecer('Al2(SO4)3').sub.nome, 'Sulfato de alumínio');
  assert.equal(reconhecer('CH3COOH').sub.classe, 'acido');
  assert.equal(reconhecer('Ca(OH)2').sub.classe, 'base');
  const oct = reconhecer('C8H18');
  assert.equal(oct.ok, true);
  assert.equal(oct.sub, null);
  assert.match(oct.aviso, /não está na base/);
  assert.equal(reconhecer('xx').ok, false);
  assert.equal(substancia('AgOH'), null); // não existe como sólido estável
});

test('base: toda substância tem fórmula legível, nome e estado', () => {
  assert.ok(SUBSTANCIAS.length >= 120);
  const chaves = new Set();
  for (const s of SUBSTANCIAS) {
    const r = lerFormula(s.formula);
    assert.ok(r.ok, s.formula);
    assert.equal(s.chave, textoContagem(r.contagem), s.formula);
    assert.ok(!chaves.has(s.chave), 'duplicada ' + s.chave);
    chaves.add(s.chave);
    assert.ok(s.nome && ['g', 'l', 's', 'aq'].includes(s.estado), s.formula);
  }
});

test('modelo 3D: geometrias do VSEPR (obrigatórias)', () => {
  const agua = centro('h2o');
  assert.equal(agua.nome, 'Angular');
  assert.ok(Math.abs(agua.angulos[0] - 104.5) < 1.5);
  assert.equal(centro('co2').nome, 'Linear');
  assert.ok(Math.abs(centro('co2').angulos[0] - 180) < 1);
  assert.equal(centro('ch4').nome, 'Tetraédrica');
  assert.ok(centro('ch4').angulos.every((a) => Math.abs(a - 109.5) < 1));
  assert.equal(centro('nh3').nome, 'Piramidal trigonal');
  assert.ok(Math.abs(centro('nh3').angulos[0] - 107) < 1.5);
});

test('modelo 3D: íons poliatômicos e compostos iônicos', () => {
  const m = estrutura(reconhecer('Na2CO3').sub);
  const c = m.centros.find((x) => m.atomos[x.i].s === 'C');
  assert.equal(c.nome, 'Trigonal plana');
  assert.ok(Math.abs(c.angulos.reduce((s, a) => s + a, 0) - 360) < 1.5);
  const nacl = estrutura(porId('NaCl'));
  assert.equal(nacl.atomos.length, 2);
  assert.equal(nacl.ions.length, 2);
  assert.ok(nacl.ligacoes.some((l) => l.tipo === 'ionica'));
  assert.equal(estrutura(reconhecer('CaCO3').sub).atomos.length, 5);
});

test('modelo 3D: polaridade', () => {
  assert.equal(estrutura(porId('h2o')).polar.polar, true);
  assert.equal(estrutura(porId('co2')).polar.polar, false);
  assert.equal(estrutura(porId('ch4')).polar.polar, false);
  assert.equal(estrutura(porId('nh3')).polar.polar, true);
});

test('modelo 3D: o modelo tem exatamente os átomos da fórmula (todas as substâncias)', () => {
  for (const s of SUBSTANCIAS) {
    const m = estrutura(s);
    assert.deepEqual(obj(contar(m)), obj(lerFormula(s.formula).contagem), s.formula);
  }
});

test('solubilidade em água (regras de solubilidade)', () => {
  assert.equal(solubilidade('Ag', 'Cl'), 'insoluvel');
  assert.equal(solubilidade('Na', 'NO3'), 'soluvel');
  assert.equal(solubilidade('Ba', 'SO4'), 'insoluvel');
  assert.equal(solubilidade('Ca', 'CO3'), 'insoluvel');
  assert.equal(solubilidade('K', 'OH'), 'soluvel');
  assert.equal(solubilidade('Pb', 'I'), 'insoluvel');
});

/* ---------- Task 3: motor de reações ---------- */
import { CATEGORIAS, reagir, tipoPorId } from './reacoes.js';

const R = (tipo, ...fs) => reagir(tipo, fs.map((f) => reconhecer(f)));
const prods = (r) => r.produtos.map((p) => p.sub.chave).sort();
const ch = (...fs) => fs.map((f) => reconhecer(f).sub.chave).sort();

test('categorias: 6 categorias e 20 tipos', () => {
  assert.equal(CATEGORIAS.length, 6);
  assert.equal(CATEGORIAS.reduce((s, c) => s + c.tipos.length, 0), 20);
  assert.equal(tipoPorId('neutralizacao').categoria, 'D');
});

test('combinação', () => {
  const agua = R('sintese', 'H2', 'O2');
  assert.equal(agua.status, 'conhecida');
  assert.deepEqual(prods(agua), ch('H2O'));
  const nh3 = R('sintese', 'N2', 'H2');
  assert.equal(nh3.status, 'condicional');
  assert.deepEqual(prods(nh3), ch('NH3'));
  assert.match(nh3.condicoes.join(' '), /catalisador/);
  assert.deepEqual(prods(R('sintese', 'C', 'O2')), ch('CO2'));
  assert.deepEqual(prods(R('simples', 'Na', 'Cl2')), ch('NaCl'));
  assert.deepEqual(prods(R('sintese', 'CaO', 'CO2')), ch('CaCO3'));
  assert.equal(R('binarios', 'CaO', 'CO2').status, 'incompativel');
  assert.equal(R('simples', 'CaO', 'H2O').status, 'incompativel');
  assert.equal(R('sintese', 'Au', 'O2').status, 'nao-ocorre');
});

test('decomposição', () => {
  const cal = R('termica', 'CaCO3');
  assert.deepEqual(prods(cal), ch('CaO', 'CO2'));
  assert.ok(cal.condicoes.length);
  assert.deepEqual(prods(R('eletrolitica', 'H2O')), ch('H2', 'O2'));
  assert.deepEqual(prods(R('eletrolitica', 'NaCl')), ch('Na', 'Cl2'));
  assert.deepEqual(prods(R('eletrolitica', 'NaCl', 'H2O')), ch('NaOH', 'H2', 'Cl2'));
  assert.deepEqual(prods(R('fotolise', 'AgCl')), ch('Ag', 'Cl2'));
  assert.equal(R('termica', 'Na2CO3').status, 'nao-ocorre');
  assert.equal(R('termica', 'CaCO3', 'H2O').status, 'incompativel');
});

test('deslocamento (simples troca)', () => {
  const zn = R('hidrogenio', 'Zn', 'HCl');
  assert.deepEqual(prods(zn), ch('ZnCl2', 'H2'));
  const cu = R('hidrogenio', 'Cu', 'HCl');
  assert.equal(cu.status, 'nao-ocorre');
  assert.match(cu.motivo, /reativ/);
  assert.deepEqual(prods(R('metais', 'Zn', 'CuSO4')), ch('ZnSO4', 'Cu'));
  assert.equal(R('metais', 'Ag', 'CuSO4').status, 'nao-ocorre');
  assert.deepEqual(prods(R('metais', 'Fe', 'CuSO4')), ch('FeSO4', 'Cu'));
  assert.deepEqual(prods(R('halogenios', 'Cl2', 'KBr')), ch('KCl', 'Br2'));
  assert.equal(R('halogenios', 'I2', 'KCl').status, 'nao-ocorre');
  assert.deepEqual(prods(R('ametais', 'Cl2', 'Na2S')), ch('NaCl', 'S'));
  assert.deepEqual(prods(R('hidrogenio', 'Na', 'H2O')), ch('NaOH', 'H2'));
});

test('dupla troca', () => {
  const n = R('neutralizacao', 'HCl', 'NaOH');
  assert.deepEqual(prods(n), ch('NaCl', 'H2O'));
  assert.deepEqual(prods(R('neutralizacao', 'H2SO4', 'Ca(OH)2')), ch('CaSO4', 'H2O'));
  const p = R('precipitacao', 'AgNO3', 'NaCl');
  assert.deepEqual(prods(p), ch('AgCl', 'NaNO3'));
  assert.equal(p.produtos.find((x) => x.sub.formula === 'AgCl').estado, 's');
  assert.equal(R('precipitacao', 'NaCl', 'KNO3').status, 'nao-ocorre');
  const g = R('gases', 'Na2CO3', 'HCl');
  assert.deepEqual(prods(g), ch('NaCl', 'H2O', 'CO2'));
  assert.equal(g.produtos.find((x) => x.sub.formula === 'CO₂').estado, 'g');
  assert.deepEqual(prods(R('gases', 'NH4Cl', 'NaOH')), ch('NaCl', 'NH3', 'H2O'));
  assert.deepEqual(prods(R('troca-ionica', 'BaCl2', 'Na2SO4')), ch('BaSO4', 'NaCl'));
  assert.equal(R('neutralizacao', 'NaCl', 'H2O').status, 'incompativel');
});

test('oxirredução', () => {
  const o = R('oxidacao', 'Mg', 'O2');
  assert.deepEqual(prods(o), ch('MgO'));
  assert.deepEqual(o.redox.oxidados.map((x) => [x.el, x.de, x.para]), [['Mg', 0, 2]]);
  assert.deepEqual(o.redox.reduzidos.map((x) => [x.el, x.de, x.para]), [['O', 0, -2]]);
  assert.deepEqual(prods(R('reducao', 'CuO', 'H2')), ch('Cu', 'H2O'));
  assert.equal(R('reducao', 'CaO', 'H2').status, 'nao-ocorre');
  const t = R('transferencia', 'Na', 'Cl2');
  assert.deepEqual(prods(t), ch('NaCl'));
  assert.equal(t.redox.eletrons, 2);
  assert.deepEqual(prods(R('oxirreducao', 'Zn', 'CuSO4')), ch('ZnSO4', 'Cu'));
  assert.equal(R('oxirreducao', 'HCl', 'NaOH').status, 'incompativel');
});

test('combustão', () => {
  assert.deepEqual(prods(R('completa', 'CH4', 'O2')), ch('CO2', 'H2O'));
  const inc = R('incompleta', 'CH4', 'O2');
  assert.deepEqual(prods(inc), ch('CO', 'H2O'));
  assert.ok(inc.variantes.some((x) => x.produtos.some((p) => p.sub.formula === 'C')));
  const oct = R('completa', 'C8H18', 'O2');
  assert.equal(oct.status, 'conhecida');
  assert.deepEqual(prods(oct), ch('CO2', 'H2O'));
  assert.deepEqual(prods(R('completa', 'C2H5OH', 'O2')), ch('CO2', 'H2O'));
  assert.equal(R('completa', 'CH4').status, 'incompativel');
  assert.equal(R('completa', 'H2O', 'O2').status, 'incompativel');
  assert.equal(R('incompleta', 'H2', 'O2').status, 'incompativel');
});

test('reagentes fora da base não geram produtos inventados', () => {
  const r = R('sintese', 'C8H18', 'Cl2');
  assert.equal(r.status, 'indeterminada');
  assert.equal(r.produtos.length, 0);
  assert.equal(R('sintese').status, 'incompativel');
});

test('oxirredução: elemento com o mesmo Nox nos dois lados também é reconhecido (Cu + HNO₃)', () => {
  const r = R('oxirreducao', 'Cu', 'HNO3');
  assert.deepEqual(r.redox.reduzidos.map((x) => [x.el, x.de, x.para]), [['N', 5, 2]]);
  assert.equal(r.redox.eletrons, 3);
});

test('textos: cátion com carga e concordância de gênero', () => {
  assert.match(R('sintese', 'Fe', 'Cl2').motivo, /Fe³⁺/);
  assert.match(R('metais', 'Cu', 'AgNO3').motivo, /que a prata/);
});

/* ---------- Task 4: balanceamento ---------- */
import { balancear, contarLados, verificar } from './balanceamento.js';
const F = (...fs) => fs.map((f) => lerFormula(f).contagem);
const bal = (r, p) => balancear(F(...r), F(...p));

test('balanceamento automático: menores inteiros', () => {
  assert.deepEqual(bal(['H2', 'O2'], ['H2O']).coefs, [2, 1, 2]);
  assert.deepEqual(bal(['C3H8', 'O2'], ['CO2', 'H2O']).coefs, [1, 5, 3, 4]);
  assert.deepEqual(bal(['Fe2O3', 'CO'], ['Fe', 'CO2']).coefs, [1, 3, 2, 3]);
  assert.deepEqual(bal(['Al', 'O2'], ['Al2O3']).coefs, [4, 3, 2]);
  assert.deepEqual(bal(['KMnO4', 'HCl'], ['KCl', 'MnCl2', 'Cl2', 'H2O']).coefs, [2, 16, 2, 2, 5, 8]);
  assert.deepEqual(bal(['C8H18', 'O2'], ['CO2', 'H2O']).coefs, [2, 25, 16, 18]);
  assert.ok(bal(['H2', 'O2'], ['H2O']).passos.length >= 3);
});

test('balanceamento automático: equações sem solução única são recusadas', () => {
  const a = bal(['H2'], ['O2']);
  assert.equal(a.ok, false);
  assert.match(a.motivo, /só aparece/);
  const b = bal(['H2', 'O2'], ['H2O', 'H2O2']);
  assert.equal(b.ok, false);
  assert.match(b.motivo, /mais de uma/);
  assert.equal(bal(['NaCl'], ['NaCl']).ok, false);
});

test('contagem de átomos por lado', () => {
  const l = contarLados(F('H2', 'O2'), F('H2O'), [1, 1, 1]);
  assert.deepEqual(l.map((x) => [x.el, x.r, x.p, x.ok]), [['H', 2, 2, true], ['O', 2, 1, false]]);
});

test('verificar meu balanceamento: certo, errado com dicas sem revelar, inválido', () => {
  const r = F('H2', 'O2'), p = F('H2O'), nomes = ['H₂', 'O₂', 'H₂O'];
  const certo = verificar(r, p, [2, 1, 2], nomes);
  assert.equal(certo.ok, true);
  const errado = verificar(r, p, [1, 1, 1], nomes);
  assert.equal(errado.ok, false);
  const txt = errado.dicas.join(' ');
  assert.match(txt, /oxigênio ainda está diferente/);
  assert.match(txt, /hidrogênio já está balanceado/);
  assert.match(txt, /H₂O/);
  assert.doesNotMatch(txt, /\b2H|coeficiente 2/);
  assert.equal(verificar(r, p, [0, 1, 2], nomes).erro !== undefined, true);
  assert.equal(verificar(r, p, [1.5, 1, 2], nomes).erro !== undefined, true);
  const dobro = verificar(r, p, [4, 2, 4], nomes);
  assert.equal(dobro.ok, true);
  assert.equal(dobro.simplificavel, 2);
});

test('reagente repetido é considerado uma vez (não quebra o motor)', () => {
  const a = reconhecer('H2O');
  const r = reagir('eletrolitica', [a, a]);
  assert.deepEqual(prods(r), ch('H2', 'O2'));
  assert.match(r.observacoes.join(' '), /repetid/);
  assert.deepEqual(prods(reagir('neutralizacao', [reconhecer('HCl'), reconhecer('HCl'), reconhecer('NaOH')])), ch('NaCl', 'H2O'));
});

test('todo produto previsto tem balanceamento único (rede de segurança)', () => {
  assert.deepEqual(prods(R('fotolise', 'O3')), ch('O2'));
  assert.equal(R('gases', 'H2CO3', 'NaHCO3').status, 'nao-ocorre');
  assert.equal(R('completa', 'H2O2', 'O2').status, 'incompativel');
  const f = R('incompleta', 'CH3COOH', 'O2');
  for (const v of f.variantes || []) assert.ok(balancear(f.reagentes.map((x) => x.contagem), v.produtos.map((p) => p.contagem)).ok, v.nome);
  assert.equal((R('incompleta', 'C', 'O2').variantes || []).length, 0);
});

/* ---------- Task 5: explicação ---------- */
import { explicar, ligacoesDe } from './explicacao.js';

test('explicação da síntese da água', () => {
  const r = R('sintese', 'H2', 'O2');
  const e = explicar(r, [2, 1, 2]);
  const txt = e.secoes.map((s) => s.titulo + ' ' + s.texto).join(' ');
  const lig = e.secoes.find((s) => /ligações/i.test(s.titulo)).texto;
  assert.match(lig, /quebr[a-z]*[^.]*H–H/);
  assert.match(lig, /O=O/);
  assert.match(lig, /form[a-z]*[^.]*O–H/);
  assert.match(txt, /Lavoisier/);
  assert.match(txt, /36,03 g/);
  assert.match(e.classificacao, /Síntese/);
  assert.match(e.classificacao, /oxirredução/);
});

test('explicação: sem balanceamento pede para balancear; dupla troca sem redox', () => {
  const r = R('neutralizacao', 'HCl', 'NaOH');
  const e = explicar(r, null);
  const txt = e.secoes.map((s) => s.texto).join(' ');
  assert.match(txt, /balance/);
  assert.doesNotMatch(e.classificacao, /oxirredução/);
  assert.deepEqual(ligacoesDe(reconhecer('NaCl').sub).map((l) => l.rotulo), ['Na⁺···Cl⁻']);
});
