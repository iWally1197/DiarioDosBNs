/* Diário dos BNs — Laboratório de Pilhas: testes das fichas de informação. node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { analisarPilha } from './pilha.js';
import { ficha, resumo } from './textos.js';

const daniell = () => analisarPilha({ e1: { metal: 'Zn', anion: 'sulfato', c: 1 }, e2: { metal: 'Cu', anion: 'sulfato', c: 1 }, ponte: 'KNO3', T: 25 });
const texto = (f) => JSON.stringify(f);

test('ficha do eletrodo: nome, símbolo, Z, E°, função, semirreação e propriedades', () => {
  const f = ficha('eletrodo1', daniell());
  const t = texto(f);
  assert.equal(f.titulo, 'Zinco (Zn)');
  for (const k of ['Símbolo', 'Número atômico', 'Potencial-padrão de redução', 'Função na pilha']) assert.ok(f.blocos.some((b) => b.tipo === 'dl' && b.itens.some(([r]) => r === k)), k);
  assert.match(t, /30/); assert.match(t, /−0,76 V/);
  assert.match(t, /ânodo/i); assert.match(t, /Zn\(s\) → Zn²⁺\(aq\) \+ 2 e⁻/);
  assert.match(t, /oxida/);
  const c = ficha('eletrodo2', daniell());
  assert.match(texto(c), /cátodo/i); assert.match(texto(c), /Cu²⁺\(aq\) \+ 2 e⁻ → Cu\(s\)/); assert.match(texto(c), /\+0,34 V/);
});

test('ficha da solução: fórmula, íons, concentração, quantidade e cor', () => {
  const f = ficha('solucao2', daniell());
  const t = texto(f);
  assert.match(f.titulo, /CuSO₄/);
  assert.match(t, /Cu²⁺/); assert.match(t, /SO₄²⁻/); assert.match(t, /1 mol\/L/);
  assert.match(t, /0,4 mol/);   // 1 mol/L × 0,4 L
  assert.match(t, /azul/);
  assert.match(t, /CuSO₄\(s\) → Cu²⁺\(aq\) \+ SO₄²⁻\(aq\)/);
});

test('ficha da ponte: íons com cargas, sentido da migração e função', () => {
  const t = texto(ficha('ponte', daniell()));
  assert.match(t, /K⁺/); assert.match(t, /NO₃⁻/);
  assert.match(t, /cátions.*cobre|cátions.*cátodo/i);
  assert.match(t, /ânions.*zinco|ânions.*ânodo/i);
  assert.match(t, /neutralidade/);
  assert.match(t, /não passam elétrons|elétrons não/i);
  const ruim = analisarPilha({ e1: { metal: 'Zn', c: 1 }, e2: { metal: 'Ag', c: 0.1 }, ponte: 'KCl', T: 25 });
  const tr = texto(ficha('ponte', ruim));
  assert.match(tr, /AgCl/); assert.match(tr, /incompat/i);
});

test('ficha dos fios: elétrons do ânodo para o cátodo, só pelo circuito externo', () => {
  const t = texto(ficha('fio1', daniell()));
  assert.match(t, /do zinco \(ânodo.*ao cobre \(cátodo/);
  assert.match(t, /circuito externo/);
  assert.match(t, /não atravessam a solução|não entram na solução/);
});

test('ficha do voltímetro: cálculo passo a passo com os números', () => {
  const t = texto(ficha('voltimetro', daniell()));
  assert.match(t, /E°pilha = E°cátodo − E°ânodo/);
  assert.match(t, /\+0,34 − \(−0,76\) = \+1,10 V/);
  assert.match(t, /valor calculado pelo modelo ideal/);
  assert.match(t, /n = 2/);
  const conc = analisarPilha({ e1: { metal: 'Zn', c: 0.01 }, e2: { metal: 'Cu', c: 1 }, ponte: 'KNO3', T: 25 });
  assert.match(texto(ficha('voltimetro', conc)), /ln Q|ln\(Q\)/);
});

test('mesmos metais: ficha do voltímetro explica E° = 0', () => {
  const p = analisarPilha({ e1: { metal: 'Cu', c: 1 }, e2: { metal: 'Cu', c: 1 }, ponte: 'KNO3', T: 25 });
  assert.match(texto(ficha('voltimetro', p)), /não existe diferença de potencial padrão|E°pilha = 0/);
  assert.match(texto(ficha('eletrodo1', p)), /nem ânodo nem cátodo|não há ânodo/i);
});

test('resumo da pilha: polos, semirreações, global, E°, E e espontaneidade', () => {
  const r = resumo(daniell());
  const t = texto(r);
  assert.match(t, /Ânodo/); assert.match(t, /Cátodo/); assert.match(t, /\+1,10 V/);
  assert.match(t, /espontânea/); assert.match(t, /ΔG = −213,0 kJ\/mol/);
  assert.match(t, /Zn\(s\) \+ Cu²⁺\(aq\) → Zn²⁺\(aq\) \+ Cu\(s\)/);
  assert.match(t, /condições-padrão/i);
  const np = texto(resumo(analisarPilha({ e1: { metal: 'Zn', c: 0.1 }, e2: { metal: 'Cu', c: 1 }, ponte: 'KNO3', T: 40 })));
  assert.match(np, /fora das condições-padrão/);
});

test('a concentração do controle é a do cátion (a da equação de Nernst); a do sal sai da fórmula', () => {
  const p = analisarPilha({ e1: { metal: 'Al', anion: 'sulfato', c: 1 }, e2: { metal: 'Cu', anion: 'sulfato', c: 1 }, ponte: 'KNO3', T: 25 });
  const t = JSON.stringify(ficha('solucao1', p));
  assert.match(t, /\[Al³⁺\] = 1 mol\/L/);
  assert.match(t, /0,5 mol\/L de Al₂\(SO₄\)₃/);
  assert.match(t, /0,4 mol de Al³⁺/);
});

import { criarSimulacao } from './simulacao.js';
test('ficha da carga: R, r, I e U = E − I·r com os números da simulação', () => {
  const p = daniell();
  const sim = criarSimulacao({ e1: { metal: 'Zn', c: 1 }, e2: { metal: 'Cu', c: 1 }, ponte: 'KNO3', T: 25 }, { R: 100, ligado: true });
  const t = JSON.stringify(ficha('carga', p, sim.estado()));
  assert.match(t, /100 Ω/); assert.match(t, /591 Ω/);
  assert.match(t, /U = E − I·r/);
  assert.match(t, /1,60 mA/);   // 1,1037 / 690,9 Ω
  const aberto = JSON.stringify(ficha('carga', p, criarSimulacao({ e1: { metal: 'Zn', c: 1 }, e2: { metal: 'Cu', c: 1 } }, { R: 100, ligado: false }).estado()));
  assert.match(aberto, /aberto/); assert.match(aberto, /I = 0/);
});

test('fichas dos processos microscópicos têm a equação e a estequiometria do par', () => {
  const p = analisarPilha({ e1: { metal: 'Al', c: 1 }, e2: { metal: 'Cu', c: 1 }, ponte: 'KNO3', T: 25 });
  const ox = JSON.stringify(ficha('processo-oxidacao', p));
  assert.match(ox, /Al\(s\) → Al³⁺\(aq\) \+ 3 e⁻/); assert.match(ox, /3 elétrons/);
  const red = JSON.stringify(ficha('processo-reducao', p));
  assert.match(red, /Cu²⁺\(aq\) \+ 2 e⁻ → Cu\(s\)/);
  const el = JSON.stringify(ficha('processo-eletrons', p));
  assert.match(el, /6 elétrons/); assert.match(el, /2 átomos de Al/); assert.match(el, /3 íons Cu²⁺/);
  const pt = JSON.stringify(ficha('processo-ponte', p));
  assert.match(pt, /K⁺/); assert.match(pt, /NO₃⁻/); assert.match(pt, /neutr/);
  for (const k of ['processo-solucao1', 'processo-solucao2']) assert.ok(ficha(k, p).titulo);
});
