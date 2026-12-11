/* Diário dos BNs — testes do registro de dados, das sondas com medidas e do roteiro do inspiral (Etapa 3). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K } from '../fisica/constantes.js';
import { Simulacao } from './simulacao.js';
import { Registrador } from './registro.js';
import { RoteiroInspiral } from '../experimentos/inspiral.js';
import { precessaoExataGeom, precessaoCampoFraco } from '../fisica/orbitas.js';
import { separacaoFinalModelo, tempoAteSeparacao } from '../fisica/ondas.js';

const rel = (a, b, tol, msg) => assert.ok(Math.abs(a / b - 1) <= tol, `${msg ?? ''}: ${a} ≠ ${b} (tol ${tol})`);

function rodar(sim, reg, segundosReais, dt = 1 / 60) {
  for (let s = 0; s < segundosReais; s += dt) { sim.passo(dt); reg?.amostrar(sim); }
}

test('registro: período da Terra = Kepler e energia conservada (Newton)', () => {
  const sim = new Simulacao({ regiao: 'ua15' }), reg = new Registrador();
  const sol = sim.inserir(sim.prepararCorpo('ana-amarela'), [0, 0, 0]);
  const terra = sim.inserir(sim.prepararCorpo('planeta-rochoso'), [K.UA, 0, 0], { velocidade: { modo: 'circular', referencia: sol } });
  sim.definirEscalaFixa(20 * K.dia);
  sim.rodar();
  rodar(sim, reg, 50);
  const d = reg.serie('distancia', { corpo: terra, referencia: sol });
  const a = (Math.min(...d.y) + Math.max(...d.y)) / 2;
  const kepler = 2 * Math.PI * Math.sqrt(a ** 3 / (K.G * (sim.mundo.obter(sol).m + sim.mundo.obter(terra).m)));
  rel(reg.periodo(terra, sol), kepler, 2e-4, 'período medido');
  const E = reg.serie('energia');
  assert.ok(Math.max(...E.y.map(Math.abs)) < 1e-6, 'variação relativa da energia');
  // relógio na superfície da Terra: potencial do Sol + o da própria Terra + velocidade orbital (campo fraco)
  const at = reg.serie('atraso', { corpo: terra }), c2 = K.c ** 2;
  const desvio = K.GM_sol / (K.UA * c2) + K.GM_terra / (K.R_terra * c2) + (K.GM_sol / K.UA) / (2 * c2);
  rel(at.y[at.n - 1], desvio * (at.t[at.n - 1] - at.t[0]), 2e-3, 'atraso do relógio da Terra');
});

test('registro: precessão de um corpo de teste perto de uma estrela de nêutrons (1PN) ≈ 6πGM/(c²a(1 − e²))', () => {
  const sim = new Simulacao({ regiao: 'km500', modelo: '1pn' }), reg = new Registrador({ amostrasPorSegundo: 200, capacidade: 20000 });
  const en = sim.inserir(sim.prepararCorpo('estrela-neutrons'), [0, 0, 0]);
  const M = sim.mundo.obter(en).m, a = 3e5, e = 0.3, rp = a * (1 - e);
  const vp = Math.sqrt(K.G * M * (1 + e) / rp); // vis-viva no periastro
  const p = sim.inserir(sim.prepararCorpo('cometa'), [rp, 0, 0], { velocidade: { modo: 'componentes', referencia: en, componentes: [0, vp, 0] } });
  sim.definirEscalaFixa(2 * Math.PI * Math.sqrt(a ** 3 / (K.G * M)) / 2); // uma volta a cada 2 s de tela
  sim.rodar();
  rodar(sim, reg, 14);
  const per = reg.periastros(p, en);
  assert.ok(per.lista.length >= 5, `periastros: ${per.lista.length}`);
  // a fórmula usa a órbita realmente percorrida (rp e ra medidos): a velocidade inicial de Newton dá, no modelo 1PN,
  // uma órbita um pouco diferente da nominal
  const d = reg.serie('distancia', { corpo: p, referencia: en }), rpM = Math.min(...d.y), raM = Math.max(...d.y);
  const aM = (rpM + raM) / 2, eM = (raM - rpM) / (raM + rpM);
  rel(per.precessao, precessaoCampoFraco(M, aM, eM), 0.01, 'precessão 1PN medida');
  rel(per.excentricidade, eM, 1e-9);
});

test('sonda em órbita exata (rp = 10M, ra = 30M): precessão medida = integral elíptica', () => {
  const sim = new Simulacao({ regiao: 'km500' });
  const bn = sim.inserir(sim.prepararCorpo('bn-schwarzschild', { chi: 0 }), [0, 0, 0]);
  const s = sim.lancarOrbita(bn, 10, 30, { voltas: 6 });
  assert.ok(s.periastros.length >= 4, `periastros: ${s.periastros.length}`);
  const fis = s.periastros.map((q) => q.fi);
  rel((fis[fis.length - 1] - fis[0]) / (fis.length - 1) - 2 * Math.PI, precessaoExataGeom(10, 30), 1e-6, 'precessão');
  for (let i = 1; i < s.periastros.length; i++) assert.ok(s.periastros[i].t > s.periastros[i - 1].t);
  assert.throws(() => sim.lancarOrbita(bn, 4, 5), /cairia/);
});

test('inspiral: os corpos seguem Peters–Mathews e a simulação para no fim do modelo', () => {
  const sim = new Simulacao({ regiao: 'km2000' });
  const A = sim.inserir(sim.prepararCorpo('bn-schwarzschild', { m: 36 * K.M_sol, chi: 0 }), [8e5, 0, 0]);
  const B = sim.inserir(sim.prepararCorpo('bn-schwarzschild', { m: 29 * K.M_sol, chi: 0 }), [-8e5, 0, 0]);
  const rot = new RoteiroInspiral({ id1: A, id2: B, a0: 1.2e6 });
  rot.iniciar(sim.mundo);
  sim.definirDinamica(rot);
  const m1 = 36 * K.M_sol, m2 = 29 * K.M_sol;
  rel(sim.escalaTempo, 1 / (rot.estado.fOrbita * 1.2), 1e-12, 'uma volta a cada 1,2 s de tela');
  let fim = null;
  sim.ouvir((tipo, dados) => { if (tipo === 'fimModelo') fim = dados; });
  sim.rodar();
  for (let i = 0; i < 60 * 600 && !fim; i++) {
    sim.passo(1 / 60);
    const a = sim.mundo.obter(A), b = sim.mundo.obter(B);
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(a.m * a.x[k] + b.m * b.x[k]) < 1e-6 * (a.m + b.m), 'centro de massa parado');
  }
  assert.ok(fim, 'chegou ao fim do modelo');
  assert.equal(sim.rodando, false);
  assert.match(fim.texto, /não é simulada/);
  const a = sim.mundo.obter(A), b = sim.mundo.obter(B);
  rel(Math.hypot(...a.x.map((q, k) => q - b.x[k])), separacaoFinalModelo(m1, m2), 1e-9, 'separação final 6GM/c²');
  rel(sim.tempo, tempoAteSeparacao(m1, m2, 1.2e6, separacaoFinalModelo(m1, m2)), 1e-9, 'tempo físico do inspiral');
  const f = rot.serie('f');
  for (let i = 1; i < f.n; i++) assert.ok(f.y[i] >= f.y[i - 1], 'a frequência só cresce (chirp)');
  const h = rot.serie('h');
  assert.ok(h.n > 100 && Math.max(...h.y) > 1e-22 && Math.max(...h.y) < 1e-19, `h máximo ${Math.max(...h.y)}`);
  // reiniciar volta ao começo do roteiro
  sim.reiniciar();
  rel(Math.hypot(...sim.mundo.obter(A).x.map((q, k) => q - sim.mundo.obter(B).x[k])), 1.2e6, 1e-12, 'separação inicial de volta');
  // tirar um dos corpos encerra o roteiro
  sim.remover(B); sim.rodar(); sim.passo(1 / 60);
  assert.equal(sim.dinamica, null);
});

test('limpar esvazia o universo e desliga roteiros e escala fixa', () => {
  const sim = new Simulacao({ regiao: 'km500' });
  sim.inserir(sim.prepararCorpo('bn-schwarzschild'), [0, 0, 0]);
  sim.definirEscalaFixa(10); sim.definirDinamica({ avancar: () => ({ eventos: [] }) });
  sim.limpar();
  assert.equal(sim.mundo.quantidade, 0);
  assert.equal(sim.dinamica, null);
  assert.equal(sim.escalaFixa, null);
  assert.throws(() => sim.definirEscalaFixa(-1));
});
