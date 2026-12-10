import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPERIMENTOS, DESAFIOS, EXEMPLOS, f } from './aprendizagem.js';
import * as M from './modelo.js';

const certa = (x) => x.opcoes().find((o) => o.certa).texto;

test('dez experimentos guiados, cada um com exatamente uma opção certa e explicação', () => {
  assert.equal(EXPERIMENTOS.length, 10);
  assert.equal(new Set(EXPERIMENTOS.map((x) => x.id)).size, 10);
  for (const x of EXPERIMENTOS) {
    const op = x.opcoes();
    assert.ok(op.length >= 2, x.id);
    assert.equal(op.filter((o) => o.certa).length, 1, x.id);
    assert.equal(new Set(op.map((o) => o.texto)).size, op.length, `${x.id}: opções repetidas`);
    assert.ok(x.explicacao().length > 40, x.id);
    assert.ok(x.tAlvo > 0 && x.tAlvo <= x.config.duracao, `${x.id}: tAlvo dentro da duração`);
    assert.doesNotMatch(x.explicacao(), /NaN|undefined|Infinity/, x.id);
  }
});

test('respostas certas batem com as fórmulas de livro', () => {
  const por = Object.fromEntries(EXPERIMENTOS.map((x) => [x.id, x]));
  assert.equal(certa(por.repouso), '16 m');                          // x = a t²/2 = 2·16/2
  assert.equal(certa(por.freio), '5 s');                             // t = v0/|a| = 10/2
  assert.equal(certa(por.encontro), '2');                            // 10t − t² = 20: t = 5 ± √5
  assert.equal(certa(por.previsao), 'x = 6,75 m e v = 1,5 m/s');     // 3·3 − 0,25·9; 3 − 1,5
  assert.match(certa(por.retrogrado), /^Aumenta/);                   // v e a com o mesmo sinal
  assert.match(certa(por.inversao), /volta, cada vez mais rápido/);
  assert.match(certa(por.medir), /^1,2 m\/s²/);
  assert.match(certa(por['mru-mruv']), /Só o carrinho em MRU/);
  // encontro das acelerações diferentes: 0,5t² = 16 − 0,25t² → x = 32/3 (mais perto de B, que parte de 16 m)
  const e = M.encontros({ id: 'A', tipo: 'mruv', x0: 0, v0: 0, a: 1 }, { id: 'B', tipo: 'mruv', x0: 16, v0: 0, a: -0.5 }, 8).lista[0];
  assert.ok(Math.abs(e.x - 32 / 3) < 1e-9 && 16 - e.x < e.x);
  assert.match(certa(por.aceleracoes), /ponto de partida de B/);
});

test('números citados nas explicações', () => {
  const por = Object.fromEntries(EXPERIMENTOS.map((x) => [x.id, x]));
  assert.match(por.freio.explicacao(), /anda 25 m/);
  assert.match(por.encontro.explicacao(), /t = 2,76 s e t = 7,24 s/);
  assert.match(por.medir.explicacao(), /= 1,20 m\/s²/);
  assert.match(por['mru-mruv'].explicacao(), /B anda 2,5 m, 3,5 m, 4,5 m, 5,5 m/);
  assert.match(por.aceleracoes.explicacao(), /x = 10,67 m/);
});

const ler = (cfg, extra = {}) => ({ moveis: Object.entries(cfg.carros).map(([id, c]) => ({ id, tipo: c.tipo, ...c.valores, a: c.tipo === 'mru' ? 0 : c.valores.a })), op: { frenagem: cfg.frenagem }, duracao: cfg.duracao, sensores: cfg.sensores, ...extra });

test('desafios: a configuração inicial não resolve; a solução de livro resolve', () => {
  const por = Object.fromEntries(DESAFIOS.map((d) => [d.id, d]));
  for (const d of DESAFIOS) assert.equal(d.conferir(ler(d.config)).ok, false, `${d.id} já começa resolvido`);
  // parar em 12 m: v0² = 2·|a|·12 → v0 = 6, a = −1,5
  const p = ler(por.parar.config); p.moveis[0].a = -1.5;
  assert.equal(por.parar.conferir(p).ok, true);
  assert.equal(por.parar.conferir({ ...p, op: { frenagem: false } }).ok, false, 'sem o freio não vale');
  // alcançar em 40 m: A chega em 8 s; a·64/2 = 40 → a = 1,25
  const q = ler(por.alcancar.config); q.moveis[1].a = 1.25;
  assert.equal(por.alcancar.conferir(q).ok, true);
  // passar em S2 (15 m) em 5 s partindo de −10 m: v = 5
  const r = ler(por.horario.config); r.moveis[0].v0 = 5;
  assert.equal(por.horario.conferir(r).ok, true);
  r.moveis[0].v0 = 5.2; assert.match(por.horario.conferir(r).msg, /adiantado/);
});

test('exemplos resolvidos conferem com o modelo', () => {
  const m = (c, id) => { const k = c.carros[id]; return { id, tipo: k.tipo, ...k.valores, a: k.tipo === 'mru' ? 0 : k.valores.a }; };
  const enc = M.encontros(m(EXEMPLOS.caminhao, 'A'), m(EXEMPLOS.caminhao, 'B'), 12).lista.at(-1);
  assert.ok(Math.abs(enc.t - 8) < 1e-9 && Math.abs(enc.x - 32) < 1e-9);
  const fr = m(EXEMPLOS.freada, 'A');
  assert.equal(M.tempoParada(fr), 5); assert.ok(Math.abs(M.estado(fr, 5, { frenagem: true }).x - 50) < 1e-9);
  assert.deepEqual(M.cruzamentos(m(EXEMPLOS.origem, 'A'), 0, 6), [2]);
  assert.deepEqual(M.cruzamentos(m(EXEMPLOS.origem, 'A'), 10, 6), [4]);
});

test('formatação em pt-BR com sinal de menos tipográfico', () => {
  assert.equal(f(-2.5), '−2,50'); assert.equal(f(1234.5, 1), '1.234,5'); assert.equal(f(-0.001), '0,00');
});
