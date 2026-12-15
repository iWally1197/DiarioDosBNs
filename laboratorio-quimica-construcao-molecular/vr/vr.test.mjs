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

/* ---------- BNS VR Controller ---------- */
import { lerFisico, Mapeador, MAPA_PADRAO, Entrada, ACOES, DIRECOES } from './entrada.js';
const gp = (botoes = [], eixos = [0, 0, 0, 0], id = 'VR BOX (Vendor: 05ac)') => ({ id, connected: true, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: botoes.includes(i), value: botoes.includes(i) ? 1 : 0 })), axes: eixos });

test('entradas físicas: botões, eixos com zona morta, teclas e extras', () => {
  const f = lerFisico([gp([0, 3], [0, -0.8, 0, 0]), null], new Set(['KeyW']), new Set(['toque']));
  assert.equal(f.get('gp:b0'), 1);
  assert.equal(f.get('gp:b3'), 1);
  assert.ok(Math.abs(f.get('gp:e1-') - 0.8) < 1e-9);
  assert.equal(f.has('gp:e1+'), false);
  assert.equal(f.get('tk:KeyW'), 1);
  assert.equal(f.get('toque'), 1);
  assert.equal(lerFisico([gp([], [0.1, -0.2])], new Set(), new Set()).size, 0, 'zona morta 0,25');
});

test('mapa padrão: A, C, D e o joystick', () => {
  const m = new Mapeador(MAPA_PADRAO);
  const f = lerFisico([gp([0, 2], [0.9, -0.6])], new Set(), new Set());
  assert.equal(m.valor('A', f), 1);
  assert.equal(m.valor('C', f), 1);
  assert.equal(m.valor('B', f), 0);
  assert.ok(Math.abs(m.valor('frente', f) - 0.6) < 1e-9);
  assert.ok(Math.abs(m.valor('direita', f) - 0.9) < 1e-9);
  assert.deepEqual(ACOES, ['A', 'B', 'C', 'D', 'L1', 'R1', '@']);
  assert.deepEqual(DIRECOES, ['frente', 'tras', 'esquerda', 'direita']);
  for (const a of [...ACOES, ...DIRECOES]) assert.ok(MAPA_PADRAO[a].length, a);
});

test('BNS VR Controller: borda de pressionar/soltar, remapeamento salvo e captura', async () => {
  const mem = new Map();
  const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  let pads = [gp()];
  const e = new Entrada({ store, gamepads: () => pads });
  let s = e.atualizar();
  assert.equal(s.desceu.size, 0);
  pads = [gp([0])]; s = e.atualizar();
  assert.ok(s.desceu.has('A') && s.segurando.has('A'));
  s = e.atualizar();
  assert.ok(!s.desceu.has('A') && s.segurando.has('A'), 'desceu só uma vez');
  pads = [gp()]; s = e.atualizar();
  assert.ok(s.subiu.has('A') && !s.segurando.has('A'));
  // joystick: frente e direita viram o vetor de movimento
  pads = [gp([], [0.5, -1])]; s = e.atualizar();
  assert.ok(Math.abs(s.mover[0] - 0.5) < 1e-9 && Math.abs(s.mover[1] - 1) < 1e-9);
  // remapear A para o botão 7 deste controle, salvar e recarregar
  e.aplicar('A', ['gp:b7']); e.salvar();
  const e2 = new Entrada({ store, gamepads: () => [gp([7])] });
  assert.deepEqual(e2.mapa.A.filter((x) => x.startsWith('gp:')), ['gp:b7']);
  assert.ok(e2.atualizar().desceu.has('A'));
  // captura: ignora o que já estava pressionado e devolve o próximo
  pads = [gp([1])];
  const e3 = new Entrada({ store: { getItem: () => null, setItem() {} }, gamepads: () => pads });
  const p = e3.capturar();
  e3.atualizar();
  pads = [gp([1, 9])]; e3.atualizar();
  assert.equal(await p, 'gp:b9');
  e3.restaurar();
  assert.deepEqual(e3.mapa.A, MAPA_PADRAO.A);
});

/* ---------- deslocamento ---------- */
import { Locomocao, limitar, LIMITES, PONTOS } from './locomocao.js';
import { MESA } from './cena.js';

test('limites: não sai da sala e não entra na mesa', () => {
  const p = limitar([10, 0, -10]);
  assert.equal(p[0], LIMITES.xMax); assert.equal(p[2], LIMITES.zMin);
  // dentro da mesa (com folga): empurra para o lado mais próximo
  const q = limitar([0, 0, MESA.z + MESA.profundidade / 2 + 0.1]);
  assert.ok(Math.abs(q[2] - (MESA.z + MESA.profundidade / 2 + 0.25)) < 1e-9, `${q}`);
  const r = limitar([MESA.largura / 2 + 0.1, 0, MESA.z]);
  assert.ok(Math.abs(r[0] - (MESA.largura / 2 + 0.25)) < 1e-9, `${r}`);
  assert.deepEqual(limitar([0, 0, 0]), [0, 0, 0]);
});

test('joystick: anda na direção do olhar no plano, acelera suave e para na mesa', () => {
  const corpo = { pos: [0, 0, 0], rumo: 0 };
  const L = new Locomocao(corpo, { velocidade: 1 });
  const cab = { fwd: [0, -0.6, -0.8] }; // olhando para a mesa, inclinado para baixo
  L.passo(0.05, [0, 1], cab);
  const v1 = Math.hypot(...L.vel);
  assert.ok(v1 > 0 && v1 < 0.5, `começa devagar (${v1})`);
  for (let i = 0; i < 100; i++) L.passo(0.05, [0, 1], cab);
  assert.ok(Math.abs(corpo.pos[0]) < 1e-9 && corpo.pos[1] === 0);
  assert.ok(Math.abs(corpo.pos[2] - (MESA.z + MESA.profundidade / 2 + 0.25)) < 1e-6, `parou na borda da mesa: ${corpo.pos}`);
  // passo lateral para a direita (eixo x positivo quando olha para −z)
  const c2 = { pos: [0, 0, 1], rumo: 0 }, L2 = new Locomocao(c2, { velocidade: 2 });
  for (let i = 0; i < 20; i++) L2.passo(0.05, [1, 0], { fwd: [0, 0, -1] });
  assert.ok(c2.pos[0] > 0.8 && Math.abs(c2.pos[2] - 1) < 1e-9);
  // parado não anda
  const c3 = { pos: [0, 0, 1], rumo: 0 }, L3 = new Locomocao(c3, { modo: 'parado' });
  L3.passo(0.5, [0, 1], { fwd: [0, 0, -1] });
  assert.deepEqual(c3.pos, [0, 0, 1]);
});

test('@ alterna contínuo → teleporte → parado; teleporte pelo olhar', () => {
  const corpo = { pos: [0, 0, 0], rumo: 0 };
  const L = new Locomocao(corpo);
  assert.equal(L.modo, 'continuo');
  assert.equal(L.alternarModo(), 'teleporte');
  assert.equal(L.alternarModo(), 'parado');
  assert.equal(L.alternarModo(), 'continuo');
  // olhar para o piso à esquerda
  const a = L.alvoTeleporte({ origin: [0, 1.6, 0], dir: [-Math.SQRT1_2, -Math.SQRT1_2, 0] });
  assert.ok(a && Math.abs(a.p[0] + 1.6) < 1e-9 && a.p[1] === 0);
  // perto de um ponto fixo, encaixa nele e vira para a mesa
  const pf = PONTOS.find((x) => x.id === 'esquerda');
  const b = L.alvoTeleporte({ origin: [0, 1.6, 0], dir: [pf.p[0] + 0.2, -1.6, pf.p[2]].map((x, _, v) => x / Math.hypot(...v)) });
  assert.equal(b.ponto?.id, 'esquerda');
  // o piso embaixo da mesa não vale
  assert.equal(L.alvoTeleporte({ origin: [0, 1.6, 0], dir: [0, -1.6, MESA.z].map((x, _, v) => x / Math.hypot(...v)) }), null);
  L.teleportar(b.p, b.ponto.rumo, 0);
  assert.deepEqual(corpo.pos, pf.p);
  assert.ok(Math.abs(corpo.rumo - pf.rumo) < 1e-9);
});

test('painel voltado para quem olha: direita horizontal e cima perpendicular', async () => {
  const { eixosVoltadosPara } = await import('./painel.js');
  const e = eixosVoltadosPara([0, 0, 1]);
  perto(e.direita, [1, 0, 0], 1e-12); perto(e.cima, [0, 1, 0], 1e-12);
  const n = [Math.SQRT1_2, 0, Math.SQRT1_2], e2 = eixosVoltadosPara(n);
  assert.ok(Math.abs(e2.direita[0] * n[0] + e2.direita[2] * n[2]) < 1e-12 && e2.direita[1] === 0);
  perto(e2.cima, [0, 1, 0], 1e-12);
});

test('toque rápido (apertou e soltou antes do quadro) não se perde', () => {
  const e = new Entrada({ store: { getItem: () => null, setItem() {} }, gamepads: () => [] });
  e.teclas.add('Enter'); e.recentes.add('tk:Enter'); e.teclas.delete('Enter');
  let s = e.atualizar();
  assert.ok(s.desceu.has('A'), 'o A desceu');
  s = e.atualizar();
  assert.ok(s.subiu.has('A') && !s.segurando.has('A'), 'e subiu no quadro seguinte');
});

/* ---------- tabela periódica sobre a mesa ---------- */
import { LayoutTabela } from './tabela.js';
import { pontoNoPainel } from './painel.js';

test('tabela na mesa: os 118 elementos em casas próprias, na disposição tradicional', () => {
  const L = new LayoutTabela();
  const vistos = new Set();
  for (let z = 1; z <= 118; z++) {
    const r = L.retangulo(z);
    const k = `${r.x.toFixed(3)},${r.y.toFixed(3)}`;
    assert.ok(!vistos.has(k), `casa repetida para Z=${z}`);
    vistos.add(k);
  }
  const H = L.retangulo(1), He = L.retangulo(2), O = L.retangulo(8), La = L.retangulo(57), Ac = L.retangulo(89), Og = L.retangulo(118);
  assert.ok(Math.abs(H.y - He.y) < 1e-9 && He.x > H.x, 'H e He na primeira linha, He na coluna 18');
  assert.ok(Math.abs(Og.x - He.x) < 1e-9, 'Og abaixo do He (grupo 18)');
  assert.ok(La.y > Og.y && Ac.y > La.y, 'lantanídeos e actinídeos em linhas separadas, embaixo');
  // acertar: centro da casa e a fresta entre casas (área ampliada) dão o elemento; um vazio grande, nada
  assert.equal(L.elementoEm(O.x + O.w / 2, O.y + O.h / 2), 8);
  assert.equal(L.elementoEm(O.x + O.w + (L.passo - O.w) * 0.4, O.y + O.h / 2), 8, 'fresta conta para a casa mais próxima');
  assert.equal(L.elementoEm(H.x + 5 * L.passo, H.y + H.h / 2), null, 'vazio entre H e He');
  assert.equal(L.elementoEm(-1, -1), null);
});

test('acerto num painel: raio → coordenadas do painel', () => {
  const p = { c: [0, 1, -1], direita: [1, 0, 0], cima: [0, 1, 0], metros: [0.4, 0.2] };
  const a = pontoNoPainel({ origin: [0.1, 1.05, 0], dir: [0, 0, -1] }, p);
  assert.ok(Math.abs(a.u - 0.75) < 1e-9 && Math.abs(a.v - 0.25) < 1e-9 && Math.abs(a.t - 1) < 1e-9, JSON.stringify(a));
  assert.equal(pontoNoPainel({ origin: [0.3, 1, 0], dir: [0, 0, -1] }, p), null, 'fora do painel');
  assert.equal(pontoNoPainel({ origin: [0, 1, 0], dir: [0, 0, 1] }, p), null, 'atrás de quem olha');
});
