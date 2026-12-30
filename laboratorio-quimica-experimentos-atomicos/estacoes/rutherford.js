/* Estação 3 — Lâmina de ouro (Geiger e Marsden, 1909; Rutherford, 1911).
   Vista “câmara” (a que abre): a lâmina em 3D numa câmara escura, em ../camara/ (física, cena e controles próprios).
   Vista “aparelho”: câmara de vácuo em escala (1 unidade = 10 cm). As partículas saem da fonte no bloco de chumbo;
   as que não acertam a fenda do colimador param nele. Na lâmina, cada partícula recebe o desvio sorteado pela
   física (../fisica.js: núcleo mais próximo + espalhamento múltiplo) e segue em linha reta até um obstáculo:
   a tela de sulfeto de zinco (conta e pisca) ou a parede da câmara.
   A contagem no detector usa a taxa prevista pela seção de choque de Rutherford (Poisson), também quando o tempo
   está acelerado. Vista “núcleo”: trajetórias de Coulomb integradas, em femtômetros. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { SphereSet, BillboardSet, Ribbon } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261203-1';
import { Malha, Peca, MAT, hex, sala, fonte } from '../malha.js?v=atomicos-20261230-1';
import { MATERIAIS, FONTES, distanciaMinimaFm, anguloRutherford, parametroImpacto, raioNuclearFm, espalhamentoMultiplo, fracaoAcima, sortearDesvio, taxaEsperada, trajetoriaAlfa, rng, gauss } from '../fisica.js?v=atomicos-20261230-1';

import { criarCamara } from '../camara/cena3d.js?v=atomicos-20261230-1';

const TOPO = -1.3, Y0 = 0;                 // tampo da bancada e altura do feixe
const RC = 1.35, H0 = -0.55, H1 = 0.55;     // câmara: raio e alturas do piso e da tampa (em relação ao feixe)
const XF = -1.0, XC = -0.55;                // fonte e colimador (a lâmina fica na origem)
const FENDA = { y: 0.02, z: 0.01 };         // meia-altura e meia-largura da fenda (2 mm × 4 mm)
const RD = 1.0, TELA = { w: 0.1, h: 0.1 };  // detector: distância à lâmina e tamanho da tela (1 cm × 1 cm)
const FLUXO = 2e4;                          // partículas por segundo que atravessam a lâmina
const VIS = 1.8;                            // velocidade das partículas desenhadas (unidades por segundo)

function montarAparelho(E, angulo) {
  const m = new Malha(), v = new Malha();
  sala(m, v, { topo: TOPO, largura: 30 });
  // base e câmara (piso metálico, parede de vidro, tampa com anel)
  m.cilindro([0, TOPO, 0], [0, Y0 + H0, 0], 1.55, hex('#2b2f36'), MAT.metal, { seg: 64 });
  m.cilindro([0, Y0 + H0, 0], [0, Y0 + H0 + 0.04, 0], RC + 0.06, hex('#a9afb7'), MAT.metal, { seg: 64 });
  v.cilindro([0, Y0 + H0 + 0.04, 0], [0, Y0 + H1, 0], RC, hex('#dbe7f1'), MAT.liso, { seg: 72, tampas: false });
  m.toro([0, Y0 + H1, 0], [0, 1, 0], RC, 0.04, hex('#a9afb7'), MAT.metal, { seg: 72, lados: 8 });
  v.anel([0, Y0 + H1, 0], [0, 1, 0], RC, 0, hex('#dbe7f1'), MAT.liso, { seg: 72 });
  m.cilindro([RC * 0.7, Y0 + H1, -RC * 0.7], [RC * 0.7, Y0 + H1 + 0.35, -RC * 0.7], 0.06, hex('#a9afb7'), MAT.metal, { seg: 16 }); // saída para a bomba de vácuo
  m.cabo(Malha.catenaria([RC * 0.7, Y0 + H1 + 0.35, -RC * 0.7], [3.2, TOPO + 0.4, -2.6], 0.2), 0.06, hex('#2a2d33'));
  m.box([3.4, TOPO + 0.6, -2.8], [1.4, 1.2, 1.0], hex('#3c6e9a'), MAT.liso);
  // fonte em bloco de chumbo, com a amostra (selo amarelo de radiação só como símbolo)
  m.box([XF - 0.06, Y0, 0], [0.32, 0.3, 0.3], hex('#5b6068'), MAT.chumbo);
  m.cilindro([XF - 0.02, Y0, 0], [XF + 0.1, Y0, 0], 0.03, hex('#2a2d33'), MAT.metal, { seg: 16 });
  m.cilindro([XF - 0.06, Y0 - 0.15, 0], [XF - 0.06, Y0 + H0, 0], 0.03, hex('#8e949c'), MAT.metal, { seg: 10 });
  // colimador de chumbo com fenda (quatro blocos em volta da abertura)
  const t = 0.05, a = 0.22;
  m.box([XC, Y0 + (a + FENDA.y) / 2, 0], [t, a - FENDA.y, 2 * a], hex('#5b6068'), MAT.chumbo);
  m.box([XC, Y0 - (a + FENDA.y) / 2, 0], [t, a - FENDA.y, 2 * a], hex('#5b6068'), MAT.chumbo);
  m.box([XC, Y0, (a + FENDA.z) / 2], [t, 2 * FENDA.y, a - FENDA.z], hex('#5b6068'), MAT.chumbo);
  m.box([XC, Y0, -(a + FENDA.z) / 2], [t, 2 * FENDA.y, a - FENDA.z], hex('#5b6068'), MAT.chumbo);
  m.cilindro([XC, Y0 - a, 0], [XC, Y0 + H0, 0], 0.03, hex('#8e949c'), MAT.metal, { seg: 10 });
  // lâmina de ouro num aro, no eixo de giro
  m.anel([0, Y0, 0], [1, 0, 0], 0.16, 0.12, hex('#9aa1aa'), MAT.metal, { seg: 40 });
  m.box([0, Y0, 0], [0.002, 0.24, 0.24], hex('#e3b65e'), MAT.ouro);
  m.cilindro([0, Y0 - 0.16, 0], [0, Y0 + H0, 0], 0.025, hex('#8e949c'), MAT.metal, { seg: 10 });
  return new Peca(E, { solido: m, vidro: v });
}
/* braço giratório com a tela de ZnS e o microscópio (malha à parte, girada pelo ângulo do detector) */
function montarBraco(E) {
  const m = new Malha();
  m.cilindro([0, Y0 + H0 + 0.05, 0], [0, Y0 + H0 + 0.09, 0], 0.12, hex('#c39a55'), MAT.latao, { seg: 32 });
  m.box([RD / 2 + 0.1, Y0 + H0 + 0.07, 0], [RD + 0.2, 0.04, 0.08], hex('#c39a55'), MAT.latao);
  m.box([RD, Y0 + (H0 + 0.07 - TELA.h / 2) / 2 + 0.0, 0], [0.04, -H0 - 0.07 - TELA.h / 2 + 0.02, 0.05], hex('#c39a55'), MAT.latao);
  m.box([RD + 0.01, Y0, 0], [0.012, TELA.h, TELA.w], hex('#e8f0e0'), { gloss: 0.2, metal: 0, pattern: 0, emit: 0.05 });
  m.cilindro([RD + 0.02, Y0, 0], [RD + 0.75, Y0, 0], 0.05, hex('#1f2228'), MAT.plastico, { seg: 24 });
  m.cilindro([RD + 0.75, Y0, 0], [RD + 0.9, Y0, 0], 0.035, hex('#1f2228'), MAT.plastico, { seg: 20 });
  m.toro([RD + 0.3, Y0, 0], [1, 0, 0], 0.07, 0.015, hex('#9aa1aa'), MAT.metal, { seg: 20, lados: 6 });
  return new Peca(E, { solido: m });
}

export function create(cena, state = {}) {
  const E = cena.E;
  let camara = null;                         // criada ao abrir; continua viva enquanto a estação estiver aberta
  const peca = montarAparelho(E), braco = montarBraco(E);
  const pontos = new BillboardSet(E, 400), flashes = new BillboardSet(E, 80), rib = new Ribbon(E, 8000), esf = new SphereSet(E, 8, 'hi');
  const r = rng(1909);
  const s = {
    vista: state.vista === 'aparelho' || state.vista === 'nucleo' ? state.vista : 'camara', material: 'Au', fonte: 'po210', espessura: 0.4, angulo: state.angulo ?? 20, ritmo: 1, feixe: true,
    mostrar: { rotulos: true, todas: true },
    alfas: [], emitir: 0, flashes: [], contagem: 0, tempoContagem: 0, registros: [], acc: 0, bZoom: 1,
    zoomT: 0, ultimoEvento: 0, voltas: 0
  };
  const cfg = () => ({ E: FONTES[s.fonte].E, mat: MATERIAIS[s.material], tM: s.espessura * 1e-6 });
  const thD = () => s.angulo * Math.PI / 180;
  const dFm = () => distanciaMinimaFm(FONTES[s.fonte].E, MATERIAIS[s.material].Z);

  /* taxa esperada no detector (partículas/s). Perto do feixe direto, por sorteio (espalhamento múltiplo). */
  let cacheTaxa = { chave: '', valor: 0 };
  function taxaDetector() {
    const c = cfg(), chave = `${s.material}|${s.fonte}|${s.espessura}|${s.angulo}`;
    if (cacheTaxa.chave === chave) return cacheTaxa.valor;
    const th = thD(), dTheta = TELA.w / RD;
    let valor;
    const th0 = espalhamentoMultiplo(c.E, c.mat, c.tM);
    if (th > 6 * th0 + dTheta) valor = taxaEsperada(th, { ...c, fluxo: FLUXO, dTheta, w: TELA.h, R: RD });
    else {
      const N = 120000, rr = rng(7); let n = 0;
      for (let i = 0; i < N; i++) {
        const d = sortearDesvio(rr, c);
        // direção no espaço (feixe em +x; φ em torno do feixe) → ângulo horizontal e altura no plano do detector
        const sx = Math.cos(d.theta), sy = Math.sin(d.theta) * Math.sin(d.phi), sz = Math.sin(d.theta) * Math.cos(d.phi);
        const ang = Math.atan2(-sz, sx), alt = Math.asin(Math.max(-1, Math.min(1, sy)));
        if (Math.abs(ang - th) < dTheta / 2 && Math.abs(alt) < TELA.h / RD / 2) n++;
      }
      valor = FLUXO * n / N;
    }
    cacheTaxa = { chave, valor };
    return valor;
  }
  const poisson = (lam) => { if (lam > 30) return Math.max(0, Math.round(lam + Math.sqrt(lam) * gauss(r))); let L = Math.exp(-lam), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };

  /* partícula desenhada: polilinha fonte → (colimador | lâmina → obstáculo) */
  function novaAlfa(forcado = null) {
    const spread = 0.05; // abertura do feixe que sai do bloco (rad)
    const dir0 = [1, gauss(r) * spread * 0.6, gauss(r) * spread * 0.6];
    const L = Math.hypot(...dir0); dir0.forEach((x, i) => (dir0[i] = x / L));
    const p0 = [XF + 0.1, Y0, 0];
    const tc = (XC - p0[0]) / dir0[0], pc = p0.map((x, i) => x + dir0[i] * tc);
    if (!forcado && (Math.abs(pc[1] - Y0) > FENDA.y || Math.abs(pc[2]) > FENDA.z)) return { pts: [p0, pc], fim: 'colimador' };
    // na lâmina (x = 0): desvio sorteado (ou o de um evento contado)
    const tf = (0 - p0[0]) / dir0[0], pf = forcado ? [0, Y0 + (r() - 0.5) * 0.02, (r() - 0.5) * 0.01] : p0.map((x, i) => x + dir0[i] * tf);
    let dir;
    if (forcado) {
      // direção até um ponto da tela do detector
      const ang = thD() + (r() - 0.5) * TELA.w / RD, y = (r() - 0.5) * TELA.h;
      const alvo = [RD * Math.cos(ang), Y0 + y, -RD * Math.sin(ang)];
      dir = alvo.map((x, i) => x - pf[i]); const l = Math.hypot(...dir); dir = dir.map((x) => x / l);
    } else {
      const d = sortearDesvio(r, cfg());
      dir = [Math.cos(d.theta), Math.sin(d.theta) * Math.sin(d.phi), Math.sin(d.theta) * Math.cos(d.phi)];
      if (d.theta > Math.PI / 2) { s.voltas++; cena.onEvent({ type: 'passo', chave: 'volta' }); }
    }
    // obstáculos: tela do detector (retângulo no braço) ou parede/piso/tampa da câmara
    let tMin = Infinity, fim = 'parede';
    const ang = thD(), n = [Math.cos(ang), 0, -Math.sin(ang)], c = [RD * n[0], Y0, RD * n[2]];
    const den = dir[0] * n[0] + dir[2] * n[2];
    if (den > 1e-6) {
      const tt = ((c[0] - pf[0]) * n[0] + (c[2] - pf[2]) * n[2]) / den;
      const q = pf.map((x, i) => x + dir[i] * tt), lat = [-(q[0] - c[0]) * n[2] + (q[2] - c[2]) * n[0]];
      const lateral = (q[0] - c[0]) * (-n[2]) + (q[2] - c[2]) * n[0];
      if (tt > 0 && Math.abs(lateral) <= TELA.w / 2 && Math.abs(q[1] - Y0) <= TELA.h / 2) { tMin = tt; fim = 'detector'; }
      void lat;
    }
    const A = dir[0] ** 2 + dir[2] ** 2, B = 2 * (pf[0] * dir[0] + pf[2] * dir[2]), C = pf[0] ** 2 + pf[2] ** 2 - RC * RC;
    const tw = A > 1e-9 ? (-B + Math.sqrt(B * B - 4 * A * C)) / (2 * A) : Infinity;
    if (tw < tMin) { tMin = tw; fim = 'parede'; }
    for (const h of [H0 + 0.04, H1]) { if (Math.abs(dir[1]) > 1e-9) { const th = (Y0 + h - pf[1]) / dir[1]; if (th > 0 && th < tMin) { tMin = th; fim = h > 0 ? 'tampa' : 'piso'; } } }
    const pe = pf.map((x, i) => x + dir[i] * tMin);
    return { pts: [p0, pf, pe], fim, contada: !!forcado };
  }
  function lancar(a) {
    const seg = []; let L = 0;
    for (let i = 1; i < a.pts.length; i++) { const l = Math.hypot(...a.pts[i].map((x, k) => x - a.pts[i - 1][k])); seg.push(l); L += l; }
    s.alfas.push({ ...a, seg, L, d: 0 });
  }
  function posAlfa(a) {
    let d = a.d;
    for (let i = 0; i < a.seg.length; i++) {
      if (d <= a.seg[i]) { const f = d / a.seg[i]; return a.pts[i].map((x, k) => x + (a.pts[i + 1][k] - x) * f); }
      d -= a.seg[i];
    }
    return a.pts[a.pts.length - 1];
  }
  function trilha(a) {
    const out = [a.pts[0]]; let d = a.d;
    for (let i = 0; i < a.seg.length; i++) { if (d <= a.seg[i]) { out.push(posAlfa(a)); return out; } d -= a.seg[i]; out.push(a.pts[i + 1]); }
    return out;
  }
  function zerar() { s.contagem = 0; s.tempoContagem = 0; s.acc = 0; }
  function varredura() {
    const angs = [5, 10, 15, 20, 30, 45, 60, 75, 90, 105, 120, 135, 150];
    const guardado = s.angulo, T = 600 * 10; // 10 min de contagem real em cada ângulo, com o feixe de 2·10⁴ /s
    for (const a of angs) { s.angulo = a; const n = poisson(taxaDetector() * T); s.registros.push({ angulo: a, n, t: T, mat: s.material, fonte: s.fonte, esp: s.espessura }); }
    s.angulo = guardado;
    cena.onEvent({ type: 'passo', chave: 'curva' });
  }

  const api = {
    animated: true,
    radius: () => (s.vista === 'aparelho' ? 1.9 : 3.3),
    alvo: () => (s.vista === 'aparelho' ? [0.1, -0.15, 0] : [0, 0, 0]),
    view: () => (s.vista === 'aparelho' ? { yaw: 0.25, pitch: 0.55 } : { yaw: 0, pitch: 1.2 }),
    limites: () => (s.vista === 'aparelho' ? [-0.05, 1.4] : [-1.4, 1.45]),
    minDist: () => 0.35,
    controls: () => [
      { type: 'segmented', key: 'vista', label: 'Ver', value: s.vista, options: [['camara', 'Câmara 3D'], ['aparelho', 'O aparelho'], ['nucleo', 'Trajetórias no plano']], grupo: 'Vista' },
      ...(s.vista === 'nucleo' ? [{ type: 'range', key: 'bZoom', label: 'Parâmetro de impacto (b / d)', value: s.bZoom, min: 0.05, max: 4, step: 0.05, casas: 2, hint: 'd = distância de máxima aproximação num choque frontal', grupo: 'Vista' }] : []),
      { type: 'select', key: 'fonte', label: 'Fonte de partículas alfa', value: s.fonte, options: Object.entries(FONTES).map(([k, f]) => [k, `${f.nome} — ${f.E.toFixed(2).replace('.', ',')} MeV`]), grupo: 'Experimento' },
      { type: 'select', key: 'material', label: 'Lâmina', value: s.material, options: Object.entries(MATERIAIS).map(([k, x]) => [k, `${x.nome} (Z = ${x.Z})`]), grupo: 'Experimento' },
      { type: 'range', key: 'espessura', label: 'Espessura da lâmina', value: s.espessura, min: 0.1, max: 2, step: 0.1, casas: 1, unit: 'μm', grupo: 'Experimento' },
      { type: 'toggle', key: 'feixe', label: 'Feixe ligado', value: s.feixe, grupo: 'Experimento' },
      { type: 'range', key: 'angulo', label: 'Ângulo do detector', value: s.angulo, min: 0, max: 165, step: 1, unit: '°', grupo: 'Detector' },
      { type: 'segmented', key: 'ritmo', label: 'Ritmo da contagem', value: String(s.ritmo), options: [['1', 'real'], ['100', '100×'], ['10000', '10 000×']], grupo: 'Detector' },
      { type: 'button', key: 'registrar', label: 'Registrar contagem', destaque: true, grupo: 'Detector' },
      { type: 'button', key: 'zerar', label: 'Zerar contador', grupo: 'Detector' },
      { type: 'button', key: 'varredura', label: 'Varredura: 10 min em 13 ângulos', grupo: 'Detector' },
      { type: 'button', key: 'limpar', label: 'Apagar registros', grupo: 'Detector' },
      { type: 'toggle', key: 'mostrar:rotulos', label: 'Legendas das peças', value: s.mostrar.rotulos, grupo: 'Visualização' }
    ],
    set(key, v) {
      if (key.startsWith('mostrar:')) s.mostrar[key.slice(8)] = v;
      else if (key === 'vista') { s.vista = v; cena.selected = null; cena.fit(true); cena.onEvent({ type: 'vista', vista: v }); cena.onEvent({ type: 'controles' }); if (v === 'nucleo') cena.onEvent({ type: 'passo', chave: 'ampliar' }); }
      else if (['espessura', 'angulo', 'bZoom'].includes(key)) { s[key] = +v; if (key !== 'bZoom') zerar(); if (key === 'angulo' && +v >= 30) cena.onEvent({ type: 'passo', chave: 'angulo' }); }
      else if (key === 'ritmo') s.ritmo = +v;
      else if (key === 'feixe') { s.feixe = !!v; if (v) cena.onEvent({ type: 'passo', chave: 'feixe' }); }
      else { s[key] = v; zerar(); }
      cena.onEvent({ type: 'leituras' });
    },
    action(nome) {
      if (nome === 'reiniciar') { s.alfas = []; s.flashes = []; zerar(); }
      if (nome === 'zerar') zerar();
      if (nome === 'registrar') {
        if (s.tempoContagem < 1) { cena.onEvent({ type: 'aviso', texto: 'Deixe o detector contar por um tempo antes de registrar (use um ritmo maior para ângulos grandes).' }); return; }
        s.registros.push({ angulo: s.angulo, n: s.contagem, t: s.tempoContagem, mat: s.material, fonte: s.fonte, esp: s.espessura });
        zerar();
        if (new Set(s.registros.map((x) => x.angulo)).size >= 4) cena.onEvent({ type: 'passo', chave: 'curva' });
      }
      if (nome === 'varredura') varredura();
      if (nome === 'limpar') s.registros = [];
      cena.onEvent({ type: 'leituras' });
    },
    update(dt) {
      if (dt <= 0) return true;
      if (s.vista === 'nucleo') { s.zoomT += dt; return true; }
      if (s.feixe) {
        // contagem no detector (tempo do experimento = dt × ritmo)
        const tExp = dt * s.ritmo;
        s.tempoContagem += tExp;
        const n = poisson(taxaDetector() * tExp);
        s.contagem += n;
        for (let i = 0; i < Math.min(n, 3); i++) { lancar(novaAlfa(true)); }
        // fluxo desenhado (representativo): ~35 partículas por segundo saindo da fonte
        s.emitir += dt * 35;
        while (s.emitir > 1) { s.emitir--; if (s.alfas.length < 260) lancar(novaAlfa()); }
      }
      for (const a of s.alfas) {
        a.d += VIS * dt;
        if (a.d >= a.L && !a.fimMarcado) { a.fimMarcado = true; a.tFim = cena.time; if (a.fim === 'detector') s.flashes.push({ p: a.pts[a.pts.length - 1], t: cena.time }); }
      }
      s.alfas = s.alfas.filter((a) => !a.fimMarcado || cena.time - a.tFim < 0.35);
      s.flashes = s.flashes.filter((f) => cena.time - f.t < 0.5).slice(-60);
      if (cena.time - s.ultimoEvento > 0.4) { s.ultimoEvento = cena.time; cena.onEvent({ type: 'leituras' }); }
      return true;
    },
    draw(rc) {
      if (s.vista === 'nucleo') return desenharNucleo(rc);
      const id = m4.identity();
      peca.solido(rc, id);
      braco.solido(rc, m4.compose([0, 0, 0], thD(), 0, 1));
      pontos.clear(); rib.begin();
      for (const a of s.alfas) {
        const tr = trilha(a), corpo = a.contada ? [1, 0.62, 0.3] : [1, 0.82, 0.4];
        if (!a.fimMarcado) pontos.add(posAlfa(a), 0.016, [...corpo, 1], 0);
        const al = a.fimMarcado ? Math.max(0, 1 - (cena.time - a.tFim) / 0.35) : 1;
        rib.line(rc, tr, tr.map((_, i) => [...corpo, (a.contada ? 0.75 : 0.32) * al * (0.3 + 0.7 * i / Math.max(1, tr.length - 1))]), a.contada ? 0.005 : 0.0035);
      }
      rib.draw(rc); pontos.draw(rc, id);
      flashes.clear();
      for (const f of s.flashes) flashes.add(f.p, 0.06, [0.75, 1, 0.75, 1 - (cena.time - f.t) / 0.5], 0);
      if (s.feixe) flashes.add([XF + 0.11, Y0, 0], 0.05, [1, 0.8, 0.4, 0.5], 0);
      flashes.draw(rc, id);
      peca.vidro(rc, id, 0.06);
    },
    labels() {
      if (s.vista === 'nucleo') {
        const k = 0.5, d = dFm(), nuc = raioNuclearFm(MATERIAIS[s.material].A);
        return [
          { id: 'nz', text: `núcleo de ${MATERIAIS[s.material].nome.toLowerCase()} (raio ≈ ${nuc.toFixed(1).replace('.', ',')} fm)`, pos: [0, 0, 0], cls: 'is-small is-accent', dy: -170 },
          { id: 'dd', text: `d = ${d.toFixed(1).replace('.', ',')} fm (máxima aproximação)`, pos: [-k, 0, 0], cls: 'is-small', dx: -110, dy: 40 },
          { id: 'es', text: `escala: a largura da vista é ≈ ${Math.round(12 * d)} fm. A borda do átomo fica a ≈ ${(MATERIAIS[s.material].atomoPm * 1000).toLocaleString('pt-BR')} fm daqui.`, pos: [0, 0, 2.9], cls: 'is-small is-muted', dy: 0 },
          { id: 'ent', text: 'partículas alfa →', pos: [-3, 0, -2.4], cls: 'is-small', dy: 0 }
        ];
      }
      if (!s.mostrar.rotulos) return [];
      const ang = thD();
      return [
        { id: 'f', text: 'fonte (bloco de chumbo)', pos: [XF - 0.06, Y0 + 0.16, 0], cls: 'is-small', dy: -170 },
        { id: 'c', text: 'colimador com fenda', pos: [XC, Y0 + 0.22, 0], cls: 'is-small', dy: -230 },
        { id: 'l', text: `lâmina de ${MATERIAIS[s.material].nome.toLowerCase()} (${s.espessura.toFixed(1).replace('.', ',')} μm)`, pos: [0, Y0 + 0.14, 0], cls: 'is-small is-accent', dy: -170 },
        { id: 'd', text: `detector de ZnS (${s.angulo}°)`, pos: [RD * Math.cos(ang), Y0 + 0.07, -RD * Math.sin(ang)], cls: 'is-small', dy: -150 },
        { id: 'v', text: 'câmara de vácuo', pos: [-RC * 0.7, Y0 + H1, RC * 0.7], cls: 'is-small is-muted', dy: -130 },
        { id: 'b', text: 'bomba de vácuo', pos: [3.4, TOPO + 1.3, -2.8], cls: 'is-small is-muted' }
      ];
    },
    pick(ctx) {
      if (s.vista === 'nucleo') return raySphere(ctx.ray, [0, 0, 0], 0.25) >= 0 ? { part: 'nucleo' } : null;
      const ang = thD();
      const alvos = [['fonte', [XF - 0.06, Y0, 0], 0.22], ['colimador', [XC, Y0, 0], 0.2], ['lamina', [0, Y0, 0], 0.16], ['detector', [RD * Math.cos(ang), Y0, -RD * Math.sin(ang)], 0.14], ['microscopio', [(RD + 0.5) * Math.cos(ang), Y0, -(RD + 0.5) * Math.sin(ang)], 0.18], ['camara', [0, Y0 + H1, 0], RC]];
      let best = null;
      for (const [part, c, rad] of alvos) { const t = raySphere(ctx.ray, c, rad); if (t >= 0 && (!best || t < best.t)) best = { t, part }; }
      return best;
    },
    leituras() {
      const c = cfg(), d = dFm(), nuc = raioNuclearFm(c.mat.A), f90 = fracaoAcima(Math.PI / 2, c), th0 = espalhamentoMultiplo(c.E, c.mat, c.tM) * 180 / Math.PI;
      const taxa = taxaDetector();
      const out = [
        ['Distância de máxima aproximação', `${d.toFixed(1).replace('.', ',')} fm`, `raio do núcleo ≈ ${nuc.toFixed(1).replace('.', ',')} fm`],
        ['Desvio típico (espalhamento múltiplo)', `${th0.toFixed(2).replace('.', ',')}°`],
        ['Desviadas mais de 90°', `1 em cada ${Math.round(1 / f90).toLocaleString('pt-BR')}`],
        ['Contagem no detector', `${s.contagem.toLocaleString('pt-BR')} em ${formatarTempo(s.tempoContagem)}`],
        ['Taxa medida', s.tempoContagem > 0.5 ? `${(s.contagem / s.tempoContagem * 60).toLocaleString('pt-BR', { maximumFractionDigits: s.contagem / s.tempoContagem * 60 < 10 ? 2 : 0 })} por minuto` : '—', `prevista: ${(taxa * 60).toLocaleString('pt-BR', { maximumFractionDigits: taxa * 60 < 10 ? 3 : 0 })} por minuto`],
        ['Partículas na lâmina', `${FLUXO.toLocaleString('pt-BR')} por segundo`]
      ];
      if (d < nuc + 1.7) out.push(['Atenção', 'a alfa chega a tocar o núcleo: a força nuclear entra em jogo e a fórmula de Rutherford deixa de valer (observado em 1919 com núcleos leves).']);
      if (s.vista === 'nucleo') { const b = s.bZoom * d; out.push(['Na ampliação', `b = ${b.toFixed(1).replace('.', ',')} fm → desvio de ${(anguloRutherford(s.bZoom, 1) * 180 / Math.PI).toFixed(1).replace('.', ',')}°`]); }
      return out;
    },
    grafico() {
      const c = cfg(), pts = [];
      for (let a = 5; a <= 165; a += 1) pts.push([a, taxaEsperada(a * Math.PI / 180, { ...c, fluxo: FLUXO, dTheta: TELA.w / RD, w: TELA.h, R: RD }) * 60]);
      const reg = s.registros.filter((x) => x.mat === s.material && x.fonte === s.fonte && x.esp === s.espessura);
      const pontos = reg.filter((x) => x.n > 0).map((x) => ({ x: x.angulo, y: x.n / x.t * 60, erro: Math.sqrt(x.n) / x.t * 60 }));
      const ys = [...pts.map((p) => p[1]), ...pontos.map((p) => p.y)].filter((y) => y > 0);
      return { titulo: 'Contagens × ângulo (escala logarítmica)', x: { rotulo: 'ângulo de desvio (°)', min: 0, max: 170 }, y: { rotulo: 'partículas por minuto', min: Math.max(1e-4, Math.min(...ys) * 0.5), max: Math.max(...ys) * 2, log: true },
        curvas: [{ pts, rotulo: 'Rutherford: ∝ 1/sen⁴(θ/2)' }], pontos, rotuloPontos: 'medidas (±√N)', vazio: '' };
    },
    tabela: () => ({ colunas: ['Ângulo', 'Contagem', 'Tempo', 'Por minuto'], linhas: s.registros.map((x) => [`${x.angulo}°`, x.n.toLocaleString('pt-BR'), formatarTempo(x.t), (x.n / x.t * 60).toLocaleString('pt-BR', { maximumFractionDigits: 2 })]), nota: 'O erro de uma contagem de N partículas é cerca de √N.' }),
    estado: () => ({ vista: s.vista, angulo: s.angulo, contagem: s.contagem, tempo: s.tempoContagem, taxa: taxaDetector(), registros: s.registros.slice(), alfas: s.alfas.length, fins: s.alfas.reduce((o, a) => ((o[a.fim] = (o[a.fim] || 0) + 1), o), {}), voltas: s.voltas, grafico: 'contagens' }),
    alfasDebug: () => s.alfas.map((a) => ({ fim: a.fim, pts: a.pts })),
    stats: () => ({ alfas: s.alfas.length, contagem: s.contagem, tri: peca.tri + braco.tri }),
    dispose() { peca.release(); braco.release(); pontos.release(); flashes.release(); rib.release(); esf.release(); }
  };

  /* ---------- vista ampliada: trajetórias de Coulomb em torno de um núcleo ---------- */
  let trajCache = { chave: '', linhas: [], sel: null };
  function desenharNucleo(rc) {
    const k = 0.5; // unidades da cena por d
    const chave = `${s.bZoom}`;
    if (trajCache.chave !== chave) {
      const bs = [0.12, 0.25, 0.5, 1, 2, 3.5];
      trajCache = { chave, linhas: bs.map((b) => trajetoriaAlfa(b, { xIni: 6 })), sel: trajetoriaAlfa(s.bZoom, { xIni: 6 }) };
      for (const b of bs) trajCache.linhas.push(trajetoriaAlfa(-b, { xIni: 6 }));
    }
    const P = (q) => [q[0] * k, 0, -q[1] * k];
    rib.begin();
    for (const L of trajCache.linhas) rib.line(rc, L.pontos.map(P), L.pontos.map(() => [0.95, 0.75, 0.4, 0.28]), 0.008);
    const S = trajCache.sel.pontos;
    rib.line(rc, S.map(P), S.map(() => [1, 0.85, 0.35, 0.9]), 0.014);
    // círculo da distância de máxima aproximação (d) e grade
    const circ = Array.from({ length: 65 }, (_, i) => [Math.cos(i / 64 * Math.PI * 2) * k, 0, Math.sin(i / 64 * Math.PI * 2) * k]);
    rib.line(rc, circ, circ.map(() => [0.5, 0.75, 1, 0.45]), 0.006);
    for (let g = -6; g <= 6; g++) { rib.line(rc, [[g * k, -0.01, -3], [g * k, -0.01, 3]], [[0.4, 0.5, 0.7, 0.08], [0.4, 0.5, 0.7, 0.08]], 0.004); rib.line(rc, [[-3, -0.01, g * k], [3, -0.01, g * k]], [[0.4, 0.5, 0.7, 0.08], [0.4, 0.5, 0.7, 0.08]], 0.004); }
    rib.draw(rc);
    // núcleo em escala (raio nuclear / d) com um brilho mínimo para ser encontrado
    const rn = raioNuclearFm(MATERIAIS[s.material].A) / dFm() * k;
    esf.clear(); esf.add([0, 0, 0], Math.max(rn, 0.02), [0.9, 0.72, 0.36], 0.4, cena.selected === 'nucleo' ? 1 : 0); esf.draw(rc, m4.identity(), { gloss: 0.7 });
    // partícula animada na trajetória escolhida
    pontos.clear();
    const i = Math.floor((s.zoomT * 60) % S.length);
    pontos.add(P(S[i]), 0.06, [1, 0.85, 0.4, 1], 0);
    pontos.draw(rc, m4.identity());
  }
  camara = criarCamara(cena, () => cena.onEvent({ type: 'camara' }));
  /* na câmara, tudo o que é da cena (câmera, desenho, seleção, tempo) vem dela; medidas e gráfico continuam da bancada */
  const na = () => s.vista === 'camara', DA_CENA = ['radius', 'alvo', 'view', 'limites', 'minDist', 'update', 'draw', 'labels', 'pick', 'estado'], juntos = Object.create(api);
  for (const k of DA_CENA) juntos[k] = (...a) => (na() ? camara : api)[k](...a);
  for (const k of ['interromper', 'soltar', 'escolher']) juntos[k] = (...a) => { if (na()) camara[k](...a); };
  for (const [k, fn] of [['escuro', na], ['podeMover', na], ['maxDist', () => (na() ? camara.maxDist : undefined)], ['enquadrar', () => (na() ? camara.enquadrar : undefined)], ['camara', () => (na() ? camara : null)]]) Object.defineProperty(juntos, k, { get: fn });
  juntos.set = (k, v) => (na() && k !== 'vista' ? camara.set(k, v) : api.set(k, v));
  juntos.action = (n) => (na() ? camara.action(n) : api.action(n));
  juntos.vistaAtual = () => s.vista;
  juntos.dispose = () => { camara.dispose(); api.dispose(); };
  return juntos;
}
function formatarTempo(t) {
  if (t < 120) return `${t.toFixed(t < 10 ? 1 : 0).replace('.', ',')} s`;
  if (t < 7200) return `${(t / 60).toFixed(1).replace('.', ',')} min`;
  return `${(t / 3600).toFixed(1).replace('.', ',')} h`;
}
