/* Testes do modelo de circuitos: casos com resposta conhecida, calculada à mão ou por fórmula fechada. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { K, resolver, medirResistencia, relacao, associacao, posicaoMedidor, emSerie, avisos, varrerResistencia, Simulacao, correnteLed, nos } from './circuito.js';

/* mini-linguagem: C([id, tipo, noA, noB, props]…) liga terminais com o mesmo nome de nó */
function C(...lista) {
  const comps = [], fios = [], dono = new Map();
  for (const [id, tipo, a, b, props = {}] of lista) {
    comps.push({ id, tipo, props: { R: 10, r: 0.001, V: 9, Vf: 2, C: 1e-3, Pn: 5, In: 1, k: 0.02, b: 2e-5, Jm: 3e-5, ...props } });
    [a, b].forEach((n, t) => { if (n == null) return; if (dono.has(n)) fios.push({ id: `f${fios.length}`, a: dono.get(n), b: [id, t] }); else dono.set(n, [id, t]); });
  }
  return { comps, fios };
}
const perto = (v, alvo, rel = 1e-3, msg = '') => assert.ok(Math.abs(v - alvo) <= Math.max(Math.abs(alvo) * rel, 1e-9), `${msg} ${v} ≠ ${alvo}`);
const i = (s, id) => s.comp.get(id).i, u = (s, id) => s.comp.get(id).u;
const kirchhoff = (circ, s) => {
  const soma = new Map();
  for (const c of circ.comps) { const r = s.comp.get(c.id); if (!r) continue; soma.set(r.a, (soma.get(r.a) || 0) - r.i); soma.set(r.b, (soma.get(r.b) || 0) + r.i); }
  for (const v of soma.values()) assert.ok(Math.abs(v) < 1e-6, `soma das correntes no nó = ${v}`);
  let p = 0; for (const r of s.comp.values()) p += r.p;
  assert.ok(Math.abs(p) < 1e-5, `balanço de potência = ${p}`);
};

test('lei de Ohm com resistência interna: I = E/(R + r)', () => {
  const c = C(['g', 'pilha', 'n', 'p', { V: 1.5, r: 0.5 }], ['r', 'resistor', 'p', 'n', { R: 10 }]), s = resolver(c);
  perto(i(s, 'r'), 1.5 / 10.5, 1e-9); perto(u(s, 'r'), 1.5 * 10 / 10.5, 1e-9); kirchhoff(c, s);
  assert.ok(i(s, 'g') > 0 && s.comp.get('g').p < 0, 'a fonte fornece energia');
});
test('polaridade invertida troca só o sinal da corrente', () => {
  const s = resolver(C(['g', 'pilha', 'n', 'p', { V: 1.5, r: 0.5, inv: true }], ['r', 'resistor', 'p', 'n']));
  perto(i(s, 'r'), -1.5 / 10.5, 1e-9);
});
test('série: 10 Ω + 20 Ω + 30 Ω em 6 V → 0,1 A e tensões 1, 2 e 3 V', () => {
  const c = C(['g', 'fonte', '0', '1', { V: 6 }], ['a', 'resistor', '1', '2', { R: 10 }], ['b', 'resistor', '2', '3', { R: 20 }], ['c', 'resistor', '3', '0', { R: 30 }]), s = resolver(c);
  for (const x of 'abc') perto(i(s, x), 0.1);
  perto(u(s, 'a'), 1); perto(u(s, 'b'), 2); perto(u(s, 'c'), 3); kirchhoff(c, s);
  assert.equal(associacao(c), 'serie');
});
test('paralelo: 20 Ω ∥ 30 Ω em 6 V → 0,3 A + 0,2 A = 0,5 A (Req = 12 Ω)', () => {
  const c = C(['g', 'fonte', '0', '1', { V: 6 }], ['a', 'resistor', '1', '0', { R: 20 }], ['b', 'resistor', '1', '0', { R: 30 }]), s = resolver(c);
  perto(i(s, 'a'), 0.3); perto(i(s, 'b'), 0.2); perto(i(s, 'g'), 0.5); perto(-u(s, 'g') / i(s, 'g'), 12); kirchhoff(c, s);
  assert.equal(associacao(c), 'paralelo');
});
test('misto: 6 Ω em série com 6 Ω ∥ 12 Ω em 10 V → 1 A; ramos com 2/3 A e 1/3 A', () => {
  const c = C(['g', 'fonte', '0', '1', { V: 10 }], ['a', 'resistor', '1', '2', { R: 6 }], ['b', 'resistor', '2', '0', { R: 6 }], ['c', 'resistor', '2', '0', { R: 12 }]), s = resolver(c);
  perto(i(s, 'a'), 1); perto(i(s, 'b'), 2 / 3); perto(i(s, 'c'), 1 / 3); kirchhoff(c, s);
  assert.equal(associacao(c), 'mista'); assert.equal(relacao(c, 'b', 'c'), 'paralelo'); assert.equal(relacao(c, 'a', 'b'), 'outra');
});
test('ponte de Wheatstone: equilibrada não tem corrente no meio; desequilibrada bate com Thévenin', () => {
  const P = (R4) => C(['g', 'fonte', '0', '1', { V: 10 }], ['r1', 'resistor', '1', 'x', { R: 100 }], ['r2', 'resistor', 'x', '0', { R: 200 }], ['r3', 'resistor', '1', 'y', { R: 150 }], ['r4', 'resistor', 'y', '0', { R: R4 }], ['m', 'resistor', 'x', 'y', { R: 50 }]);
  assert.ok(Math.abs(i(resolver(P(300)), 'm')) < 1e-9);
  const eth = 10 * 200 / 300 - 10 * 100 / 250, rth = 100 * 200 / 300 + 150 * 100 / 250;
  const c = P(100), s = resolver(c); perto(i(s, 'm'), eth / (rth + 50), 1e-3); kirchhoff(c, s);
});
test('duas malhas com duas fontes (superposição)', () => {
  // 12 V–2 Ω e 6 V–3 Ω alimentando 6 Ω: V = (12/2 + 6/3)/(1/2 + 1/3 + 1/6) = 8 V
  const c = C(['g1', 'fonte', '0', 'a', { V: 12, r: 2 }], ['g2', 'fonte', '0', 'a', { V: 6, r: 3 }], ['r', 'resistor', 'a', '0', { R: 6 }]), s = resolver(c);
  perto(u(s, 'r'), 8, 1e-9); perto(i(s, 'g1'), 2, 1e-9); perto(i(s, 'g2'), -2 / 3, 1e-9); kirchhoff(c, s);
});
test('interruptor aberto zera a corrente só no próprio ramo', () => {
  const M = (fechado) => C(['g', 'fonte', '0', '1', { V: 6 }], ['a', 'lampada', '1', '0', { R: 20 }], ['s', 'interruptor', '1', '2', { fechado }], ['b', 'lampada', '2', '0', { R: 30 }]);
  const ab = resolver(M(false)); assert.equal(i(ab, 's'), 0); assert.ok(Math.abs(i(ab, 'b')) < 1e-12); perto(i(ab, 'a'), 0.3);
  perto(i(resolver(M(true)), 'b'), 0.2);
});
test('curto-circuito é finito (E/r) e gera aviso', () => {
  const c = C(['g', 'pilha', 'x', 'x', { V: 1.5, r: 0.3 }]), s = resolver(c);
  perto(i(s, 'g'), 5, 1e-9); assert.match(avisos(c, s)[0].texto, /Curto-circuito/);
});
test('LED: a corrente satisfaz Shockley e a malha ao mesmo tempo; invertido não conduz', () => {
  const c = C(['g', 'bateria', '0', '1', { V: 9, r: 1 }], ['r', 'resistor', '1', '2', { R: 349 }], ['d', 'led', '2', '0', { Vf: 2 }]), s = resolver(c);
  perto(i(s, 'd'), correnteLed(u(s, 'd'), 2), 1e-6); perto(i(s, 'd'), 0.02, 0.01); perto(u(s, 'd') + 350 * i(s, 'd'), 9, 1e-9); kirchhoff(c, s);
  const inv = C(['g', 'bateria', '0', '1', { V: 9, r: 1 }], ['r', 'resistor', '1', '2', { R: 349 }], ['d', 'led', '0', '2', { Vf: 2 }]), si = resolver(inv);
  assert.ok(Math.abs(i(si, 'd')) < 1e-7); perto(u(si, 'd'), -9, 1e-3); assert.match(avisos(inv, si)[0].texto, /invertido/);
});
test('LEDs em série, em paralelo, antiparalelos e direto na bateria convergem', () => {
  for (const c of [
    C(['g', 'bateria', '0', '1', { r: 1.5 }], ['d', 'led', '1', '0']),
    C(['g', 'bateria', '0', '1', { r: 1.5 }], ['d', 'led', '1', '2'], ['e', 'led', '2', '3', { Vf: 3.1 }], ['f', 'led', '3', '0', { Vf: 2.1 }]),
    C(['g', 'bateria', '0', '1', { r: 1.5 }], ['r', 'resistor', '1', '2', { R: 330 }], ['d', 'led', '2', '0'], ['e', 'led', '0', '2'], ['f', 'led', '2', '0', { Vf: 3.1 }]),
    C(['g', 'fonte', '0', '1', { V: 30, r: 0.05 }], ['d', 'led', '1', '2'], ['e', 'led', '0', '2'])
  ]) { const s = resolver(c); assert.ok(s.ok, `${s.iteracoes} iterações`); kirchhoff(c, s); for (const r of s.comp.values()) assert.ok(Number.isFinite(r.i)); }
});
test('capacitor: carga RC segue E(1 − e^(−t/RC)) e a energia final é CE²/2', () => {
  const c = C(['g', 'fonte', '0', '1', { V: 10, r: 0.001 }], ['r', 'resistor', '1', '2', { R: 1000 }], ['c', 'capacitor', '2', '0', { C: 1e-3 }]), s = new Simulacao(c);
  for (let k = 0; k < 240; k++) s.avancar(K.passo * 1.0000001);
  perto(s.estado('c').vC, 10 * (1 - Math.exp(-1)), 5e-3);
  for (let k = 0; k < 2400; k++) s.avancar(K.passo * 1.0000001);
  perto(s.estado('c').vC, 10, 1e-3); perto(s.estado('c').E, 0.05, 5e-3); perto(-s.estado('g').E, 0.1, 5e-3);
});
test('motor: rotação de regime e corrente batem com V = R·i + k·ω e k·i = b·ω', () => {
  const s = new Simulacao(C(['g', 'fonte', '0', '1', { V: 6 }], ['m', 'motor', '1', '0', { R: 5 }]));
  for (let k = 0; k < 300; k++) s.avancar(0.02);
  const w = 6 / (5 * 2e-5 / 0.02 + 0.02); perto(s.estado('m').w, w, 2e-3); perto(i(s.sol, 'm'), 2e-5 * w / 0.02, 2e-3);
});
test('fusível: suporta a corrente nominal e abre acima dela', () => {
  const M = (R) => { const s = new Simulacao(C(['g', 'fonte', '0', '1', { V: 10 }], ['f', 'fusivel', '1', '2', { In: 1 }], ['r', 'resistor', '2', '0', { R }])); let ev = []; for (let k = 0; k < 100; k++) ev = ev.concat(s.avancar(0.02)); return { s, ev }; };
  assert.equal(M(10).ev.length, 0);
  const q = M(5); assert.equal(q.ev.length, 1); assert.ok(Math.abs(i(q.s.sol, 'r')) < 1e-12);
});
test('energia: E = P·t numa carga constante', () => {
  const s = new Simulacao(C(['g', 'fonte', '0', '1', { V: 10 }], ['r', 'resistor', '1', '0', { R: 10 }]));
  for (let k = 0; k < 100; k++) s.avancar(0.1);
  perto(s.estado('r').E, 100, 2e-3);
});
test('ohmímetro: série, paralelo, circuito aberto e circuito energizado', () => {
  const m = ['m', 'multimetro', 'x', 'y', { modo: 'R' }], e = new Map();
  perto(medirResistencia(C(m, ['a', 'resistor', 'x', 'z', { R: 100 }], ['b', 'resistor', 'z', 'y', { R: 150 }]), e, 'm').R, 250, 1e-6);
  perto(medirResistencia(C(m, ['a', 'resistor', 'x', 'y', { R: 100 }], ['b', 'resistor', 'x', 'y', { R: 150 }]), e, 'm').R, 60, 1e-6);
  assert.equal(medirResistencia(C(m, ['s', 'interruptor', 'x', 'y', { fechado: false }]), e, 'm').R, Infinity);
  const g = C(m, ['a', 'resistor', 'x', 'y', { R: 100 }], ['g', 'pilha', 'x', 'y']);
  assert.equal(medirResistencia(g, e, 'm').erro, 'energizado'); perto(medirResistencia(g, e, 'm', false).R, 100, 1e-6);
});
test('medidores: posição correta e incorreta', () => {
  const g = ['g', 'bateria', '0', '1'], pos = (c, id) => posicaoMedidor(c, c.comps.find((x) => x.id === id));
  assert.equal(pos(C(g, ['a', 'amperimetro', '1', '2'], ['l', 'lampada', '2', '0']), 'a'), null);
  assert.match(pos(C(g, ['a', 'amperimetro', '1', '2'], ['l', 'lampada', '1', '2'], ['k', 'lampada', '2', '0']), 'a').texto, /paralelo/);
  assert.match(pos(C(g, ['a', 'amperimetro', '1', '0'], ['l', 'lampada', '1', '0']), 'a').texto, /curto/);
  assert.equal(pos(C(g, ['a', 'amperimetro', '1', '2'], ['l', 'lampada', '2', '0'], ['k', 'lampada', '1', '0']), 'a'), null, 'num ramo do paralelo');
  assert.equal(pos(C(g, ['v', 'voltimetro', '1', '0'], ['l', 'lampada', '1', '0']), 'v'), null);
  assert.match(pos(C(g, ['v', 'voltimetro', '1', '2'], ['l', 'lampada', '2', '0']), 'v').texto, /série/);
  assert.equal(pos(C(g, ['s', 'interruptor', '1', '2', { fechado: false }], ['v', 'voltimetro', '1', '2'], ['l', 'lampada', '2', '0']), 'v'), null, 'sobre o interruptor aberto');
  assert.equal(pos(C(g, ['v', 'voltimetro', '1', '0']), 'v'), null, 'direto na bateria');
  assert.equal(pos(C(g, ['v', 'voltimetro', '1', null]), 'v').nivel, 'info');
});
test('leituras: amperímetro em série e voltímetro em paralelo quase não alteram o circuito', () => {
  const s = resolver(C(['g', 'fonte', '0', '1', { V: 6 }], ['a', 'amperimetro', '1', '2'], ['l', 'lampada', '2', '0', { R: 20 }], ['v', 'voltimetro', '2', '0']));
  perto(i(s, 'a'), 0.3); perto(u(s, 'v'), 6);
});
test('série × paralelo com interruptor e amperímetro no ramo', () => {
  const c = C(['g', 'bateria', '0', '1'], ['s', 'interruptor', '1', '2', { fechado: true }], ['a', 'amperimetro', '2', '3'], ['l', 'lampada', '3', '0'], ['k', 'lampada', '2', '0']);
  assert.equal(relacao(c, 'l', 'k'), 'paralelo'); assert.ok(emSerie(c, 'a', 'l')); assert.ok(!emSerie(c, 'a', 'k')); assert.ok(!emSerie(c, 's', 'l'));
  assert.equal(relacao(C(['g', 'bateria', '0', '1'], ['l', 'lampada', '1', '2'], ['k', 'lampada', '3', '0']), 'l', 'k'), 'aberto');
});
test('correntes nos fios: lei dos nós em cada terminal, inclusive com ramificação e anel de fios', () => {
  const c = { comps: [{ id: 'g', tipo: 'fonte', props: { V: 6, r: 0.001 } }, { id: 'a', tipo: 'resistor', props: { R: 20 } }, { id: 'b', tipo: 'resistor', props: { R: 30 } }, { id: 'n', tipo: 'no', props: {} }],
    fios: [{ id: 'f1', a: ['g', 1], b: ['n', 0] }, { id: 'f2', a: ['n', 0], b: ['a', 0] }, { id: 'f3', a: ['n', 0], b: ['b', 0] }, { id: 'f4', a: ['a', 1], b: ['b', 1] }, { id: 'f5', a: ['b', 1], b: ['g', 0] }] };
  const s = resolver(c); perto(s.fio.get('f1'), 0.5); perto(s.fio.get('f2'), 0.3); perto(s.fio.get('f3'), 0.2); perto(s.fio.get('f4'), 0.3); perto(s.fio.get('f5'), 0.5);
  c.fios.push({ id: 'f6', a: ['g', 1], b: ['n', 0] }); const d = resolver(c); perto(d.fio.get('f1') + d.fio.get('f6'), 0.5); perto(d.fio.get('f1'), 0.25);
});
test('circuitos vazios, soltos e com a alimentação desligada não geram NaN', () => {
  assert.equal(resolver({ comps: [], fios: [] }).V.length, 0);
  const s = resolver(C(['g', 'pilha', null, null], ['l', 'lampada', null, null], ['d', 'led', null, null], ['v', 'voltimetro', null, null]));
  for (const r of s.comp.values()) assert.ok(Math.abs(r.i) < 1e-12);
  const c = C(['g', 'pilha', '0', '1'], ['l', 'lampada', '1', '0']); assert.equal(i(resolver(c, undefined, { ligada: false }), 'l'), 0);
  assert.equal(nos(c).n, 2);
});
test('resistência × corrente: a varredura usa o circuito inteiro', () => {
  const c = C(['g', 'fonte', '0', '1', { V: 12, r: 2 }], ['r', 'potenciometro', '1', '0', { R: 10 }]);
  for (const { R, i: I } of varrerResistencia(c, new Map(), 'r', [1, 4, 10, 22])) perto(I, 12 / (R + 2), 1e-9);
});
test('circuito grande (escada de 40 resistores) bate com a recorrência', () => {
  const l = [['g', 'fonte', 'g', 'n0', { V: 10 }]]; let R = Infinity;
  for (let k = 20; k >= 1; k--) R = 10 + 1 / (1 / 20 + (R === Infinity ? 0 : 1 / R));
  for (let k = 1; k <= 20; k++) l.push([`s${k}`, 'resistor', `n${k - 1}`, `n${k}`, { R: 10 }], [`p${k}`, 'resistor', `n${k}`, 'g', { R: 20 }]);
  const c = C(...l), s = resolver(c); perto(i(s, 'g'), 10 / R, 1e-3); kirchhoff(c, s);
});
