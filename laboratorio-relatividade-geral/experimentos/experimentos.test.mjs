/* Diário dos BNs — testes dos 15 experimentos (sem navegador): estrutura do roteiro, montagem, resultados sem NaN,
   controles nos extremos, ações, desafios e os números que cada experimento promete. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K } from '../fisica/constantes.js';
import { Simulacao } from '../nucleo/simulacao.js';
import { Registrador } from '../nucleo/registro.js';
import { EXPERIMENTOS, experimentoPorId, parametrosIniciais, problemasDoExperimento, porTema } from './catalogo.js';
import { precessaoExataGeom, desvioLuzExatoGeom } from '../fisica/orbitas.js';
import { estadoLente, ceu, raiosLaterais, PRESETS_LENTE } from './lente.js';
import { frequenciaOndas } from '../fisica/ondas.js';

const rel = (a, b, tol, msg) => assert.ok(Math.abs(a / b - 1) <= tol, `${msg ?? ''}: ${a} ≠ ${b} (tol ${tol})`);

function criarEx(exp, params = {}) {
  const sim = new Simulacao({ regiao: 'ua5' }), registro = new Registrador();
  const valores = { ...parametrosIniciais(exp), ...params };
  const ex = {
    sim, registro, estado: {}, param: (id) => valores[id], definirParam: (id, v) => { valores[id] = v; },
    regiao: (id) => sim.definirRegiao(id), modelo: (m) => sim.definirModelo(m), malha: () => {}, vista: () => {},
    focar: () => {}, selecionar: () => {}, toast: () => {}, acordar: () => {}
  };
  sim.limpar(); exp.montar(ex);
  return ex;
}
function rodar(ex, segundos, dt = 1 / 30) {
  ex.sim.rodar();
  for (let s = 0; s < segundos && ex.sim.rodando; s += dt) { ex.sim.passo(dt); ex.registro.amostrar(ex.sim); }
}
function conferirResultados(e, ex, onde = '') {
  const linhas = e.resultados(ex);
  assert.ok(Array.isArray(linhas), `${e.id}: resultados não é lista`);
  for (const l of linhas) {
    assert.ok(l.rotulo && typeof l.valor === 'string' && l.valor.length, `${e.id}${onde}: linha sem rótulo/valor`);
    assert.doesNotMatch(l.rotulo, /NaN|undefined/, `${e.id}${onde}: rótulo ${l.rotulo}`);
    assert.ok(['exata', 'aprox', 'analogia', 'ilustr', 'medida', 'dado'].includes(l.selo), `${e.id}: selo ${l.selo}`);
    assert.doesNotMatch(l.valor, /NaN|undefined|Infinity/, `${e.id}${onde}: ${l.rotulo} = ${l.valor}`);
  }
  return linhas;
}

test('os 15 experimentos estão completos e na ordem', () => {
  assert.equal(EXPERIMENTOS.length, 15);
  assert.deepEqual(EXPERIMENTOS.map((e) => e.numero), Array.from({ length: 15 }, (_, i) => i + 1));
  assert.equal(new Set(EXPERIMENTOS.map((e) => e.id)).size, 15);
  for (const e of EXPERIMENTOS) assert.deepEqual(problemasDoExperimento(e), [], e.id);
  assert.ok(porTema().length >= 4);
  assert.equal(experimentoPorId('tempo').numero, 10);
});

test('cada experimento monta, dá resultados sem NaN, roda e confere o desafio', () => {
  for (const e of EXPERIMENTOS) {
    const ex = criarEx(e);
    conferirResultados(e, ex, ' (início)');
    if (e.cena) { const c = e.cena(ex); if (c) for (const l of c.linhas || []) assert.ok(l.pontos.every((p) => p.length === 3 && p.every(Number.isFinite)), `${e.id}: linha extra`); }
    if (e.grafico) { const g = e.grafico(ex); if (g) assert.ok(g.x && g.y && Array.isArray(g.curvas), `${e.id}: gráfico`); }
    for (const a of e.acoes || []) assert.equal(typeof a.executar(ex), 'string', `${e.id}: ação ${a.id}`);
    rodar(ex, 3);
    conferirResultados(e, ex, ' (depois de rodar)');
    const d = e.desafio.conferir(ex);
    assert.equal(typeof d.ok, 'boolean'); assert.ok(d.mensagem.length > 5, `${e.id}: mensagem do desafio`);
  }
});

test('controles nos extremos: nada de NaN nem exceção solta', () => {
  for (const e of EXPERIMENTOS) {
    for (const c of e.controles || []) {
      const valores = c.tipo === 'range' ? [c.min, c.max] : (typeof c.opcoes === 'function' ? [] : c.opcoes.map(([v]) => v));
      for (const v of valores) {
        const ex = criarEx(e, { [c.id]: v });
        if (c.reinicia === false && c.aplicar) c.aplicar(ex, v);
        conferirResultados(e, ex, ` (${c.id} = ${v})`);
      }
    }
  }
});

test('2 · órbita da Terra: o ano medido bate com Kepler', () => {
  const e = experimentoPorId('orbita-terra'), ex = criarEx(e);
  rodar(ex, 50);
  const per = ex.registro.periodo(ex.estado.terra, ex.estado.sol);
  const d = ex.registro.serie('distancia', { corpo: ex.estado.terra, referencia: ex.estado.sol });
  const a = (Math.min(...d.y) + Math.max(...d.y)) / 2;
  rel(per, 2 * Math.PI * Math.sqrt(a ** 3 / (K.G * (K.M_sol + K.M_terra))), 3e-4, 'período');
  rel(per / K.dia, 365.25, 5e-3, 'cerca de um ano');
});

test('11 · precessão: a medida na geodésica bate com a integral elíptica e o desafio de 90°', () => {
  const e = experimentoPorId('precessao'), ex = criarEx(e);
  rodar(ex, 30);
  const p = ex.estado.sonda.periastros.map((q) => q.fi);
  assert.ok(p.length >= 4);
  rel(Math.abs(p[p.length - 1] - p[0]) / (p.length - 1) - 2 * Math.PI, precessaoExataGeom(10, 30), 1e-6);
  assert.equal(e.desafio.conferir(ex).ok, false);
  assert.equal(e.desafio.conferir(criarEx(e, { rp: 11.8, ra: 30 })).ok, true);
  // periastro no limite do controle (6,5 GM/c²): órbita ainda ligada, com precessão enorme
  const perto = criarEx(e, { rp: 6.5, ra: 7 });
  assert.match(e.resultados(perto)[1].valor, /°/);
});

test('8 · desvio da luz: medidas nas geodésicas = quadratura exata; desafio de 90°', () => {
  const e = experimentoPorId('desvio-luz'), ex = criarEx(e);
  assert.ok(ex.estado.medidas.length >= 5);
  for (const m of ex.estado.medidas) assert.ok(Math.abs(m.alfa - desvioLuzExatoGeom(m.b)) < 1e-6 * (1 + m.alfa), `b = ${m.b}`);
  const ok = criarEx(e, { b: 6.1676 / (3 * Math.sqrt(3)) });
  e.acoes[0].executar(ok);
  assert.equal(e.desafio.conferir(ok).ok, true);
});

test('9 · lente: a ampliação medida pelos pixels bate com Paczyński; o Sol esconde o anel', () => {
  for (const u of [0.3, 0.8, 1.5]) {
    const W = 1600, buf = new Uint8ClampedArray(W * W * 4), rho = 0.03; // fonte com ~22 pixels de raio
    const g = estadoLente({ M: K.M_sol, DL: 1e19, DS: 2e19, u, rho });
    const r = ceu(buf, W, W, { u, rho, campo: 2.2 });
    rel(r.ampliacaoMedida, g.ampliacoes.total, 0.02, `u = ${u}`);
  }
  const s = PRESETS_LENTE.sol, g = estadoLente({ ...s, u: 0.5, rho: 0.05 });
  assert.ok(g.raioLente > 1, 'o disco do Sol cobre o anel');
  const rl = raiosLaterais({ DL: 1, DS: 2, u: 0.4 });
  for (const im of rl.imagens) { const fim = im.pontos[2]; assert.ok(Math.abs(fim[1] - 0.4) < 1e-12, 'as duas imagens vêm da fonte'); }
  const e = experimentoPorId('lente'), ex = criarEx(e);
  assert.equal(e.desafio.conferir(ex).ok, false);
  ex.definirParam('u', 0.1003); // a situação escolhida define o ponto de partida; o aluno mexe depois
  assert.equal(e.desafio.conferir(ex).ok, true);
});

test('10 · relógios: GPS adianta ≈ 38,5 μs/dia; estrela de nêutrons ≈ 0,81; desafio de 10%', () => {
  const e = experimentoPorId('tempo'), ex = criarEx(e);
  const L = e.leituraRelogios(ex);
  assert.ok(-L.diferencaDia * 1e6 > 38.3 && -L.diferencaDia * 1e6 < 38.8, `chão em relação ao GPS: ${L.diferencaDia * 1e6} μs/dia`);
  const en = criarEx(e, { corpo: 'estrela-neutrons', sitA: 'superficie', sitB: 'distante' });
  rel(e.leituraRelogios(en).A.taxa, Math.sqrt(1 - 2 * 1.4 * K.GM_sol / (K.c ** 2 * 12e3)), 1e-12);
  // r = r_s/(1 − 0,81) = 5,26 r_s ≈ 1,81 raios da estrela
  const d = criarEx(e, { corpo: 'estrela-neutrons', sitA: 'parado', fA: 1.81, sitB: 'distante' });
  assert.equal(e.desafio.conferir(d).ok, true);
  const imp = criarEx(e, { corpo: 'buraco-negro', sitA: 'orbita', fA: 1.4, sitB: 'distante' });
  assert.match(e.resultados(imp)[0].valor, /fótons/);
});

test('12 · binária de buracos negros: chega ao fim do modelo com f = c³/(6^{3/2}πGM)', () => {
  const e = experimentoPorId('binaria-bn'), ex = criarEx(e, { a0: 900 });
  rodar(ex, 120);
  const r = ex.estado.roteiro;
  assert.equal(r.terminado, true);
  rel(frequenciaOndas(r.m1, r.m2, r.aFim), K.c ** 3 / (6 ** 1.5 * Math.PI * K.G * (r.m1 + r.m2)), 1e-12);
  assert.match(e.resultados(ex).at(-1).valor, /não é simulada/);
  assert.equal(e.desafio.conferir(criarEx(e, { m1: 22, m2: 22 })).ok, true);
});

test('1 · Terra e 6 · anã branca: desafios numéricos', () => {
  assert.equal(experimentoPorId('terra').desafio.conferir(criarEx(experimentoPorId('terra'), { massa: 16.65 })).ok, true);
  assert.equal(experimentoPorId('ana-branca').desafio.conferir(criarEx(experimentoPorId('ana-branca'), { massa: 0.8885 })).ok, true);
  assert.equal(experimentoPorId('kerr').desafio.conferir(criarEx(experimentoPorId('kerr'), { chi: 0.8 })).ok, true);
  assert.equal(experimentoPorId('newton-einstein').desafio.conferir(criarEx(experimentoPorId('newton-einstein'), { cenario: 'queda' })).ok, true);
});
