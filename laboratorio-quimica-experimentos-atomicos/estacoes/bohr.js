/* Estação 4 — Espectro do hidrogênio (N. Bohr, 1913).
   Modo descarga: um conjunto de átomos é excitado por choques (chance ∝ 1/n³) e cada átomo decai pelos
   coeficientes de Einstein (../fisica.js); cada decaimento acende a linha correspondente no anteparo do
   espectroscópio (rede de 300 linhas/mm: sen θ = λ/d). As intensidades vêm só dessa física.
   Modo átomo único: o laser só é absorvido se a energia do fóton casar com uma transição; senão o fóton passa.
   Representação do átomo: órbita permitida (modelo de Bohr, histórico) ou nuvem de probabilidade (descrição
   quântica atual). Câmera lenta: 1 s na tela = 50 ns no átomo. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { SphereSet, BillboardSet, Ribbon } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261203-1';
import { sampleOrbital } from '../../laboratorio-quimica-tabela-periodica/orbitais.js?v=tabela-20261202-2';
import { Malha, Peca, MAT, hex, sala, fonte } from '../malha.js?v=atomicos-20261203-1';
import { energyH, transitionH, wavelengthToRGB, SERIES, NIVEL_MAX, vidaMedia, sortearDecaimento, absorver, excitarPorColisao, ajusteRydberg, RYDBERG_H, rng } from '../fisica.js?v=atomicos-20261203-1';

const TOPO = -1.2, LENTO = 5e-8;
const REDE_D = 1e-3 / 300 * 1e9;        // espaçamento da rede em nm (300 linhas/mm)
const GR = [-1.3, 0.15, 0], L_ANT = 3.0; // posição da rede e distância até o anteparo
const ATOMO = [1.5, 0.75, 0.7], LASER = [3.3, 0.75, 0.7];
const rN = (n) => 0.14 * n;               // raio desenhado do nível n (escala comprimida: o real cresce com n²)
const rA0 = (r) => 0.14 * Math.sqrt(r);   // mesma escala para a nuvem (r em a₀)

function montar(E) {
  const m = new Malha(), v = new Malha();
  sala(m, v, { topo: TOPO, largura: 32 });
  // tubo de descarga vertical num suporte, em frente à fenda
  const xt = GR[0], zt = 1.75;
  m.box([xt, TOPO + 0.05, zt], [0.9, 0.1, 0.6], hex('#2b2f36'), MAT.metal);
  m.cilindro([xt - 0.35, TOPO + 0.1, zt], [xt - 0.35, 1.05, zt], 0.025, hex('#9aa1aa'), MAT.metal, { seg: 10 });
  for (const y of [-0.62, 0.92]) m.box([xt - 0.18, y, zt], [0.36, 0.05, 0.05], hex('#9aa1aa'), MAT.metal);
  for (const [y0, y1] of [[-0.75, -0.55], [0.85, 1.05]]) m.cilindro([xt, y0, zt], [xt, y1, zt], 0.06, hex('#b9bfc6'), MAT.metal, { seg: 20 });
  v.lathe([xt, -0.55, zt], [xt, 0.85, zt], [[0, 0.11], [0.12, 0.11], [0.2, 0.025], [0.8, 0.025], [0.88, 0.11], [1, 0.11]], hex('#f0d6ec'), MAT.liso, { seg: 28 });
  fonte(m, [-3.4, TOPO, 1.2], { w: 2.4, cor: '#d4d7db', rotY: 0.5 });
  m.cabo(Malha.catenaria([-3.0, TOPO + 0.35, 1.9], [xt, -0.7, zt], 0.3), 0.03, hex('#c62d2d'));
  m.cabo(Malha.catenaria([-3.4, TOPO + 0.35, 2.1], [xt, 1.0, zt], -0.2), 0.03, hex('#1d1f22'));
  // espectroscópio: colimador (fenda + lente), mesa e rede de difração
  m.cilindro([xt, 0.15, zt - 0.2], [xt, 0.15, 0.25], 0.07, hex('#24272c'), MAT.plastico, { seg: 24 });
  m.box([xt, 0.15, zt - 0.2], [0.02, 0.1, 0.004], hex('#d7dbe0'), MAT.metal);
  m.cilindro([GR[0], TOPO, GR[2]], [GR[0], GR[1] - 0.12, GR[2]], 0.04, hex('#9aa1aa'), MAT.metal, { seg: 12 });
  m.cilindro([GR[0], GR[1] - 0.12, GR[2]], [GR[0], GR[1] - 0.09, GR[2]], 0.28, hex('#2b2f36'), MAT.metal, { seg: 32 });
  m.box([GR[0], GR[1], GR[2]], [0.22, 0.18, 0.012], hex('#9fb6d6'), { gloss: 0.95, metal: 0.4, pattern: 3 });
  // anteparo do espectro (atrás) com faixas para ultravioleta e infravermelho
  const za = GR[2] - L_ANT;
  m.box([GR[0] + 1.25, 0.35, za - 0.04], [3.3, 1.05, 0.06], hex('#15171b'), MAT.liso);
  m.box([GR[0] + 1.25, 0.35, za - 0.08], [3.45, 1.2, 0.04], hex('#3a3f47'), MAT.metal);
  for (const x of [GR[0] - 0.3, GR[0] + 2.8]) m.cilindro([x, TOPO, za - 0.05], [x, -0.2, za - 0.05], 0.04, hex('#9aa1aa'), MAT.metal, { seg: 10 });
  // laser sintonizável e o “átomo ampliado” sobre um projetor
  m.box([LASER[0] + 0.35, LASER[1], LASER[2]], [0.8, 0.22, 0.26], hex('#2d323a'), MAT.metal);
  m.cilindro([LASER[0] - 0.05, LASER[1], LASER[2]], [LASER[0] - 0.12, LASER[1], LASER[2]], 0.05, hex('#1a1c20'), MAT.plastico, { seg: 16 });
  m.box([LASER[0] + 0.35, (TOPO + LASER[1] - 0.11) / 2, LASER[2]], [0.12, LASER[1] - 0.11 - TOPO, 0.12], hex('#9aa1aa'), MAT.metal);
  m.cilindro([ATOMO[0], TOPO, ATOMO[2]], [ATOMO[0], TOPO + 0.14, ATOMO[2]], 0.55, hex('#1d2026'), MAT.plastico, { seg: 48 });
  m.anel([ATOMO[0], TOPO + 0.141, ATOMO[2]], [0, 1, 0], 0.45, 0.4, hex('#5fb3ff'), MAT.luz(1.2), { seg: 48 });
  return new Peca(E, { solido: m, vidro: v });
}

export function create(cena, state = {}) {
  const E = cena.E, peca = montar(E);
  const pts = new BillboardSet(E, 2600), esf = new SphereSet(E, 4, 'hi'), rib = new Ribbon(E, 9000);
  const r = rng(1913);
  const s = {
    modo: state.modo || 'descarga', rep: 'bohr', descarga: true, lambda: 656.5, Ee: 12.2,
    n: 1, ionizado: false, recaptura: 0, proxDecaimento: Infinity,
    atomos: Array.from({ length: 400 }, () => ({ n: 1, t: Infinity })), linhas: {}, fotons: [], ultimas: [], registros: [],
    nuvem: {}, ultimoEvento: 0
  };
  const chaveLinha = (ni, nf) => `${ni}-${nf}`;
  function nuvem(n) {
    if (!s.nuvem[n]) s.nuvem[n] = sampleOrbital({ n, l: 0, key: 's', zeff: 1, count: 900, rng: rng(n * 97) }).pos;
    return s.nuvem[n];
  }
  /* registrar uma emissão no espectro (e, no modo átomo, um fóton que sai do átomo) */
  function emitir(ni, nf, origem) {
    const t = transitionH(ni, nf), k = chaveLinha(ni, nf);
    s.linhas[k] = (s.linhas[k] || 0) + 1;
    if (origem === 'atomo') {
      const a = r() * Math.PI * 2, dir = [Math.cos(a), (r() - 0.5) * 0.3, Math.sin(a)], L = Math.hypot(...dir);
      s.fotons.push({ p: ATOMO.slice(), d: dir.map((x) => x / L), t0: cena.time, lambda: t.lambda, rgb: t.rgb, tipo: 'emissao' });
      s.ultimas.unshift({ ...t, ni, nf }); s.ultimas.length = Math.min(s.ultimas.length, 6);
      if (ni === 3 && nf === 2) cena.onEvent({ type: 'passo', chave: 'balmer-vermelho' });
    }
    if (nf === 2 && ni <= 6 && ni >= 3) {
      const vistas = [3, 4, 5, 6].filter((x) => s.linhas[chaveLinha(x, 2)]).length;
      if (vistas === 4) cena.onEvent({ type: 'passo', chave: 'balmer' });
    }
  }
  function agendar(n) { s.proxDecaimento = n > 1 ? cena.time - Math.log(1 - r()) * vidaMedia(n) / LENTO : Infinity; }
  function dispararLaser() {
    const nf = s.ionizado ? null : absorver(s.n, s.lambda);
    const rgb = wavelengthToRGB(s.lambda);
    s.fotons.push({ p: [LASER[0] - 0.12, LASER[1], LASER[2]], d: [-1, 0, 0], t0: cena.time, lambda: s.lambda, rgb, tipo: nf ? 'absorvido' : 'passa', nf });
    if (!nf) cena.onEvent({ type: 'passo', chave: 'passa' });
  }
  function dispararEletron() {
    if (s.ionizado) return;
    if (s.n !== 1) { cena.onEvent({ type: 'aviso', texto: 'Espere o átomo voltar ao estado fundamental (n = 1) antes do próximo choque.' }); return; }
    if (s.Ee >= -energyH(1)) { s.ionizado = true; s.recaptura = cena.time + 1.2; cena.onEvent({ type: 'aviso', texto: 'Energia acima de 13,6 eV: o elétron foi arrancado (ionização). Ele será recapturado em seguida.' }); return; }
    const n = excitarPorColisao(s.Ee, r);
    if (!n) { cena.onEvent({ type: 'aviso', texto: `Com ${s.Ee.toFixed(1).replace('.', ',')} eV o choque não excita o átomo: são necessários pelo menos 10,2 eV (de n = 1 para n = 2).` }); return; }
    s.n = n; agendar(n);
  }

  const api = {
    animated: true,
    radius: () => 2.9,
    alvo: () => [0.2, 0.1, -0.2],
    view: () => ({ yaw: 0.18, pitch: 0.28 }),
    limites: () => [-0.08, 1.3],
    minDist: () => 0.4,
    controls: () => [
      { type: 'segmented', key: 'modo', label: 'Fonte de átomos excitados', value: s.modo, options: [['descarga', 'Tubo de descarga'], ['atomo', 'Um átomo']], grupo: 'Experimento' },
      ...(s.modo === 'descarga' ? [{ type: 'toggle', key: 'descarga', label: 'Descarga ligada', value: s.descarga, grupo: 'Experimento' }] : [
        { type: 'range', key: 'lambda', label: 'Comprimento de onda do laser', value: s.lambda, min: 90, max: 1900, step: 0.1, casas: 1, unit: 'nm', grupo: 'Laser e choques' },
        { type: 'button', key: 'laser', label: 'Disparar fóton', destaque: true, grupo: 'Laser e choques' },
        { type: 'range', key: 'Ee', label: 'Energia do elétron do choque', value: s.Ee, min: 0, max: 15, step: 0.1, casas: 1, unit: 'eV', grupo: 'Laser e choques' },
        { type: 'button', key: 'choque', label: 'Disparar elétron', grupo: 'Laser e choques' }
      ]),
      { type: 'segmented', key: 'rep', label: 'Representação do átomo', value: s.rep, options: [['bohr', 'Bohr (1913)'], ['quantico', 'Quântica (atual)']], grupo: 'Visualização' },
      { type: 'button', key: 'registrar', label: 'Registrar as linhas observadas', destaque: s.modo === 'descarga', grupo: 'Medidas' },
      { type: 'button', key: 'limparEspectro', label: 'Limpar o espectro', grupo: 'Medidas' }
    ],
    set(key, v) {
      if (key === 'modo') { s.modo = v; s.fotons = []; cena.onEvent({ type: 'controles' }); }
      else if (key === 'lambda' || key === 'Ee') s[key] = +v;
      else if (key === 'descarga') { s.descarga = !!v; }
      else s[key] = v;
      if (s.modo === 'descarga' && s.descarga) cena.onEvent({ type: 'passo', chave: 'descarga' });
      cena.onEvent({ type: 'leituras' });
    },
    action(nome) {
      if (nome === 'reiniciar') { s.linhas = {}; s.fotons = []; s.n = 1; s.ionizado = false; s.proxDecaimento = Infinity; s.atomos.forEach((a) => { a.n = 1; a.t = Infinity; }); }
      if (nome === 'laser') dispararLaser();
      if (nome === 'choque') dispararEletron();
      if (nome === 'limparEspectro') s.linhas = {};
      if (nome === 'registrar') {
        // só as linhas que caem no anteparo (o anteparo cobre até cerca de 2000 nm) e foram vistas pelo menos 3 vezes
        const vistas = Object.keys(s.linhas).map((k) => k.split('-').map(Number)).filter(([ni, nf]) => s.linhas[chaveLinha(ni, nf)] >= 3 && transitionH(ni, nf).lambda < 2000);
        if (!vistas.length) { cena.onEvent({ type: 'aviso', texto: 'Ainda não há linhas no espectro. Ligue a descarga ou excite o átomo.' }); return; }
        // posição medida no anteparo com a resolução do espectroscópio (≈ 0,1 nm)
        s.registros = s.registros.filter((x) => !vistas.some(([ni, nf]) => x.ni === ni && x.nf === nf));
        for (const [ni, nf] of vistas) { const t = transitionH(ni, nf); s.registros.push({ ni, nf, lambda: t.lambda + (r() - 0.5) * 0.2 }); }
        if (s.registros.length >= 3) cena.onEvent({ type: 'passo', chave: 'rydberg' });
      }
      cena.onEvent({ type: 'leituras' });
    },
    update(dt) {
      if (dt <= 0) return true;
      const t = cena.time;
      if (s.modo === 'descarga' && s.descarga) {
        for (const a of s.atomos) {
          if (a.n === 1) { if (r() < dt * 2.5) { const n = excitarPorColisao(10 + 6 * r(), r); if (n) { a.n = n; a.t = t - Math.log(1 - r()) * vidaMedia(n) / LENTO; } } } // elétrons da descarga com energias espalhadas entre 10 e 16 eV
          else if (t >= a.t) { const nf = sortearDecaimento(a.n, r); emitir(a.n, nf, 'tubo'); a.n = nf; a.t = nf > 1 ? t - Math.log(1 - r()) * vidaMedia(nf) / LENTO : Infinity; }
        }
      }
      if (s.modo === 'atomo') {
        if (s.ionizado && t >= s.recaptura) { s.ionizado = false; s.n = excitarPorColisao(13.5, r) || 2; agendar(s.n); }
        if (!s.ionizado && t >= s.proxDecaimento) { const nf = sortearDecaimento(s.n, r); emitir(s.n, nf, 'atomo'); s.n = nf; agendar(nf); }
      }
      for (const f of s.fotons) {
        f.p = f.p.map((x, i) => x + f.d[i] * dt * 1.6);
        if (f.tipo === 'absorvido' && f.p[0] <= ATOMO[0] + 0.05) { f.fim = true; s.n = f.nf; agendar(s.n); cena.onEvent({ type: 'passo', chave: 'absorcao' }); }
      }
      // fóton não absorvido atravessa o átomo e segue (some da vista depois de passar por ele)
      s.fotons = s.fotons.filter((f) => !f.fim && t - f.t0 < 3.5 && !(f.tipo === 'passa' && f.p[0] < ATOMO[0] - 1.3));
      if (t - s.ultimoEvento > 0.35) { s.ultimoEvento = t; cena.onEvent({ type: 'leituras' }); }
      return true;
    },
    draw(rc) {
      const id = m4.identity(), t = rc.time;
      peca.solido(rc, id);
      pts.clear(); rib.begin();
      // brilho do tubo: soma das cores das linhas visíveis emitidas
      const vis = Object.entries(s.linhas).map(([k, c]) => { const [ni, nf] = k.split('-').map(Number); return { t: transitionH(ni, nf), c }; });
      const maxC = Math.max(1, ...vis.map((x) => x.c));
      if (s.modo === 'descarga' && s.descarga) {
        let cor = [0, 0, 0], w = 0;
        for (const x of vis) if (x.t.region === 'visível') { const k = x.c / maxC; cor = cor.map((c, i) => c + x.t.rgb[i] * k); w += k; }
        if (w) { cor = cor.map((c) => c / w); for (let y = -0.4; y <= 0.7; y += 0.08) pts.add([GR[0], y, 1.75], 0.12, [...cor, 0.55], 0); }
        rib.line(rc, [[GR[0], 0.15, 1.7], [GR[0], 0.15, 0.25]], [[1, 0.8, 0.9, 0.18], [1, 0.8, 0.9, 0.18]], 0.025);
      }
      // linhas no anteparo: x = x_rede + L·tg θ, sen θ = λ / d (primeira ordem)
      const za = GR[2] - L_ANT + 0.005;
      for (const x of vis) {
        const sn = x.t.lambda / REDE_D; if (sn >= 1) continue;
        const th = Math.asin(sn), xs = GR[0] + L_ANT * Math.tan(th);
        const k = Math.sqrt(x.c / maxC), cor = x.t.region === 'visível' ? x.t.rgb : x.t.region === 'ultravioleta' ? [0.62, 0.52, 0.95] : [0.75, 0.32, 0.28];
        rib.line(rc, [[xs, -0.1, za], [xs, 0.8, za]], [[...cor, 0.25 + 0.75 * k], [...cor, 0.25 + 0.75 * k]], 0.006 + 0.01 * k);
        if (x.t.region === 'visível') rib.line(rc, [[GR[0], GR[1], GR[2]], [xs, 0.35, za]], [[...cor, 0.04 * k], [...cor, 0.12 * k]], 0.01);
      }
      rib.line(rc, [[GR[0], -0.1, za], [GR[0], 0.8, za]], [[1, 0.9, 0.95, 0.3], [1, 0.9, 0.95, 0.3]], 0.01); // ordem zero
      // átomo ampliado
      const A = ATOMO, nAt = s.modo === 'atomo' ? s.n : 1;
      esf.clear(); esf.add(A, 0.03, [1, 0.45, 0.35], 0.5, 0); esf.draw(rc, id, { gloss: 0.6 });
      if (s.rep === 'bohr') {
        for (let n = 1; n <= NIVEL_MAX; n++) {
          const ring = Array.from({ length: 73 }, (_, i) => [A[0] + Math.cos(i / 72 * Math.PI * 2) * rN(n), A[1], A[2] + Math.sin(i / 72 * Math.PI * 2) * rN(n)]);
          const ativo = n === nAt && !s.ionizado;
          rib.line(rc, ring, ring.map(() => (ativo ? [0.45, 0.8, 1, 0.9] : [0.5, 0.6, 0.8, 0.2])), ativo ? 0.012 : 0.004);
        }
        // o elétron fica marcado na órbita permitida (sem girar: o modelo não descreve o movimento observável)
        if (!s.ionizado) pts.add([A[0] + rN(nAt), A[1], A[2]], 0.07, [0.5, 0.85, 1, 0.95], 0);
      } else if (!s.ionizado) {
        const P = nuvem(nAt);
        for (let i = 0; i < P.length / 3; i++) {
          const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], rr = Math.hypot(x, y, z) || 1e-9, k = rA0(rr) / rr;
          pts.add([A[0] + x * k, A[1] + z * k, A[2] + y * k], 0.022, [0.45, 0.75, 1, 0.35], 0);
        }
      }
      // fótons (pacote de onda colorido)
      for (const f of s.fotons) {
        const tail = Array.from({ length: 14 }, (_, i) => { const b = i * 0.025; const off = Math.sin((t * 40 - i) * 1.3) * 0.02; return [f.p[0] - f.d[0] * b, f.p[1] - f.d[1] * b + off, f.p[2] - f.d[2] * b]; });
        rib.line(rc, tail, tail.map((_, i) => [...f.rgb, 0.9 * (1 - i / 14)]), 0.008);
        pts.add(f.p, 0.05, [...f.rgb, 0.9], 0);
      }
      rib.draw(rc); pts.draw(rc, id);
      peca.vidro(rc, id, 0.14);
    },
    labels() {
      const A = ATOMO, out = [
        { id: 'tb', text: s.modo === 'descarga' && s.descarga ? 'tubo de descarga (hidrogênio) — ligado' : 'tubo de descarga (hidrogênio)', pos: [GR[0], 1.12, 1.75], cls: 'is-small', dy: -110 },
        { id: 'rd', text: 'rede de difração', pos: [GR[0], GR[1] + 0.15, GR[2]], cls: 'is-small', dy: -140 },
        { id: 'an', text: 'anteparo: linhas do espectro', pos: [GR[0] + 1.25, 0.95, GR[2] - L_ANT], cls: 'is-small', dy: -110 },
        { id: 'at', text: s.rep === 'bohr' ? 'átomo ampliado — órbitas permitidas de Bohr (raios fora de escala)' : 'átomo ampliado — nuvem de probabilidade (orbital ns)', pos: [A[0], A[1] + 0.5, A[2]], cls: 'is-small is-accent', dy: -24 },
        { id: 'nv', text: s.ionizado ? 'ionizado (n = ∞)' : `n = ${s.modo === 'atomo' ? s.n : 1}`, pos: [A[0], A[1] - 0.25, A[2] + 0.8], cls: 'is-small' }
      ];
      if (s.modo === 'atomo') out.push({ id: 'lz', text: `laser: ${s.lambda.toFixed(1).replace('.', ',')} nm`, pos: [LASER[0] + 0.35, LASER[1] + 0.2, LASER[2]], cls: 'is-small', dy: -110 });
      for (const [nm, txt] of [[410.2, '410'], [656.3, '656 nm'], [121.6, 'UV'], [1875, 'IV 1875']]) {
        const th = Math.asin(nm / REDE_D);
        out.push({ id: `e${nm}`, text: txt, pos: [GR[0] + L_ANT * Math.tan(th), -0.18, GR[2] - L_ANT], cls: 'is-small is-muted', dy: 30 });
      }
      for (const f of s.fotons.slice(-3)) out.push({ id: `f${f.t0}`, text: `${f.lambda.toFixed(1).replace('.', ',')} nm${f.tipo === 'passa' ? ' — não absorvido' : f.tipo === 'absorvido' ? ' — absorvido' : ''}`, pos: f.p, cls: 'is-small is-photon', dy: -160 });
      return out;
    },
    pick(ctx) {
      const alvos = [['tubo', [GR[0], 0.15, 1.75], 0.3], ['fonte', [-3.4, TOPO + 0.8, 1.2], 1.0], ['espectroscopio', [GR[0], GR[1], GR[2]], 0.3], ['anteparo', [GR[0] + 1.25, 0.35, GR[2] - L_ANT], 1.4], ['laser', [LASER[0] + 0.35, LASER[1], LASER[2]], 0.4], ['atomo', ATOMO, 0.9]];
      let best = null;
      for (const [part, c, rad] of alvos) { const t = raySphere(ctx.ray, c, rad); if (t >= 0 && (!best || t < best.t)) best = { t, part }; }
      return best;
    },
    leituras() {
      const out = [];
      if (s.modo === 'atomo') {
        out.push(['Nível atual', s.ionizado ? 'ionizado (n = ∞)' : `n = ${s.n} · E = ${energyH(s.n).toFixed(2).replace('.', ',')} eV`]);
        const fot = 1239.842 / s.lambda;
        out.push(['Fóton do laser', `${s.lambda.toFixed(1).replace('.', ',')} nm = ${fot.toFixed(3).replace('.', ',')} eV`]);
        const alvo = !s.ionizado && absorver(s.n, s.lambda);
        out.push(['Absorção possível?', alvo ? `sim: n = ${s.n} → ${alvo}` : 'não: nenhuma transição com essa energia']);
        const u = s.ultimas[0];
        if (u) out.push(['Última emissão', `${u.ni} → ${u.nf}: ${u.lambda.toFixed(1).replace('.', ',')} nm (${u.colorName})${u.series ? `, série de ${u.series}` : ''}`]);
      } else {
        const tot = Object.values(s.linhas).reduce((a, b) => a + b, 0);
        out.push(['Fótons detectados', tot.toLocaleString('pt-BR')]);
        const fortes = Object.entries(s.linhas).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, c]) => { const [ni, nf] = k.split('-').map(Number); return `${transitionH(ni, nf).lambda.toFixed(0)} nm (${ni}→${nf})`; });
        if (fortes.length) out.push(['Linhas mais intensas', fortes.join(' · ')]);
      }
      const aj = ajusteRydberg(s.registros);
      if (aj) out.push(['Constante de Rydberg (ajuste)', `${(aj.R / 1e7).toFixed(4).replace('.', ',')} × 10⁷ m⁻¹`, `para o hidrogênio: ${(RYDBERG_H / 1e7).toFixed(4).replace('.', ',')} × 10⁷ m⁻¹`]);
      return out;
    },
    grafico() {
      const aj = ajusteRydberg(s.registros);
      const pts = s.registros.map((x) => ({ x: 1 / x.nf ** 2 - 1 / x.ni ** 2, y: 1 / (x.lambda * 1e-9) / 1e6 }));
      return { titulo: 'Linhas registradas: 1/λ × (1/n_f² − 1/n_i²)', x: { rotulo: '1/n_f² − 1/n_i²', min: 0, max: 1 }, y: { rotulo: '1/λ (10⁶ m⁻¹)', min: 0, max: 11.5 },
        curvas: aj ? [{ pts: [[0, 0], [1, aj.R / 1e6]], rotulo: `reta ajustada (R = ${(aj.R / 1e7).toFixed(3).replace('.', ',')}·10⁷ m⁻¹)` }] : [], pontos: pts, rotuloPontos: 'linhas', vazio: 'Registre as linhas observadas para ver a reta.' };
    },
    tabela: () => ({ colunas: ['Transição', 'Série', 'λ medido', 'Região'], linhas: s.registros.map((x) => { const t = transitionH(x.ni, x.nf); return [`${x.ni} → ${x.nf}`, SERIES[x.nf] || '—', `${x.lambda.toFixed(1).replace('.', ',')} nm`, t.region]; }) }),
    extraHtml: () => `<h3>Níveis de energia e espectro</h3><svg class="xa-niveis" id="xa-niveis" viewBox="0 0 320 270" role="img" aria-label="Diagrama dos níveis de energia do hidrogênio"></svg>
      <canvas class="xa-espectro" id="xa-espectro" role="img" aria-label="Espectro acumulado: linhas de emissão do hidrogênio"></canvas>
      <p class="xa-legenda-extra">No diagrama, clique num nível acima do atual para sintonizar o laser na transição exata (modo “Um átomo”). O espectro vai do ultravioleta (série de Lyman) ao infravermelho (Paschen).</p>`,
    extraClique(e) {
      const g = e.target.closest?.('[data-n]');
      if (g && e.type === 'click' && s.modo === 'atomo' && !s.ionizado) {
        const n = +g.dataset.n;
        if (n > s.n) { s.lambda = Math.round(transitionH(s.n, n).lambda * 10) / 10; cena.onEvent({ type: 'controles' }); cena.onEvent({ type: 'leituras' }); }
      }
    },
    extraQuadro(root) {
      const svg = root.querySelector('#xa-niveis');
      if (svg) {
        const chave = `${s.modo}|${s.n}|${s.ionizado}|${s.ultimas[0]?.ni}-${s.ultimas[0]?.nf}`;
        if (svg.dataset.k !== chave) {
          svg.dataset.k = chave;
          const Y = (E) => 14 + (1 - (E - energyH(1)) / (0 - energyH(1))) * 240;
          let h = '';
          for (let n = 1; n <= NIVEL_MAX; n++) {
            const y = Y(energyH(n)), at = s.modo === 'atomo' && !s.ionizado && n === s.n;
            h += `<g data-n="${n}" class="lv" style="cursor:${s.modo === 'atomo' && n > s.n ? 'pointer' : 'default'}"><rect x="40" y="${y - 7}" width="200" height="14" fill="transparent"/><line x1="44" x2="236" y1="${y}" y2="${y}" stroke="${at ? '#7cc4ff' : 'rgba(200,210,230,.5)'}" stroke-width="${at ? 3 : 1.2}"/>${n <= 4 ? `<text x="38" y="${y + 4}" fill="#c9d1de" font-size="11" text-anchor="end">n=${n}</text><text x="244" y="${y + 4}" fill="#8f9ab0" font-size="10">${energyH(n).toFixed(2).replace('.', ',')} eV</text>` : `<text x="${n === 5 ? 12 : 268}" y="${y + (n === 5 ? 9 : -1)}" fill="#c9d1de" font-size="9">n=${n}</text>`}</g>`;
          }
          h += `<line x1="44" x2="236" y1="${Y(0)}" y2="${Y(0)}" stroke="rgba(200,210,230,.3)" stroke-dasharray="4 3"/><text x="244" y="${Y(0) - 3}" fill="#8f9ab0" font-size="10">∞ · 0 eV</text>`;
          s.ultimas.slice(0, 3).forEach((u, i) => { const x = 210 - i * 40, c = `rgb(${u.rgb.map((v) => Math.round(v * 255)).join(',')})`; h += `<line x1="${x}" x2="${x}" y1="${Y(energyH(u.ni))}" y2="${Y(energyH(u.nf)) - 6}" stroke="${c}" stroke-width="2.5"/><path d="M${x - 4} ${Y(energyH(u.nf)) - 8}l4 7 4-7z" fill="${c}"/>`; });
          svg.innerHTML = h;
        }
      }
      const cv = root.querySelector('#xa-espectro');
      if (cv) {
        const dpr = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
        if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
        const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
        // eixo em escala logarítmica de 90 a 2000 nm
        const X = (l) => 8 + (Math.log(l / 90) / Math.log(2000 / 90)) * (W - 16);
        const g = c.createLinearGradient(X(380), 0, X(750), 0);
        for (let l = 380; l <= 750; l += 30) g.addColorStop((X(l) - X(380)) / (X(750) - X(380)), `rgba(${wavelengthToRGB(l).map((v) => Math.round(v * 255)).join(',')},.14)`);
        c.fillStyle = g; c.fillRect(X(380), 8, X(750) - X(380), H - 30);
        const maxC = Math.max(1, ...Object.values(s.linhas));
        for (const [k, cnt] of Object.entries(s.linhas)) {
          const [ni, nf] = k.split('-').map(Number), t = transitionH(ni, nf), x = X(t.lambda), a = 0.25 + 0.75 * Math.sqrt(cnt / maxC);
          const cor = t.region === 'visível' ? t.rgb : t.region === 'ultravioleta' ? [0.62, 0.52, 0.95] : [0.75, 0.32, 0.28];
          c.strokeStyle = `rgba(${cor.map((v) => Math.round(v * 255)).join(',')},${a})`; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 8); c.lineTo(x, H - 22); c.stroke();
        }
        c.fillStyle = '#8f9ab0'; c.font = '10px system-ui'; c.textAlign = 'center';
        for (const [l, t] of [[100, '100'], [200, '200'], [400, '400'], [700, '700'], [1000, '1000'], [1875, '1875 nm']]) c.fillText(t, X(l), H - 8);
        c.textAlign = 'left'; c.fillText('Lyman (UV)', X(92), 18); c.fillText('Balmer', X(390), 18); c.fillText('Paschen (IV)', X(900), 18);
      }
    },
    estado: () => ({ modo: s.modo, n: s.n, ionizado: s.ionizado, linhas: { ...s.linhas }, fotons: s.fotons.map((f) => ({ tipo: f.tipo, lambda: f.lambda, x: f.p[0] })), registros: s.registros.slice(), lambda: s.lambda, rep: s.rep, grafico: 'rydberg' }),
    stats: () => ({ linhas: Object.keys(s.linhas).length, tri: peca.tri }),
    dispose() { peca.release(); pts.release(); esf.release(); rib.release(); }
  };
  return api;
}
