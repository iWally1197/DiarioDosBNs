/* Diário dos BNs — óptica da visão: desenho do olho, das lentes e dos raios (SVG).
   Nada aqui calcula óptica: as trajetórias, os focos e a mancha vêm prontos de optica.js. 1 mm = 10 unidades do desenho.
   À direita da quebra tudo está em escala (1:1 nas duas direções); à esquerda, a distância até o objeto é encurtada. */
import { K, raioPelaPupila, raioPrincipal, alturaCone } from './optica.js?v=visao-20261230-1';
import { num } from '../laboratorio-lente-divergente/formato.js?v=lente-20261229-1';

const NS = 'http://www.w3.org/2000/svg';
export function s(tag, at = {}, ...f) { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) if (v != null && v !== false) e.setAttribute(k, v); e.append(...f.flat().filter((x) => x != null && x !== false)); return e; }
const mm = (m) => m * 1e4;                                  // metros → unidades
const f1 = (v) => (Math.round(v * 100) / 100);
const reta = (x1, y1, x2, y2, cls) => s('line', { x1: f1(x1), y1: f1(y1), x2: f1(x2), y2: f1(y2), class: cls });
const cam = (d, cls) => s('path', { d, class: cls });
const poli = (p, cls, fecha = false) => cam(`M${p.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L')}${fecha ? 'Z' : ''}`, cls);
const rot = (x, y, t, cls = '', anc = 'middle') => s('text', { x: f1(x), y: f1(y), class: `ov-t ${cls}`, 'text-anchor': anc }, t);

export const VISTA = Object.freeze({ x: -290, y: -152, w: 614, h: 304 });
const QUEBRA = -172, ALTURAS = [1, 0.5, 0, -0.5, -1];
const xObjeto = (dist) => (dist === Infinity ? VISTA.x : -212 - 27 * Math.min(1, Math.log10(dist / 0.1) / 2));

/* ---------- partes do olho ---------- */
/* Os raios dobram no plano do vértice; o traço das superfícies é deslocado de 0,1 a 0,15 mm para coincidir com eles na zona da pupila. */
function contorno(zret, folga) {
  const a1 = 109.3 + folga, a2 = Math.max(60, mm(zret) - 120) + folga, b = 120 + folga, y = 58, x = 120 - a1 * Math.sqrt(1 - (y / b) ** 2);
  return `M${f1(x)} ${-y}A${f1(a1)} ${b} 0 0 1 120 ${-b}A${f1(a2)} ${b} 0 0 1 120 ${b}A${f1(a1)} ${b} 0 0 1 ${f1(x)} ${y}`;
}
const retinaEm = (zret, graus) => { const t = graus * Math.PI / 180, a2 = Math.max(60, mm(zret) - 120); return [120 + a2 * Math.cos(t), 120 * Math.sin(t)]; };
const perfilCornea = (cone, dentro) => { const p = [], R = dentro ? 69 : 78, x0 = dentro ? 4 : -1.5; for (let y = -58; y <= 58; y += 2) { const yy = Math.max(-1, Math.min(1, y / R)); let x = x0 + R * (1 - Math.sqrt(1 - yy * yy)); if (cone) { const q = -y / 1e4 - cone.cy; x -= (dentro ? 11.5 : 10) * mm(alturaCone(cone)) * Math.exp(-(q * q) / (2 * cone.sig ** 2)); } p.push([x, y]); } return p; };
export const EXAGERO = 10;
function cristalino(k) {
  const c = k * (1 / 100 + 1 / 60) / 2, h = Math.min(46, Math.sqrt(33 / c)), a = h * h * k / 200, b = h * h * k / 120, xa = 35, xb = 73.5;
  return { d: `M${f1(xa + a)} ${f1(-h)}Q${f1(xa - a)} 0 ${f1(xa + a)} ${f1(h)}L${f1(xb - b)} ${f1(h)}Q${f1(xb + b)} 0 ${f1(xb - b)} ${f1(-h)}Z`, h, xe: (xa + a + xb - b) / 2 };
}
function olhoCorte(av, ver, normal) {
  const { olho } = av, z = olho.zret, g = s('g', { class: 'ov-olho' }), p = mm(av.pupila) / 2, cone = olho.cone, fora = perfilCornea(cone, false), dentro = perfilCornea(cone, true);
  const [rx1, ry1] = retinaEm(z, -62), [, ry2] = retinaEm(z, 62), a2 = Math.max(60, mm(z) - 120), [nx, ny] = retinaEm(z, 27);
  g.append(cam(`M${f1(nx + 9)} ${f1(ny - 10)}q22 6 54 22l-7 22q-32 -11 -56 -21z`, 'ov-nervo'), cam(contorno(z, 9), 'ov-esclera'), cam(`${contorno(z, 0)}Z`, 'ov-vitreo'), cam(`M${f1(rx1)} ${f1(ry1)}A${f1(a2)} 120 0 0 1 ${f1(rx1)} ${f1(ry2)}`, 'ov-retina'));
  g.append(cam(`M${fora.map((q) => q.map(f1).join(' ')).join('L')}L${dentro.reverse().map((q) => q.map(f1).join(' ')).join('L')}Z`, 'ov-cornea'));
  if (cone && normal) g.append(poli(perfilCornea(null, false), 'ov-cornea-ref'));
  if (olho.meio === 'cristalino') { const c = cristalino(av.k); g.append(reta(c.xe, -c.h, c.xe - 4, -74, 'ov-zonula'), reta(c.xe, c.h, c.xe - 4, 74, 'ov-zonula'), cam(c.d, 'ov-cristalino')); }
  if (olho.meio === 'lio') g.append(cam('M49 -30q-7 30 0 60q12 0 12 0q7 -30 0 -60z', 'ov-lio'), cam('M55 -30q-14 -16 0 -44M55 30q14 16 0 44', 'ov-alca'));
  for (const sg of [-1, 1]) g.append(cam(`M30 ${sg * p}L35 ${sg * p}L41 ${sg * 78}L30 ${sg * 72}Z`, 'ov-iris'), cam(`M40 ${sg * 88}q22 ${sg * -2} 14 ${sg * -16}q-12 ${sg * -2} -18 ${sg * 8}z`, 'ov-ciliar'));
  if (ver.nomes) {
    const n = (t, x, y, ax, ay, anc) => g.append(reta(x, y + (y < ay ? 3 : -11), ax, ay, 'ov-guia'), rot(x, y, t, 'ov-nome', anc));
    n(cone ? 'Córnea com cone' : 'Córnea', -34, -92, 1, -30); n('Íris', 6, -122, 33, -60); if (olho.meio === 'cristalino') n('Cristalino', 62, -138, 57, -34); else if (olho.meio === 'lio') n('Lente intraocular', 62, -138, 56, -26); else n('Sem cristalino', 62, -138, 57, -20);
    n('Pupila', -34, 96, 31, p - 3); g.append(rot(142, -72, 'Humor vítreo', 'ov-nome')); const [qx, qy] = retinaEm(z, -38); n('Retina', Math.min(290, qx + 48), -118, qx, qy); n('Nervo óptico', 276, 138, nx + 44, ny + 24);
  }
  return g;
}

/* ---------- lentes ---------- */
/** Contorno em corte: bordas finas = convergente, centro fino = divergente. O perfil só indica o sinal e a intensidade. */
function perfilLente(P, h, x = 0) { const c = Math.sign(P) * Math.min(15, 2.5 + Math.abs(P) * 0.9), e = c >= 0 ? 2.5 : 2.5 - c, m = c >= 0 ? 2.5 + c : 2.5; if (Math.abs(P) < 0.05) return `M${x - 2.5} ${-h}V${h}H${x + 2.5}V${-h}Z`; return `M${f1(x - e)} ${-h}Q${f1(x - 2 * m + e)} 0 ${f1(x - e)} ${h}H${f1(x + e)}Q${f1(x + 2 * m - e)} 0 ${f1(x + e)} ${-h}Z`; }
function lenteCorte(d) {
  const { lente, av, fator } = d, g = s('g', { class: 'ov-lente-g', opacity: 0.25 + 0.75 * fator }); if (!lente) return null;
  if (lente.tipo === 'rgp' || lente.tipo === 'escleral') {
    const h = lente.tipo === 'rgp' ? 47 : 80, R = lente.tipo === 'rgp' ? 78 : 92, folga = av.olho.cone ? EXAGERO * mm(alturaCone(av.olho.cone)) : 0, x0 = -5 - folga, xs = (y) => x0 + R * (1 - Math.sqrt(1 - (y / R) ** 2)) + (lente.tipo === 'escleral' ? 0 : folga * (y / h) ** 2);
    const L = []; for (let y = -h; y <= h; y += 2) L.push([xs(y), y]); const c = perfilCornea(av.olho.cone, false).filter(([, y]) => Math.abs(y) <= Math.min(h, 58));
    g.append(poli([...L.filter(([, y]) => Math.abs(y) <= 58), ...c.reverse()], 'ov-lagrima', true), poli([...L.map(([x, y]) => [x - 5, y]), ...L.slice().reverse()], 'ov-lente', true)); return g;
  }
  const P = lente.vertical * (fator || 1);
  if (lente.mont === 'contato') { const L = []; for (let y = -62; y <= 62; y += 2) L.push([-3 + 80 * (1 - Math.sqrt(1 - (y / 80) ** 2)), y]); g.append(poli([...L.map(([x, y]) => [x - 3 - Math.max(0, P) * 0.25 * (1 - (y / 62) ** 2), y]), ...L.slice().reverse()], 'ov-lente', true)); return g; }
  const dy = lente.olhar ? lente.olhar * 10 : 0;
  if (lente.tipo === 'bifocal' || lente.tipo === 'progressiva') {
    /* o olho gira para usar a parte de baixo; no desenho, a lente sobe */
    const top = -95 + dy, base = 185 + dy, lim = 40 + dy, h = (base - top) / 2, cy = (base + top) / 2; g.append(s('g', { transform: `translate(${mm(-K.dv)} ${cy})` }, cam(perfilLente(lente.esf || 0.3, h), 'ov-lente')));
    if (lente.tipo === 'bifocal') g.append(cam(`M${-118} ${lim}q${6 + lente.add * 1.5} 40 0 80z`, 'ov-segmento')); else for (let i = 0; i < 8; i++) g.append(s('rect', { x: -124, y: f1(10 + dy + i * 16), width: 8, height: 16, class: 'ov-segmento', opacity: (i + 1) / 8 }));
    return g;
  }
  g.append(s('g', { transform: `translate(${mm(-K.dv)} 0)` }, cam(perfilLente(P, 92), 'ov-lente'))); return g;
}

/* ---------- raios ---------- */
/** Pontos do raio no desenho, da origem até zFim (corte: usa a coordenada na direção "dir"). */
function pontosRaio(av, alvo, zFim, proj) {
  const v = raioPelaPupila(av.els, av.dist, alvo, zFim), p = v[0], m = av.dist === Infinity ? 0 : 1 / (av.dist + p.z), zq = QUEBRA / 1e4, d = zq - p.z, q = { z: zq, x: p.x + p.x * m * d, y: p.y + p.y * m * d };
  return { antes: [[xObjeto(av.dist), av.dist === Infinity ? proj(q)[1] : 0], proj(q)], dentro: [proj(q), ...v.map(proj)], v, q };
}
const LIM = 318;
function cota(x1, x2, y, t) { return s('g', { class: 'ov-cota' }, reta(x1, y - 7, x1, y + 7, ''), reta(x2, y - 7, x2, y + 7, ''), reta(x1, y, x2, y, ''), rot(Math.min(x1, x2) - 6, y + 4, t, 'ov-cota-t', 'end')); }

/** Um feixe num plano. cor(i) dá a classe; proj leva o ponto 3D ao plano do desenho. */
function feixe(g, d, dir, cor, zFoco, metade = 0) {
  const { av, ver } = d, r = av.pupila / 2, proj = (q) => [mm(q.z), -mm(q.x * dir[0] + q.y * dir[1])], zr = mm(av.zret), zi = zFoco === Infinity ? LIM : Math.min(LIM, mm(zFoco));
  const ext = (metade ? [metade, 0] : [1, -1]).map((h) => pontosRaio(av, [dir[0] * r * h, dir[1] * r * h], av.zret, proj)); if (ALTURAS.some((h, i) => ver.raios[i])) g.append(poli([...ext[0].dentro, ...ext[1].dentro.slice().reverse()], `ov-luz ${cor(-1)}`, true));
  ALTURAS.forEach((h, i) => {
    if (!ver.raios[i] || h * metade < 0) return; const alvo = [dir[0] * r * h, dir[1] * r * h], R = pontosRaio(av, alvo, av.zret, proj), c = `ov-raio ${cor(i)}`;
    if (d.fantasma) { const G = pontosRaio(d.fantasma, alvo, av.zret, proj); g.append(poli(G.dentro.slice(1), `ov-fantasma ${cor(i)}`)); }
    g.append(poli(R.antes, `${c} ov-longe`), poli(R.dentro, c)); const f = R.v.at(-1), at = (z) => proj({ z: z / 1e4, x: f.x + f.ux * (z / 1e4 - f.z), y: f.y + f.uy * (z / 1e4 - f.z) });
    if (ver.prolong && zi > zr + 1) g.append(poli([at(zr), at(zi)], `ov-pro ${cor(i)}`));
    /* prolongamento da luz que sai de uma lente divergente: volta, em linha reta, para o foco virtual */
    if (ver.prolong && d.lente && av.els[0].nome === 'lente' && av.els[0].z < 0 && h) { const a = R.v[0], u = a.ux * dir[0] + a.uy * dir[1], y = a.x * dir[0] + a.y * dir[1], u0 = av.dist === Infinity ? 0 : y / (av.dist + a.z); if (y * u > 0 && Math.abs(u) > Math.abs(u0) + 1e-4) { const D = Math.min(y / u, 0.0095); g.append(poli([[mm(a.z), -mm(y)], [mm(a.z - D), -mm(y - u * D)]], `ov-pro ${cor(i)}`)); } }
    if (h) { const x = -60, a = R.v[0], q = av.els[0].z < 0 ? { z: x / 1e4, x: a.x + a.ux * (x / 1e4 - a.z), y: a.y + a.uy * (x / 1e4 - a.z) } : { z: x / 1e4, x: a.x + (a.x - R.q.x) / (a.z - R.q.z) * (x / 1e4 - a.z), y: a.y + (a.y - R.q.y) / (a.z - R.q.z) * (x / 1e4 - a.z) }, [px, py] = proj(q); g.append(cam(`M${f1(px)} ${f1(py)}l-9 -4v8z`, `ov-ponta ${cor(i)}`)); }
  });
}
function objeto(av, ver) {
  const g = s('g', { class: 'ov-objeto' }), x = xObjeto(av.dist); if (av.dist === Infinity) { g.append(rot(-286, -66, 'Objeto', 'ov-nome', 'start'), rot(-286, -51, 'muito distante', 'ov-nome', 'start')); } else g.append(reta(x, 0, x, -46, 'ov-obj-h'), cam(`M${f1(x)} -58l-7 14h14z`, 'ov-obj-p'), s('circle', { cx: f1(x), cy: 0, r: 4, class: 'ov-obj-p' }), rot(x, -68, `${num(av.dist * 100, 0)} cm`, 'ov-nome', 'start'));
  g.append(s('rect', { x: QUEBRA - 5, y: -34, width: 9, height: 68, class: 'ov-tampa' }), cam(`M${QUEBRA - 8} 36l6 -72M${QUEBRA + 1} 36l6 -72`, 'ov-quebra')); if (ver.nomes) g.append(rot(QUEBRA - 24, 56, 'distância', 'ov-fino'), rot(QUEBRA - 24, 69, 'encurtada', 'ov-fino')); return g;
}

/* ---------- cena em corte ---------- */
function corte(g, d) {
  const { av, ver } = d, zr = mm(av.zret), dois = d.modo === 'meridianos';
  g.append(reta(VISTA.x, 0, VISTA.x + VISTA.w, 0, 'ov-eixo')); if (ver.nomes) g.append(rot(318, -9, 'eixo óptico', 'ov-fino', 'end'));
  g.append(olhoCorte(av, ver, d.normal)); const lt = lenteCorte(d); if (lt) g.append(lt);
  const f = dois ? av.focos : [av.focos[0]];
  if (dois) { const t = d.eixo * Math.PI / 180, e = [Math.cos(t), Math.sin(t)], p = [-Math.sin(t), Math.cos(t)]; feixe(g, d, e, () => 'ov-m1', focoNaDirecao(av, e), 1); feixe(g, d, p, () => 'ov-m2', focoNaDirecao(av, p), -1); if (ver.nomes) g.append(rot(-160, -34, 'meridiano do eixo', 'ov-fino ov-tm ov-m1', 'start'), rot(-160, 45, 'meridiano perpendicular', 'ov-fino ov-tm ov-m2', 'start')); } else feixe(g, d, [0, 1], (i) => (i < 0 ? 'ov-r0' : `ov-r${i + 1}`), av.irregular ? melhorPlano(av) : av.focos[0]);
  if (ver.ponta && !dois) {
    const zi = f[0] === Infinity ? 0.0318 : Math.min(0.0318, f[0]), r = raioPrincipal(av.els, av.dist, 0.105, av.zret), o = r[0], u = av.dist === Infinity ? -0.105 : (o.y - 0.105 * av.dist) / (av.dist + o.z), a = [mm(-0.0172), -mm(o.y + u * (-0.0172 - o.z))], ult = r.at(-1), yi = ult.y + ult.uy * (zi - ult.z);
    g.append(poli([a, ...r.map((q) => [mm(q.z), -mm(q.y)])], 'ov-raio ov-principal')); if (zi > av.zret) g.append(poli([[zr, -mm(ult.y)], [mm(zi), -mm(yi)]], 'ov-pro ov-principal'));
    if (f[0] < 0.0318) g.append(reta(mm(zi), 0, mm(zi), -mm(yi), 'ov-img-h'), cam(`M${f1(mm(zi))} ${f1(-mm(yi) + 1)}l-5 -10h10z`, 'ov-img-p'));
  }
  g.append(objeto(av, ver));
  /* mancha na retina */
  const larg = Math.max(...ALTURAS.map((h) => Math.abs(raioPelaPupila(av.els, av.dist, [0, av.pupila / 2 * h], av.zret).at(-1).y))), M = Math.min(110, Math.max(1.5, mm(larg))); if (!av.irregular && !dois && !ver.tapa) g.append(reta(zr + 1, -M, zr + 1, M, 'ov-mancha'));
  if (!ver.tapa) marcarFocos(g, d, f, zr, dois);
}
/* no meridiano escolhido, onde os raios extremos cruzam o eixo */
function focoNaDirecao(av, e) { const r = av.pupila / 2, v = raioPelaPupila(av.els, av.dist, [e[0] * r, e[1] * r]).at(-1), y = v.x * e[0] + v.y * e[1], u = v.ux * e[0] + v.uy * e[1], z = v.z - y / u; return u * y < 0 ? z : Infinity; }
/* superfície irregular: não há foco; o plano em que o feixe fica mais fino */
function melhorPlano(av) { let a = 0, b = 0, my = 0, mu = 0; const l = []; for (let h = -1; h <= 1.001; h += 0.1) l.push(raioPelaPupila(av.els, av.dist, [0, av.pupila / 2 * h]).at(-1)); for (const q of l) { my += q.y / l.length; mu += q.uy / l.length; } for (const q of l) { a += (q.y - my) * (q.uy - mu); b += (q.uy - mu) ** 2; } const z = l[0].z - a / b; return z > l[0].z ? z : Infinity; }
function marcarFocos(g, d, f, zr, dois) {
  const { av, ver } = d;
  if (av.irregular && !dois) { const z = melhorPlano(av); if (ver.medidas) g.append(rot(128, 92, av.borrao.maior < 9 ? 'Os raios quase se juntam' : 'Os raios não se juntam num ponto', 'ov-destaque')); if (z < 0.0315) g.append(reta(mm(z), -16, mm(z), 16, 'ov-plano-f')); return; }
  const l = dois ? [['ov-m1', focoNaDirecao(av, [Math.cos(d.eixo * Math.PI / 180), Math.sin(d.eixo * Math.PI / 180)])], ['ov-m2', focoNaDirecao(av, [-Math.sin(d.eixo * Math.PI / 180), Math.cos(d.eixo * Math.PI / 180)])]] : [['ov-fc', f[0]]];
  l.forEach(([c, z], i) => {
    const x = mm(z), dif = (z - av.zret) * 1e3; if (z === Infinity || x > LIM) { if (ver.medidas) g.append(rot(318, i ? 44 : 26, z === Infinity ? 'os raios não se juntam →' : `foco a ${num(dif, 1)} mm da retina →`, `ov-cota-t ${c}`, 'end')); return; }
    g.append(s('circle', { cx: f1(x), cy: 0, r: 5.5, class: `ov-foco ${c}` })); if (ver.medidas && Math.abs(dif) >= 0.05) g.append(cota(x, zr, -34 - i * 34, `${num(Math.abs(dif), 1)} mm`));
  });
}

/* ---------- cena em perspectiva (astigmatismo) ---------- */
function perspectiva(g, d) {
  const { av, ver } = d, P = (q) => [mm(q.z) - 0.5 * mm(q.x), -mm(q.y) + 0.5 * mm(q.x)], r = av.pupila / 2, zr = av.zret, anel = (z, R, cls, n = 40) => poli(Array.from({ length: n }, (_, i) => { const t = i / n * 2 * Math.PI; return P({ z, x: R * Math.cos(t), y: R * Math.sin(t) }); }), cls, true);
  const circ = girar((t) => [r * Math.cos(t), r * Math.sin(t)]);
  g.append(reta(VISTA.x, 0, VISTA.x + VISTA.w, 0, 'ov-eixo'), cam(contorno(zr, 9), 'ov-esclera ov-suave'), cam(`${contorno(zr, 0)}Z`, 'ov-vitreo ov-suave'));
  g.append(anel(zr, 6.2e-3, 'ov-disco-ret'), anel(0.0024, 5.8e-3, 'ov-cornea ov-anel'), anel(0.0055, 4.5e-3, 'ov-cristalino ov-anel'));
  if (d.lente) {
    const z = -K.dv, q = s('g', { opacity: 0.25 + 0.75 * d.fator }); q.append(anel(z, 9e-3, 'ov-lente'));
    if (/cil|tor/.test(d.lente.tipo)) { const t = d.lente.eixo * Math.PI / 180, a = [Math.cos(t), Math.sin(t)]; for (const o of [-0.005, 0, 0.005]) { const m = Math.sqrt(81e-6 - o * o); q.append(poli([1, -1].map((h) => P({ z, x: a[0] * m * h - a[1] * o, y: a[1] * m * h + a[0] * o })), o ? 'ov-eixo-l ov-eixo-f' : 'ov-eixo-l')); } q.append(rot(-120, -106, `eixo ${num(d.lente.eixo, 0)}°`, 'ov-nome')); } g.append(q);
  }
  const t = d.eixo * Math.PI / 180, dirs = [[[Math.cos(t), Math.sin(t)], 'ov-m1'], [[-Math.sin(t), Math.cos(t)], 'ov-m2']];
  for (const [e, c] of dirs) {
    const ext = [1, -1].map((h) => pontosRaio(av, [e[0] * r * h, e[1] * r * h], zr, P)); g.append(poli([...ext[0].dentro, ...ext[1].dentro.slice().reverse()], `ov-luz ${c}`, true));
    ALTURAS.forEach((h, i) => { if (!ver.raios[i]) return; const R = pontosRaio(av, [e[0] * r * h, e[1] * r * h], zr, P); g.append(poli(R.antes.map((q, k) => (k ? q : [av.dist === Infinity ? VISTA.x : q[0], av.dist === Infinity ? R.antes[1][1] : 0])), `ov-raio ov-longe ${c}`), poli(R.dentro, `ov-raio ${c}`)); const f = R.v.at(-1), fim = Math.min(0.0315, Math.max(...av.focos.filter((q) => q !== Infinity), 0)); if (ver.prolong && fim > zr) g.append(poli([P(f), P({ z: fim, x: f.x + f.ux * (fim - zr), y: f.y + f.uy * (fim - zr) })], `ov-pro ${c}`)); });
  }
  /* seções do feixe atrás do cristalino: a elipse muda de forma até virar uma linha em cada foco (conoide de Sturm) */
  const secao = (z) => { const v = circ.map((p) => raioPelaPupila(av.els, av.dist, p, z).at(-1)); return poli(v.map(P), 'ov-secao', true); };
  if (av.erro.cil > 0.15) for (let z = 0.012; z < Math.min(0.0295, Math.max(zr, ...av.focos.filter((q) => q < 1)) + 0.002); z += 0.0022) g.append(secao(z));
  g.append((() => { const e = secao(zr); e.setAttribute('class', 'ov-secao-ret'); return e; })(), objeto(av, ver));
  const forte = (i) => { const a = ((av.linhas[i] - d.eixo) % 180 + 180) % 180; return a < 45 || a > 135 ? 'ov-m2' : 'ov-m1'; };   // cor do meridiano que focaliza ali (perpendicular à linha)
  if (av.erro.cil > 0.15) av.focos.forEach((z, i) => { if (z > 0.0315) return; const a = av.linhas[i] * Math.PI / 180, L = 2.1e-3, p = [1, -1].map((h) => P({ z, x: Math.cos(a) * L * h, y: Math.sin(a) * L * h })); g.append(poli(p, `ov-linha-f ${forte(i)}`)); if (ver.medidas) g.append(rot(Math.min(316, mm(zr) + 62), i ? 98 : 76, `${i + 1}º foco: ${num(Math.abs(z - zr) * 1e3, 1)} mm ${z < zr ? 'antes' : 'depois'}`, 'ov-cota-t', 'end'), reta(mm(z), i ? 84 : 64, mm(z), 24, 'ov-guia')); });
  else if (ver.medidas) g.append(rot(150, 90, Math.abs(av.erro.media) < 0.13 ? 'Os dois meridianos focalizam na retina' : 'Um só foco, fora da retina', 'ov-destaque'));
  if (ver.nomes) g.append(rot(-34, -76, 'Córnea', 'ov-nome'), rot(56, -62, 'Cristalino', 'ov-nome'), rot(mm(zr) + 8, -84, 'Retina', 'ov-nome'));
}
const girar = (f, n = 36) => Array.from({ length: n }, (_, i) => f(i / n * 2 * Math.PI));

/* ---------- cena ---------- */
export function criarCena(rotulo) {
  const raiz = s('svg', { class: 'ov-svg', role: 'img', 'aria-label': rotulo, viewBox: `${VISTA.x} ${VISTA.y} ${VISTA.w} ${VISTA.h}` }), g = s('g'); raiz.append(g); let v = { cx: VISTA.x + VISTA.w / 2, cy: 0, k: 1 };
  const medir = () => { const r = raiz.getBoundingClientRect(); if (!r.width) return; raiz.style.setProperty('--u', String(Math.max(VISTA.w / r.width, VISTA.h / r.height) / v.k)); };
  new ResizeObserver(medir).observe(raiz);
  return {
    no: raiz,
    ver(n) { v = n; const w = VISTA.w / v.k, h = VISTA.h / v.k; raiz.setAttribute('viewBox', `${v.cx - w / 2} ${v.cy - h / 2} ${w} ${h}`); medir(); },
    unidadesPorPx: () => { const r = raiz.getBoundingClientRect(); return Math.max(VISTA.w / r.width, VISTA.h / r.height) / v.k; },
    desenhar(d) { const n = s('g'); (d.modo === 'persp' ? perspectiva : corte)(n, d); g.replaceChildren(...n.childNodes); }
  };
}
/** Mancha de um ponto na retina, em minutos de arco, com escala. Mesma orientação da imagem percebida. */
export function desenharMancha(svg, av, limite) {
  const L = limite, m = av.mancha, n = m.length / 2, p = []; for (let j = 0; j < 320; j++) { const i = Math.floor((j * 0.7548776662 % 1) * n); p.push(`M${f1(m[2 * i] / L * 46)} ${f1(m[2 * i + 1] / L * 46)}h.01`); }
  svg.setAttribute('viewBox', '-50 -50 100 100'); svg.replaceChildren(reta(-46, 0, 46, 0, 'ov-mira'), reta(0, -46, 0, 46, 'ov-mira'), s('circle', { r: 23, class: 'ov-mira' }), s('circle', { r: 46, class: 'ov-mira' }), cam(p.join(''), 'ov-pts'));
}

/* ---------- lente vista de frente ---------- */
/** Regiões e eixo da lente. O ponto claro mostra por onde o olho está olhando. */
export function desenharFrente(svg, l) {
  svg.setAttribute('viewBox', '-124 -112 248 224'); const e = [], corpo = 'M-88 -52Q-86 -84 -30 -86H34Q86 -84 88 -30Q86 40 44 74Q4 96 -40 78Q-86 54 -88 -52Z';
  if (l.tipo === 'progressiva') e.push(s('defs', {}, s('linearGradient', { id: 'ov-gp', x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: '.38', class: 'ov-g0' }), s('stop', { offset: '.92', class: 'ov-g1' })), s('clipPath', { id: 'ov-cp' }, s('path', { d: corpo }))), s('path', { d: corpo, fill: 'url(#ov-gp)' }), s('g', { 'clip-path': 'url(#ov-cp)' }, cam('M-100 -6Q-20 4 -14 30Q-14 62 -40 100H-100Z', 'ov-lateral'), cam('M100 -6Q20 4 14 30Q14 62 40 100H100Z', 'ov-lateral')), rot(0, -48, 'longe'), rot(0, 32, 'meio'), rot(0, 66, 'perto'), rot(-56, 34, 'borrão', 'ov-fino'), rot(56, 34, 'borrão', 'ov-fino'));
  e.push(cam(corpo, 'ov-aro'));
  if (l.tipo === 'bifocal') e.push(cam('M-40 22H40Q40 72 0 72Q-40 72 -40 22Z', 'ov-seg-f'), rot(0, -38, 'longe'), rot(0, 54, 'perto'));
  if (l.tipo === 'bifocal' || l.tipo === 'progressiva') e.push(s('circle', { cx: 0, cy: f1(-l.olhar * 5.2), r: 8, class: 'ov-olhar' }));
  if (l.tipo === 'cilindrica' || l.tipo === 'torica') {
    e.length = 0; for (let a = 0; a < 180; a += 15) { const t = a * Math.PI / 180, c = Math.cos(t), z = Math.sin(t), g = a % 45 ? 5 : 9; e.push(reta(84 * c, -84 * z, (84 + g) * c, -(84 + g) * z, 'ov-mira')); if (a % 45 === 0) e.push(rot(104 * c, -104 * z + 4, `${a}`, 'ov-fino')); }
    e.push(rot(-108, 4, '180', 'ov-fino'), s('circle', { r: 80, class: 'ov-aro' })); const t = l.eixo * Math.PI / 180, c = Math.cos(t), z = Math.sin(t), noEixo = l.tipo === 'torica' ? l.esf : 0, fora = noEixo + l.cil;
    for (const o of [-52, -26, 26, 52]) { const m = Math.sqrt(6400 - o * o); e.push(reta(m * c - o * z, -(m * z + o * c), -m * c - o * z, -(-m * z + o * c), 'ov-eixo-l ov-eixo-f')); }
    e.push(reta(80 * c, -80 * z, -80 * c, 80 * z, 'ov-eixo-l'), reta(80 * -z, -80 * c, 80 * z, 80 * c, 'ov-perp'), rot(48 * c, -48 * z - 7, `${num(noEixo, 2)} di`, 'ov-forte'), rot(-48 * z, -48 * c - 7, `${num(fora, 2)} di`, 'ov-forte'));
  }
  if (l.tipo === 'convergente' || l.tipo === 'divergente') e.push(...[56, 32].map((r) => s('circle', { r, class: 'ov-mira' })), rot(0, 4, 'mesma potência', ''), rot(0, 20, 'em todas as direções', ''));
  svg.replaceChildren(...e);
}

