import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K } from '../fisica/constantes.js';
import { Escala, METADE, RAIO_MINIMO, escalaTempoAutomatica, textoDuracao } from './escala.js';
import { intersecaoPlano, posicionarPorRaio, posicionarPorCoordenadas } from './posicionamento.js';
import { Simulacao } from './simulacao.js';
import { Arraste } from './arraste.js';
import { calcularMalha } from './malha.js';
import { profundidadeEmbutida } from '../fisica/campo.js';

const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''}: ${a} ≠ ${b} (tol ${tol})`);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** raio de câmera que passa pelo ponto de cena `alvo`, vindo de `origem` */
const raioPara = (origem, alvo) => { const d = alvo.map((q, i) => q - origem[i]), n = Math.hypot(...d); return { origin: origem, dir: d.map((q) => q / n) }; };
const CAM = [0, 14, 18];

test('escala: ida e volta física ↔ cena e orientação preservada', () => {
  const e = new Escala('ua5');
  const p = [1.3 * K.UA, -2.1 * K.UA, 0.4 * K.UA];
  e.fisica(e.cena(p)).forEach((q, i) => perto(q, p[i], 1e-3));
  const z = cross(e.vetorCena([1, 0, 0]), e.vetorCena([0, 1, 0]));
  e.vetorCena([0, 0, 1]).forEach((q, i) => perto(z[i], q, 0, 'x̂ × ŷ = ẑ também na cena'));
  perto(e.cena([5 * K.UA, 0, 0])[0], METADE, 1e-12, 'borda da malha = 5 UA');
  assert.equal(e.raioVisual(1).minimo, true); assert.equal(e.raioVisual(1).r, RAIO_MINIMO);
  assert.equal(e.ampliacaoAutomatica([K.R_sol]), 20, 'Sol a 5 UA: 0,4/(R☉·s) ≈ 43 → série 1-2-5 abaixo: 20');
  perto(escalaTempoAutomatica(2 * K.UA) * 30, K.ano, 0.01 * K.ano, 'órbita de 1 UA dura 30 s');
  assert.equal(textoDuracao(2 * K.dia), '2 dias');
});

test('posicionamento: o ponto não depende da distância da câmera; limites e sobreposição', () => {
  const e = new Escala('ua5'), alvo = [3, 0, -2];
  const corpo = { m: K.M_terra, R: 6.4e6, classe: 'planeta' };
  const perto1 = posicionarPorRaio(raioPara([1, 3, 2], alvo), corpo, [], e);
  const longe = posicionarPorRaio(raioPara([-20, 60, 70], alvo), corpo, [], e);
  perto1.cena.forEach((q, i) => perto(q, alvo[i], 1e-9, 'perto'));
  longe.cena.forEach((q, i) => perto(q, alvo[i], 1e-9, 'longe'));
  assert.equal(perto1.valido, true);
  assert.equal(intersecaoPlano({ origin: [0, 5, 0], dir: [1, 0, 0] }, 0), null, 'raio paralelo ao plano');
  assert.equal(intersecaoPlano({ origin: [0, 5, 0], dir: [0, 1, 0] }, 0), null, 'plano atrás da câmera');
  const fora = posicionarPorRaio(raioPara(CAM, [14, 0, 0]), corpo, [], e);
  assert.equal(fora.valido, false); assert.match(fora.motivo, /limites/);
  const sol = { id: 'sol', nome: 'Sol', m: K.M_sol, R: K.R_sol, classe: 'estrela', x: e.fisica(alvo), v: [0, 0, 0] };
  const sobre = posicionarPorRaio(raioPara(CAM, alvo), corpo, [sol], e);
  assert.equal(sobre.valido, false); assert.equal(sobre.conflito, 'sol');
  const alto = posicionarPorRaio(raioPara(CAM, [1, 2, 1]), corpo, [], e, 2);
  perto(alto.fisica[2], 2 / e.s, 1e-3, 'modo 3D: altura do plano vira z da física');
  assert.equal(posicionarPorCoordenadas([K.UA, 0, 0], corpo, [], e).valido, true);
  assert.equal(posicionarPorCoordenadas([K.UA, NaN, 0], corpo, [], e).valido, false);
});

/* ---------- os testes do pedido de arrastar e soltar, na lógica ---------- */

function universo() {
  const sim = new Simulacao({ regiao: 'ua5' });
  const sol = sim.inserir(sim.prepararCorpo('ana-amarela'), [0, 0, 0]);
  sim.inserir(sim.prepararCorpo('planeta-rochoso'), [K.UA, 0, 0], { velocidade: { modo: 'circular', referencia: sol } });
  return sim;
}
const pontoCena = (sim, fisica) => sim.escala.cena(fisica);

test('TESTE 1 — arrastar uma estrela: o fantasma não muda a física; só passa a valer ao soltar', () => {
  const sim = universo(), gemeo = universo();
  sim.rodar(); gemeo.rodar();
  const a = new Arraste(sim);
  a.comecarNovo('estrela-azul');
  for (let i = 0; i < 30; i++) { // o estudante arrasta enquanto o tempo passa
    a.atualizarRaio(raioPara(CAM, [-6 + 0.2 * i, 0, 4]));
    sim.passo(1 / 60); gemeo.passo(1 / 60);
    assert.equal(sim.mundo.quantidade, 2, 'nenhum corpo extra no mundo durante o arraste');
  }
  assert.deepStrictEqual(sim.mundo.instantaneo(), gemeo.mundo.instantaneo(), 'evolução idêntica bit a bit');
  const r = a.soltar();
  assert.equal(r.ok, true); assert.equal(sim.mundo.quantidade, 3); assert.equal(a.fantasma, null);
  const v0 = sim.mundo.obter(r.id).v.slice();
  sim.passo(1 / 60);
  assert.notDeepStrictEqual(sim.mundo.obter(r.id).v, v0, 'depois de inserida, a estrela sente a gravidade');
});

test('TESTE 2 — planeta perto de uma estrela só interage depois da inserção', () => {
  const sim = new Simulacao();
  const sol = sim.inserir(sim.prepararCorpo('ana-amarela'), [0, 0, 0]);
  sim.rodar();
  const a = new Arraste(sim);
  a.comecarNovo('gigante-gasoso');
  a.atualizarRaio(raioPara(CAM, pontoCena(sim, [0.5 * K.UA, 0, 0])));
  sim.passo(0.5);
  assert.deepStrictEqual(sim.mundo.obter(sol).v, [0, 0, 0], 'a estrela não sente o planeta ainda');
  a.soltar({ velocidade: { modo: 'circular', referencia: sol } });
  sim.passo(0.5);
  assert.ok(Math.hypot(...sim.mundo.obter(sol).v) > 0, 'agora sente');
});

test('TESTE 3 e 9 — Esc, pointercancel ou perda de foco cancelam sem criar nem duplicar', () => {
  const sim = universo(), a = new Arraste(sim);
  a.comecarNovo('bn-schwarzschild');
  a.atualizarRaio(raioPara(CAM, [2, 0, 2]));
  assert.equal(a.cancelar('Esc'), true);
  assert.equal(sim.mundo.quantidade, 2); assert.equal(a.estado, 'ocioso');
  assert.equal(a.soltar().ok, false, 'soltar depois de cancelar não insere nada');
  // cancelar no meio de um movimento devolve o corpo intacto
  const terra = sim.mundo.lista()[1], antes = sim.mundo.obter(terra.id);
  a.comecarMover(terra.id);
  a.atualizarRaio(raioPara(CAM, [-4, 0, 3]));
  a.cancelar('pointercancel');
  assert.deepStrictEqual(sim.mundo.obter(terra.id), antes);
  assert.equal(sim.mundo.quantidade, 2);
  assert.equal(a.cancelar('blur'), false, 'cancelar de novo não faz nada');
});

test('TESTE 4 — soltar fora da área válida cancela com motivo', () => {
  const sim = universo(), a = new Arraste(sim);
  a.comecarNovo('ana-vermelha');
  a.atualizarRaio(raioPara(CAM, [15, 0, 0]));
  const r = a.soltar();
  assert.equal(r.ok, false); assert.match(r.motivo, /limites/);
  a.comecarNovo('ana-vermelha');
  a.atualizarRaio({ origin: [0, 5, 0], dir: [1, 0, 0] });
  assert.match(a.soltar().motivo, /plano de construção/);
  assert.equal(sim.mundo.quantidade, 2);
});

test('TESTE 5 — mover um corpo: sai da física (simulação pausa), volta uma vez e a simulação retoma', () => {
  const sim = universo(), a = new Arraste(sim);
  sim.rodar();
  const terra = sim.mundo.lista()[1];
  a.comecarMover(terra.id);
  assert.equal(sim.rodando, false, 'pausa durante a edição');
  assert.equal(sim.mundo.quantidade, 1, 'retirada da física');
  const destino = [0, 2 * K.UA, 0];
  a.atualizarRaio(raioPara(CAM, pontoCena(sim, destino)));
  const r = a.soltar();
  assert.equal(r.ok, true); assert.equal(sim.rodando, true, 'retoma');
  assert.equal(sim.mundo.quantidade, 2);
  sim.mundo.obter(terra.id).x.forEach((q, i) => perto(q, destino[i], 1e-3 * K.UA));
  assert.deepStrictEqual(sim.mundo.obter(terra.id).v, terra.v, 'mantém a velocidade');
});

test('TESTE 7 e 10 — vários corpos em sequência: instâncias independentes e propriedades corretas', () => {
  const sim = new Simulacao(), a = new Arraste(sim);
  const tipos = ['ana-amarela', 'gigante-gasoso', 'planeta-rochoso', 'ana-branca', 'bn-kerr'];
  const ids = tipos.map((t, i) => { a.comecarNovo(t); a.atualizarRaio(raioPara(CAM, [-8 + 4 * i, 0, 0])); return a.soltar().id; });
  assert.equal(new Set(ids).size, 5);
  const lista = sim.mundo.lista();
  assert.deepStrictEqual(lista.map((c) => c.tipo), tipos);
  assert.equal(lista[0].nome, 'Anã amarela (tipo Sol)');
  perto(lista[3].R, 0.007736 * K.R_sol, 0.01e6, 'anã branca com raio de Nauenberg (1,02 M☉)');
  perto(lista[4].chi, 0.9, 0, 'spin do buraco de Kerr');
  a.comecarNovo('ana-amarela'); a.atualizarRaio(raioPara(CAM, [5, 0, 5]));
  assert.equal(sim.mundo.obter(a.soltar().id).nome, 'Anã amarela (tipo Sol) 2', 'nomes distintos');
});

test('inserir aguardando o ▶; editar, duplicar, excluir e reiniciar', () => {
  const sim = universo();
  sim.rodar();
  const bn = sim.inserir(sim.prepararCorpo('bn-schwarzschild'), [-3 * K.UA, 0, 0], { iniciar: 'aguardar' });
  assert.equal(sim.rodando, false, 'esperando o ▶');
  const antes = sim.mundo.obter(bn);
  const depois = sim.editar(bn, { m: 20 * K.M_sol });
  perto(depois.R, 2 * antes.R, 1e-6 * antes.R, 'horizonte dobra com a massa');
  assert.throws(() => sim.editar(bn, { m: -1 }), RangeError);
  assert.equal(sim.mundo.obter(bn).m, 20 * K.M_sol, 'edição inválida não muda nada');
  const dup = sim.duplicar(bn);
  assert.notEqual(dup, bn); assert.deepStrictEqual(sim.mundo.obter(dup).v, sim.mundo.obter(bn).v);
  assert.equal(sim.remover(dup), true); assert.equal(sim.mundo.quantidade, 3);
  sim.rodar();
  const marco = sim.mundo.instantaneo();
  for (let i = 0; i < 20; i++) sim.passo(1 / 30);
  assert.ok(sim.tempo > marco.tempo);
  sim.reiniciar();
  assert.deepStrictEqual(sim.mundo.instantaneo(), marco, 'volta ao último ▶');
});

test('velocidade inicial: repouso, circular, componentes e radial/tangencial', () => {
  const sim = universo(), sol = sim.mundo.lista()[0].id, p = [2 * K.UA, 0, 0];
  assert.deepStrictEqual(sim.velocidadeInicial(p, { modo: 'repouso', referencia: 'fundo' }), [0, 0, 0]);
  perto(Math.hypot(...sim.velocidadeInicial(p, { modo: 'circular', referencia: sol })), Math.sqrt(K.GM_sol / (2 * K.UA)), 1);
  assert.deepStrictEqual(sim.velocidadeInicial(p, { modo: 'componentes', referencia: 'fundo', componentes: [1, 2, 3] }), [1, 2, 3]);
  const v = sim.velocidadeInicial(p, { modo: 'radialTangencial', referencia: sol, radial: 1000, tangencial: 0 });
  perto(v[0], 1000, 1e-9); perto(v[1], 0, 1e-9);
  const cm = sim.velocidadeInicial(p, { modo: 'repouso', referencia: 'cm' });
  assert.ok(Math.hypot(...cm) > 0 && Math.hypot(...cm) < 1, 'centro de massa quase parado');
});

test('sondas: fóton capturado por buraco negro e partícula que bate na estrela', () => {
  const sim = new Simulacao({ regiao: 'km500' });
  sim.inserir(sim.prepararCorpo('bn-schwarzschild'), [0, 0, 0]);
  const Mg = K.G * 10 * K.M_sol / K.c ** 2;
  const capt = sim.lancar('foton', [-100 * Mg, 4 * Mg, 0], [1, 0, 0]);
  assert.equal(capt.fim, 'capturada');
  const esc = sim.lancar('foton', [-100 * Mg, 8 * Mg, 0], [1, 0, 0]);
  assert.equal(esc.fim, 'escapou');
  assert.ok(esc.tempos.every((t, i) => i === 0 || t >= esc.tempos[i - 1]), 'tempos crescentes');
  const s2 = new Simulacao({ regiao: 'ua05' });
  s2.inserir(s2.prepararCorpo('ana-amarela'), [0, 0, 0]);
  const queda = s2.lancar('particula', [0.2 * K.UA, 0, 0], [-1, 0, 0], 1000);
  assert.equal(queda.fim, 'colidiu');
});

test('malha: plano é plano; um corpo = Flamm exato; intensidade visual não muda a física', () => {
  const sim = universo();
  const plano = calcularMalha({ corpos: sim.mundo.lista(), escala: sim.escala, modo: 'plano', N: 21 });
  assert.equal(calcularMalha({ corpos: [], escala: sim.escala, modo: 'embutida', N: 11 }).exata, null, 'sem corpos não há o que ser exato');
  assert.ok(plano.alturas.every((h) => h === 0));
  const um = new Simulacao({ regiao: 'km500' });
  um.inserir(um.prepararCorpo('bn-schwarzschild'), [0, 0, 0]);
  const m = calcularMalha({ corpos: um.mundo.lista(), escala: um.escala, modo: 'embutida', N: 21 });
  assert.equal(m.exata, true);
  // profundidade relativa entre dois vértices = diferença de Flamm × ampliação
  const corpos = um.mundo.lista(), e = um.escala, N = 21;
  const vert = (i, j) => [-METADE + 20 * i / (N - 1), 0, -METADE + 20 * j / (N - 1)];
  const fA = profundidadeEmbutida(corpos, e.fisica(vert(5, 10)), 2 * e.L).profundidade;
  const fB = profundidadeEmbutida(corpos, e.fisica(vert(0, 10)), 2 * e.L).profundidade;
  perto((m.alturas[10 * N + 0] - m.alturas[10 * N + 5]) / m.ampliacao / e.s, fA - fB, 1e-6 * fA, 'Flamm');
  assert.ok(Math.min(...m.alturas) === m.alturas[10 * N + 10], 'o ponto mais fundo é o centro');
  const antes = um.mundo.instantaneo();
  calcularMalha({ corpos: um.mundo.lista(), escala: um.escala, modo: 'embutida', N: 21, intensidade: 4 });
  assert.deepStrictEqual(um.mundo.instantaneo(), antes);
  const dois = calcularMalha({ corpos: sim.mundo.lista(), escala: sim.escala, modo: 'embutida', N: 21 });
  assert.equal(dois.exata, false, 'com dois corpos é analogia visual');
  const campo = calcularMalha({ corpos: sim.mundo.lista(), escala: sim.escala, modo: 'campo', N: 21 });
  assert.ok(campo.alturas.every((h) => h === 0) && campo.legenda.gMax > campo.legenda.gMin);
  assert.ok(Array.from(calcularMalha({ corpos: sim.mundo.lista(), escala: sim.escala, modo: 'curvatura', N: 31 }).alturas).every(Number.isFinite));
});
