/* Física da lente divergente: valores conhecidos, sinais, varredura das faixas e raios × equação de Gauss. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITES, PADRAO, MEIA_LENTE, resolver, raiosNotaveis, cruzamento, recortar, reta, refratar, limitar, arredondar, perfilLente, vergencia, TOPO, pParaImagem, pParaAmpliacao } from './optica.js';
import { num, cm, lerNumero } from './formato.js';
import { stateAt, graphFor } from '../laboratorio-advanced-core.js';

const quase = (a, b, m = '', t = 1e-9) => assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), `${m}: ${a} ≠ ${b}`);
function* varredura() {
  for (let f = LIMITES.f.min; f <= LIMITES.f.max; f += 2.5) for (let p = LIMITES.p.min; p <= LIMITES.p.max; p += 3.65) for (const o of [1, 7.3, 20]) for (const xL of [-60, 0, 37.5]) yield { f, p, o, xL };
}

test('casos de livro: posição, ampliação e altura da imagem', () => {
  for (const [f, p, o, pl, A, i] of [[-20, 40, 12, -40 / 3, 1 / 3, 4], [-20, 20, 10, -10, 0.5, 5], [-20, 30, 10, -12, 0.4, 4], [-15, 60, 15, -12, 0.2, 3], [-10, 10, 4, -5, 0.5, 2], [-60, 4, 20, -3.75, 0.9375, 18.75]]) {
    const r = resolver({ f, p, o }); quase(r.pl, pl, 'p′'); quase(r.A, A, 'A'); quase(r.i, i, 'i');
  }
});
test('toda a faixa dos controles: Gauss, A = −p′/p = i/o e imagem sempre virtual, direita, menor e do lado do objeto', () => {
  let n = 0;
  for (const e of varredura()) {
    const r = resolver(e); n++;
    quase(1 / r.p + 1 / r.pl, 1 / r.f, 'Gauss', 1e-12); quase(r.i / r.o, -r.pl / r.p, 'A');
    assert.deepEqual([r.natureza, r.orientacao, r.tamanho, r.mesmoLado], ['virtual', 'direita', 'menor', true]);
    assert.ok(r.A > 0 && r.A < 1 && r.pl < 0 && Math.abs(r.pl) < Math.abs(r.f) && Math.abs(r.pl) < r.p, 'imagem entre F′ (e o objeto) e a lente');
    assert.ok(r.imagem.x < r.xL && r.objeto.x < r.xL && r.focoImagem < r.xL && r.focoObjeto > r.xL);
    quase(r.xL - r.focoImagem, r.focoObjeto - r.xL, 'focos simétricos');
  }
  assert.ok(n > 5000);
});
test('os três raios, refratados um a um, têm prolongamentos que se cruzam na imagem de Gauss', () => {
  for (const e of varredura()) {
    const r = resolver(e), R = raiosNotaveis(e), t = 1e-7;
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) { const c = cruzamento(R[a], R[b]); quase(c.x, r.imagem.x, `x ${a}${b}`, t); quase(c.y, r.imagem.y, `y ${a}${b}`, t); }
  }
});
test('cada raio segue a sua regra', () => {
  for (const e of varredura()) {
    const r = resolver(e), [a, b, c] = raiosNotaveis(e);
    assert.equal(a.entrada, 0); quase(a.yLente, r.o); assert.ok(a.saida > 0, 'raio 1 se afasta do eixo'); quase(reta(r.xL, a.yLente, a.saida)(r.focoImagem), 0, 'raio 1 parece sair de F′', 1e-9);
    quase(b.yLente, 0, 'raio 2 passa por O'); quase(b.saida, b.entrada, 'raio 2 não desvia');
    quase(reta(r.objeto.x, r.o, c.entrada)(r.focoObjeto), 0, 'raio 3 aponta para F'); quase(c.saida, 0, 'raio 3 sai paralelo'); quase(c.yLente, r.i, 'raio 3 sai na altura da imagem');
    for (const x of [a, b, c]) assert.ok(Math.abs(x.yLente) < MEIA_LENTE, 'atravessa a lente desenhada');
  }
});
test('qualquer outro raio do mesmo ponto também passa pela imagem (não só os notáveis)', () => {
  const e = { f: -17, p: 33, o: 9 }, r = resolver(e);
  for (let y = -20; y <= 20; y += 4) { const m = (y - r.o) / r.p; quase(reta(0, y, refratar(m, y, r.f))(r.pl), r.i, `y = ${y}`); }
});
test('objeto fora do eixo: ponta e base têm a mesma ampliação e os raios continuam passando pela imagem', () => {
  for (const e of varredura()) for (const b of [-10, -3.5, 6]) {
    if (b + e.o > TOPO || Math.abs(b + e.o) < 0.2) continue;
    const r = resolver({ ...e, b }), z = resolver(e), R = raiosNotaveis({ ...e, b });
    quase(r.pl, z.pl); quase(r.i, z.i, 'altura não depende de b'); quase(r.imagem.y - r.imagem.base, r.i, 'ponta − base'); quase(r.imagem.base, r.A * b);
    for (const [q, w] of [[0, 1], [0, 2]]) { const c = cruzamento(R[q], R[w]); quase(c.x, r.imagem.x, 'x', 1e-6); quase(c.y, r.imagem.y, 'y', 1e-6); }
    for (const x of R) assert.ok(Math.abs(x.yLente) < MEIA_LENTE);
  }
  quase(vergencia(-20), -5); assert.equal(raiosNotaveis({ f: -20, p: 40, o: 10, b: -10 }).every((x) => x.yLente === 0 || Object.is(x.yLente, -0)), true);
});
test('limites: objeto longe → imagem em F′; objeto na lente → A → 1; altura não muda a ampliação', () => {
  quase(resolver({ f: -20, p: 1e9, o: 1 }).pl, -20, '∞', 1e-6); quase(resolver({ f: -20, p: 1e-7, o: 1 }).A, 1, 'colado', 1e-6);
  assert.equal(resolver({ f: -20, p: 40, o: 5 }).A, resolver({ f: -20, p: 40, o: 19 }).A);
});
test('concorda com o modelo de lentes que o site já tinha (em metros)', () => {
  for (const [f, p] of [[-50, 150], [-20, 40], [-60, 12]]) {
    const v = JSON.stringify(stateAt('lens-diverging', { focalLengthAbs: -f / 100, objectDistance: p / 100 }, 0));
    const alvo = resolver({ f, p, o: 1 }).pl / 100;
    assert.ok([...v.matchAll(/-?\d+\.\d+(?:e-?\d+)?/g)].some(([x]) => Math.abs(Number(x) - alvo) < 1e-9), `p′ = ${alvo} em ${v.slice(0, 200)}`);
  }
  assert.ok(graphFor);
});
test('entradas inválidas são recusadas ou limitadas, nunca viram NaN', () => {
  for (const e of [{ f: 20, p: 40, o: 5 }, { f: 0, p: 40, o: 5 }, { f: -20, p: 0, o: 5 }, { f: -20, p: -3, o: 5 }, { f: -20, p: 40, o: 0 }, { f: NaN, p: 1, o: 1 }]) assert.throws(() => resolver(e), RangeError);
  assert.equal(limitar('f', 20), -20); assert.equal(limitar('f', -500), -60); assert.equal(limitar('f', 0), -5); assert.equal(limitar('p', -9), 4); assert.equal(limitar('o', 99), 20); assert.throws(() => limitar('p', 'x'), RangeError);
  assert.equal(arredondar(13.26, 0.5), 13.5); assert.equal(arredondar(0.30000000000000004), 0.3);
  assert.doesNotThrow(() => resolver(PADRAO));
});
test('recorte dos raios na janela mantém a reta', () => {
  const l = reta(0, 0, 1), c = recortar(l, 0, 100, -10, 10); assert.deepEqual(c, { x1: 0, y1: 0, x2: 10, y2: 10 });
  assert.equal(recortar(reta(0, 50, 0), 0, 10, -10, 10), null); assert.equal(recortar(l, 20, 40, -10, 10), null); assert.equal(recortar(l, 5, 5, -10, 10), null);
});
test('lente mais fina no centro que nas bordas, sempre', () => { for (let f = -60; f <= -5; f++) { const { centro, borda } = perfilLente(f); assert.ok(centro > 0 && borda > 2 * centro); } });
test('fórmulas inversas e números em português', () => {
  quase(pParaImagem(-20, -12), 30); quase(pParaAmpliacao(-20, 0.5), 20); quase(resolver({ f: -33, p: pParaAmpliacao(-33, 0.27), o: 1 }).A, 0.27);
  assert.equal(cm(-13.333), '−13,3 cm'); assert.equal(num(-0.01), '0,0'); assert.equal(num(1 / 3, 2), '0,33');
  assert.equal(lerNumero('−18,5 cm'), -18.5); assert.equal(lerNumero('12.'), 12); assert.ok(Number.isNaN(lerNumero('abc'))); assert.ok(Number.isNaN(lerNumero('')));
});
