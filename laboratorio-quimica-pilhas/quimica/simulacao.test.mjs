/* Diário dos BNs — Laboratório de Pilhas: testes da simulação no tempo. node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarSimulacao } from './simulacao.js';
import { METAIS, F, R_INTERNA, VOLUME_L, CHAPA_MERGULHADA_CM3 } from './dados.js';
import { analisarPilha } from './pilha.js';

const cel = (m1, m2, c1 = 1, c2 = 1) => ({ e1: { metal: m1, anion: METAIS[m1].solucao.padrao, c: c1 }, e2: { metal: m2, anion: METAIS[m2].solucao.padrao, c: c2 }, ponte: 'KNO3', T: 25 });
const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} esperado ${b}, obtido ${a}`);

test('dados novos: resistência interna declarada e volume mergulhado da chapa', () => {
  perto(R_INTERNA, 590, 15);
  perto(CHAPA_MERGULHADA_CM3, 3 * 5.8 * 0.22, 1e-9);
  for (const s of Object.keys(METAIS)) assert.ok(METAIS[s].densidade > 1 && METAIS[s].densidade < 12, s);
});

test('interruptor aberto: nada muda com o tempo e a leitura é a força eletromotriz', () => {
  const sim = criarSimulacao(cel('Zn', 'Cu'), { R: 10, ligado: false });
  const a = sim.estado();
  sim.avancar(86400 * 30);
  const b = sim.estado();
  assert.equal(b.I, 0); assert.equal(b.c1, a.c1); assert.equal(b.c2, a.c2); assert.equal(b.xi, 0);
  perto(b.U, b.E, 1e-12);
  perto(b.t, 86400 * 30, 1e-6);
});

test('circuito fechado: I = E/(R + r) e U = I·R', () => {
  const sim = criarSimulacao(cel('Zn', 'Cu'), { R: 10, ligado: true });
  const s = sim.estado();
  perto(s.I, 1.1037 / (10 + R_INTERNA), 1e-6);
  perto(s.U, s.I * 10, 1e-12);
  assert.ok(s.U < s.E);
});

test('lei de Faraday: Δm(Cu) = I·Δt·M/(2F) num intervalo curto', () => {
  const sim = criarSimulacao(cel('Zn', 'Cu'), { R: 10, ligado: true });
  const I = sim.estado().I, n2 = sim.estado().n2, n1 = sim.estado().n1;
  sim.avancar(3600);
  const s = sim.estado();
  const dmCu = (s.n2 - n2) * METAIS.Cu.massa, esperado = I * 3600 * METAIS.Cu.massa / (2 * F);
  perto(dmCu, esperado, esperado * 0.01, 'massa de cobre depositada');
  const dmZn = (n1 - s.n1) * METAIS.Zn.massa;
  perto(dmZn, I * 3600 * METAIS.Zn.massa / (2 * F), esperado * 0.02, 'massa de zinco dissolvida');
  perto(s.carga, 2 * F * s.xi, 1e-6, 'carga = nFξ');
});

test('conservação: íons + metal de cada elemento ficam constantes', () => {
  for (const [a, b] of [['Zn', 'Cu'], ['Al', 'Cu'], ['Mg', 'Ag'], ['Cu', 'Ag']]) {
    const sim = criarSimulacao(cel(a, b, 0.2, 0.3), { R: 1, ligado: true });
    const s0 = sim.estado();
    sim.avancar(86400 * 20);
    const s = sim.estado();
    perto(s.c1 * VOLUME_L + s.n1, s0.c1 * VOLUME_L + s0.n1, 1e-9, `${a}`);
    perto(s.c2 * VOLUME_L + s.n2, s0.c2 * VOLUME_L + s0.n2, 1e-9, `${b}`);
    assert.ok(s.xi > 0);
  }
});

test('Al/Cu: 2 Al oxidados para cada 3 Cu depositados', () => {
  const sim = criarSimulacao(cel('Al', 'Cu', 0.5, 0.5), { R: 1, ligado: true });
  const s0 = sim.estado();
  sim.avancar(86400 * 10);
  const s = sim.estado();
  perto((s0.n1 - s.n1) / (s.n2 - s0.n2), 2 / 3, 1e-9);
});

test('a tensão cai com o tempo e a simulação reproduz Nernst nas concentrações atuais', () => {
  const sim = criarSimulacao(cel('Zn', 'Cu', 0.1, 0.1), { R: 1, ligado: true });
  let E0 = sim.estado().E;
  for (let i = 0; i < 20; i++) {
    sim.avancar(86400);
    const s = sim.estado();
    assert.ok(s.E <= E0 + 1e-12, 'E não pode subir');
    E0 = s.E;
    const p = analisarPilha(sim.config());
    perto(s.E, p.E, 1e-9);
  }
  assert.ok(sim.historico.length >= 2);
});

test('cátodo sem íons: a simulação para sem concentração negativa', () => {
  const sim = criarSimulacao(cel('Zn', 'Cu', 1, 0.01), { R: 1, ligado: true });
  for (let i = 0; i < 400 && !sim.estado().fim; i++) sim.avancar(86400 * 5);
  const s = sim.estado();
  assert.ok(s.fim, 'deveria terminar');
  assert.equal(s.fim.motivo, 'cation-catodo');
  assert.ok(s.c2 >= 0 && s.c2 < 1e-6, `c2 = ${s.c2}`);
  perto(s.c1, 1 + 0.01, 1e-6, 'todo o Cu²⁺ virou Cu e o mesmo número de Zn virou Zn²⁺');
  const t = s.t; sim.avancar(86400); assert.equal(sim.estado().t, t, 'depois do fim o tempo não anda');
});

test('pilha de concentração tende ao equilíbrio sem passar do ponto', () => {
  const sim = criarSimulacao(cel('Zn', 'Zn', 0.01, 1), { R: 1, ligado: true });
  // com r ≈ 590 Ω e ΔE de poucos milivolts a corrente é minúscula: o equilíbrio chega em ~170 anos simulados
  for (let i = 0; i < 3000 && !sim.estado().fim; i++) {
    sim.avancar(86400 * 100);
    const s = sim.estado();
    assert.ok(s.c1 <= s.c2 + 1e-12, 'o lado diluído nunca passa o concentrado');
  }
  const s = sim.estado();
  assert.equal(s.fim?.motivo, 'equilibrio');
  perto(s.c1, 0.505, 0.002); perto(s.c2, 0.505, 0.002);
});

test('chapa do ânodo pode acabar (parte mergulhada) — Mg com Ag⁺ concentrado', () => {
  const sim = criarSimulacao(cel('Mg', 'Ag', 1, 1), { R: 1, ligado: true });
  const n0 = sim.estado().n1;
  perto(n0, CHAPA_MERGULHADA_CM3 * METAIS.Mg.densidade / METAIS.Mg.massa, 1e-9);
  for (let i = 0; i < 4000 && !sim.estado().fim; i++) sim.avancar(86400 * 30);
  const s = sim.estado();
  assert.ok(s.fim);
  assert.ok(['metal-anodo', 'cation-catodo'].includes(s.fim.motivo));
  assert.ok(s.n1 >= 0 && s.c2 >= 0);
});

test('reiniciar volta ao estado inicial', () => {
  const sim = criarSimulacao(cel('Zn', 'Cu'), { R: 10, ligado: true });
  const a = sim.estado();
  sim.avancar(86400 * 50); sim.reiniciar();
  const b = sim.estado();
  assert.equal(b.t, 0); assert.equal(b.c1, a.c1); assert.equal(b.n2, a.n2); assert.equal(sim.historico.length, 1);
});

test('resultado não depende do tamanho do passo pedido (integração estável)', () => {
  const a = criarSimulacao(cel('Zn', 'Cu', 0.05, 0.05), { R: 1, ligado: true }), b = criarSimulacao(cel('Zn', 'Cu', 0.05, 0.05), { R: 1, ligado: true });
  a.avancar(86400 * 40);
  for (let i = 0; i < 400; i++) b.avancar(86400 * 0.1);
  perto(a.estado().c2, b.estado().c2, 2e-4);
});

test('inverter os cabos só troca o sinal da leitura (sem reiniciar)', () => {
  const sim = criarSimulacao(cel('Ag', 'Cu'), { R: 50, ligado: true });
  sim.avancar(3600);
  const a = sim.estado();
  assert.ok(a.leitura < 0, 'Ag no COM lê negativo');
  sim.ajustar({ invertido: true });
  const b = sim.estado();
  perto(b.leitura, -a.leitura, 1e-12); assert.equal(b.t, a.t);
});
