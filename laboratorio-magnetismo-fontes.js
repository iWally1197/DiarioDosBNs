/* Diário dos BNs — fontes cilíndricas de campo magnético (ímãs e eletroímãs).

   Modelo físico
   -------------
   • Um ímã cilíndrico uniformemente magnetizado (magnetização M ao longo do eixo) produz
     exatamente o mesmo campo B que um solenoide ideal (folha de corrente) com densidade
     superficial de corrente K = M, dentro e fora do material. Um eletroímã de N espiras,
     comprimento L e corrente I é uma folha de corrente com K = N·I/L.
   • O campo da folha de corrente é calculado em 3D, em qualquer ponto, pela fórmula fechada de
     Derby e Olbert (Am. J. Phys. 78, 229, 2010), com a integral elíptica completa generalizada
     cel(kc, p, c, s) de Bulirsch. Não há aproximação de dipolo: o campo vale também perto das
     faces e dentro do ímã (onde B aponta do polo sul para o polo norte).
   • A cena é o plano z = 0, que contém os eixos de todas as fontes. Por simetria, Bz = 0 nesse
     plano: o desenho 2D mostra o campo completo, não uma projeção.
   • A força e o torque sobre um ímã são a força de Lorentz sobre a sua corrente equivalente:
     F = ∮ K (φ̂ × B_ext) dA e τ = ∮ r × dF, integrados por quadratura de Gauss–Legendre na
     superfície lateral. Para magnetização rígida, isso é exato (a menos da quadratura).
   • Núcleo de ferro do eletroímã: magnetização M = χ_ef·N·I/L, com χ_ef limitada pelo fator de
     desmagnetização do bastão e saturação em 1,7 MA/m. É um modelo linear com saturação, sem
     histerese, e supõe magnetização uniforme no núcleo. */

import { MU0 } from "./laboratorio-magnetismo-core.js?v=magnetismo-fontes-20261202-1";

export { MU0 };

/** Magnetização de saturação típica do ferro (A/m). */
export const IRON_SATURATION = 1.7e6;
/** Suscetibilidade relativa típica de ferro doce (sem histerese). */
export const IRON_SUSCEPTIBILITY = 5000;

/** Integral elíptica completa generalizada de Bulirsch, cel(kc, p, c, s). */
export function cel(kc, p, c, s) {
  if (kc === 0) return Number.NaN;
  const errtol = 1e-6;
  let k = Math.abs(kc), pp = p, cc = c, ss = s, em = 1;
  let f, g, q;
  if (p > 0) {
    pp = Math.sqrt(p);
    ss = s / pp;
  } else {
    f = kc * kc;
    q = 1 - f;
    g = 1 - pp;
    f -= pp;
    q *= ss - c * pp;
    pp = Math.sqrt(f / g);
    cc = (c - ss) / g;
    ss = -q / (g * g * pp) + cc * pp;
  }
  f = cc;
  cc += ss / pp;
  g = k / pp;
  ss = 2 * (ss + f * g);
  pp += g;
  g = em;
  em += k;
  let kk = k;
  let guard = 0;
  while (Math.abs(g - k) > g * errtol && guard++ < 40) {
    k = 2 * Math.sqrt(kk);
    kk = k * em;
    f = cc;
    cc += ss / pp;
    g = kk / pp;
    ss = 2 * (ss + f * g);
    pp += g;
    g = em;
    em += k;
  }
  return (Math.PI / 2) * (ss + cc * em) / (em * (em + pp));
}

/**
 * Campo de uma folha de corrente cilíndrica (raio a, meio comprimento b, densidade K em A/m)
 * em coordenadas cilíndricas locais (rho ≥ 0, z ao longo do eixo). Retorna { br, bz } em tesla.
 */
export function sheetFieldLocal(rho, z, a, b, K) {
  if (!K) return { br: 0, bz: 0 };
  const B0 = MU0 * K / Math.PI;
  const r = Math.max(rho, 0);
  const zp = z + b, zn = z - b;
  const rpa2 = (r + a) * (r + a);
  const ram2 = (a - r) * (a - r);
  const dp = Math.sqrt(zp * zp + rpa2);
  const dn = Math.sqrt(zn * zn + rpa2);
  const alphap = a / dp, alphan = a / dn;
  const betap = zp / dp, betan = zn / dn;
  const gamma = (a - r) / (a + r);
  const g2 = gamma * gamma;
  // kc → 0 apenas exatamente sobre a borda das faces, onde o campo de uma folha ideal diverge.
  const kp = Math.max(Math.sqrt((zp * zp + ram2) / (zp * zp + rpa2)), 1e-7);
  const kn = Math.max(Math.sqrt((zn * zn + ram2) / (zn * zn + rpa2)), 1e-7);
  const br = r < 1e-12 ? 0 : B0 * (alphap * cel(kp, 1, 1, -1) - alphan * cel(kn, 1, 1, -1));
  const bz = B0 * a / (a + r) * (betap * cel(kp, g2, 1, gamma) - betan * cel(kn, g2, 1, gamma));
  return { br, bz };
}

/** Fator de desmagnetização axial de um bastão (aproximado pelo esferoide prolato de mesma razão L/D). */
export function demagnetizingFactor(length, radius) {
  const p = Math.max(length / (2 * radius), 1.0001);
  const e = Math.sqrt(p * p - 1);
  return (p / e * Math.log(p + e) - 1) / (p * p - 1);
}

/**
 * Densidade de corrente superficial equivalente (A/m) de uma fonte.
 * Ímã: K = M = Br/μ0 · polaridade. Eletroímã: K = N·I/L (+ magnetização do núcleo, se houver).
 */
export function sourceSheetCurrent(source) {
  if (source.kind === "magnet") {
    return (source.remanence / MU0) * (source.polarity < 0 ? -1 : 1);
  }
  if (source.powered === false) return 0; // fonte desligada: sem corrente, sem campo (núcleo linear, sem magnetismo residual)
  const nI = (source.turns * source.current) / source.length;
  if (!source.core || !nI) return nI;
  const chiEff = IRON_SUSCEPTIBILITY / (1 + demagnetizingFactor(source.length, source.radius) * IRON_SUSCEPTIBILITY);
  const coreM = Math.sign(nI) * Math.min(Math.abs(chiEff * nI), IRON_SATURATION);
  return nI + coreM;
}

/** Prepara uma fonte para cálculos rápidos (eixo, meio comprimento e K). */
export function prepareSource(source) {
  const ux = Math.cos(source.angle), uy = Math.sin(source.angle);
  return {
    x: source.x, y: source.y, ux, uy,
    a: source.radius, b: source.length / 2,
    K: sourceSheetCurrent(source),
    ref: source
  };
}

/** Campo de uma fonte preparada num ponto 3D (px, py, pz). Soma em out. */
export function addSourceField(prepared, px, py, pz, out) {
  if (!prepared.K) return out;
  const dx = px - prepared.x, dy = py - prepared.y;
  const z = dx * prepared.ux + dy * prepared.uy;
  const rx = dx - z * prepared.ux, ry = dy - z * prepared.uy, rz = pz;
  const rho = Math.sqrt(rx * rx + ry * ry + rz * rz);
  const { br, bz } = sheetFieldLocal(rho, z, prepared.a, prepared.b, prepared.K);
  out.x += bz * prepared.ux;
  out.y += bz * prepared.uy;
  if (rho > 1e-12) {
    const f = br / rho;
    out.x += f * rx; out.y += f * ry; out.z += f * rz;
  }
  return out;
}

/** Campo uniforme simplificado da Terra no plano da bancada (componente horizontal, para o "norte" da tela). */
export const EARTH_FIELD_T = 2.5e-5;

/** Modelo do campo total de um conjunto de fontes (e, opcionalmente, do campo terrestre). */
export function makeSourceField(sources, { earth = false } = {}) {
  const prepared = sources.map(prepareSource).filter((s) => s.K);
  const tmp = { x: 0, y: 0, z: 0 };
  return {
    prepared,
    /** Campo no plano z = 0 (Bz é nulo por simetria). */
    at(x, y, exclude = null) {
      tmp.x = 0; tmp.y = 0; tmp.z = 0;
      for (const s of prepared) if (s.ref !== exclude) addSourceField(s, x, y, 0, tmp);
      if (earth) tmp.y += EARTH_FIELD_T;
      return { x: tmp.x, y: tmp.y };
    },
    at3(x, y, z, exclude = null) {
      const out = { x: 0, y: 0, z: 0 };
      for (const s of prepared) if (s.ref !== exclude) addSourceField(s, x, y, z, out);
      if (earth) out.y += EARTH_FIELD_T;
      return out;
    }
  };
}

/** Campo no centro de uma fonte (T), útil para medir a "força" de cada fonte. */
export function sourceCenterField(source) {
  const K = sourceSheetCurrent(source);
  const b = source.length / 2;
  return MU0 * K * b / Math.sqrt(b * b + source.radius * source.radius);
}

/* nós e pesos de Gauss–Legendre */
function gaussLegendre(n) {
  const nodes = [], weights = [];
  for (let i = 1; i <= n; i++) {
    let x = Math.cos(Math.PI * (i - 0.25) / (n + 0.5));
    let dp = 0;
    for (let it = 0; it < 100; it++) {
      let p0 = 1, p1 = x;
      for (let k = 2; k <= n; k++) { const p2 = ((2 * k - 1) * x * p1 - (k - 1) * p0) / k; p0 = p1; p1 = p2; }
      dp = n * (x * p1 - p0) / (x * x - 1);
      const dx = p1 / dp;
      x -= dx;
      if (Math.abs(dx) < 1e-14) break;
    }
    nodes.push(x); weights.push(2 / ((1 - x * x) * dp * dp));
  }
  return { nodes, weights };
}
const GL_AXIAL = gaussLegendre(14);
const AZIMUTH_SAMPLES = 16;

/**
 * Força (N) no plano e torque (N·m, em torno de z) sobre a fonte `target`, devidos às demais
 * fontes. Força de Lorentz sobre a corrente superficial equivalente do alvo.
 */
export function forceTorqueOn(target, sources, { earth = false } = {}) {
  const others = sources.filter((s) => s !== target).map(prepareSource).filter((s) => s.K);
  const K = sourceSheetCurrent(target);
  if (!K || (!others.length && !earth)) return { fx: 0, fy: 0, torque: 0 };
  const ux = Math.cos(target.angle), uy = Math.sin(target.angle);
  const e1x = -uy, e1y = ux; // perpendicular no plano; e2 = +z
  const a = target.radius, b = target.length / 2;
  let fx = 0, fy = 0, tz = 0;
  const dphi = (2 * Math.PI) / AZIMUTH_SAMPLES;
  const B = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < GL_AXIAL.nodes.length; i++) {
    const zl = GL_AXIAL.nodes[i] * b;
    const wz = GL_AXIAL.weights[i] * b;
    for (let j = 0; j < AZIMUTH_SAMPLES; j++) {
      const phi = (j + 0.5) * dphi;
      const c = Math.cos(phi), s = Math.sin(phi);
      // ponto na superfície (relativo ao centro) e direção azimutal φ̂ = −sinφ·e1 + cosφ·e2
      const rx = zl * ux + a * c * e1x, ry = zl * uy + a * c * e1y, rz = a * s;
      const tx = -s * e1x, ty = -s * e1y, tzv = c;
      B.x = 0; B.y = 0; B.z = 0;
      for (const o of others) addSourceField(o, target.x + rx, target.y + ry, rz, B);
      if (earth) B.y += EARTH_FIELD_T;
      // dF = K (φ̂ × B) dA
      const dA = a * dphi * wz;
      const cx = ty * B.z - tzv * B.y;
      const cy = tzv * B.x - tx * B.z;
      const dFx = K * cx * dA, dFy = K * cy * dA;
      const cz = tx * B.y - ty * B.x;
      const dFz = K * cz * dA;
      fx += dFx; fy += dFy;
      // componente z do torque: (r × dF)_z = rx·dFy − ry·dFx  (dFz não contribui para τz)
      tz += rx * dFy - ry * dFx;
      void dFz;
    }
  }
  return { fx, fy, torque: tz };
}

/** Massa (kg) e momento de inércia (kg·m², em torno do eixo z pelo centro) de um cilindro. */
export function cylinderInertia(source, density = 7500) {
  const mass = density * Math.PI * source.radius ** 2 * source.length;
  const inertia = mass * (3 * source.radius ** 2 + source.length ** 2) / 12;
  return { mass, inertia };
}

/** Caixa (retângulo orientado) ocupada por uma fonte na bancada: meio comprimento e meia largura. */
export function sourceBox(source) {
  if (source.kind === "magnet") return { hx: source.length / 2, hy: source.radius };
  return { hx: source.length / 2 + 0.004, hy: source.radius + 0.006 };
}

/** Teste de separação de eixos entre dois retângulos orientados. Retorna a menor translação (de A para fora de B) ou null. */
export function boxOverlap(A, B) {
  const axes = [
    [Math.cos(A.angle), Math.sin(A.angle)], [-Math.sin(A.angle), Math.cos(A.angle)],
    [Math.cos(B.angle), Math.sin(B.angle)], [-Math.sin(B.angle), Math.cos(B.angle)]
  ];
  const project = (box, ax, ay) => {
    const c = Math.cos(box.angle), s = Math.sin(box.angle);
    return Math.abs(c * ax + s * ay) * box.hx + Math.abs(-s * ax + c * ay) * box.hy;
  };
  const dx = B.x - A.x, dy = B.y - A.y;
  let best = null;
  for (const [ax, ay] of axes) {
    const dist = dx * ax + dy * ay;
    const overlap = project(A, ax, ay) + project(B, ax, ay) - Math.abs(dist);
    if (overlap <= 0) return null;
    if (!best || overlap < best.depth) {
      const sign = dist > 0 ? -1 : 1;
      best = { depth: overlap, nx: ax * sign, ny: ay * sign };
    }
  }
  return best;
}
