/* Estação 1 — Raios catódicos (J. J. Thomson, 1897).
   O tubo é desenhado na escala real (1 unidade = 10 cm). Cada elétron é integrado em tempo real pela física de
   ../fisica.js: sai do cátodo aquecido, é acelerado até o ânodo, só passa pelo furo do ânodo e do colimador se
   estiver alinhado com eles, é desviado entre as placas (campo E) e pelas bobinas (campo B) e para no primeiro
   obstáculo sólido que encontrar: ânodo, colimador, placa, vidro ou tela fluorescente.
   Câmera lenta: 1 s na tela = 10 ns no tubo. Cada ponto luminoso representa um grande número de elétrons. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { BillboardSet, Ribbon } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261203-1';
import { Malha, Peca, MAT, hex, sala, fonte } from '../malha.js?v=atomicos-20261203-1';
import { TUBO, raioVidro, campoBobinas, velocidadeFeixe, emitirEletron, passoEletron, desvioTeorico, equilibrioThomson, cargaMassaMedida, rng, K } from '../fisica.js?v=atomicos-20261203-1';

const LENTO = 1e-8;            // segundos no tubo por segundo na tela
const X = (xm) => (xm - 0.15) * 10, S = 10;
const TOPO = -1.75;            // tampo da bancada (y)

function montar(E) {
  const m = new Malha(), v = new Malha();
  sala(m, v, { topo: TOPO, largura: 34 });
  const T = TUBO;
  // base e suportes do tubo
  m.box([0, TOPO + 0.08, 0], [4.4, 0.16, 1.8], hex('#2b2f36'), MAT.metal);
  for (const xm of [0.03, 0.2]) {
    const x = X(xm), rr = raioVidro(xm) * S + 0.02;
    m.box([x, TOPO + 0.16 + (1.75 - rr) / 2, 0], [0.12, 1.75 - rr, 0.12], hex('#9aa1aa'), MAT.metal);
    m.lathe([x - 0.08, 0, 0], [x + 0.08, 0, 0], [[0, rr + 0.05], [1, rr + 0.05]], hex('#3a3f47'), MAT.borracha, { seg: 32 });
  }
  // soquete e pinos (atrás do cátodo)
  m.cilindro([X(-0.05), 0, 0], [X(-0.028), 0, 0], 0.17, hex('#1d1f23'), MAT.plastico, { seg: 28 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; m.cilindro([X(-0.05), Math.cos(a) * 0.09, Math.sin(a) * 0.09], [X(-0.065), Math.cos(a) * 0.09, Math.sin(a) * 0.09], 0.012, hex('#c9a45c'), MAT.latao, { seg: 8 }); }
  // cátodo (cilindro de níquel com a face emissora) e filamento
  m.cilindro([X(-0.02), 0, 0], [X(0), 0, 0], T.catodo.r * S, hex('#8d939b'), MAT.metal, { seg: 24 });
  m.anel([X(0) + 0.002, 0, 0], [1, 0, 0], T.catodo.r * S, 0, hex('#c87a3a'), { gloss: 0.3, metal: 0.3, pattern: 0, emit: 0.9 }, { seg: 24 });
  for (const s of [-1, 1]) m.cilindro([X(-0.028), s * 0.06, 0], [X(-0.02), s * 0.02, 0], 0.006, hex('#a7adb5'), MAT.metal, { seg: 6 });
  // ânodo: cilindro curto com disco furado; colimador: disco furado
  for (const [k, el] of [['anodo', T.anodo], ['colimador', T.colimador]]) {
    m.anel([X(el.x), 0, 0], [1, 0, 0], el.r * S, el.abertura * S, hex('#a9afb7'), MAT.metal, { seg: 56 });
    if (k === 'anodo') m.lathe([X(el.x - 0.008), 0, 0], [X(el.x), 0, 0], [[0, el.r * S], [1, el.r * S]], hex('#a9afb7'), MAT.metal, { seg: 40 });
    // hastes que prendem o eletrodo ao vidro
    m.cilindro([X(el.x), el.r * S, 0], [X(el.x), raioVidro(el.x) * S - 0.005, 0], 0.008, hex('#8c929a'), MAT.metal, { seg: 6 });
  }
  // placas defletoras (chapas) com hastes
  const L0 = X(T.placas.x0), L1 = X(T.placas.x1), w = T.placas.largura * S;
  for (const s of [1, -1]) {
    m.box([(L0 + L1) / 2, s * (T.placas.d / 2 * S + 0.006), 0], [L1 - L0, 0.012, w], hex('#b8bec6'), MAT.metal);
    m.cilindro([(L0 + L1) / 2, s * (T.placas.d / 2 * S + 0.012), 0], [(L0 + L1) / 2, s * (raioVidro(0.075) * S - 0.004), 0], 0.01, hex('#8c929a'), MAT.metal, { seg: 6 });
  }
  // tela fluorescente (fósforo) e vidro
  m.anel([X(T.tela.x) - 0.004, 0, 0], [-1, 0, 0], T.tela.r * S, 0, hex('#cfd8c8'), { gloss: 0.2, metal: 0, pattern: 0 }, { seg: 64 });
  const perfil = [];
  const xs = [-0.035, -0.03, 0.125, 0.15, 0.2, 0.25, 0.27, 0.285, 0.3, 0.304];
  const rs = [0.012, 0.0155, 0.0155, 0.023, 0.037, 0.051, 0.057, 0.058, 0.0565, 0.05];
  xs.forEach((xm, i) => perfil.push([(xm + 0.035) / 0.339, rs[i] * S]));
  v.lathe([X(-0.035), 0, 0], [X(0.304), 0, 0], perfil, hex('#d6e6f0'), MAT.liso, { seg: 64 });
  v.anel([X(0.304), 0, 0], [1, 0, 0], 0.05 * S, 0, hex('#d6e6f0'), MAT.liso, { seg: 64 });
  // bobinas de Helmholtz (eixo z), com carretéis
  const Rb = T.bobinas.R * S, xc = X((T.placas.x0 + T.placas.x1) / 2);
  for (const s of [1, -1]) {
    m.toro([xc, 0, s * Rb / 2], [0, 0, 1], Rb, 0.06, hex('#b5683a'), { gloss: 0.7, metal: 1, pattern: 3 }, { seg: 64, lados: 10 });
    m.toro([xc, 0, s * Rb / 2], [0, 0, 1], Rb, 0.075, hex('#24272c'), MAT.plastico, { seg: 64, lados: 6 });
    m.box([xc, TOPO + 0.16 + (1.75 - Rb) / 2 - 0.04, s * Rb / 2], [0.16, 1.75 - Rb - 0.1, 0.1], hex('#24272c'), MAT.plastico);
  }
  // fontes: alta tensão (ânodo), placas e bobinas, com cabos
  fonte(m, [-4.6, TOPO, -3.9], { w: 3.0, cor: '#d4d7db' });
  fonte(m, [4.4, TOPO, -3.9], { w: 2.6, cor: '#3b4049', visor: '#2a1010' });
  fonte(m, [0.4, TOPO, -4.3], { w: 2.4, cor: '#c7cbd0', visor: '#0c1a2a' });
  const cabo = (a, b, cor, q = 0.6) => m.cabo(Malha.catenaria(a, b, q), 0.035, hex(cor));
  cabo([-4.2, TOPO + 0.35, -2.75], [X(-0.06), -0.05, -0.05], '#c62d2d', 0.9);
  cabo([-4.8, TOPO + 0.35, -2.75], [X(-0.06), 0.05, 0.05], '#1d1f22', 1.0);
  cabo([4.1, TOPO + 0.35, -2.75], [L1 - 0.1, raioVidro(0.075) * S, 0], '#c62d2d', 0.5);
  cabo([4.6, TOPO + 0.35, -2.75], [L1 - 0.1, -raioVidro(0.075) * S, 0], '#1d1f22', 0.4);
  cabo([0.1, TOPO + 0.35, -3.15], [xc, -Rb, -Rb / 2], '#c9a45c', 0.3);
  cabo([0.7, TOPO + 0.35, -3.15], [xc, -Rb, Rb / 2], '#c9a45c', 0.5);
  return new Peca(E, { solido: m, vidro: v });
}

export function create(cena, state = {}) {
  const E = cena.E;
  const peca = montar(E);
  const pontos = new BillboardSet(E, 1400), brilho = new BillboardSet(E, 900), rastro = new Ribbon(E, 9000), linha = new Ribbon(E, 400);
  const r = rng(2024);
  const s = {
    ligado: true, Va: state.Va ?? 2000, campoE: true, Vd: state.Vd ?? 0, campoB: false, I: 0,
    mostrar: { rotulos: true, ideal: false }, grafico: 'desvio',
    eletrons: [], emitir: 0, impactos: [], vidroHits: [], anodoHits: [], cont: { anodo: 0, colimador: 0, placa: 0, vidro: 0, tela: 0 },
    medidas: [], ultimoEvento: 0
  };
  const campos = () => ({ Va: s.ligado ? s.Va : 0, Vd: s.campoE ? s.Vd : 0, Bz: s.campoB ? campoBobinas(s.I) : 0 });
  const P = (p) => [X(p[0]), p[1] * S, p[2] * S];

  function reiniciar() {
    s.eletrons = []; s.impactos = []; s.vidroHits = []; s.anodoHits = []; s.cont = { anodo: 0, colimador: 0, placa: 0, vidro: 0, tela: 0 };
  }
  // só contam os impactos de elétrons que atravessaram as placas com os campos atuais
  const chaveCampos = () => { const c = campos(); return `${c.Va}|${c.Vd}|${c.Bz}`; };
  function mediaTela() {
    const agora = cena.time, k = chaveCampos(), rec = s.impactos.filter((h) => h.k === k && agora - h.t < 2.5);
    if (rec.length < 3) return null;
    const y = rec.reduce((a, h) => a + h.p[1], 0) / rec.length, z = rec.reduce((a, h) => a + h.p[2], 0) / rec.length;
    return { y, z, n: rec.length };
  }

  const api = {
    animated: true,
    radius: () => 2.7,
    alvo: () => [0.15, -0.3, -0.4],
    view: () => ({ yaw: 0.5, pitch: 0.3 }),
    limites: () => [-0.08, 1.25],
    minDist: () => 0.35,
    controls: () => [
      { type: 'toggle', key: 'ligado', label: 'Tubo ligado (filamento aquecido)', value: s.ligado, grupo: 'Fonte' },
      { type: 'range', key: 'Va', label: 'Tensão de aceleração', value: s.Va, min: 200, max: 5000, step: 50, unit: 'V', grupo: 'Fonte' },
      { type: 'toggle', key: 'campoE', label: 'Campo elétrico (placas)', value: s.campoE, grupo: 'Campos' },
      { type: 'range', key: 'Vd', label: 'Tensão nas placas', value: s.Vd, min: -400, max: 400, step: 5, unit: 'V', hint: 'positiva: placa de cima positiva', grupo: 'Campos' },
      { type: 'toggle', key: 'campoB', label: 'Campo magnético (bobinas)', value: s.campoB, grupo: 'Campos' },
      { type: 'range', key: 'I', label: 'Corrente nas bobinas', value: s.I, min: -0.5, max: 0.5, step: 0.005, unit: 'A', casas: 3, grupo: 'Campos' },
      { type: 'button', key: 'equilibrar', label: 'Equilibrar E e B (método de Thomson)', grupo: 'Campos' },
      { type: 'button', key: 'registrar', label: 'Registrar medida', destaque: true, grupo: 'Medidas' },
      { type: 'button', key: 'limpar', label: 'Apagar medidas', grupo: 'Medidas' },
      { type: 'toggle', key: 'mostrar:ideal', label: 'Mostrar a trajetória calculada do centro do feixe', value: s.mostrar.ideal, grupo: 'Visualização' },
      { type: 'toggle', key: 'mostrar:rotulos', label: 'Legendas das peças', value: s.mostrar.rotulos, grupo: 'Visualização' }
    ],
    set(key, v) {
      if (key.startsWith('mostrar:')) s.mostrar[key.slice(8)] = v;
      else if (key === 'grafico') s.grafico = v;
      else { s[key] = typeof s[key] === 'number' ? +v : v; }
      if (key === 'Va') cena.onEvent({ type: 'passo', chave: 'tensao' });
      if (key === 'Vd' && +v !== 0 && s.campoE) cena.onEvent({ type: 'passo', chave: 'desvio' });
      cena.onEvent({ type: 'leituras' });
    },
    action(nome) {
      if (nome === 'reiniciar') reiniciar();
      if (nome === 'equilibrar') {
        if (!s.Vd) { cena.onEvent({ type: 'aviso', texto: 'Primeiro aplique uma tensão nas placas: o equilíbrio é entre a força elétrica e a magnética.' }); return; }
        const eq = equilibrioThomson({ Va: s.Va, Vd: s.Vd });
        if (Math.abs(eq.I) > 0.5) { cena.onEvent({ type: 'aviso', texto: `Seriam necessários ${eq.I.toFixed(3).replace('.', ',')} A nas bobinas, acima do limite de 0,5 A. Diminua a tensão nas placas.` }); return; }
        s.campoE = true; s.campoB = true; s.I = Math.round(eq.I * 1e4) / 1e4;
        cena.onEvent({ type: 'controles' }); cena.onEvent({ type: 'passo', chave: 'equilibrio' });
      }
      if (nome === 'registrar') {
        const m = mediaTela(), c = campos(), teo = desvioTeorico(c);
        if (!m) { cena.onEvent({ type: 'aviso', texto: 'Ainda não há elétrons suficientes chegando à tela. Ligue o tubo e espere o ponto luminoso aparecer.' }); return; }
        s.medidas.push({ Va: c.Va, Vd: c.Vd, I: s.campoB ? s.I : 0, B: c.Bz, y: m.y * 1000, yTeo: teo.yTela * 1000, v: velocidadeFeixe(c.Va) });
        cena.onEvent({ type: 'passo', chave: 'medida' });
      }
      if (nome === 'limpar') s.medidas = [];
      cena.onEvent({ type: 'leituras' });
    },
    update(dt) {
      const c = campos();
      if (dt > 0) {
        if (s.ligado) {
          s.emitir += dt * 900;
          while (s.emitir > 1) { s.emitir--; if (s.eletrons.length < 1300) s.eletrons.push({ ...emitirEletron(r), rastro: [] }); }
        }
        const dtReal = dt * LENTO, sub = Math.max(1, Math.ceil(dtReal / 1.5e-11)), h = dtReal / sub;
        for (const el of s.eletrons) {
          for (let k = 0; k < sub && el.vivo; k++) { passoEletron(el, h, c); if (!el.k && el.p[0] > TUBO.colimador.x) el.k = chaveCampos(); }
          el.rastro.push(P(el.p)); if (el.rastro.length > 7) el.rastro.shift();
          if (!el.vivo && !el.registrado) {
            el.registrado = true; s.cont[el.fim]++;
            if (el.fim === 'placa') cena.onEvent({ type: 'passo', chave: 'placa' });
            const hit = { p: el.p.slice(), t: cena.time, k: el.k };
            if (el.fim === 'tela') { s.impactos.push(hit); if (s.impactos.length > 600) s.impactos.shift(); }
            else if (el.fim === 'vidro') { s.vidroHits.push(hit); if (s.vidroHits.length > 300) s.vidroHits.shift(); }
            else { s.anodoHits.push(hit); if (s.anodoHits.length > 400) s.anodoHits.shift(); }
          }
        }
        s.eletrons = s.eletrons.filter((el) => el.vivo || cena.time - (el.morte ??= cena.time) < 0.08);
        if (cena.time - s.ultimoEvento > 0.5) { s.ultimoEvento = cena.time; cena.onEvent({ type: 'leituras' }); }
      }
      return true;
    },
    draw(rc) {
      const model = m4.identity();
      peca.solido(rc, model);
      // elétrons em voo: pontos azulados e rastro curto (câmera lenta)
      pontos.clear(); rastro.begin();
      for (const el of s.eletrons) {
        if (!el.vivo) continue;
        pontos.add(P(el.p), 0.011, [0.55, 0.78, 1, 0.95], 0);
        if (el.rastro.length > 2) rastro.line(rc, el.rastro, el.rastro.map((_, i) => [0.35, 0.6, 1, 0.5 * i / el.rastro.length]), 0.004);
      }
      // brilho da tela fluorescente (cada impacto acende e apaga em ~0,8 s; o fósforo verde é o do tubo de Thomson)
      brilho.clear();
      const agora = rc.time;
      for (const hh of s.impactos) { const a = Math.max(0, 1 - (agora - hh.t) / 0.8); if (a > 0) brilho.add([X(TUBO.tela.x) - 0.01, hh.p[1] * S, hh.p[2] * S], 0.05, [0.45, 1, 0.55, 0.35 * a], 0); }
      const m = mediaTela();
      if (m && m.n > 4) brilho.add([X(TUBO.tela.x) - 0.012, m.y * S, m.z * S], 0.16, [0.4, 1, 0.5, Math.min(0.9, m.n / 60)], 0);
      for (const hh of s.vidroHits) { const a = Math.max(0, 1 - (agora - hh.t) / 1.2); if (a > 0) brilho.add(P(hh.p), 0.07, [0.4, 0.95, 0.5, 0.25 * a], 0); }
      for (const hh of s.anodoHits) { const a = Math.max(0, 1 - (agora - hh.t) / 0.25); if (a > 0) brilho.add(P(hh.p), 0.014, [1, 0.62, 0.3, 0.6 * a], 0); }
      if (s.ligado) brilho.add([X(0) + 0.01, 0, 0], 0.09, [1, 0.55, 0.2, 0.55], 0);
      pontos.draw(rc, model); rastro.draw(rc);
      if (s.mostrar.ideal) {
        const tr = trajetoria();
        linha.begin(); linha.line(rc, tr.map(P), tr.map(() => [1, 0.85, 0.4, 0.8]), 0.006); linha.draw(rc);
      }
      brilho.draw(rc, model);
      peca.vidro(rc, model, 0.1);
    },
    labels() {
      if (!s.mostrar.rotulos) return [];
      const T = TUBO, xc = X((T.placas.x0 + T.placas.x1) / 2);
      return [
        { id: 'cat', text: 'cátodo aquecido (−)', pos: [X(0), 0.12, 0], cls: 'is-small', dy: -160 },
        { id: 'ano', text: 'ânodo com furo (+)', pos: [X(T.anodo.x), 0.13, 0], cls: 'is-small', dy: -260 },
        { id: 'col', text: 'colimador', pos: [X(T.colimador.x), -0.13, 0], cls: 'is-small', dy: 160 },
        { id: 'pla', text: 'placas defletoras (campo E)', pos: [xc, 0.09, 0], cls: 'is-small', dy: -230 },
        { id: 'bob', text: 'bobinas (campo B)', pos: [xc, -T.bobinas.R * S, T.bobinas.R * S / 2], cls: 'is-small', dy: 40 },
        { id: 'tel', text: 'tela fluorescente', pos: [X(T.tela.x), 0.55, 0], cls: 'is-small', dy: -160 },
        { id: 'vac', text: 'vácuo', pos: [X(0.2), 0.42, 0], cls: 'is-small is-muted', dy: -130 },
        { id: 'fat', text: 'fonte de alta tensão', pos: [-4.6, TOPO + 1.8, -3.9], cls: 'is-small is-muted' },
        { id: 'fpl', text: 'fonte das placas', pos: [4.4, TOPO + 1.8, -3.9], cls: 'is-small is-muted' },
        { id: 'fbo', text: 'fonte das bobinas', pos: [0.4, TOPO + 1.8, -4.3], cls: 'is-small is-muted' }
      ];
    },
    pick(ctx) {
      const T = TUBO, xc = X((T.placas.x0 + T.placas.x1) / 2);
      const alvos = [['catodo', [X(0), 0, 0], 0.08], ['anodo', [X(T.anodo.x), 0, 0], 0.14], ['colimador', [X(T.colimador.x), 0, 0], 0.13], ['placas', [xc, 0, 0], 0.26], ['tela', [X(T.tela.x), 0, 0], 0.55], ['bobinas', [xc, 0, T.bobinas.R * S / 2], 0.3], ['bobinas', [xc, 0, -T.bobinas.R * S / 2], 0.3], ['fonteAT', [-4.6, TOPO + 0.8, -3.9], 1.2], ['vidro', [X(0.2), 0, 0], 0.5]];
      let best = null;
      for (const [part, c, rad] of alvos) { const t = raySphere(ctx.ray, c, rad); if (t >= 0 && (!best || t < best.t)) best = { t, part }; }
      return best;
    },
    leituras() {
      const c = campos(), teo = desvioTeorico(c), v = velocidadeFeixe(Math.max(c.Va, 1)), m = mediaTela();
      const tot = Object.values(s.cont).reduce((a, b) => a + b, 0) || 1;
      const out = [
        ['Velocidade dos elétrons', `${(v / 1e7).toFixed(2).replace('.', ',')} × 10⁷ m/s (${(v / K.c * 100).toFixed(1).replace('.', ',')} % da luz)`],
        ['Campo elétrico entre as placas', `${Math.round(Math.abs(c.Vd) / TUBO.placas.d).toLocaleString('pt-BR')} V/m`],
        ['Campo magnético das bobinas', `${(Math.abs(c.Bz) * 1e4).toFixed(2).replace('.', ',')} G (${(Math.abs(c.Bz) * 1e3).toFixed(3).replace('.', ',')} mT)`],
        ['Tempo entre as placas', `${(teo.tempoPlacas * 1e9).toFixed(2).replace('.', ',')} ns`],
        ['Desvio previsto na tela', teo.bateNaPlaca ? 'o feixe bate na placa' : `${(teo.yTela * 1000).toFixed(1).replace('.', ',')} mm`],
        ['Desvio medido (centro do ponto)', m ? `${(m.y * 1000).toFixed(1).replace('.', ',')} mm` : '—'],
        ['Elétrons que chegam à tela', `${Math.round(100 * s.cont.tela / tot)} %`, `ânodo ${Math.round(100 * s.cont.anodo / tot)} % · colimador ${Math.round(100 * s.cont.colimador / tot)} % · placas ${Math.round(100 * s.cont.placa / tot)} % · vidro ${Math.round(100 * s.cont.vidro / tot)} %`]
      ];
      if (s.campoE && s.campoB && c.Vd && c.Bz && m && Math.abs(m.y) < 0.0008) {
        const em = cargaMassaMedida(c.Va, c.Vd, c.Bz);
        out.push(['e/m pelo equilíbrio (v = E/B; e/m = v²/2V)', `${(em / 1e11).toFixed(3).replace('.', ',')} × 10¹¹ C/kg`, `aceito hoje: 1,759 × 10¹¹ C/kg`]);
      }
      return out;
    },
    grafico() {
      const c = campos();
      const pts = s.medidas;
      if (s.grafico === 'velocidade') {
        const curva = []; for (let V = 200; V <= 5000; V += 100) curva.push([V, velocidadeFeixe(V) / 1e7]);
        return { titulo: 'Velocidade × tensão de aceleração', x: { rotulo: 'tensão de aceleração (V)', min: 0, max: 5000 }, y: { rotulo: 'velocidade (10⁷ m/s)', min: 0, max: 4.5 },
          curvas: [{ pts: curva, rotulo: 'v = √(2eV/m)' }], pontos: pts.map((p) => ({ x: p.Va, y: p.v / 1e7 })), marcador: { x: c.Va, y: velocidadeFeixe(Math.max(c.Va, 1)) / 1e7 } };
      }
      if (s.grafico === 'aceleracao') {
        const curva = []; for (let V = 300; V <= 5000; V += 50) { const d = desvioTeorico({ Va: V, Vd: c.Vd, Bz: 0 }); if (!d.bateNaPlaca) curva.push([V, d.yTela * 1000]); }
        return { titulo: `Desvio × tensão de aceleração (placas a ${c.Vd} V)`, x: { rotulo: 'tensão de aceleração (V)', min: 0, max: 5000 }, y: { rotulo: 'desvio na tela (mm)', min: Math.min(-5, ...curva.map((p) => p[1])), max: Math.max(5, ...curva.map((p) => p[1])) },
          curvas: [{ pts: curva, rotulo: 'teoria: y ∝ 1/V' }], pontos: pts.filter((p) => p.Vd === c.Vd && !p.B).map((p) => ({ x: p.Va, y: p.y })), marcador: { x: c.Va, y: desvioTeorico(c).yTela * 1000 } };
      }
      const curva = []; for (let V = -400; V <= 400; V += 10) { const d = desvioTeorico({ Va: c.Va, Vd: V, Bz: c.Bz }); if (!d.bateNaPlaca) curva.push([V, d.yTela * 1000]); }
      return { titulo: `Desvio × tensão nas placas (aceleração de ${c.Va} V)`, x: { rotulo: 'tensão nas placas (V)', min: -400, max: 400 }, y: { rotulo: 'desvio na tela (mm)', min: -50, max: 50 },
        curvas: [{ pts: curva, rotulo: 'teoria (reta: y ∝ V)' }], pontos: pts.filter((p) => p.Va === c.Va && Math.abs(p.B - c.Bz) < 1e-9).map((p) => ({ x: p.Vd, y: p.y })), marcador: { x: c.Vd, y: desvioTeorico(c).yTela * 1000 } };
    },
    graficos: () => [['desvio', 'Desvio × placas'], ['aceleracao', 'Desvio × aceleração'], ['velocidade', 'Velocidade']],
    tabela: () => ({ colunas: ['Aceleração', 'Placas', 'Bobinas', 'Desvio medido', 'Previsto'], linhas: s.medidas.map((p) => [`${p.Va} V`, `${p.Vd} V`, `${p.I.toFixed(3).replace('.', ',')} A`, `${p.y.toFixed(1).replace('.', ',')} mm`, `${p.yTeo.toFixed(1).replace('.', ',')} mm`]) }),
    estado: () => ({ ...s, eletrons: s.eletrons.length, cont: { ...s.cont }, media: mediaTela(), campos: campos() }),
    stats: () => ({ eletrons: s.eletrons.length, cont: { ...s.cont }, media: mediaTela(), tri: peca.tri }),
    dispose() { peca.release(); pontos.release(); brilho.release(); rastro.release(); linha.release(); }
  };
  function trajetoria() {
    // centro do feixe, integrado a partir do ânodo (para comparar com os pontos)
    const c = campos(), v0 = velocidadeFeixe(Math.max(c.Va, 1));
    const el = { p: [TUBO.anodo.x + 1e-6, 0, 0], v: [v0, 0, 0], vivo: true };
    const pts = [[TUBO.catodo.x, 0, 0], el.p.slice()];
    const h = TUBO.tela.x / v0 / 400;
    for (let i = 0; i < 1200 && el.vivo; i++) { passoEletron(el, h, c); if (i % 6 === 0) pts.push(el.p.slice()); }
    pts.push(el.p.slice());
    return pts;
  }
  return api;
}
