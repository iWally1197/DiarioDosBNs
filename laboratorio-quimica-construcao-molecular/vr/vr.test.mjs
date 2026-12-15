/* Testes do modo VR da Construção molecular (node --test): partes sem navegador. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { q, orientacaoAparelho, matrizBancada, paraQuimica, raioParaQuimica, intersecaoPlanoY, viewDe, olhosEstereo, frente } from './matematica.js';
import { modalidadePedida, modalidadeDaVisita, lembrar, CHAVE } from './escolha.js';

const perto = (a, b, tol = 1e-6, msg) => { for (let i = 0; i < b.length; i++) assert.ok(Math.abs(a[i] - b[i]) < tol, `${msg || ''} [${a}] ≠ [${b}]`); };
const RAD = Math.PI / 180;

test('modalidade pedida no endereço', () => {
  assert.equal(modalidadePedida('https://x/lab/?modalidade=vr'), 'vr');
  assert.equal(modalidadePedida('https://x/lab/?modalidade=padrao'), 'padrao');
  assert.equal(modalidadePedida('https://x/lab/?modalidade=xyz'), null);
  assert.equal(modalidadePedida('https://x/lab/?modo=polaridade'), null);
  assert.equal(modalidadePedida('https://x/lab/'), null);
});

test('a escolha vale para a visita (sessionStorage) e ignora valores estranhos', () => {
  const mem = new Map();
  const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  assert.equal(modalidadeDaVisita(store), null);
  lembrar('vr', store);
  assert.equal(mem.get(CHAVE), 'vr');
  assert.equal(modalidadeDaVisita(store), 'vr');
  mem.set(CHAVE, 'outra');
  assert.equal(modalidadeDaVisita(store), null);
  assert.equal(modalidadeDaVisita({ getItem() { throw new Error('bloqueado'); } }), null);
});

test('quatérnios: giro em torno de y e direção da frente', () => {
  const g = q.deEixo([0, 1, 0], 0.7);
  assert.ok(Math.abs(q.yaw(g) - 0.7) < 1e-9);
  perto(q.girar(g, [0, 0, -1]), [-Math.sin(0.7), 0, -Math.cos(0.7)], 1e-9);
  perto(q.mul(g, q.conj(g)), [0, 0, 0, 1], 1e-9);
  const meio = q.slerp(q.identidade(), q.deEixo([0, 1, 0], 1), 0.5);
  assert.ok(Math.abs(q.yaw(meio) - 0.5) < 1e-9);
});

test('orientação do aparelho (padrão W3C) vira a direção do olhar', () => {
  // retrato, em pé, olhando para a frente
  let o = orientacaoAparelho(0, 90, 0, 0);
  perto(frente(o), [0, 0, -1], 1e-9, 'retrato frente');
  perto(q.girar(o, [0, 1, 0]), [0, 1, 0], 1e-9, 'retrato cima');
  // deitado de tela para cima: olha para o chão
  o = orientacaoAparelho(0, 0, 0, 0);
  perto(frente(o), [0, -1, 0], 1e-9, 'deitado');
  // paisagem (tela girada 90°), em pé: olhar horizontal e "cima" para cima
  o = orientacaoAparelho(0, 0, -90, 90);
  assert.ok(Math.abs(frente(o)[1]) < 1e-9, 'paisagem horizontal');
  perto(q.girar(o, [0, 1, 0]), [0, 1, 0], 1e-9, 'paisagem cima');
  // inclinar a cabeça 30° para baixo em paisagem
  o = orientacaoAparelho(0, 0, -60, 90);
  assert.ok(Math.abs(frente(o)[1] + Math.sin(30 * RAD)) < 1e-9, 'olhar 30° para baixo');
  // girar o corpo 40° (alfa) muda só o rumo
  const a = orientacaoAparelho(0, 0, -90, 90), b = orientacaoAparelho(40, 0, -90, 90);
  assert.ok(Math.abs(Math.abs(q.yaw(b) - q.yaw(a)) - 40 * RAD) < 1e-9);
});

test('matriz da bancada: Å da química para metros sobre a mesa, e de volta', () => {
  const { M, Minv } = matrizBancada(0.07, [0, 0.9, -0.55]);
  perto(paraQuimica(M, [0, 0, 0]), [0, 0.9, -0.55], 1e-6);
  perto(paraQuimica(M, [1, 0, 0]), [0.07, 0.9, -0.55], 1e-7);
  perto(paraQuimica(Minv, [0.07, 0.9, -0.55]), [1, 0, 0], 1e-5);
  const r = raioParaQuimica(Minv, { origin: [0, 1.6, 0], dir: [0, 0, -1] });
  perto(r.dir, [0, 0, -1], 1e-9);
  perto(r.origin, [0, 0.7 / 0.07, 0.55 / 0.07], 1e-4);
});

test('raio contra plano horizontal', () => {
  perto(intersecaoPlanoY({ origin: [0, 1.6, 0], dir: [0, -Math.SQRT1_2, -Math.SQRT1_2] }, 0.9), [0, 0.9, -0.7], 1e-9);
  assert.equal(intersecaoPlanoY({ origin: [0, 1.6, 0], dir: [0, 0, -1] }, 0.9), null);
  assert.equal(intersecaoPlanoY({ origin: [0, 1.6, 0], dir: [0, 1, 0] }, 0.9), null);
});

test('olhos do estéreo: separados pela distância entre as lentes, no eixo "direita" da cabeça', () => {
  const cab = q.deEixo([0, 1, 0], 0.5);
  const [e, d] = olhosEstereo([0, 1.6, 0], cab, 0.064);
  const dir = q.girar(cab, [1, 0, 0]);
  perto(e.pos, [-dir[0] * 0.032, 1.6, -dir[2] * 0.032], 1e-9);
  perto(d.pos, [dir[0] * 0.032, 1.6, dir[2] * 0.032], 1e-9);
  // a matriz de visão leva o olho à origem
  const v = viewDe(e.pos, cab);
  const p = e.pos, x = v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12], y = v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13], z = v[2] * p[0] + v[6] * p[1] + v[10] * p[2] + v[14];
  perto([x, y, z], [0, 0, 0], 1e-6);
});
