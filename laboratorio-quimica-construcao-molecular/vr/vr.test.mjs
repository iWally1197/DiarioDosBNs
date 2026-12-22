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
import { Locomocao, limitar, LIMITE } from './locomocao.js';

test('limites: o aluno fica sobre a grade da bancada (círculo)', () => {
  const L = { centro: [0, 0, -3], raio: 5 };
  const p = limitar([10, 0, -3], L);
  assert.ok(Math.abs(p[0] - 5) < 1e-9 && Math.abs(p[2] + 3) < 1e-9);
  assert.deepEqual(limitar([1, 0, -2], L), [1, 0, -2]);
  assert.ok(LIMITE.raio > 0);
});

test('joystick: anda na direção do olhar no plano, acelera suave, freia rápido e para na borda', () => {
  const corpo = { pos: [0, 0, 0], rumo: 0 };
  const lim = { centro: [0, 0, -3], raio: 4 };
  const L = new Locomocao(corpo, { velocidade: 1, limite: lim });
  const cab = { fwd: [0, -0.6, -0.8] }; // olhando para a frente e para baixo
  L.passo(0.05, [0, 1], cab);
  const v1 = Math.hypot(...L.vel);
  assert.ok(v1 > 0 && v1 < 0.5, `começa devagar (${v1})`);
  for (let i = 0; i < 300; i++) L.passo(0.05, [0, 1], cab);
  assert.ok(Math.abs(corpo.pos[0]) < 1e-9 && corpo.pos[1] === 0);
  assert.ok(Math.abs(corpo.pos[2] - (-7)) < 1e-6, `parou na borda da grade: ${corpo.pos}`);
  // solta o joystick: para em menos de meio segundo
  const c2 = { pos: [0, 0, 0], rumo: 0 }, L2 = new Locomocao(c2, { velocidade: 1, limite: lim });
  for (let i = 0; i < 20; i++) L2.passo(0.05, [1, 0], { fwd: [0, 0, -1] });
  assert.ok(c2.pos[0] > 0.6 && Math.abs(c2.pos[2]) < 1e-9, 'passo lateral para a direita');
  let n = 0; while (L2.passo(0.05, [0, 0], { fwd: [0, 0, -1] }) > 0 && n < 50) n++;
  assert.ok(n <= 10, `freou em ${n} quadros`);
  // parado não anda
  const c3 = { pos: [0, 0, 1], rumo: 0 }, L3 = new Locomocao(c3, { modo: 'parado' });
  L3.passo(0.5, [0, 1], { fwd: [0, 0, -1] });
  assert.deepEqual(c3.pos, [0, 0, 1]);
});

test('@ alterna contínuo → teleporte → parado; teleporte pelo olhar na grade', () => {
  const corpo = { pos: [0, 0, 0], rumo: 0 };
  const L = new Locomocao(corpo, { limite: { centro: [0, 0, -3], raio: 6 } });
  assert.equal(L.modo, 'continuo');
  assert.equal(L.alternarModo(), 'teleporte');
  assert.equal(L.alternarModo(), 'parado');
  assert.equal(L.alvoTeleporte({ origin: [0, 1.6, 0], dir: [0, -Math.SQRT1_2, -Math.SQRT1_2] }), null, 'parado não teleporta');
  assert.equal(L.alternarModo(), 'continuo');
  const a = L.alvoTeleporte({ origin: [0, 1.6, 0], dir: [-Math.SQRT1_2, -Math.SQRT1_2, 0] });
  assert.ok(a && Math.abs(a.p[0] + 1.6) < 1e-9 && a.p[1] === 0);
  assert.equal(L.alvoTeleporte({ origin: [0, 1.6, 0], dir: [0, 0.1, -1] }), null, 'olhando para cima: nada');
  assert.equal(L.alvoTeleporte({ origin: [0, 1.6, 0], dir: [0, -0.1, -1].map((x, _, v) => x / Math.hypot(...v)) }), null, 'fora da grade');
  L.teleportar(a.p);
  assert.deepEqual(corpo.pos, a.p);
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
import { pontoNoPainel, noCampo } from './painel.js';
import { perspectiva, mul4 } from './matematica.js';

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

/* ---------- Etapa 4: conforto, qualidade, calibração no óculos e tutorial ---------- */
import { QualidadeVR, NIVEIS_VR, passoAjuste, trocarAjuste, linhasConfig, LIMITES } from './conforto.js';
import { CalibracaoVR } from './calibracao.js';
import { TutorialVR, PASSOS_TUTORIAL } from './tutorial.js';

const labQualidade = (escolha = 'auto', nivel = 'medio') => ({ escolha, nivel, escolhas: [], escolher(v) { this.escolha = v; this.escolhas.push(v); if (v !== 'auto') this.nivel = v; } });

test('qualidade do VR: baixa com quadros lentos e sobe só com folga', () => {
  const q = new QualidadeVR(labQualidade('auto', 'alto'), { store: null });
  assert.equal(q.nivel, 'alto');
  let t = 0;
  for (let i = 0; i < 200; i++) { t += 33; q.desenhou(t); } // ~30 quadros por segundo
  assert.equal(q.nivel, 'medio', 'quadros de 33 ms baixam um nível');
  for (let i = 0; i < 300; i++) { t += 33; q.desenhou(t); }
  assert.equal(q.nivel, 'baixo');
  assert.equal(q.params.amostras, 0, 'no Econômico o MSAA da lente sai primeiro');
  assert.ok(q.params.dpr >= 1.6 && q.params.escalaXR >= 1, 'mas a resolução continua perto da real (nada de imagem 1× ampliada)');
  for (let i = 0; i < 300; i++) { t += 40; q.desenhou(t); } // ainda lento no Econômico: último recurso
  assert.ok(q.alivio && q.nivel === 'baixo' && q.params.dpr * q.params.escalaOlho >= 1.5, 'alívio gradual: só a imagem dos olhos encolhe, nunca até 1×');
  // o defeito antigo: numa tela de 60 Hz (16,7 ms por quadro) a qualidade nunca subia, por mais folga que houvesse
  for (let i = 0; i < 6000; i++) { t += 16.7; q.desenhou(t); }
  assert.equal(q.alivio, false, 'mantendo 60 quadros, o alívio sai primeiro');
  assert.notEqual(q.nivel, 'baixo', 'mantendo 60 quadros, volta a subir');
  assert.equal(q.esperar(t), false, 'no VR o quadro nunca é pulado');
});

test('qualidade do VR: escolha fixa do aluno não muda sozinha e fica no laboratório', () => {
  const lab = labQualidade('auto', 'medio');
  const q = new QualidadeVR(lab);
  const mudou = [];
  q.aoMudar = (n) => mudou.push(n);
  q.escolher('alto');
  assert.equal(q.nivel, 'alto'); assert.deepEqual(lab.escolhas, ['alto']); assert.deepEqual(mudou, ['alto']);
  let t = 0;
  for (let i = 0; i < 300; i++) { t += 50; q.desenhou(t); }
  assert.equal(q.nivel, 'alto', 'escolha fixa: sem adaptação');
  assert.match(q.descricao, /Qualidade/);
  for (const n of ['alto', 'medio', 'baixo']) assert.ok(NIVEIS_VR[n].escalaXR >= 1 && NIVEIS_VR[n].dpr >= 2, `${n}: resolução preservada`);
  assert.ok(NIVEIS_VR.baixo.amostras < NIVEIS_VR.medio.amostras && NIVEIS_VR.medio.amostras < NIVEIS_VR.alto.amostras, 'os níveis mudam efeitos');
  assert.match(new QualidadeVR(labQualidade('baixo', 'baixo')).descricao, /Econômico/);
});

test('qualidade do VR: subir é tentativa — se piorar, volta e espera o dobro; troca de aba não conta', () => {
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const q = new QualidadeVR(labQualidade('auto', 'baixo'), { store });
  let t = 0; const trocas = [];
  q.aoMudar = (n) => trocas.push([n, Math.round(t / 1000)]);
  // aparelho que sustenta o Econômico, mas não o Equilibrado
  for (let i = 0; i < 9000; i++) { t += q.nivel === 'baixo' ? 16.7 : 30; q.desenhou(t); }
  const subidas = trocas.filter(([n]) => n === 'medio').map(([, s]) => s);
  assert.ok(subidas.length >= 2 && subidas.length <= 5, `tentativas espaçadas: ${JSON.stringify(trocas)}`);
  assert.ok(subidas[2] === undefined || subidas[2] - subidas[1] > subidas[1] - subidas[0], 'cada tentativa espera mais');
  assert.equal(mem.get('diario-bns-vr-nivel'), 'baixo', 'guarda o nível que o aparelho sustentou');
  assert.equal(new QualidadeVR(labQualidade('auto', 'alto'), { store }).nivel, 'baixo', 'e começa por ele na próxima vez');
  // com o tempo da placa de vídeo conhecido e sem folga, nem tenta
  const g = new QualidadeVR(labQualidade('auto', 'baixo'), { store: null });
  for (let i = 0, u = 0; i < 3000; i++) { u += 16.7; g.gpu(12); g.desenhou(u); }
  assert.equal(g.nivel, 'baixo');
  // voltar de outra aba (um intervalo enorme) não derruba a qualidade
  const h = new QualidadeVR(labQualidade('auto', 'medio'), { store: null }); let u = 0;
  for (let i = 0; i < 400; i++) { u += i % 80 === 79 ? 5000 : 16.7; h.desenhou(u); }
  assert.notEqual(h.nivel, 'baixo');
});

test('visão limpa: o A fecha o que estiver aberto antes de abrir o menu', () => {
  let paineis = true; const m = { aberto: null, abrir(v) { this.aberto = v; }, fechar() { this.aberto = null; } };
  const plat = { limpo: true, menuD: m, fecharPaineis: () => { const x = paineis; paineis = false; return x; } };
  assert.equal(alternarMenuA(plat), 'fechou'); assert.equal(m.aberto, null);
  assert.equal(alternarMenuA(plat), 'abriu'); assert.equal(m.aberto, 'menu');
  assert.equal(alternarMenuA(plat), 'fechou'); assert.equal(m.aberto, null);
});

test('painel fora do campo de visão não é desenhado', () => {
  const vp = mul4(perspectiva(Math.PI / 2, 1, 0.03, 60), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  assert.ok(noCampo(vp, [0, 0, -2], [0.5, 0, 0], [0, 0.5, 0]), 'na frente');
  assert.ok(noCampo(vp, [2.2, 0, -2], [0.5, 0, 0], [0, 0.5, 0]), 'na borda: continua');
  assert.ok(!noCampo(vp, [6, 0, -2], [0.5, 0, 0], [0, 0.5, 0]), 'bem ao lado');
  assert.ok(!noCampo(vp, [0, 0, 2], [0.5, 0, 0], [0, 0.5, 0]), 'atrás');
  assert.ok(noCampo(vp, [0, 0, -0.1], [3, 0, 0], [0, 3, 0]), 'maior que a visão');
});

test('configurações: passos dentro dos limites e trocas', () => {
  const a = { tamanho: 0.4, velocidade: 1, luz: 1, k1: 0.22, k2: 0.1, ipd: 0.064, andar: 'continuo', vinheta: true, reduzir: false, sentado: false, lente: true };
  assert.equal(passoAjuste(a, 'tamanho', 1), 0.45);
  for (let i = 0; i < 30; i++) passoAjuste(a, 'tamanho', 1);
  assert.equal(a.tamanho, LIMITES.tamanho[1]);
  for (let i = 0; i < 30; i++) passoAjuste(a, 'velocidade', -1);
  assert.equal(a.velocidade, LIMITES.velocidade[0]);
  passoAjuste(a, 'k1', 1);
  assert.ok(Math.abs(a.k2 - a.k1 * 0.45) < 1e-3, 'k2 acompanha k1');
  assert.equal(passoAjuste(a, 'ipd', 1), 0.066);
  assert.equal(trocarAjuste(a, 'andar'), 'teleporte');
  assert.equal(trocarAjuste(a, 'andar'), 'parado');
  assert.equal(trocarAjuste(a, 'andar'), 'continuo');
  assert.equal(trocarAjuste(a, 'reduzir'), true);
  const lab = labQualidade('auto', 'medio'), q = new QualidadeVR(lab);
  trocarAjuste(a, 'qualidade', { qualidade: q });
  assert.equal(lab.escolha, 'alto', 'Automática → Alto');
  const est = linhasConfig(a, { modo: 'estereo', qualidade: q }).map((l) => l.k);
  const xr = linhasConfig(a, { modo: 'webxr', qualidade: q }).map((l) => l.k);
  assert.ok(est.includes('ipd') && est.includes('lente'), 'no estéreo do site, as lentes aparecem');
  assert.ok(!xr.includes('ipd'), 'no WebXR, o navegador cuida das lentes');
  for (const k of ['tamanho', 'andar', 'velocidade', 'vinheta', 'reduzir', 'sentado', 'luz', 'qualidade']) assert.ok(xr.includes(k), k);
});

/* entrada falsa: o teste decide o que está pressionado */
function entradaFalsa() {
  const mem = new Map();
  const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  const botoes = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  const gp = { id: 'Controle VR Box', connected: true, buttons: botoes, axes: [0, 0, 0, 0] };
  const e = new Entrada({ store, gamepads: () => [gp] });
  return { e, gp, mem, apertar: (i, v = true) => { botoes[i].pressed = v; } };
}

test('calibração no óculos: reconhece, avança sozinha, pula sem resposta e salva', async () => {
  let agora = 0;
  const { e, apertar, mem } = entradaFalsa();
  const k = new CalibracaoVR(e, { espera: 5000, avanco: 500, agora: () => agora });
  const quadro = async (ms) => { agora += ms; e.atualizar(); await Promise.resolve(); await Promise.resolve(); k.passo(); };
  await quadro(16); // base da captura
  assert.equal(k.acao, 'A');
  apertar(7); await quadro(16);
  assert.equal(k.reconhecido, 'gp:b7');
  apertar(7, false); await quadro(600);
  assert.equal(k.acao, 'B', 'avança depois de mostrar o reconhecido');
  await quadro(16); await quadro(5100); // B sem resposta: pula
  assert.equal(k.acao, 'C');
  assert.equal(k.escolhas.B, null);
  while (!k.fim) await quadro(5100);
  assert.deepEqual(e.mapa.A.slice(0, 1), ['gp:b7'], 'A passou a ser o botão 7');
  assert.ok(!e.mapa.A.includes('gp:b0'), 'o botão antigo do controle sai do A');
  assert.ok(e.mapa.B.includes('gp:b1'), 'B ficou como estava');
  assert.ok(JSON.parse(mem.get('diario-bns-vr-controle'))['Controle VR Box'], 'salvo para este controle');
  assert.equal(k.resumo().length, ACOES.length + DIRECOES.length);
});

test('tutorial: cada passo avança quando o aluno faz o que ele pede', () => {
  let agora = 0, atomos = 0, ligacoes = 0, alvo = null, pos = [0, 0, 0], cat = null, ex = false, menuD = false, arr = false;
  const c = { atomos: () => atomos, ligacoes: () => ligacoes, arrastou: () => arr, pos: () => pos, alvo: () => alvo, menuEx: () => ex, categoria: () => cat, menuD: () => menuD };
  const t = new TutorialVR(null, { agora: () => agora });
  t.iniciar(c);
  const quadro = (desceu = []) => { agora += 100; t.atualizar(new Set(desceu), c); };
  const concluir = () => { quadro(); agora += 2000; quadro(); };
  assert.equal(t.passo.titulo, 'A mira');
  quadro(); assert.equal(t.emFeito, false);
  alvo = { tipo: 'painel' }; concluir(); assert.equal(t.passo.titulo, 'Painel Elementos');
  quadro(['A']); assert.equal(t.emFeito, false, 'A não é o C');
  quadro(['C']); agora += 2000; quadro(); assert.equal(t.passo.titulo, 'Escolha um elemento');
  atomos = 1; concluir(); assert.equal(t.passo.titulo, 'Faça uma ligação');
  atomos = 2; quadro(); assert.equal(t.emFeito, false, 'outro átomo sem ligação não conclui');
  ligacoes = 1; concluir(); assert.equal(t.passo.titulo, 'Mova e gire');
  arr = true; concluir(); assert.equal(t.passo.titulo, 'Exemplos prontos');
  t.pular(c); assert.equal(t.passo.titulo, 'Painel Molécula', 'Pular passo');
  cat = 'molecula'; concluir(); assert.equal(t.passo.titulo, 'Andar');
  pos = [0.9, 0, 0]; concluir(); assert.equal(t.passo.titulo, 'Menu D');
  quadro(['D']); agora += 2000; quadro();
  assert.equal(t.ativo, false); assert.equal(t.concluido, true);
  assert.equal(PASSOS_TUTORIAL.length, 9);
});

/* ---------- controle VR Box (18/12/2026): botão 360° anda, eixos parados, A pega o átomo ---------- */
import { EixosParados } from './entrada.js';
import { pontoNaMira, afastar, LIMITE_AREA } from './interacao.js';
import { TesteBotaoA, PECAS } from './teste-controle.js';
import { DISTANCIAS } from './conforto.js';

test('botão 360°: o joystick anda também no modo teleporte; só o modo parado fica no lugar', () => {
  const cab = { fwd: [0, 0, -1] };
  for (const modo of ['continuo', 'teleporte']) {
    const c = { pos: [0, 0, 0], rumo: 0 }, L = new Locomocao(c, { velocidade: 1, modo, limite: { centro: [0, 0, 0], raio: 50 } });
    for (let i = 0; i < 60; i++) L.passo(1 / 60, [0, 1], cab);
    assert.ok(c.pos[2] < -0.5, `${modo}: andou para a frente (${c.pos[2]})`);
  }
  const c = { pos: [0, 0, 0], rumo: 0 }, L = new Locomocao(c, { modo: 'parado' });
  for (let i = 0; i < 60; i++) L.passo(1 / 60, [0, 1], cab);
  assert.deepEqual(c.pos, [0, 0, 0]);
});

test('eixo parado longe do zero (gatilho em −1) não segura uma direção; volta a valer depois de passar pelo centro', () => {
  const ep = new EixosParados();
  const g = (axes) => ({ id: 'VR BOX', index: 0, connected: true, buttons: [], axes });
  assert.deepEqual(ep.filtrar([g([0, 0, -1, -1])])[0].axes, [0, 0, 0, 0], 'eixos 2 e 3 parados em −1 são ignorados');
  assert.deepEqual(ep.filtrar([g([0.8, -0.9, -1, -1])])[0].axes, [0.8, -0.9, 0, 0], 'o joystick de verdade (0 e 1) passa');
  assert.deepEqual(ep.ignorados({ id: 'VR BOX', index: 0 }), [2, 3]);
  ep.filtrar([g([0, 0, 0.05, -1])]); // o eixo 2 passou pelo centro: era um joystick
  assert.deepEqual(ep.filtrar([g([0, 0, -0.95, -1])])[0].axes, [0, 0, -0.95, 0]);
  // na Entrada: com o eixo 2 parado em −1, empurrar o joystick para a direita anda para a direita
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  let axes = [0, 0, -1, -1];
  const e = new Entrada({ store, gamepads: () => [g(axes)] });
  assert.deepEqual(e.atualizar().mover, [0, 0], 'parado: não anda sozinho');
  axes = [1, 0, -1, -1];
  assert.deepEqual(e.atualizar().mover, [1, 0], 'joystick para a direita anda para a direita');
});

test('A pega o átomo: o ponto fica na direção da mira, na distância em que foi pego', () => {
  const raio = { origin: [0, 4, 10], dir: [0, 0, -1] };
  perto(pontoNaMira(raio, 5), [0, 4, 5]);
  perto(pontoNaMira({ origin: [0, 4, 10], dir: [Math.SQRT1_2, 0, -Math.SQRT1_2] }, 2), [Math.SQRT2, 4, 10 - Math.SQRT2], 1e-9, 'girou a cabeça 45°: o átomo vai junto');
  perto(pontoNaMira(raio, 5, [0.1, 0, 0]), [0.1, 4, 5], 1e-9, 'sem salto ao pegar: mantém o desvio do ponto branco');
});

test('átomo segurado não atravessa outro átomo nem sai da área de construção', () => {
  const p = afastar([0.1, 1, 0], 0.4, [{ p: [0, 1, 0], r: 0.4 }]);
  assert.ok(Math.hypot(p[0], p[1] - 1, p[2]) >= 0.8 * 1.05 - 1e-9, 'empurrado para fora do outro átomo');
  const q = afastar([40, 1, 0], 0.4, []);
  assert.ok(Math.abs(Math.hypot(q[0], q[2]) - LIMITE_AREA) < 1e-9 && q[1] === 1, 'preso na borda da área (24 Å)');
  perto(afastar([3, 1, 2], 0.4, [{ p: [0, 1, 0], r: 0.4 }]), [3, 1, 2], 1e-12, 'longe de tudo: não mexe');
});

test('teste do botão A: pressionado → segurando → soltou, cada pressionamento uma vez', () => {
  const T = new TesteBotaoA(), S = (d, s, u) => ({ desceu: new Set(d), segurando: new Set(s), subiu: new Set(u) });
  T.passo(S(['A'], ['A'], []), 0); assert.equal(T.estado, 'pressionado');
  T.passo(S([], ['A'], []), 16); T.passo(S([], ['A'], []), 600); assert.equal(T.estado, 'segurando'); assert.equal(T.duracao, 600);
  T.passo(S([], [], ['A']), 800); assert.equal(T.estado, 'soltou');
  assert.equal(T.pressoes, 1); assert.equal(T.solturas, 1); assert.equal(T.ultimo, 800); assert.ok(T.ok);
  T.passo(S([], [], []), 2000); assert.equal(T.estado, 'solto');
  assert.deepEqual(PECAS.find((p) => p.id === 'j360').acoes, ['frente', 'tras', 'esquerda', 'direita']);
  assert.equal(PECAS.find((p) => p.id === 'onoff').acoes.length, 0, 'ON/OFF não recebe função');
});

test('configurações no óculos: dicas dos botões e distância do átomo segurado', () => {
  const a = { tamanho: 0.4, andar: 'continuo', velocidade: 1, luz: 1, dicas: true, distSegurar: 0 };
  const l = linhasConfig(a, {});
  assert.equal(l.find((x) => x.k === 'dicas').valor, 'Sim');
  assert.equal(l.find((x) => x.k === 'distSegurar').valor, 'Onde ele estava');
  trocarAjuste(a, 'dicas'); assert.equal(a.dicas, false);
  trocarAjuste(a, 'distSegurar'); assert.equal(a.distSegurar, DISTANCIAS[1]);
  assert.equal(linhasConfig(a, {}).find((x) => x.k === 'distSegurar').valor, '0,75 m');
});

/* ---------- trava do "voltar" (B do controle no Android) ---------- */
import { travarVoltar, EVENTO } from './trava-voltar.js';
test('trava do voltar: o voltar fica no site, vira B e a entrada extra sai ao terminar', async () => {
  const w = new EventTarget();
  w.CustomEvent = CustomEvent;
  const pilha = [{ inicial: true }];
  w.history = {
    get state() { return pilha.at(-1); },
    pushState(s) { pilha.push(s); },
    back() { pilha.pop(); queueMicrotask(() => w.dispatchEvent(new Event('popstate'))); }
  };
  let avisos = 0;
  w.addEventListener(EVENTO, () => avisos++);
  const soltar = travarVoltar({ janela: w });
  assert.equal(pilha.length, 2);
  w.history.back(); await new Promise((r) => setTimeout(r, 0));
  assert.equal(pilha.length, 2, 'o voltar foi recolocado: continua no site');
  assert.equal(avisos, 1, 'o laboratório recebeu o voltar (vale como B)');
  const k = new Event('keydown'); k.key = 'GoBack'; w.dispatchEvent(k);
  assert.equal(avisos, 2, 'tecla GoBack também');
  await soltar();
  assert.equal(pilha.length, 1, 'ao sair do VR a entrada extra some');
  w.history.back(); await new Promise((r) => setTimeout(r, 0));
  assert.equal(avisos, 2, 'depois de solta, o voltar volta a ser do navegador');
  // a Entrada trata o aviso como B
  const e = new Entrada({ store: null, gamepads: () => [] });
  assert.ok(e.mapa.B.includes('nav:voltar'));
  const mapaAntigo = new Entrada({ store: { getItem: () => JSON.stringify({ '*': { B: ['gp:b1'] } }), setItem() {} }, gamepads: () => [] });
  assert.ok(mapaAntigo.mapa.B.includes('nav:voltar'), 'mapas salvos antes também ganham o voltar no B');
});

test('Pegar com o A: padrão "apertar e apertar de novo"; Configurações troca para "segurar"', () => {
  const a = { tamanho: 0.4, andar: 'continuo', velocidade: 1, luz: 1 };
  assert.equal(linhasConfig(a, {}).find((x) => x.k === 'pegarA').valor, 'Apertar e apertar de novo');
  trocarAjuste(a, 'pegarA'); assert.equal(a.pegarA, 'segurar');
  assert.equal(linhasConfig(a, {}).find((x) => x.k === 'pegarA').valor, 'Segurar e soltar');
  trocarAjuste(a, 'pegarA'); assert.equal(a.pegarA, 'alternar');
});

/* ---------- esquema de dois botões (A = menus, Pular = clique) ---------- */
import { DoisBotoes, idsDosBotoes, alternarMenuA, estParaInteracao, PASSOS_DOIS, INTERVALO_CLIQUE, CliqueDuplo } from './dois-botoes.js';
import { layout, GRUPOS, FIXOS } from './comandos.js';
import { PASSOS_CURTOS, curtoAviso, eCurto } from './simples.js';
import { EXPERIMENTOS } from '../ui/experimentos.js';
import { lerAjustes } from './vr.js';
import { analisarSelecao } from './ligacoes.js';
import { Bancada } from '../quimica/bancada.js';
import { sym as porSimbolo } from '../quimica/dados.js';

test('dois botões: A e Pular vêm do mapa; o toque da tela e o select do WebXR são o Pular, nunca o A', () => {
  const mapa = new Entrada({ store: null, gamepads: () => [] }).mapa;
  const { A, L1 } = idsDosBotoes(mapa);
  assert.ok(A.includes('gp:b0') && !A.includes('toque') && !A.includes('xr:select'));
  assert.ok(L1.includes('gp:b4') && L1.includes('toque') && L1.includes('xr:select'));
  assert.deepEqual(PASSOS_DOIS, ['A', 'L1']);
});

test('dois botões: um aperto = um clique; segurar não repete; trepidação é ignorada', () => {
  const mapa = new Entrada({ store: null, gamepads: () => [] }).mapa, db = new DoisBotoes();
  const f = (...ids) => new Map(ids.map((i) => [i, 1]));
  let r = db.ler(f(), mapa, 0); assert.deepEqual([r.menu, r.clique], [false, false]);
  r = db.ler(f('gp:b0'), mapa, 1000); assert.equal(r.menu, true, 'A desceu');
  for (let t = 1016; t < 3000; t += 16) assert.equal(db.ler(f('gp:b0'), mapa, t).menu, false, 'segurando não repete');
  db.ler(f(), mapa, 3100);
  r = db.ler(f('gp:b4'), mapa, 3200); assert.deepEqual([r.menu, r.clique, r.segurando], [false, true, true], 'Pular é clique, não menu');
  db.ler(f(), mapa, 3216);
  r = db.ler(f('gp:b4'), mapa, 3216 + INTERVALO_CLIQUE / 2); assert.equal(r.clique, false, 'dois apertos coladas valem um');
  db.ler(f(), mapa, 3600);
  r = db.ler(f('toque'), mapa, 3700); assert.equal(r.clique, true, 'o toque do VR Box é o clique');
  db.ler(f(), mapa, 3900);
  r = db.ler(f('gp:b1', 'gp:b2', 'gp:b3', 'gp:b5', 'gp:b8', 'gp:e1-'), mapa, 4000);
  assert.deepEqual([r.menu, r.clique], [false, false], 'B, C, D, R1, @ e o joystick não fazem nada');
});

test('dois botões: A fecha do mais interno ao mais externo e nunca mexe na bancada', () => {
  const menuD = { aberto: null, abrir(v) { this.aberto = v; }, fechar() { this.aberto = null; } };
  const plat = { menuD, menu: null, oculto: true };
  assert.equal(alternarMenuA(plat), 'abriu'); assert.equal(menuD.aberto, 'menu'); assert.equal(plat.oculto, false);
  assert.equal(alternarMenuA(plat), 'fechou'); assert.equal(menuD.aberto, null);
  menuD.aberto = 'config';
  assert.equal(alternarMenuA(plat), 'voltou'); assert.equal(menuD.aberto, 'menu');
  assert.equal(alternarMenuA(plat), 'fechou');
  plat.menu = 'ex'; // Exemplos aberto
  assert.equal(alternarMenuA(plat), 'fechou'); assert.equal(plat.menu, null); assert.equal(menuD.aberto, null);
});

test('dois botões: o Pular vira o "A" da interação de átomos; o cancelamento vem do botão virtual', () => {
  const e = estParaInteracao({ clique: true, segurando: true });
  assert.ok(e.desceu.has('A') && !e.desceu.has('B') && e.segurando.has('A'));
  assert.ok(estParaInteracao({}, { cancelar: true }).desceu.has('B'));
  assert.deepEqual(estParaInteracao({ clique: false, segurando: false }).mover, [0, 0]);
});

test('barra de comandos: três abas, poucos botões por vez, sem sobreposição e com todos os comandos', () => {
  const todos = [];
  for (const g of GRUPOS) {
    const L = layout(g.id), vis = [...L.abas, ...L.itens, ...L.fixos];
    assert.ok(L.itens.length <= 8, `${g.id}: botões demais`);
    assert.ok(L.altura <= 1120, `altura ${L.altura}`);
    for (const a of vis) {
      assert.ok(a.w >= 160 && a.h >= 100, `${a.id} pequeno`);
      assert.ok(a.texto.split(' ').length <= 2 && a.texto.length <= 9, `${a.id}: nome longo`);
      for (const b of vis) if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} sobrepõe ${b.id}`);
    }
    todos.push(...L.itens.map((x) => x.id));
  }
  const ids = [...todos, ...FIXOS.map((x) => x.id)];
  for (const id of ['aproximar', 'afastar', 'girar-e', 'girar-d', 'centralizar', 'reiniciar', 'adicionar', 'remover', 'criar-lig', 'remover-lig', 'tipo-lig', 'desfazer', 'refazer', 'cancelar', 'tabela', 'ferramentas', 'informacoes', 'geometria', 'polaridade', 'menu', 'esconder']) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length, 'ids únicos');
});

test('no óculos só entram palavras curtas; os experimentos mantêm os mesmos passos', () => {
  for (const e of EXPERIMENTOS) {
    assert.equal(PASSOS_CURTOS[e.id]?.length, e.passos.length, e.id);
    for (const p of PASSOS_CURTOS[e.id]) assert.ok(eCurto(p), p);
  }
  assert.equal(curtoAviso('Visão recentrada', 'Para onde você olha agora é a frente.'), 'CENTRADO');
  assert.equal(curtoAviso('Passo concluído (2 de 4).'), 'PASSO 2/4 ✓');
  assert.equal(curtoAviso('Oxigênio (O) na bancada.', 'Clique nele.'), 'O OXIGÊNIO ✓');
  for (const t of ['Átomo selecionado. Clique em outro átomo para ver as ligações possíveis entre eles.', 'Uma mensagem nova qualquer que ainda não tem regra própria no óculos.'])
    assert.ok(curtoAviso(t).length <= 24, curtoAviso(t));
});

test('dois botões: é o único esquema oferecido (um "completo" salvo antes é ignorado)', () => {
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(lerAjustes(store).doisBotoes, true);
  mem.set('diario-bns-vr-ajustes', JSON.stringify({ doisBotoes: false }));
  assert.equal(lerAjustes(store).doisBotoes, true);
  const a = { tamanho: 0.4, andar: 'continuo', velocidade: 1, luz: 1 };
  assert.equal(linhasConfig(a, {}).find((x) => x.k === 'doisBotoes'), undefined);
});

test('clique simples só depois da janela; duplo não vira simples; terceiro aperto colado é ignorado', () => {
  const d = new CliqueDuplo({ janela: 320 });
  assert.deepEqual(d.apertar(1000, 'a'), {});
  assert.equal(d.vencido(1300), null);
  assert.equal(d.vencido(1321), 'a');
  assert.equal(d.vencido(1400), null, 'entregue uma vez só');
  d.apertar(2000, 'b');
  assert.deepEqual(d.apertar(2250, 'c'), { duplo: 'b' });
  assert.equal(d.vencido(3000), null, 'o duplo não deixa simples');
  d.apertar(4000, 'e'); d.apertar(4200, 'f');
  assert.deepEqual(d.apertar(4300, 'g'), {});
  assert.equal(d.vencido(5000), null);
  d.apertar(6000, 'h');
  assert.deepEqual(d.apertar(6400, 'i'), { simples: 'h' }, 'segundo aperto tarde demais: são dois simples');
  assert.equal(d.descarregar(), 'i');
});

test('o filtro de trepidação do Pular deixa passar um duplo clique rápido; o do A continua 180 ms', () => {
  const db = new DoisBotoes(), mapa = { A: ['gp:b0'], L1: ['gp:b4'] };
  const f = (...ids) => new Map(ids.map((i) => [i, 1]));
  assert.equal(db.ler(f('gp:b4', 'gp:b0'), mapa, 1000).clique, true);
  db.ler(f(), mapa, 1060);
  const r = db.ler(f('gp:b4', 'gp:b0'), mapa, 1120);
  assert.deepEqual([r.clique, r.menu], [true, false]);
});

test('aba de ligações: segue as regras de valência e não muda a bancada', () => {
  const nova = (...s) => { const b = new Bancada(); const ids = s.map((x, i) => b.adicionarAtomo(porSimbolo(x).z, [i * 2, 0, 0]).id); return { b, ids }; };
  const tipos = (r) => r.linhas.filter((l) => l.pode).map((l) => `${l.tipo}${l.ordem || ''}`).sort();
  const par = (x, y) => { const { b, ids } = nova(x, y); return tipos(analisarSelecao(b, ids)); };
  assert.deepEqual(par('H', 'H'), ['covalente1']);
  assert.deepEqual(par('O', 'O'), ['covalente1', 'covalente2']);
  assert.deepEqual(par('N', 'N'), ['covalente1', 'covalente2', 'covalente3']);
  assert.deepEqual(par('Na', 'Cl'), ['ionica']);
  assert.deepEqual(par('Na', 'Mg'), ['metalica']);
  assert.deepEqual(par('He', 'H'), []);
  // carbono do metano já está completo: nada mais se liga a ele
  const { b, ids } = nova('C', 'H', 'H', 'H', 'H');
  for (const h of ids.slice(1)) b.adicionarLigacao(ids[0], h, 'covalente', 1);
  const antes = JSON.stringify(b.instantaneo());
  const r = analisarSelecao(b, [ids[0]]);
  assert.equal(r.linhas.filter((l) => l.pode && !l.atual && l.tipo === 'covalente').length, 0);
  assert.ok(r.linhas.every((l) => l.texto && l.titulo));
  assert.equal(JSON.stringify(b.instantaneo()), antes);
  // elemento da tabela junto de um átomo selecionado
  const o = nova('O');
  assert.ok(tipos(analisarSelecao(o.b, o.ids, 1)).includes('covalente1'));
  assert.equal(o.b.atomos.size, 1);
  assert.equal(analisarSelecao(new Bancada(), []).linhas.length, 0);
});
