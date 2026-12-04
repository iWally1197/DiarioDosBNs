/* Diário dos BNs — Laboratório de Experimentos Atômicos: a física das quatro estações (sem desenho; testada em
   fisica.test.mjs). Tudo em unidades do SI, salvo quando o nome diz outra coisa (MeV, fm, nm, eV).
   As simplificações de cada modelo estão escritas junto das funções e repetidas na página. */
import { energyH, transitionH, wavelengthToRGB, colorName, regionOf, SERIES, RYDBERG_EV, HC_EV_NM, A0_PM } from '../laboratorio-quimica-modelos-atomicos/fisica.js?v=modelos-20261203-1';

export { energyH, transitionH, wavelengthToRGB, colorName, regionOf, SERIES, RYDBERG_EV, HC_EV_NM, A0_PM };

/* constantes (CODATA 2018) */
export const K = {
  e: 1.602176634e-19, me: 9.1093837015e-31, c: 299792458, mu0: 1.25663706212e-6, kB: 1.380649e-23,
  NA: 6.02214076e23, g: 9.81, ke2MeVfm: 1.43996448, mAlphaMeV: 3727.3794, emAceito: 1.75882001076e11
};

/* gerador reprodutível (o mesmo dos outros laboratórios) e sorteio gaussiano */
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/* ============================================================================================================
   1. TUBO DE RAIOS CATÓDICOS (J. J. Thomson, 1897)
   Eixo x ao longo do tubo, y para cima, z para o lado. Elétrons saem do cátodo aquecido, são acelerados até o
   ânodo (furo central), passam por um colimador e atravessam a região das placas defletoras (campo elétrico E,
   vertical) e das bobinas (campo magnético B, horizontal, perpendicular ao feixe). Depois seguem em linha reta
   até a tela fluorescente.
   Simplificações: campos uniformes só entre as placas (sem bordas), cátodo sem eletrodo de foco, movimento não
   relativístico (até 5 kV a velocidade fica abaixo de 0,14 c; o erro na velocidade é menor que 1 %).
   ============================================================================================================ */
export const TUBO = {
  catodo: { x: 0, r: 0.003, mancha: 0.0012 }, // r: disco do cátodo; mancha: região que emite, limitada pelo cilindro de Wehnelt
  anodo: { x: 0.02, abertura: 0.0008, r: 0.0125 },
  colimador: { x: 0.035, abertura: 0.0005, r: 0.0125 },
  placas: { x0: 0.05, x1: 0.10, d: 0.015, largura: 0.022 },
  bobinas: { N: 320, R: 0.068 },
  tela: { x: 0.30, r: 0.05 },
  T_catodo: 1100
};
/* raio interno do vidro ao longo do tubo: pescoço, cone e bulbo da tela */
export function raioVidro(x) {
  if (x < 0.125) return 0.0145;
  if (x < 0.27) return 0.0145 + (0.055 - 0.0145) * (x - 0.125) / (0.27 - 0.125);
  return 0.055;
}
/* bobinas de Helmholtz: B = (4/5)^(3/2) μ0 N I / R */
export const campoBobinas = (I, b = TUBO.bobinas) => Math.pow(0.8, 1.5) * K.mu0 * b.N * I / b.R;
export const velocidadeFeixe = (Va) => Math.sqrt(2 * K.e * Va / K.me);
const qm = K.e / K.me; // e/m do elétron (a carga é negativa: as forças abaixo já levam o sinal)

/* aceleração de um elétron em (x, y, z) com velocidade v. Vd > 0: placa de cima positiva (feixe sobe).
   Bz > 0: o feixe também sobe (F = −e v × B). Entre cátodo e ânodo, campo de aceleração uniforme. */
export function aceleracao(p, v, { Va, Vd, Bz }, out = [0, 0, 0]) {
  out[0] = out[1] = out[2] = 0;
  const T = TUBO;
  if (p[0] < T.anodo.x) { out[0] = qm * Va / (T.anodo.x - T.catodo.x); return out; }
  if (p[0] >= T.placas.x0 && p[0] <= T.placas.x1) {
    out[1] += qm * Vd / T.placas.d;
    // −e (v × B) com B = (0, 0, Bz): v × B = (vy·Bz, −vx·Bz, 0)
    out[0] += -qm * v[1] * Bz;
    out[1] += qm * v[0] * Bz;
  }
  return out;
}

/* um elétron recém-emitido: posição no disco do cátodo e velocidade térmica (fluxo de Maxwell em meia esfera) */
export function emitirEletron(r) {
  const a = 2 * Math.PI * r(), rad = TUBO.catodo.mancha * Math.sqrt(r());
  const s = Math.sqrt(K.kB * TUBO.T_catodo / K.me);
  return { p: [TUBO.catodo.x + 1e-5, Math.cos(a) * rad, Math.sin(a) * rad], v: [s * Math.sqrt(-2 * Math.log(1 - r())), s * gauss(r), s * gauss(r)], vivo: true, fim: null, t: 0 };
}

/* avança um elétron por dt (método de Boris) e confere as colisões com as peças sólidas.
   Ao bater, o elétron para no ponto do choque (fim = 'anodo' | 'colimador' | 'placa' | 'vidro' | 'tela'). */
export function passoEletron(el, dt, campos) {
  if (!el.vivo) return el;
  const T = TUBO, p = el.p, v = el.v;
  const a = aceleracao(p, v, { ...campos, Bz: 0 });
  // meio passo elétrico
  const vm = [v[0] + a[0] * dt / 2, v[1] + a[1] * dt / 2, v[2] + a[2] * dt / 2];
  // rotação magnética (só dentro das placas)
  if (p[0] >= T.placas.x0 && p[0] <= T.placas.x1 && campos.Bz) {
    const t = -qm * campos.Bz * dt / 2; // ω = −(e/m)B para carga negativa
    const tz = t, s = 2 * tz / (1 + tz * tz);
    const vp = [vm[0] + vm[1] * tz, vm[1] - vm[0] * tz, vm[2]];
    vm[0] += vp[1] * s; vm[1] -= vp[0] * s;
  }
  const a2 = aceleracao(p, vm, { ...campos, Bz: 0 });
  const nv = [vm[0] + a2[0] * dt / 2, vm[1] + a2[1] * dt / 2, vm[2] + a2[2] * dt / 2];
  const np = [p[0] + nv[0] * dt, p[1] + nv[1] * dt, p[2] + nv[2] * dt];
  // colisões: planos dos eletrodos com furo
  for (const [nome, el2] of [['anodo', T.anodo], ['colimador', T.colimador]]) {
    if (p[0] < el2.x && np[0] >= el2.x) {
      const f = (el2.x - p[0]) / (np[0] - p[0]);
      const y = p[1] + (np[1] - p[1]) * f, z = p[2] + (np[2] - p[2]) * f;
      if (Math.hypot(y, z) > el2.abertura) { el.p = [el2.x, y, z]; el.vivo = false; el.fim = nome; return el; }
    }
  }
  // placas: chapas em y = ±d/2 entre x0 e x1
  if (np[0] >= T.placas.x0 && p[0] <= T.placas.x1 && Math.abs(np[1]) >= T.placas.d / 2 && Math.abs(np[2]) < T.placas.largura / 2) {
    const yl = Math.sign(np[1]) * T.placas.d / 2;
    const f = Math.abs(np[1] - p[1]) > 1e-12 ? (yl - p[1]) / (np[1] - p[1]) : 1;
    el.p = [p[0] + (np[0] - p[0]) * f, yl, p[2] + (np[2] - p[2]) * f]; el.vivo = false; el.fim = 'placa'; return el;
  }
  // tela
  if (np[0] >= T.tela.x) {
    const f = (T.tela.x - p[0]) / (np[0] - p[0]);
    el.p = [T.tela.x, p[1] + (np[1] - p[1]) * f, p[2] + (np[2] - p[2]) * f];
    el.vivo = false; el.fim = Math.hypot(el.p[1], el.p[2]) <= T.tela.r ? 'tela' : 'vidro'; return el;
  }
  // vidro
  if (Math.hypot(np[1], np[2]) >= raioVidro(np[0])) { el.p = np; el.vivo = false; el.fim = 'vidro'; return el; }
  el.p = np; el.v = nv; el.t += dt;
  return el;
}

/* trajetória ideal (eixo, sem dispersão), integrada: devolve o ponto final e o que foi atingido */
export function trajetoriaCentral(campos, { passos = 6000 } = {}) {
  const v0 = velocidadeFeixe(campos.Va);
  const el = { p: [TUBO.anodo.x + 1e-6, 0, 0], v: [v0, 0, 0], vivo: true, fim: null, t: 0 };
  const dt = TUBO.tela.x / v0 / passos * 1.5;
  const pts = [el.p.slice()];
  for (let i = 0; i < passos * 2 && el.vivo; i++) { passoEletron(el, dt, campos); if (i % 20 === 0) pts.push(el.p.slice()); }
  pts.push(el.p.slice());
  return { fim: el.fim, p: el.p, pontos: pts, tempo: el.t };
}

/* fórmulas fechadas (campos uniformes, desvio pequeno) — usadas nos gráficos e conferidas com a integração */
export function desvioTeorico({ Va, Vd, Bz = 0 }) {
  const T = TUBO, v = velocidadeFeixe(Va), L = T.placas.x1 - T.placas.x0, D = T.tela.x - T.placas.x1;
  const ay = qm * (Vd / T.placas.d + v * Bz);
  const t = L / v, ySaida = ay * t * t / 2, vy = ay * t;
  const yTela = ySaida + vy * D / v;
  return { v, ySaida, yTela, bateNaPlaca: Math.abs(ySaida) >= T.placas.d / 2, tempoPlacas: t };
}
/* Thomson: com E e B ajustados para o feixe não desviar, v = E/B; e daí e/m = v²/(2 Va) */
export function equilibrioThomson({ Va, Vd }) {
  const E = Vd / TUBO.placas.d, v = velocidadeFeixe(Va);
  const Bz = -E / v;
  return { Bz, I: Bz / campoBobinas(1), v };
}
export const cargaMassaMedida = (Va, Vd, Bz) => { const v = Math.abs(Vd / TUBO.placas.d / Bz); return v * v / (2 * Va); };

/* ============================================================================================================
   2. GOTA DE ÓLEO (R. A. Millikan, 1909–1913)
   Placas horizontais separadas por d; gotas de óleo com raio r e carga q = −n e (ou +n e). Forças: peso,
   empuxo do ar, força elétrica e arrasto de Stokes com a correção de Cunningham (gotas de ~1 μm são pequenas
   perto do livre caminho médio do ar). A gota atinge a velocidade terminal em ~10 μs: a velocidade é sempre a
   terminal. Movimento browniano com o coeficiente de difusão de Stokes–Einstein.
   ============================================================================================================ */
export const MILLIKAN = { d: 0.016, rhoOleo: 886, rhoAr: 1.204, eta: 1.81e-5, lambdaAr: 6.8e-8, T: 293, ACunn: 1.257 };
export const cunningham = (r, m = MILLIKAN) => 1 + m.ACunn * m.lambdaAr / r;
export const pesoAparente = (r, m = MILLIKAN) => 4 / 3 * Math.PI * r ** 3 * (m.rhoOleo - m.rhoAr) * K.g;
export const mobilidade = (r, m = MILLIKAN) => cunningham(r, m) / (6 * Math.PI * m.eta * r); // velocidade por força
/* velocidade vertical terminal (positiva para cima). V > 0: placa de cima positiva. q com sinal (C). */
export function velocidadeGota(r, q, V, m = MILLIKAN) {
  const Fz = -q * V / m.d - pesoAparente(r, m);
  return Fz * mobilidade(r, m);
}
export const difusao = (r, m = MILLIKAN) => K.kB * m.T * mobilidade(r, m);
/* tensão que equilibra a gota (velocidade zero) */
export const tensaoEquilibrio = (r, q, m = MILLIKAN) => -pesoAparente(r, m) * m.d / q;
/* análise de Millikan: do tempo de queda (sem campo) sai o raio; com o tempo de subida (com campo) sai a carga.
   O raio é resolvido por iteração porque a correção de Cunningham depende dele. */
export function raioPelaQueda(vQueda, m = MILLIKAN) {
  let r = Math.sqrt(9 * m.eta * vQueda / (2 * (m.rhoOleo - m.rhoAr) * K.g));
  for (let i = 0; i < 30; i++) r = Math.sqrt(9 * m.eta * vQueda / (2 * (m.rhoOleo - m.rhoAr) * K.g * cunningham(r, m)));
  return r;
}
export function cargaPorSubidaQueda(vQueda, vSubida, V, m = MILLIKAN) {
  const r = raioPelaQueda(vQueda, m);
  const E = Math.abs(V) / m.d;
  const q = (vQueda + vSubida) / (mobilidade(r, m) * E);
  return { r, q };
}
/* gotas borrifadas: raio entre 0,45 e 0,85 μm; carga de atrito com 1 a ~8 elétrons (80 % negativas) */
export function novaGota(r) {
  const raio = (0.65 + 0.35 * r()) * 1e-6; // gotas de 0,65 a 1 μm: o browniano ainda aparece, sem esconder a carga
  let n = 1, L = Math.exp(-1.4), p = 1, k = 0; // 1 + Poisson(1,4): gotas com poucas cargas, como as que Millikan escolhia
  do { k++; p *= r(); } while (p > L); n += k - 1;
  n = Math.min(n, 8);
  const sinal = r() < 0.8 ? -1 : 1;
  return { r: raio, n, q: sinal * n * K.e };
}
/* maior “divisor comum” das cargas medidas: o e que melhor explica todas como múltiplos inteiros (n ≤ 12).
   A busca começa em 1,2·10⁻¹⁹ C para não cair num submúltiplo (e/2, e/3…), que sempre ajusta melhor. */
export function divisorComum(cargas, { min = 1.2e-19, max = 2.2e-19, tolerancia = 0.14 } = {}) {
  const qs = cargas.map(Math.abs).filter((q) => q > 0);
  if (!qs.length) return null;
  /* um divisor menor (e/2, e/3…) sempre “encaixa” melhor nos números, porque deixa n maiores. Por isso a busca
     vem do maior valor para o menor e fica com o MAIOR divisor cujo desvio médio dos q/e até o inteiro mais
     próximo cabe no erro de medida (tolerancia); se nenhum couber, usa o de menor desvio. */
  let best = null, aceito = null;
  const solucoes = new Map(); // conjuntos de n distintos que explicam as cargas dentro do erro
  for (let e = max; e >= min; e -= 0.0005e-19) {
    let s = 0, ok = true;
    for (const q of qs) { const n = Math.round(q / e); if (n < 1 || n > 12) { ok = false; break; } s += (q / e - n) ** 2; }
    if (!ok) continue;
    const rms = Math.sqrt(s / qs.length);
    if (!best || rms < best.rms) best = { e, rms };
    if (!aceito && rms <= tolerancia) aceito = { e, rms };
    if (rms <= tolerancia) { const k = qs.map((q) => Math.round(q / e)).join(','); if (!solucoes.has(k)) solucoes.set(k, e); }
  }
  const esc = aceito || best;
  if (!esc) return null;
  // refinamento: e = Σq / Σn com os n encontrados
  const ns = qs.map((q) => Math.round(q / esc.e));
  const e = qs.reduce((a, q) => a + q, 0) / ns.reduce((a, n) => a + n, 0);
  /* ambíguo: mais de um conjunto de inteiros explica as cargas (ex.: todas as gotas com a mesma carga 8·10⁻¹⁹ C
     cabem em 4 × 2,0 ou 5 × 1,6). Só cargas diferentes entre si decidem o valor de e. */
  const alternativas = [...solucoes.values()].map((x) => qs.reduce((a, q) => a + q, 0) / qs.reduce((a, q) => a + Math.round(q / x), 0));
  return { e, ns, residuo: esc.rms, ambiguo: solucoes.size > 1, alternativas };
}

/* ============================================================================================================
   3. LÂMINA DE OURO (Geiger e Marsden, 1909; análise de Rutherford, 1911)
   Espalhamento de Coulomb de partículas alfa (carga +2e) por núcleos de carga +Ze, núcleo parado (o ouro é
   53 vezes mais pesado que a alfa). Em cada partícula, o núcleo mais próximo da sua reta define o parâmetro de
   impacto b, sorteado pela densidade real de núcleos da lâmina; o desvio sai de θ = 2·arctg(d / 2b), com
   d = k·2Ze²/E. O desvio pequeno somado de milhares de núcleos (espalhamento múltiplo) entra como uma gaussiana
   pela fórmula de Highland; os elétrons quase não desviam a alfa e não entram.
   ============================================================================================================ */
export const MATERIAIS = {
  Au: { nome: 'Ouro', Z: 79, A: 196.97, rho: 19.32, atomoPm: 144, X0: 0.3344 },
  Ag: { nome: 'Prata', Z: 47, A: 107.87, rho: 10.49, atomoPm: 144, X0: 0.8544 },
  Cu: { nome: 'Cobre', Z: 29, A: 63.55, rho: 8.96, atomoPm: 128, X0: 1.436 },
  Al: { nome: 'Alumínio', Z: 13, A: 26.98, rho: 2.70, atomoPm: 143, X0: 8.897 }
};
export const FONTES = {
  po210: { nome: 'Polônio-210', E: 5.30 },
  ra226: { nome: 'Rádio-226', E: 4.78 },
  rac: { nome: 'Rádio C′ (²¹⁴Po)', E: 7.69 }
};
export const densidadeNucleos = (mat) => mat.rho * 1000 / (mat.A / 1000) * K.NA; // núcleos por m³
export const distanciaMinimaFm = (E, Z) => K.ke2MeVfm * 2 * Z / E;               // choque frontal, em fm
export const anguloRutherford = (b, d) => 2 * Math.atan(d / (2 * Math.max(b, 1e-30)));
export const parametroImpacto = (theta, d) => d / 2 / Math.tan(theta / 2);
export const raioNuclearFm = (A) => 1.2 * Math.cbrt(A);
/* seção de choque diferencial de Rutherford, dσ/dΩ = (d/4)² / sen⁴(θ/2) */
export const secaoDiferencial = (theta, dM) => (dM / 4) ** 2 / Math.sin(theta / 2) ** 4;
/* raio de blindagem de Thomas–Fermi: longe disso, os elétrons do átomo anulam a carga do núcleo */
export const blindagemM = (Z) => 0.8853 * A0_PM * 1e-12 / Math.cbrt(Z);
/* espalhamento múltiplo (Highland): desvio gaussiano em cada plano, em rad */
export function espalhamentoMultiplo(E, mat, tM) {
  const p = Math.sqrt(2 * K.mAlphaMeV * E), Etot = K.mAlphaMeV + E, beta = p / Etot;
  const x = tM * 100 / mat.X0;
  return 13.6 / (beta * p) * 2 * Math.sqrt(x) * (1 + 0.038 * Math.log(x));
}
/* fração das partículas desviadas além de θ (espalhamento único): 1 − exp(−π n t b(θ)²) */
export function fracaoAcima(theta, { E, mat, tM }) {
  const b = parametroImpacto(theta, distanciaMinimaFm(E, mat.Z) * 1e-15);
  return 1 - Math.exp(-Math.PI * densidadeNucleos(mat) * tM * b * b);
}
/* sorteia o desvio de uma partícula: devolve θ (rad), φ (rad) e o parâmetro de impacto b (m) */
export function sortearDesvio(r, { E, mat, tM }) {
  const n = densidadeNucleos(mat), dM = distanciaMinimaFm(E, mat.Z) * 1e-15;
  const b = Math.sqrt(-Math.log(1 - r()) / (Math.PI * n * tM));
  const th0 = espalhamentoMultiplo(E, mat, tM);
  let ts = b > blindagemM(mat.Z) ? 0 : anguloRutherford(b, dM);
  if (ts < 3 * th0) ts = 0; // o núcleo da distribuição já é a gaussiana do espalhamento múltiplo
  const phi = 2 * Math.PI * r();
  // soma vetorial (ângulos pequenos) da parte gaussiana com o desvio único
  let tx = th0 * gauss(r), ty = th0 * gauss(r);
  let theta, phiT;
  if (ts > 0.3) { theta = ts; phiT = phi; } // desvio grande: a gaussiana é desprezível
  else { tx += ts * Math.cos(phi); ty += ts * Math.sin(phi); theta = Math.hypot(tx, ty); phiT = Math.atan2(ty, tx); }
  return { theta: Math.min(theta, Math.PI), phi: phiT, b, unico: ts > 0 };
}
/* partículas por segundo esperadas num detector de largura angular Δθ (rad) e largura w (m) a distância R (m),
   centrado em θ: integral da seção de choque (válida longe do feixe direto, θ ≳ 5·θ₀) */
export function taxaEsperada(theta, { E, mat, tM, fluxo, dTheta, w, R }) {
  const n = densidadeNucleos(mat), dM = distanciaMinimaFm(E, mat.Z) * 1e-15;
  const N = 40;
  let s = 0;
  for (let i = 0; i < N; i++) {
    const th = theta - dTheta / 2 + (i + 0.5) / N * dTheta;
    if (th <= 0) continue;
    const dPhi = Math.min(2 * Math.PI, w / (R * Math.sin(th)));
    s += secaoDiferencial(th, dM) * Math.sin(th) * dPhi * (dTheta / N);
  }
  return fluxo * n * tM * s;
}
/* trajetória no plano, em unidades de d (o núcleo fica na origem; a partícula vem de x = −xIni com y = b) */
export function trajetoriaAlfa(bSobreD, { xIni = 12, passos = 3000 } = {}) {
  // r̈ = (1/2) r̂ / r² (v₀ = 1, d = 1: k/m = d v₀² / 2)
  let p = [-xIni, bSobreD], v = [1, 0];
  const pts = [p.slice()];
  let rMin = Infinity;
  const acc = (q) => { const r = Math.hypot(q[0], q[1]); const k = 0.5 / (r * r * r); return [q[0] * k, q[1] * k]; };
  for (let i = 0; i < passos; i++) {
    const r = Math.hypot(p[0], p[1]);
    rMin = Math.min(rMin, r);
    const h = Math.min(0.05, 0.02 * r);
    // RK4
    const k1v = acc(p), k1p = v;
    const p2 = [p[0] + k1p[0] * h / 2, p[1] + k1p[1] * h / 2], v2 = [v[0] + k1v[0] * h / 2, v[1] + k1v[1] * h / 2];
    const k2v = acc(p2), k2p = v2;
    const p3 = [p[0] + k2p[0] * h / 2, p[1] + k2p[1] * h / 2], v3 = [v[0] + k2v[0] * h / 2, v[1] + k2v[1] * h / 2];
    const k3v = acc(p3), k3p = v3;
    const p4 = [p[0] + k3p[0] * h, p[1] + k3p[1] * h], v4 = [v[0] + k3v[0] * h, v[1] + k3v[1] * h];
    const k4v = acc(p4), k4p = v4;
    p = [p[0] + h / 6 * (k1p[0] + 2 * k2p[0] + 2 * k3p[0] + k4p[0]), p[1] + h / 6 * (k1p[1] + 2 * k2p[1] + 2 * k3p[1] + k4p[1])];
    v = [v[0] + h / 6 * (k1v[0] + 2 * k2v[0] + 2 * k3v[0] + k4v[0]), v[1] + h / 6 * (k1v[1] + 2 * k2v[1] + 2 * k3v[1] + k4v[1])];
    if (i % 4 === 0) pts.push(p.slice());
    if (Math.hypot(p[0], p[1]) > xIni * 1.05 && p[0] * v[0] + p[1] * v[1] > 0) break;
  }
  pts.push(p.slice());
  return { pontos: pts, angulo: Math.atan2(v[1], v[0]), rMin };
}

/* ============================================================================================================
   4. ESPECTRO DO HIDROGÊNIO (N. Bohr, 1913)
   Energias Eₙ = −13,6 eV / n² (as mesmas do modelo de Bohr e da mecânica quântica para o hidrogênio, sem
   estrutura fina). Fóton emitido ou absorvido: ΔE = h c / λ. Decaimento espontâneo com os coeficientes de
   Einstein Aₙₙ′ (NIST, média sobre os subníveis l, em s⁻¹): definem o tempo de vida e qual linha sai.
   ============================================================================================================ */
export const EINSTEIN_A = {
  2: { 1: 4.6986e8 },
  3: { 1: 5.5751e7, 2: 4.4101e7 },
  4: { 1: 1.2785e7, 2: 8.4193e6, 3: 8.9860e6 },
  5: { 1: 4.1250e6, 2: 2.5304e6, 3: 2.2008e6, 4: 2.6993e6 },
  6: { 1: 1.6440e6, 2: 9.7320e5, 3: 7.7829e5, 4: 7.7111e5, 5: 1.0254e6 }
};
export const NIVEL_MAX = 6;
export const vidaMedia = (n) => (n <= 1 ? Infinity : 1 / Object.values(EINSTEIN_A[n]).reduce((a, b) => a + b, 0));
export function sortearDecaimento(n, r) {
  if (n <= 1) return null;
  const A = EINSTEIN_A[n], tot = Object.values(A).reduce((a, b) => a + b, 0);
  let u = r() * tot;
  for (const [nf, a] of Object.entries(A)) { u -= a; if (u <= 0) return +nf; }
  return 1;
}
/* um fóton de comprimento de onda λ só é absorvido se casar com uma transição a partir do nível atual */
export function absorver(n, lambdaNm, tolNm = 0.15) {
  for (let nf = n + 1; nf <= NIVEL_MAX; nf++) {
    const t = transitionH(n, nf);
    if (Math.abs(t.lambda - lambdaNm) <= tolNm) return nf;
  }
  return null;
}
/* choque com um elétron de energia Ee (eV), a partir do estado fundamental: excita até os níveis alcançáveis.
   Simplificação: a chance de cada nível cai com 1/n³ (escala das seções de choque de excitação). */
export function excitarPorColisao(Ee, r) {
  const alc = [];
  for (let n = 2; n <= NIVEL_MAX; n++) if (Ee >= energyH(n) - energyH(1)) alc.push(n);
  if (!alc.length) return null;
  const w = alc.map((n) => 1 / n ** 3), s = w.reduce((a, b) => a + b, 0);
  let u = r() * s;
  for (let i = 0; i < alc.length; i++) { u -= w[i]; if (u <= 0) return alc[i]; }
  return alc[alc.length - 1];
}
/* ajuste linear 1/λ = R (1/n_f² − 1/n_i²): a constante de Rydberg a partir das linhas registradas */
export function ajusteRydberg(linhas) {
  if (linhas.length < 2) return null;
  const xs = linhas.map((l) => 1 / l.nf ** 2 - 1 / l.ni ** 2), ys = linhas.map((l) => 1 / (l.lambda * 1e-9));
  const sxx = xs.reduce((a, x) => a + x * x, 0), sxy = xs.reduce((a, x, i) => a + x * ys[i], 0);
  return { R: sxy / sxx, pontos: xs.map((x, i) => [x, ys[i]]) };
}
export const RYDBERG_H = RYDBERG_EV / HC_EV_NM * 1e9; // em m⁻¹ (≈ 1,0968·10⁷)
