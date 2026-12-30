/* Estação 2 — Gota de óleo (R. A. Millikan, 1909–1913).
   Cada gota tem raio e carga sorteados ao ser borrifada (escondidos do estudante). O movimento vem de
   ../fisica.js: velocidade terminal (peso − empuxo + força elétrica, arrasto de Stokes com Cunningham) mais o
   passo browniano de Stokes–Einstein. Gotas que tocam uma placa grudam nela e saem da câmara.
   A ocular do microscópio (no painel) mostra 0,6 mm da região central, com a escala de medida. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { BillboardSet } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261203-1';
import { Malha, Peca, MAT, hex, sala, fonte } from '../malha.js?v=atomicos-20261230-1';
import { MILLIKAN, velocidadeGota, difusao, novaGota, cargaPorSubidaQueda, divisorComum, rng, gauss, K } from '../fisica.js?v=atomicos-20261230-1';

const TOPO = -1.4;
const CAMPO_UM = 600;            // altura da vista da ocular (μm)
const AMPL = 0.11 / (CAMPO_UM * 1e-6 * 10); // região observada desenhada na câmara, ampliada (~18×)
const DIST_MEDIDA = 250e-6;      // percurso cronometrado na subida e na queda (m)
const CICLOS = 4;                // quedas e subidas cronometradas por gota

function montar(E) {
  const m = new Malha(), v = new Malha();
  sala(m, v, { topo: TOPO, largura: 32 });
  const yc = 0, gap = MILLIKAN.d * 10;
  // pé e base
  m.cilindro([0, TOPO, 0], [0, TOPO + 0.12, 0], 1.6, hex('#2b2f36'), MAT.metal, { seg: 48 });
  m.cilindro([0, TOPO + 0.12, 0], [0, yc - gap / 2 - 0.35, 0], 0.18, hex('#8e949c'), MAT.metal, { seg: 24 });
  // placas (discos de 22 cm) e o anel isolante com janelas
  m.cilindro([0, yc + gap / 2, 0], [0, yc + gap / 2 + 0.12, 0], 1.1, hex('#b9bfc6'), MAT.metal, { seg: 64 });
  m.cilindro([0, yc - gap / 2 - 0.12, 0], [0, yc - gap / 2, 0], 1.1, hex('#b9bfc6'), MAT.metal, { seg: 64 });
  m.cilindro([0, yc - gap / 2 - 0.35, 0], [0, yc - gap / 2 - 0.12, 0], 1.25, hex('#7a5b3a'), MAT.madeira, { seg: 64 });
  v.cilindro([0, yc - gap / 2, 0], [0, yc + gap / 2, 0], 1.12, hex('#e8eef4'), MAT.liso, { seg: 64, tampas: false });
  // furinho na placa de cima por onde as gotas entram, e a tampa
  m.anel([0, yc + gap / 2 + 0.121, 0], [0, 1, 0], 0.06, 0.012, hex('#2a2d33'), MAT.metal, { seg: 24 });
  m.cilindro([0, yc + gap / 2 + 0.12, 0], [0, yc + gap / 2 + 0.75, 0], 1.25, hex('#c39a55'), MAT.latao, { seg: 64, r2: 0.9 });
  m.cilindro([0, yc + gap / 2 + 0.75, 0], [0, yc + gap / 2 + 0.85, 0], 0.9, hex('#c39a55'), MAT.latao, { seg: 64 });
  // atomizador: bulbo de borracha e bico de vidro entrando pela tampa
  const bico = [0.55, yc + gap / 2 + 0.95, 0.15];
  m.esfera([1.25, yc + gap / 2 + 1.2, 0.15], 0.2, hex('#7a2620'), MAT.borracha, { sy: 1.3 });
  m.cabo([[1.08, yc + gap / 2 + 1.18, 0.15], [0.85, yc + gap / 2 + 1.08, 0.15], bico], 0.04, hex('#e5eef6'), MAT.liso);
  m.cilindro([bico[0], bico[1], bico[2]], [0.35, yc + gap / 2 + 0.85, 0.15], 0.06, hex('#d9e3ec'), MAT.liso, { seg: 12 });
  // lâmpada (à esquerda) com lente e feixe de luz até a câmara
  m.box([-3.2, yc - 0.05, 0], [1.1, 0.8, 0.8], hex('#2e333b'), MAT.metal);
  m.cilindro([-2.65, yc, 0], [-2.2, yc, 0], 0.22, hex('#2e333b'), MAT.metal, { seg: 28 });
  m.anel([-2.2, yc, 0], [1, 0, 0], 0.2, 0, hex('#fff3d6'), MAT.luz(2.4), { seg: 28 });
  m.box([-3.2, TOPO + (yc - 0.45 - TOPO) / 2, 0], [0.3, yc - 0.45 - TOPO, 0.3], hex('#8e949c'), MAT.metal);
  v.lathe([-2.2, yc, 0], [-1.12, yc, 0], [[0, 0.2], [1, 0.07]], hex('#fff1c9'), MAT.luz(0.6), { seg: 24 });
  // microscópio (na frente, um pouco de lado)
  const mic0 = [0.4, yc, 1.15], mic1 = [1.3, yc + 0.35, 3.4];
  m.cilindro(mic0, mic1, 0.16, hex('#1f2228'), MAT.plastico, { seg: 28 });
  m.cilindro(mic1, [1.45, yc + 0.42, 3.75], 0.12, hex('#1f2228'), MAT.plastico, { seg: 24 });
  m.cilindro([0.95, yc + 0.22, 2.5], [0.95, TOPO, 2.5], 0.08, hex('#8e949c'), MAT.metal, { seg: 16 });
  m.cilindro([0.95, TOPO, 2.5], [0.95, TOPO + 0.08, 2.5], 0.5, hex('#2b2f36'), MAT.metal, { seg: 32 });
  m.toro([0.95, yc + 0.22, 2.5], [1, 0, 0], 0.18, 0.04, hex('#8e949c'), MAT.metal, { seg: 24, lados: 8 });
  // fonte de raios X (atrás, à direita) e fonte de alta tensão
  m.box([2.8, yc + 0.1, -1.6], [1.4, 1.0, 1.0], hex('#4a525c'), MAT.metal);
  v.cilindro([2.1, yc + 0.1, -1.6], [1.3, yc + 0.05, -0.9], 0.18, hex('#dfe9f2'), MAT.liso, { seg: 20 });
  m.box([2.8, TOPO + (yc - 0.4 - TOPO) / 2, -1.6], [0.3, yc - 0.4 - TOPO, 0.3], hex('#8e949c'), MAT.metal);
  fonte(m, [-3.4, TOPO, -3.2], { w: 3.2, cor: '#d4d7db' });
  m.cabo(Malha.catenaria([-3.0, TOPO + 0.35, -2.05], [-0.9, yc + gap / 2 + 0.06, -0.6], 0.7), 0.035, hex('#c62d2d'));
  m.cabo(Malha.catenaria([-3.6, TOPO + 0.35, -2.05], [-0.9, yc - gap / 2 - 0.06, -0.6], 0.6), 0.035, hex('#1d1f22'));
  return new Peca(E, { solido: m, vidro: v });
}

export function create(cena, state = {}) {
  const E = cena.E, peca = montar(E);
  const gotas3d = new BillboardSet(E, 120), brilho = new BillboardSet(E, 20);
  const r = rng(state.semente ?? 1913);
  const s = {
    V: state.V ?? 0, polaridade: '+', chave: true, ritmo: 1, raiosX: false,
    gotas: [], sel: -1, medidas: [], medicao: null, id: 0, ultimoEvento: 0, historico: []
  };
  const Vsinal = () => (s.chave ? (s.polaridade === '+' ? s.V : -s.V) : 0);

  function borrifar() {
    // gotas entram pelo furo da placa de cima e caem até a região observada; nascem já espalhadas pela vista
    for (let i = 0; i < 9; i++) {
      const g = novaGota(r);
      s.gotas.push({ ...g, id: ++s.id, p: [(r() - 0.5) * 420e-6, CAMPO_UM * 1e-6 * (0.15 + 0.8 * r()), (r() - 0.5) * 120e-6], vel: [] });
    }
    if (s.sel < 0 || !s.gotas[s.sel]) s.sel = s.gotas.length ? 0 : -1;
    cena.onEvent({ type: 'passo', chave: 'borrifar' });
  }
  function reiniciar() { s.gotas = []; s.sel = -1; s.medicao = null; borrifar(); }
  borrifar();

  const sel = () => s.gotas[s.sel] || null;
  function passo(dt) {
    const V = Vsinal();
    for (const g of s.gotas) {
      const vz = velocidadeGota(g.r, g.q, V);
      const sd = Math.sqrt(2 * difusao(g.r) * dt);
      g.p[0] += sd * gauss(r); g.p[2] += sd * gauss(r);
      g.p[1] += vz * dt + sd * gauss(r);
      // placas a ±d/2 do centro da vista (que fica no meio da câmara)
      const yRel = g.p[1] - CAMPO_UM * 1e-6 / 2;
      if (Math.abs(yRel) >= MILLIKAN.d / 2) g.colou = true;
      if (s.raiosX && r() < dt * 0.35) { const d = r() < 0.5 ? -1 : 1; const n = Math.max(1, Math.min(12, Math.round(Math.abs(g.q) / K.e) + d)); g.q = Math.sign(g.q) * n * K.e; g.trocou = cena.time; if (g === sel()) cena.onEvent({ type: 'passo', chave: 'raiosx' }); }
    }
    const antes = sel();
    s.gotas = s.gotas.filter((g) => !g.colou && Math.abs(g.p[0]) < 0.004);
    s.sel = antes ? s.gotas.indexOf(antes) : -1;
    if (s.sel < 0 && antes) s.medicao = null;
    // velocidade observada da gota escolhida (média dos últimos 2 s, como faria o observador)
    const g = sel();
    if (g) {
      s.historico.push([cena.tempoReal, g.p[1]]);
      while (s.historico.length && cena.tempoReal - s.historico[0][0] > 2) s.historico.shift();
    }
  }
  function velObservada() {
    const h = s.historico; if (h.length < 4) return null;
    const dt = h[h.length - 1][0] - h[0][0]; if (dt < 0.5) return null;
    return (h[h.length - 1][1] - h[0][1]) / dt;
  }
  /* medição automática de Millikan: cronometra a queda (sem campo) e a subida (com a tensão escolhida) */
  function medir() {
    const g = sel();
    if (!g) { cena.onEvent({ type: 'aviso', texto: 'Escolha uma gota na ocular antes de medir.' }); return; }
    if (!s.V) { cena.onEvent({ type: 'aviso', texto: 'Escolha uma tensão nas placas: ela será usada na etapa de subida.' }); return; }
    s.medicao = { fase: 'queda', gota: g, t0: cena.tempoReal, y0: g.p[1], Vuso: Vsinal() || (s.polaridade === '+' ? s.V : -s.V) };
    s.chaveAntes = s.chave; s.chave = false;
    cena.onEvent({ type: 'controles' });
  }
  function avancarMedicao() {
    const M = s.medicao; if (!M) return;
    const g = M.gota;
    if (!s.gotas.includes(g)) { s.medicao = null; s.chave = s.chaveAntes; cena.onEvent({ type: 'aviso', texto: 'A gota saiu da câmara durante a medida. Escolha outra.' }); cena.onEvent({ type: 'controles' }); return; }
    const t = cena.tempoReal - M.t0, dy = g.p[1] - M.y0;
    // como Millikan, a mesma gota é cronometrada várias vezes (CICLOS quedas e CICLOS subidas) e as velocidades
    // são médias: o movimento browniano espalha cada cronometragem, a média reduz esse erro.
    if (M.fase === 'queda' && (-dy >= DIST_MEDIDA || t > 40)) {
      M.dQ = (M.dQ || 0) - dy; M.tQ = (M.tQ || 0) + t;
      M.fase = 'subida'; M.t0 = cena.tempoReal; M.y0 = g.p[1];
      s.chave = true; s.polaridade = M.Vuso >= 0 ? '+' : '−'; s.V = Math.abs(M.Vuso);
      cena.onEvent({ type: 'controles' });
    } else if (M.fase === 'subida' && (Math.abs(dy) >= DIST_MEDIDA || t > 40)) {
      M.dS = (M.dS || 0) + dy; M.tS = (M.tS || 0) + t; M.ciclo = (M.ciclo || 1) + 1;
      if (M.ciclo <= CICLOS) { M.fase = 'queda'; M.t0 = cena.tempoReal; M.y0 = g.p[1]; s.chave = false; cena.onEvent({ type: 'controles' }); return; }
      M.vQueda = M.dQ / M.tQ; M.vSubida = M.dS / M.tS; M.tQueda = M.tQ / CICLOS; M.tSubida = M.tS / CICLOS;
      const an = cargaPorSubidaQueda(M.vQueda, M.vSubida, M.Vuso);
      // força elétrica para cima (an.q > 0) com a placa de cima positiva → gota negativa
      const negativa = (an.q > 0) === (M.Vuso > 0);
      s.medidas.push({ gota: g.id, tQueda: M.tQueda, tSubida: M.tSubida, vQueda: M.vQueda, vSubida: M.vSubida, V: M.Vuso, r: an.r, q: Math.abs(an.q), sinal: negativa ? '−' : '+', qVerdadeira: Math.abs(g.q), rVerdadeiro: g.r });
      s.medicao = null; s.chave = s.chaveAntes;
      cena.onEvent({ type: 'controles' }); cena.onEvent({ type: 'passo', chave: 'medir' });
      if (s.medidas.length >= 5 && divisorComum(s.medidas.map((x) => x.q))?.ambiguo === false) cena.onEvent({ type: 'passo', chave: 'quantizacao' });
    }
  }
  const dc = () => (s.medidas.length >= 3 ? divisorComum(s.medidas.map((x) => x.q)) : null);
  const posCena = (p) => [p[0] * 10 * AMPL, (p[1] - CAMPO_UM * 1e-6 / 2) * 10 * AMPL, p[2] * 10 * AMPL];

  const api = {
    animated: true,
    radius: () => 2.6,
    alvo: () => [-0.3, 0.05, 0.4],
    view: () => ({ yaw: 0.35, pitch: 0.28 }),
    limites: () => [-0.1, 1.3],
    minDist: () => 0.4,
    controls: () => [
      { type: 'range', key: 'V', label: 'Tensão entre as placas', value: s.V, min: 0, max: 6000, step: 5, unit: 'V', grupo: 'Campo elétrico' },
      { type: 'segmented', key: 'polaridade', label: 'Placa de cima', value: s.polaridade, options: [['+', 'positiva (+)'], ['−', 'negativa (−)']], grupo: 'Campo elétrico' },
      { type: 'toggle', key: 'chave', label: 'Chave das placas ligada', value: s.chave, grupo: 'Campo elétrico' },
      { type: 'button', key: 'borrifar', label: 'Borrifar gotas', grupo: 'Gotas' },
      { type: 'toggle', key: 'raiosX', label: 'Raios X ligados (mudam a carga das gotas)', value: s.raiosX, grupo: 'Gotas' },
      { type: 'segmented', key: 'ritmo', label: 'Ritmo do tempo', value: String(s.ritmo), options: [['1', 'real'], ['5', '5×'], ['20', '20×']], grupo: 'Gotas' },
      { type: 'button', key: 'medir', label: s.medicao ? 'Medindo…' : 'Medir esta gota (queda e subida)', destaque: true, disabled: !!s.medicao, grupo: 'Medidas' },
      { type: 'button', key: 'limpar', label: 'Apagar medidas', grupo: 'Medidas' }
    ],
    set(key, v) {
      if (key === 'V') s.V = +v;
      else if (key === 'ritmo') s.ritmo = +v;
      else if (key === 'chave' || key === 'raiosX') s[key] = !!v;
      else if (key === 'polaridade') s.polaridade = v;
      const g = sel();
      if (g && s.chave && s.V && Math.abs(velocidadeGota(g.r, g.q, Vsinal())) < 2e-6) cena.onEvent({ type: 'passo', chave: 'parar' });
      cena.onEvent({ type: 'leituras' });
    },
    action(nome) {
      if (nome === 'reiniciar') reiniciar();
      if (nome === 'borrifar') borrifar();
      if (nome === 'medir') medir();
      if (nome === 'limpar') s.medidas = [];
      if (nome === 'anterior' || nome === 'proxima') { if (s.gotas.length) { s.sel = ((s.sel < 0 ? 0 : s.sel) + (nome === 'proxima' ? 1 : -1) + s.gotas.length) % s.gotas.length; s.historico = []; } }
      cena.onEvent({ type: 'leituras' });
    },
    update(dt) {
      if (dt > 0) {
        const real = dt * s.ritmo;
        cena.tempoReal = (cena.tempoReal || 0) + real;
        const n = Math.max(1, Math.ceil(real / 0.05));
        for (let i = 0; i < n; i++) passo(real / n);
        avancarMedicao();
        if (cena.time - s.ultimoEvento > 0.4) { s.ultimoEvento = cena.time; cena.onEvent({ type: 'leituras' }); }
      }
      return true;
    },
    draw(rc) {
      const model = m4.identity();
      peca.solido(rc, model);
      gotas3d.clear();
      s.gotas.forEach((g, i) => { const p = posCena(g.p); if (Math.abs(p[1]) < MILLIKAN.d * 5 && Math.abs(p[0]) < 1) gotas3d.add(p, 0.018 + g.r * 1.5e4 * 0.01, i === s.sel ? [1, 0.9, 0.5, 1] : [1, 0.97, 0.88, 0.85], 0); });
      gotas3d.draw(rc, model);
      brilho.clear();
      brilho.add([-2.18, 0, 0], 0.35, [1, 0.9, 0.65, 0.5], 0);
      if (s.raiosX) brilho.add([2.1, 0.1, -1.6], 0.25, [0.7, 0.8, 1, 0.5], 0);
      brilho.draw(rc, model);
      peca.vidro(rc, model, 0.08);
    },
    labels() {
      const gap = MILLIKAN.d * 10;
      return [
        { id: 'pl', text: 'placas paralelas (16 mm)', pos: [1.1, gap / 2 + 0.1, 0], cls: 'is-small', dx: 8, dy: -50 },
        { id: 'at', text: 'atomizador', pos: [1.35, gap / 2 + 1.6, 0.15], cls: 'is-small', dy: -130 },
        { id: 'lp', text: 'lâmpada', pos: [-3.2, 0.5, 0], cls: 'is-small', dy: -130 },
        { id: 'mi', text: 'microscópio', pos: [1.45, 0.6, 3.75], cls: 'is-small', dy: -130 },
        { id: 'rx', text: s.raiosX ? 'raios X ligados' : 'fonte de raios X', pos: [2.8, 0.7, -1.6], cls: s.raiosX ? 'is-small is-accent' : 'is-small', dy: -130 },
        { id: 'go', text: 'gotas (região observada, ampliada ~18×)', pos: [0, -0.12, 0.2], cls: 'is-small is-muted', dy: 140 },
        { id: 'ft', text: `fonte: ${Math.round(Vsinal())} V`, pos: [-3.4, TOPO + 1.8, -3.2], cls: 'is-small is-muted' }
      ];
    },
    pick(ctx) {
      const gap = MILLIKAN.d * 10;
      const alvos = [['placas', [0, gap / 2 + 0.06, 0], 0.9], ['placas', [0, -gap / 2 - 0.06, 0], 0.9], ['atomizador', [1.35, gap / 2 + 1.25, 0.15], 0.4], ['lampada', [-3, 0, 0], 0.6], ['microscopio', [1.0, 0.25, 2.6], 0.6], ['raiosx', [2.8, 0.1, -1.6], 0.75], ['camara', [0, gap / 2 + 0.5, 0], 1.1]];
      let best = null;
      for (const [part, c, rad] of alvos) { const t = raySphere(ctx.ray, c, rad); if (t >= 0 && (!best || t < best.t)) best = { t, part }; }
      return best;
    },
    leituras() {
      const g = sel(), vo = velObservada(), V = Vsinal(), d = dc();
      const out = [
        ['Tensão aplicada', `${Math.round(V).toLocaleString('pt-BR')} V${s.chave ? '' : ' (chave desligada)'}`],
        ['Campo elétrico', `${Math.round(Math.abs(V) / MILLIKAN.d).toLocaleString('pt-BR')} V/m`],
        ['Gotas na câmara', String(s.gotas.length)],
        ['Gota escolhida: velocidade', vo === null ? '—' : `${Math.abs(vo * 1e6).toFixed(1).replace('.', ',')} μm/s ${vo > 0.5e-6 ? 'para cima' : vo < -0.5e-6 ? 'para baixo' : '(quase parada)'}`, 'média dos últimos 2 s (o movimento browniano espalha a medida)']
      ];
      if (s.medicao) out.push(['Medição', s.medicao.fase === 'queda' ? `${s.medicao.ciclo || 1}ª de ${CICLOS} quedas… ${(cena.tempoReal - s.medicao.t0).toFixed(1).replace('.', ',')} s` : `${s.medicao.ciclo || 1}ª de ${CICLOS} subidas… ${(cena.tempoReal - s.medicao.t0).toFixed(1).replace('.', ',')} s`]);
      const ult = s.medidas[s.medidas.length - 1];
      if (ult) out.push(['Última gota medida', `r = ${(ult.r * 1e6).toFixed(3).replace('.', ',')} μm · q = ${(ult.q / 1e-19).toFixed(2).replace('.', ',')} × 10⁻¹⁹ C`]);
      if (d && d.ambiguo) out.push(['Carga elementar estimada', 'ainda indefinida', `as cargas medidas cabem em mais de um valor (${d.alternativas.slice(0, 3).map((x) => (x / 1e-19).toFixed(2).replace('.', ',')).join(' ou ')} × 10⁻¹⁹ C). Meça gotas com cargas diferentes: ligue os raios X para mudar a carga das gotas.`]);
      else if (d) out.push(['Carga elementar estimada', `${(d.e / 1e-19).toFixed(3).replace('.', ',')} × 10⁻¹⁹ C`, `a partir de ${s.medidas.length} gotas · valor exato: 1,602 × 10⁻¹⁹ C`]);
      return out;
    },
    grafico() {
      const d = dc(), qs = s.medidas.map((x) => x.q / 1e-19);
      const ymax = Math.max(8, ...qs.map((q) => q * 1.15));
      return {
        titulo: 'Cargas medidas', x: { rotulo: 'medida', min: 0, max: Math.max(6, s.medidas.length + 1) }, y: { rotulo: 'carga (10⁻¹⁹ C)', min: 0, max: ymax },
        pontos: s.medidas.map((x, i) => ({ x: i + 1, y: x.q / 1e-19 })), rotuloPontos: 'gotas medidas',
        linhasH: d && !d.ambiguo ? Array.from({ length: Math.floor(ymax / (d.e / 1e-19)) }, (_, k) => ({ y: (k + 1) * d.e / 1e-19, rotulo: `${k + 1}e` })) : [],
        vazio: 'Meça algumas gotas: as cargas vão aparecer aqui.'
      };
    },
    tabela: () => {
      const d = dc();
      return { colunas: ['Queda', 'Subida', 'Tensão', 'Raio', 'Carga', 'q / e'], linhas: s.medidas.map((x, i) => [`${x.tQueda.toFixed(1).replace('.', ',')} s`, `${x.tSubida.toFixed(1).replace('.', ',')} s`, `${Math.round(Math.abs(x.V))} V`, `${(x.r * 1e6).toFixed(3).replace('.', ',')} μm`, `${x.sinal}${(x.q / 1e-19).toFixed(2).replace('.', ',')}`, d && !d.ambiguo ? `${(x.q / d.e).toFixed(2).replace('.', ',')} ≈ ${d.ns[i]}` : '—']), nota: `Percurso cronometrado: ${DIST_MEDIDA * 1e6} μm na queda (sem campo) e na subida (com campo). Carga em 10⁻¹⁹ C.` };
    },
    extraHtml: () => `<h3>Ocular do microscópio</h3><canvas class="xa-ocular" id="xa-ocular" role="img" aria-label="Vista da ocular: gotas de óleo iluminadas e a escala de medida"></canvas>
      <div class="xa-ocular-bar"><button type="button" class="xa-acao" data-x="anterior" aria-label="Gota anterior">◀</button><span id="xa-ocular-txt">Clique numa gota para escolhê-la.</span><button type="button" class="xa-acao" data-x="proxima" aria-label="Próxima gota">▶</button></div>
      <p class="xa-legenda-extra">Cada traço da escala vale 50 μm. A gota escolhida tem um anel. Para pará-la, a força elétrica precisa igualar o peso.</p>`,
    extraClique(e) {
      const b = e.target.closest('[data-x]');
      if (b) { api.action(b.dataset.x); return; }
      const cv = e.target.closest('#xa-ocular');
      if (cv && e.type === 'click') {
        const R = cv.getBoundingClientRect(), x = (e.clientX - R.left) / R.width, y = (e.clientY - R.top) / R.height;
        let best = -1, bd = 0.06;
        s.gotas.forEach((g, i) => { const gx = 0.5 + g.p[0] / (CAMPO_UM * 1e-6), gy = 1 - g.p[1] / (CAMPO_UM * 1e-6); const dd = Math.hypot(gx - x, gy - y); if (dd < bd) { bd = dd; best = i; } });
        if (best >= 0) { s.sel = best; s.historico = []; cena.onEvent({ type: 'leituras' }); }
      }
    },
    extraQuadro(root) {
      const cv = root.querySelector('#xa-ocular'); if (!cv) return;
      const dpr = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth;
      if (cv.width !== Math.round(W * dpr)) { cv.width = cv.height = Math.round(W * dpr); }
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#020305'; c.fillRect(0, 0, W, W);
      const k = W / (CAMPO_UM * 1e-6);
      // escala: linhas a cada 50 μm, mais fortes a cada 150 μm (o percurso medido)
      for (let y = 0; y <= CAMPO_UM; y += 50) { c.strokeStyle = y % 150 === 0 ? 'rgba(180,200,230,.45)' : 'rgba(180,200,230,.16)'; c.beginPath(); c.moveTo(W * 0.18, y * W / CAMPO_UM); c.lineTo(W * 0.82, y * W / CAMPO_UM); c.stroke(); }
      c.strokeStyle = 'rgba(180,200,230,.18)'; c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, W); c.stroke();
      s.gotas.forEach((g, i) => {
        const x = W / 2 + g.p[0] * k, y = W - g.p[1] * k; if (x < -10 || x > W + 10 || y < -10 || y > W + 10) return;
        const rad = 1.6 + g.r * 3.2e6;
        const gr = c.createRadialGradient(x, y, 0, x, y, rad * 3); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.3, 'rgba(255,235,190,.55)'); gr.addColorStop(1, 'rgba(255,220,160,0)');
        c.fillStyle = gr; c.beginPath(); c.arc(x, y, rad * 3, 0, Math.PI * 2); c.fill();
        if (i === s.sel) { c.strokeStyle = '#f5c35c'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, rad * 3 + 6, 0, Math.PI * 2); c.stroke(); }
        if (g.trocou && cena.time - g.trocou < 1.2) { c.fillStyle = '#9ad0ff'; c.font = '11px system-ui'; c.fillText('carga mudou', x + 10, y - 8); }
      });
      // máscara circular da ocular
      c.fillStyle = '#14171c'; c.beginPath(); c.rect(0, 0, W, W); c.arc(W / 2, W / 2, Math.max(0, W / 2 - 2), 0, Math.PI * 2, true); c.fill();
      c.fillStyle = 'rgba(200,210,230,.7)'; c.font = '11px system-ui'; c.fillText('50 μm', W * 0.84, W * 0.5 - 4);
      const txt = root.querySelector('#xa-ocular-txt');
      const g = sel();
      const t = s.medicao ? (s.medicao.fase === 'queda' ? 'Medindo: queda sem campo…' : 'Medindo: subida com campo…') : g ? `Gota ${g.id} escolhida` : 'Clique numa gota para escolhê-la.';
      if (txt && txt.textContent !== t) txt.textContent = t;
    },
    estado: () => ({ V: Vsinal(), gotas: s.gotas.map((g) => ({ id: g.id, r: g.r, q: g.q, p: g.p.slice() })), sel: s.sel, medidas: s.medidas.slice(), medicao: s.medicao ? s.medicao.fase : null, chave: s.chave, ritmo: s.ritmo, grafico: 'cargas' }),
    stats: () => ({ gotas: s.gotas.length, medidas: s.medidas.length, tri: peca.tri }),
    dispose() { peca.release(); gotas3d.release(); brilho.release(); }
  };
  return api;
}
