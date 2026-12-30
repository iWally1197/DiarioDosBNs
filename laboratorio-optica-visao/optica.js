/* Diário dos BNs — óptica da visão: física pura (sem DOM), testada em optica.test.mjs.

   O que é simulado: olho esquemático simplificado de Gullstrand–Emsley. A córnea é uma única superfície refratora
   (R = 7,80 mm, n = 4/3 atrás dela) e o cristalino tem duas superfícies (R = 10 e 6 mm, n = 1,416), a 3,6 e 7,2 mm da córnea.
   Hipóteses: aproximação paraxial (raios pouco inclinados), luz de uma cor só, sem difração. Cada refração acontece no plano
   que toca o vértice da superfície. Lentes de óculos são delgadas e ficam a 12 mm da córnea.
   No ceratocone a córnea é uma superfície irregular: cada raio é desviado pela inclinação local da superfície (Snell para
   ângulos pequenos), e por isso não existe um foco único.

   Unidades internas: metro, dioptria (di = 1/m) e radiano. mm só nas funções com "Mm" no nome.
   Sinais: a luz vai para +z; z = 0 é o vértice da córnea; y para cima. Vergência V = n/distância: negativa quando a luz
   diverge, positiva quando converge. Vista de frente (como o examinador vê o olho): x para a direita, ângulos no sentido
   anti-horário a partir de +x, que é a notação usual (TABO) do eixo do cilindro.

   Matrizes de potência: {a, b, c} = [[a, b], [b, c]]. Lente esfera/cilindro × eixo: S ao longo do eixo, S + C na direção
   perpendicular a ele. */

export const K = Object.freeze({
  n: 4 / 3, nL: 1.416, nCornea: 1.376, nLagrima: 1.336,
  Rc: 7.8e-3, R1: 10e-3, R2: 6e-3, zL1: 3.6e-3, zL2: 7.2e-3, zIris: 3.6e-3, zLio: 5.2e-3, dv: 12e-3
});
export const P_CORNEA = (K.n - 1) / K.Rc;                    // 42,7 di
const P_L1 = (K.nL - K.n) / K.R1, P_L2 = (K.nL - K.n) / K.R2;
/** Fração do relevo irregular que continua valendo sob uma lente rígida: a lágrima (1,336) quase iguala a córnea (1,376). */
export const SOBRA_LAGRIMA = (K.nCornea - K.nLagrima) / (K.nCornea - 1);
export const ARCMIN = 180 * 60 / Math.PI;

/* ---------- matrizes simétricas 2 × 2 ---------- */
export const esf = (p) => ({ a: p, b: 0, c: p });
export const somar = (m, n) => ({ a: m.a + n.a, b: m.b + n.b, c: m.c + n.c });
export const escalar = (m, k) => ({ a: m.a * k, b: m.b * k, c: m.c * k });
export const media = (m) => (m.a + m.c) / 2;
export function esferoCilindro(S, C = 0, eixoGraus = 0) {
  const t = eixoGraus * Math.PI / 180, s = Math.sin(t), c = Math.cos(t);
  return { a: S + C * s * s, b: -C * s * c, c: S + C * c * c };
}
/** Autovalores (l1 ≥ l2) e direção do primeiro, em graus [0, 180). */
export function principais(m) {
  const M = media(m), J = (m.a - m.c) / 2, r = Math.hypot(J, m.b);
  let t = r < 1e-9 ? 0 : 0.5 * Math.atan2(m.b, J) * 180 / Math.PI; if (t < 0) t += 180;
  return { l1: M + r, l2: M - r, dir1: t % 180, dir2: (t + 90) % 180 };
}
/** Escreve a matriz na forma de receita, com cilindro negativo. */
export function receita(m) { const p = principais(m); return { S: p.l1, C: p.l2 - p.l1, eixo: p.dir1 }; }
/** Aplica uma função escalar aos autovalores (vale porque a função age em cada meridiano principal). */
export function aplicar(m, f) { const p = principais(m), t = p.dir1 * Math.PI / 180, x = Math.cos(t), y = Math.sin(t), A = f(p.l1), B = f(p.l2); return { a: A * x * x + B * y * y, b: (A - B) * x * y, c: A * y * y + B * x * x }; }

/* ---------- vergência ---------- */
const avancar = (V, d, n = 1) => V / (1 - (d / n) * V);      // caminha d no sentido da luz
const recuar = (V, d, n = 1) => V / (1 + (d / n) * V);
/** Vergência com que a luz de um objeto a "dist" m da córnea chega ao plano z. */
export const vergenciaObjeto = (dist, z = 0) => (dist === Infinity ? 0 : -1 / (dist + z));

/* ---------- o olho ----------
   olho = { pc: matriz da córnea, cone: null | { dk, sig, cy }, zret, meio: 'cristalino' | 'afacico' | 'lio', lio, acom } */
export const olhoNormal = (extra = {}) => ({ pc: esf(P_CORNEA), cone: null, zret: Z_RETINA, meio: 'cristalino', lio: 0, acom: 0, ...extra });

/** Superfícies atrás da córnea. k multiplica a curvatura do cristalino (acomodação). */
function internos(olho, k = 1) {
  if (olho.meio === 'afacico') return [];
  if (olho.meio === 'lio') return [{ z: K.zLio, P: olho.lio, n: K.n, nome: 'lio' }];
  return [{ z: K.zL1, P: P_L1 * k, n: K.nL, nome: 'cristalino1' }, { z: K.zL2, P: P_L2 * k, n: K.n, nome: 'cristalino2' }];
}
/** Vergência que a luz precisa ter logo depois da córnea para focalizar na retina. */
function aposCornea(olho, k = 1) {
  const l = internos(olho, k); let z = olho.zret, V = Infinity;
  for (let i = l.length - 1; i >= 0; i--) { V = (V === Infinity ? K.n / (z - l[i].z) : recuar(V, z - l[i].z, l[i].n)) - l[i].P; z = l[i].z; }
  return V === Infinity ? K.n / z : recuar(V, z, K.n);
}
/** Caminho direto: posição do foco para luz que sai da córnea com vergência V. */
function focoDe(V, l) { let z = 0, n = K.n; for (const e of l) { V = avancar(V, e.z - z, n) + e.P; z = e.z; n = e.n; } return z + n / V; }

/** Comprimento do olho sem erro de refração, com a córnea e o cristalino padrão relaxado. */
export const Z_RETINA = focoDe(P_CORNEA, internos({ meio: 'cristalino' }));

/** Vergência no plano da córnea que este olho, relaxado, focaliza na retina (refração ocular). */
export const refracaoOcular = (olho) => { const V = aposCornea(olho), pc = somar(olho.pc, olho.cone ? ajusteCone(olho.cone) : esf(0)); return somar(esf(V), escalar(pc, -1)); };
/** Mudança entre o plano da córnea e o dos óculos. */
export const paraOculos = (R, d = K.dv) => aplicar(R, (v) => recuar(v, d));
export const paraCornea = (F, d = K.dv) => aplicar(F, (v) => avancar(v, d));

/** Curvatura do cristalino (multiplicador) que produz A dioptrias de acomodação no plano da córnea. */
export function curvaturaAcomodada(olho, A) {
  if (olho.meio !== 'cristalino' || !(A > 0)) return 1;
  const alvo = aposCornea(olho, 1) - A; let a = 1, b = 3;
  for (let i = 0; i < 46; i++) { const m = (a + b) / 2; if (aposCornea(olho, m) > alvo) a = m; else b = m; }
  return (a + b) / 2;
}

/* ---------- grau ⇄ anatomia (um meridiano) ---------- */
/** Grau da lente de óculos que corrige o olho para longe. */
export const grauDe = (pc, zret, extra = {}) => recuar(aposCornea({ meio: 'cristalino', ...extra, zret }) - pc, K.dv);
export const corneaPara = (grau, zret) => aposCornea({ meio: 'cristalino', zret }) - avancar(grau, K.dv);
export const retinaPara = (grau, pc) => focoDe(avancar(grau, K.dv) + pc, internos({ meio: 'cristalino' }));
/** Potência equivalente do olho relaxado ⇄ potência da córnea (relação linear). */
export const potenciaOlho = (pc) => { const u = (p) => { let y = 1, w = -p, z = 0, n = K.n; for (const e of internos({ meio: 'cristalino' })) { y += (w / n) * (e.z - z); w -= e.P * y; z = e.z; n = e.n; } return -w; }; return u(pc); };
export const corneaDaPotencia = (P) => { const p0 = potenciaOlho(0), p1 = potenciaOlho(1); return (P - p0) / (p1 - p0); };

/* ---------- ceratocone ----------
   Superfície: z(x, y) = r²/2R − h·exp(−ρ²/2σ²), ρ = distância ao ápice do cone. O termo do cone acrescenta ao desvio
   (n − 1)·∇z = dk·exp(−ρ²/2σ²)·(x, y − cy), com dk = (n − 1)·h/σ² (dioptrias a mais no ápice). */
export const desvioCone = ({ dk, sig, cy }, x, y) => { const q = y - cy, e = dk * Math.exp(-(x * x + q * q) / (2 * sig * sig)); return [e * x, e * q]; };
export const alturaCone = ({ dk, sig }) => dk * sig * sig / (K.n - 1);
/** Potência média local da córnea (di) no ponto (x, y). */
export function potenciaLocal(olho, x, y) {
  const t = Math.atan2(y, x), c = Math.cos(t), s = Math.sin(t), { a, b, c: d } = olho.pc; let P = x === 0 && y === 0 ? media(olho.pc) : a * c * c + 2 * b * c * s + d * s * s;
  if (olho.cone) { const { dk, sig, cy } = olho.cone, r2 = x * x + (y - cy) ** 2; P += dk * Math.exp(-r2 / (2 * sig * sig)) * (1 - r2 / (2 * sig * sig)); }
  return P;
}
/** Melhor esfera + cilindro que descreve o cone dentro da pupila (mínimos quadrados do desvio). É o que uma lente de óculos enxerga. */
export function ajusteCone(cone, raio = 2.2e-3) {
  let n = 0, mx = 0, my = 0, gx0 = 0, gy0 = 0; const pts = girassol(400, raio), g = pts.map(([x, y]) => desvioCone(cone, x, y));
  pts.forEach(([x, y], i) => { n++; mx += x; my += y; gx0 += g[i][0]; gy0 += g[i][1]; }); mx /= n; my /= n; gx0 /= n; gy0 /= n;
  let xx = 0, yy = 0, gxx = 0, gyy = 0, gxy = 0;
  pts.forEach(([x, y], i) => { const u = x - mx, v = y - my, p = g[i][0] - gx0, q = g[i][1] - gy0; xx += u * u; yy += v * v; gxx += p * u; gyy += q * v; gxy += p * v + q * u; });
  return { a: gxx / xx, b: gxy / (xx + yy), c: gyy / yy };
}

/** n pontos espalhados por igual num disco de raio r (espiral do girassol). */
export function girassol(n, r) { const l = []; for (let i = 0; i < n; i++) { const q = r * Math.sqrt((i + 0.5) / n), t = i * 2.399963229728653; l.push([q * Math.cos(t), q * Math.sin(t)]); } return l; }

/* ---------- lentes ----------
   Cada tipo tem a sua própria conta: a cilíndrica só tem potência fora do eixo; a tórica soma esfera e cilindro; bifocal e
   progressiva dependem do ponto da lente por onde se olha (olhar, em mm; 0 = centro, negativo = para baixo). */
export const DEGRAU_BIFOCAL = -4, CORREDOR = Object.freeze({ inicio: -1, fim: -14 });
export function fracaoAdicao(tipo, olhar) {
  if (tipo === 'bifocal') return olhar <= DEGRAU_BIFOCAL ? 1 : 0;
  const t = Math.min(1, Math.max(0, (CORREDOR.inicio - olhar) / (CORREDOR.inicio - CORREDOR.fim))); return t * t * (3 - 2 * t);
}
export function matrizLente(l) {
  switch (l.tipo) {
    case 'convergente': return esf(Math.abs(l.esf));
    case 'divergente': return esf(-Math.abs(l.esf));
    case 'cilindrica': return esferoCilindro(0, l.cil, l.eixo);
    case 'torica': return esferoCilindro(l.esf, l.cil, l.eixo);
    case 'bifocal': case 'progressiva': return esf(l.esf + l.add * fracaoAdicao(l.tipo, l.olhar));
    default: throw new RangeError(`Lente desconhecida: ${l.tipo}`);
  }
}

/* ---------- sistema completo ----------
   lente = null | { F: matriz, mont: 'oculos' | 'contato' } | { rigida: true, frente: di a mais ou a menos que a córnea normal } */
export function sistema(olho, lente, k = 1) {
  const l = [];
  if (lente && !lente.rigida) l.push({ z: lente.mont === 'contato' ? 0 : -K.dv, F: lente.F, n: 1, nome: 'lente' });
  /* sob uma lente rígida, a superfície óptica passa a ser a frente regular da lente; sobra só uma fração do relevo */
  if (lente?.rigida) l.push({ z: 0, F: esf(P_CORNEA + lente.frente), cone: olho.cone && { ...olho.cone, dk: olho.cone.dk * SOBRA_LAGRIMA }, n: K.n, nome: 'cornea' });
  else l.push({ z: 0, F: olho.pc, cone: olho.cone, n: K.n, nome: 'cornea' });
  for (const e of internos(olho, k)) l.push({ z: e.z, F: esf(e.P), n: e.n, nome: e.nome });
  return l;
}

/** Traça um raio que cruza o primeiro plano em p com inclinação u. Devolve os vértices, cada um com a inclinação de saída. */
export function tracar(els, p, u, zFim) {
  let [x, y] = p, [ux, uy] = u, z = els[0].z, n = 1; const v = [];
  for (const e of els) {
    x += ux * (e.z - z); y += uy * (e.z - z); z = e.z;
    let gx = e.F.a * x + e.F.b * y, gy = e.F.b * x + e.F.c * y; if (e.cone) { const [cx, cy] = desvioCone(e.cone, x, y); gx += cx; gy += cy; }
    ux = (n * ux - gx) / e.n; uy = (n * uy - gy) / e.n; n = e.n; v.push({ z, x, y, ux, uy, nome: e.nome });
  }
  if (zFim != null) v.push({ z: zFim, x: x + ux * (zFim - z), y: y + uy * (zFim - z), ux, uy, nome: 'fim' });
  return v;
}
const noPlano = (els, p, u, z) => { let i = 0; const v = tracar(els, p, u); while (i + 1 < v.length && v[i + 1].z <= z) i++; const q = v[i]; return [q.x + q.ux * (z - q.z), q.y + q.uy * (z - q.z)]; };
/* só os elementos até a íris interessam para saber onde o raio cruza a pupila */
const ateIris = (els) => els.filter((e) => e.z < K.zIris);
const inclinacao = (els, dist) => (dist === Infinity ? 0 : 1 / (dist + els[0].z));

/** Raio que sai do ponto axial do objeto e atravessa a pupila no ponto alvo (m). */
export function raioPelaPupila(els, dist, alvo, zFim) {
  const f = ateIris(els), m = inclinacao(els, dist), em = (p) => noPlano(f, p, [p[0] * m, p[1] * m], K.zIris);
  const lin = f.map((e) => (e.cone ? { ...e, cone: null } : e)), col = (p) => noPlano(lin, p, [p[0] * m, p[1] * m], K.zIris), A = col([1, 0]), B = col([0, 1]), det = A[0] * B[1] - A[1] * B[0];
  const inv = ([x, y]) => [(B[1] * x - B[0] * y) / det, (A[0] * y - A[1] * x) / det]; let p = inv(alvo);
  if (f.some((e) => e.cone)) for (let i = 0; i < 6; i++) { const q = em(p), d = inv([alvo[0] - q[0], alvo[1] - q[1]]); p = [p[0] + d[0], p[1] + d[1]]; }
  return tracar(els, p, [p[0] * m, p[1] * m], zFim);
}

/** Raio principal: sai da ponta de um objeto visto sob o ângulo theta (na córnea) e passa pelo centro da pupila (plano vertical). */
export function raioPrincipal(els, dist, theta, zFim) {
  const f = ateIris(els).map((e) => ({ ...e, cone: null })), m = inclinacao(els, dist), H = dist === Infinity ? 0 : theta * dist;
  const u = (h) => [0, dist === Infinity ? -theta : (h - H) * m], y = (h) => noPlano(f, [0, h], u(h), K.zIris)[1], h = -y(0) / (y(1) - y(0));
  return tracar(els.map((e) => ({ ...e, cone: null })), [0, h], u(h), zFim);
}

/** Posições z em que a luz do ponto axial se junta: uma para cada meridiano (iguais num sistema esférico). Infinity = não se junta. */
export function focos(els, dist) {
  const m = inclinacao(els, dist), base = [[1, 0], [0, 1]].map((p) => tracar(els, p, [p[0] * m, p[1] * m]).at(-1)), z0 = els.at(-1).z;
  const [A, B] = base, dB = A.ux * B.uy - A.uy * B.ux, dM = A.x * B.uy + A.ux * B.y - A.y * B.ux - A.uy * B.x, dA = A.x * B.y - A.y * B.x;
  const mapa = (z) => { const d = z - z0; return [[A.x + A.ux * d, B.x + B.ux * d], [A.y + A.uy * d, B.y + B.uy * d]]; };
  const r = Math.sqrt(Math.max(0, dM * dM - 4 * dB * dA)), t = Math.abs(dB) < 1e-9 ? [Infinity, Infinity] : [(-dM - r) / (2 * dB), (-dM + r) / (2 * dB)];
  const z = t.map((d) => (d > 0 && Number.isFinite(d) ? z0 + d : Infinity)).sort((p, q) => p - q);
  /* num foco, a imagem de um ponto é um segmento de reta: esta é a direção dele, em graus */
  const linha = z.map((q) => { if (q === Infinity) return 0; const [[a, b], [c, d]] = mapa(q), [x, y] = Math.hypot(a, c) > Math.hypot(b, d) ? [a, c] : [b, d]; return ((Math.atan2(y, x) * 180 / Math.PI) + 180) % 180; });
  return { z, linha, mapa };
}

/** Potência equivalente (di) do sistema na direção média: F = −n′u′/y para um raio paralelo ao eixo. */
export function potenciaEquivalente(els) { const l = els.map((e) => ({ ...e, cone: null })), n = els.at(-1).n, a = tracar(l, [1, 0], [0, 0]).at(-1), b = tracar(l, [0, 1], [0, 0]).at(-1); return -n * (a.ux + b.uy) / 2; }

/** Lente que leva a luz do objeto a se focalizar na retina com o olho relaxado. */
export function lenteIdeal(olho, dist = Infinity, mont = 'oculos') {
  const R = refracaoOcular(olho), z = mont === 'contato' ? 0 : -K.dv;
  return somar(z ? paraOculos(R) : R, esf(-vergenciaObjeto(dist, z)));
}
/** Potência da lente intraocular que deixa o olho sem cristalino em foco para longe. */
export const lioIdeal = (olho) => K.n / (olho.zret - K.zLio) - avancar(media(olho.pc), K.zLio, K.n);
/** Ajuste da superfície da frente de uma lente rígida que devolve o foco para longe. */
export function rigidaIdeal(olho) { const sobra = olho.cone ? media(ajusteCone({ ...olho.cone, dk: olho.cone.dk * SOBRA_LAGRIMA })) : 0; return aposCornea(olho) - sobra - P_CORNEA; }

/** Tamanho da imagem na retina por radiano de objeto (m/rad), medido pelo raio principal. */
const escalaRetina = (els, dist, zret) => Math.abs(raioPrincipal(els, dist, 0.01, zret).at(-1).y) / 0.01;
export const ESCALA_REF = escalaRetina(sistema(olhoNormal(), null), Infinity, Z_RETINA);

/** Pontos (em minutos de arco) onde a luz de um único ponto do objeto atinge a retina, relativos ao centro da mancha. */
export function mancha(els, dist, pupila, zret, n = 2400) {
  const raio = pupila / 2, pts = girassol(n, raio), out = new Float32Array(2 * n); let mx = 0, my = 0;
  if (!els.some((e) => e.cone)) {
    const A = raioPelaPupila(els, dist, [raio, 0], zret).at(-1), B = raioPelaPupila(els, dist, [0, raio], zret).at(-1);
    pts.forEach(([x, y], i) => { out[2 * i] = (A.x * x + B.x * y) / raio; out[2 * i + 1] = (A.y * x + B.y * y) / raio; });
  } else pts.forEach((p, i) => { const f = raioPelaPupila(els, dist, p, zret).at(-1); out[2 * i] = f.x; out[2 * i + 1] = f.y; });
  for (let i = 0; i < n; i++) { mx += out[2 * i] / n; my += out[2 * i + 1] / n; }
  const k = ARCMIN / ESCALA_REF; for (let i = 0; i < n; i++) { out[2 * i] = (out[2 * i] - mx) * k; out[2 * i + 1] = (out[2 * i + 1] - my) * k; }
  return out;
}
/** Largura da mancha nas duas direções principais: 4 desvios-padrão, que num disco uniforme é o próprio diâmetro. */
export function medirMancha(m) { let xx = 0, yy = 0, xy = 0; const n = m.length / 2; for (let i = 0; i < n; i++) { const x = m[2 * i], y = m[2 * i + 1]; xx += x * x / n; yy += y * y / n; xy += x * y / n; } const p = principais({ a: xx, b: xy, c: yy }); return { maior: 4 * Math.sqrt(Math.max(0, p.l1)), menor: 4 * Math.sqrt(Math.max(0, p.l2)), dir: p.dir1 }; }

/**
 * Resolve um olho com ou sem lente. Tudo o que a tela mostra (raios, focos, números e imagem) sai daqui.
 * olho.auto: o cristalino acomoda sozinho até olho.amp dioptrias; senão vale olho.acom.
 */
export function avaliar({ olho, lente = null, dist = Infinity, pupila = 4e-3, pontos = 2400 }) {
  if (!(dist > 0.02)) throw new RangeError('O objeto precisa estar na frente da lente.');
  const R = lente?.rigida ? somar(esf(aposCornea(olho) - P_CORNEA - lente.frente), escalar(olho.cone ? ajusteCone({ ...olho.cone, dk: olho.cone.dk * SOBRA_LAGRIMA }) : esf(0), -1)) : refracaoOcular(olho);
  const zl = lente && !lente.rigida && lente.mont !== 'contato' ? -K.dv : 0;
  const chega = somar(esf(vergenciaObjeto(dist, zl)), lente?.F || esf(0)), V = zl ? paraCornea(chega) : chega;
  const falta = media(R) - media(V), acom = olho.meio !== 'cristalino' ? 0 : olho.auto ? Math.min(olho.amp ?? 0, Math.max(0, falta)) : olho.acom || 0;
  const k = curvaturaAcomodada(olho, acom), els = sistema(olho, lente, k);
  /* sobra de vergência na córnea: positiva = a luz se junta antes da retina; negativa = depois */
  const E = somar(V, escalar(somar(R, esf(-acom)), -1)), e = principais(E), irregular = els.some((q) => q.cone);
  const F = focos(els.map((q) => (q.cone ? { ...q, F: somar(q.F, ajusteCone(q.cone)), cone: null } : q)), dist), longe = focos(els.map((q) => (q.cone ? { ...q, F: somar(q.F, ajusteCone(q.cone)), cone: null } : q)), Infinity);
  const m = mancha(els, dist, pupila, olho.zret, irregular ? Math.min(1500, pontos) : pontos), t = medirMancha(m);
  const semLente = sistema(olho, null, k);
  return {
    olho, lente, dist, pupila, els, k, acom, falta, erro: { max: Math.abs(e.l1) > Math.abs(e.l2) ? e.l1 : e.l2, media: media(E), l1: e.l1, l2: e.l2, cil: e.l1 - e.l2, dir1: e.dir1 },
    focos: F.z, linhas: F.linha, mapa: F.mapa, focosLonge: longe.z, zret: olho.zret, irregular, mancha: m, borrao: t,
    potOlho: potenciaEquivalente(semLente), potSistema: potenciaEquivalente(els), escala: escalaRetina(els, dist, olho.zret) / ESCALA_REF
  };
}

/** Situação da imagem, a partir do tamanho calculado da mancha (minutos de arco). */
export function qualidade(av) { const b = av.borrao.maior; return b <= 4.5 ? 'nitida' : b <= 14 ? 'leve' : b <= 45 ? 'borrada' : 'muito'; }

/** Amplitude de acomodação média por idade (Hofstetter): A = 18,5 − 0,30·idade. Média populacional, não vale para uma pessoa. */
export const amplitudeMedia = (idade) => Math.max(0, 18.5 - 0.3 * idade);
export const idadeTipica = (A) => (18.5 - A) / 0.3;
