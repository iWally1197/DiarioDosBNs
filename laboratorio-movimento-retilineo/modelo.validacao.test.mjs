/* Auditoria independente (10/12/2026): valores calculados à mão, sem reaproveitar a lógica de modelo.js. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from './modelo.js';

const perto = (a, b, tol = 1e-9, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} ≠ ${b}`);
const m = (tipo, x0, v0, a = 0, id = 'A') => ({ id, tipo, x0, v0, a });

test('equações horárias: casos de livro', () => {
  // MRU: x = −10 + 5t → t = 4 s: x = 10 m
  perto(M.estado(m('mru', -10, 5), 4).x, 10);
  // MRUV: v0 = 20, a = −4 → para em 5 s depois de 50 m (Torricelli: 0 = 400 − 8Δx)
  const fr = m('mruv', 0, 20, -4);
  perto(M.tempoParada(fr), 5); perto(M.estado(fr, 5).x, 50); perto(M.estado(fr, 5).v, 0);
  // sem freio continua: em 7 s, x = 140 − 98 = 42, v = −8
  perto(M.estado(fr, 7).x, 42); perto(M.estado(fr, 7).v, -8);
  // com freio fica em 50 m e v = 0, a = 0
  const p = M.estado(fr, 7, { frenagem: true }); perto(p.x, 50); perto(p.v, 0); perto(p.a, 0);
});

test('Torricelli vale em qualquer instante (sem freio)', () => {
  const c = m('mruv', 3, -2, 1.5);
  for (const t of [0, 0.7, 1.3, 2.9, 6]) { const e = M.estado(c, t); perto(e.v ** 2, 4 + 2 * 1.5 * (e.x - 3), 1e-9, `t=${t}`); }
});

test('distância percorrida com inversão: soma das duas pernas', () => {
  // v0 = 8, a = −2: vai 16 m até t = 4 e volta 9 m até t = 7 → distância 25, deslocamento 7
  const e = M.estado(m('mruv', 0, 8, -2), 7);
  perto(e.deslocamento, 7); perto(e.distancia, 25);
});

test('derivadas numéricas da série batem com v e a do modelo', () => {
  const c = m('mruv', -1, 3, -0.8), h = 1e-5;
  for (const t of [0.5, 2, 3.75, 6]) {
    const dx = (M.estado(c, t + h).x - M.estado(c, t - h).x) / (2 * h);
    const dv = (M.estado(c, t + h).v - M.estado(c, t - h).v) / (2 * h);
    perto(dx, M.estado(c, t).v, 1e-6, 'dx/dt'); perto(dv, -0.8, 1e-6, 'dv/dt');
  }
});

test('encontros: raízes de xA = xB conferidas à mão', () => {
  // −3 + t²/2 = −4 + 2t → t = 2 ± √2
  const l = M.encontros(m('mru', -4, 2), m('mruv', -3, 0, 1, 'B'), 10).lista;
  assert.equal(l.length, 2); perto(l[0].t, 2 - Math.SQRT2); perto(l[1].t, 2 + Math.SQRT2);
  // paralelos (mesma velocidade, posições diferentes): nunca se encontram
  assert.equal(M.encontros(m('mru', 0, 2), m('mru', 5, 2, 0, 'B'), 10).lista.length, 0);
  // iguais: mesma trajetória
  assert.equal(M.encontros(m('mru', 1, 2), m('mru', 1, 2, 0, 'B'), 10).mesmaTrajetoria, true);
});

test('sensores: instantes de passagem e médias entre eles', () => {
  const c = m('mruv', 0, 1, 1.2);
  const [t1] = M.cruzamentos(c, 4, 6), [t2] = M.cruzamentos(c, 8, 6);
  perto(t1, (-1 + Math.sqrt(1 + 2.4 * 4)) / 1.2); perto(t2, (-1 + Math.sqrt(1 + 2.4 * 8)) / 1.2);
  perto((M.estado(c, t2).v - M.estado(c, t1).v) / (t2 - t1), 1.2, 1e-9);
  perto(4 / (t2 - t1), (M.estado(c, t1).v + M.estado(c, t2).v) / 2, 1e-9, 'v média = média das velocidades (MRUV)');
});

test('sem NaN/Infinity nos extremos dos controles', () => {
  for (const x0 of [-1000, 0, 1000]) for (const v0 of [-100, 0, 100]) for (const a of [-20, 0, 20]) for (const t of [0, 0.5, 600]) {
    for (const op of [{}, { frenagem: true }]) {
      const e = M.estado(m('mruv', x0, v0, a), t, op);
      for (const k of ['x', 'v', 'a', 'deslocamento', 'distancia']) assert.ok(Number.isFinite(e[k]), `${k} ${x0},${v0},${a},${t}`);
    }
  }
});

test('o teste falha se o sinal de a for invertido (sanidade da auditoria)', () => {
  const certo = M.estado(m('mruv', 0, 20, -4), 3).x;               // 60 − 18 = 42
  perto(certo, 42);
  assert.notEqual(M.estado(m('mruv', 0, 20, 4), 3).x, 42);         // com o sinal trocado daria 78
});
