/* Diário dos BNs — Construção Molecular 3D: retículos de metais e de compostos iônicos.
   Posições em Å no referencial do grupo (eixo y = vertical). Os parâmetros de rede saem dos raios:
   metálico (metais) e iônico de Shannon (compostos iônicos) — por isso as distâncias ficam próximas das
   medidas por difração de raios X, mas não idênticas. */
import { raioMetalico, raioIonico, IONICO_NC, byZ, RETICULOS } from './dados.js?v=construcao-20261203-2';

const SQ3 = Math.sqrt(3), SQ2 = Math.sqrt(2);
const dist2 = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
const ordenar = (lista, c) => lista.map((p) => ({ p, d: dist2(p, c) })).sort((x, y) => x.d - y.d || x.p[1] - y.p[1] || x.p[0] - y.p[0] || x.p[2] - y.p[2]).map((x) => x.p);

function cubica(base, a, n) {
  const out = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) for (const f of base) out.push([(i + f[0]) * a, (j + f[1]) * a, (k + f[2]) * a]);
  return out;
}
const FCC = [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]];

/* metais: tipo (ccc, cfc, hc, dhc, cs), r = raio metálico (Å), n átomos, ca = c/a (hexagonais) */
export function sitiosMetal(tipo, r, n, ca = 1.633) {
  let pts, a;
  if (tipo === 'ccc') { a = 4 * r / SQ3; pts = cubica([[0, 0, 0], [0.5, 0.5, 0.5]], a, 4); }
  else if (tipo === 'cfc') { a = 2 * SQ2 * r; pts = cubica(FCC, a, 3); }
  else if (tipo === 'cs') { a = 2 * r; pts = cubica([[0, 0, 0]], a, 4); }
  else {
    a = 2 * r;
    const c = tipo === 'dhc' ? a * 3.22 : a * ca;
    const camadas = tipo === 'dhc' ? [[0, 0], [1 / 3, 1 / 3], [0, 0], [2 / 3, 2 / 3]] : [[0, 0], [1 / 3, 1 / 3]];
    const h = c / camadas.length;
    pts = [];
    for (let L = -4; L <= 4; L++) {
      const [fa, fb] = camadas[((L % camadas.length) + camadas.length) % camadas.length];
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
        const u = i + fa, w = j + fb;
        pts.push([a * (u + w / 2), L * h, a * (w * SQ3 / 2)]);
      }
    }
  }
  return { sitios: ordenar(pts, [0.013 * a, 0.011 * a, 0.017 * a]).slice(0, n), a };
}

/* ---------- compostos iônicos ---------- */
const RUTILO = ['Ti', 'Sn', 'Mn', 'Pb', 'Ru', 'Cr', 'Mg', 'Zn', 'Fe', 'Ni', 'Co', 'Ir', 'V'];
const FLUORITA = ['Ca', 'Sr', 'Ba', 'Cd', 'Pb', 'U', 'Th', 'Ce', 'Zr', 'Hg', 'Hf'];
const BLENDA = [['Zn', 'S'], ['Zn', 'Se'], ['Zn', 'Te'], ['Cd', 'S'], ['Cd', 'Se'], ['Cd', 'Te'], ['Cu', 'Cl'], ['Cu', 'Br'], ['Cu', 'I'], ['Ag', 'I'], ['Be', 'S'], ['Be', 'O'], ['Zn', 'O'], ['Hg', 'S']];
const WURTZITA = new Set(['Be-O', 'Zn-O', 'Cd-S', 'Ag-I']);
const CSCL = [['Cs', 'Cl'], ['Cs', 'Br'], ['Cs', 'I'], ['Tl', 'Cl'], ['Tl', 'Br']];

export const TIPOS_CRISTAL = {
  'sal-gema': { nome: 'tipo cloreto de sódio (sal-gema)', nc: '6 : 6', desc: 'Cada íon fica no centro de um octaedro de 6 íons de carga oposta. Os cátions e os ânions formam, cada um, um retículo cúbico de face centrada.' },
  cscl: { nome: 'tipo cloreto de césio', nc: '8 : 8', desc: 'Cada íon fica no centro de um cubo de 8 íons de carga oposta. Aparece quando o cátion é grande, quase do tamanho do ânion.' },
  blenda: { nome: 'tipo blenda de zinco (esfalerita)', nc: '4 : 4', desc: 'Cada íon fica no centro de um tetraedro de 4 íons de carga oposta. A ligação tem caráter covalente considerável.' },
  fluorita: { nome: 'tipo fluorita (CaF₂)', nc: '8 : 4', desc: 'Cada cátion tem 8 ânions vizinhos (cubo); cada ânion tem 4 cátions (tetraedro): há o dobro de ânions.' },
  antifluorita: { nome: 'tipo antifluorita', nc: '4 : 8', desc: 'O inverso da fluorita: os cátions ocupam os sítios tetraédricos e há o dobro de cátions (ex.: Na₂O).' },
  rutilo: { nome: 'tipo rutilo (TiO₂)', nc: '6 : 3', desc: 'Cada cátion fica num octaedro de 6 ânions; cada ânion tem 3 cátions vizinhos num triângulo.' }
};

/* escolhe o retículo pela proporção e pelos íons; certo = estrutura medida conhecida */
export function tipoCristal(cat, an, nCat, nAn) {
  const par = `${cat}-${an}`;
  if (nCat === nAn) {
    if (CSCL.some(([x, y]) => x === cat && y === an)) return { tipo: 'cscl', certo: true };
    if (BLENDA.some(([x, y]) => x === cat && y === an)) return { tipo: 'blenda', certo: !WURTZITA.has(par), nota: WURTZITA.has(par) ? 'Na natureza, a forma mais comum é a wurtzita (hexagonal), também com coordenação 4 : 4. Mostramos a blenda, sua variante cúbica.' : '' };
    const sal = ['Li', 'Na', 'K', 'Rb', 'Ag', 'Mg', 'Ca', 'Sr', 'Ba', 'Mn', 'Fe', 'Co', 'Ni', 'Cd', 'Pb', 'Eu'];
    const okAn = ['F', 'Cl', 'Br', 'I', 'O', 'S', 'Se', 'H', 'Te'];
    if (sal.includes(cat) && okAn.includes(an)) return { tipo: 'sal-gema', certo: !(cat === 'Pb' && !['S', 'Se', 'Te'].includes(an)) };
    return { tipo: 'sal-gema', certo: false, nota: 'Não temos certeza da estrutura real deste composto; mostramos o arranjo do tipo NaCl, o mais comum para a proporção 1 : 1.' };
  }
  if (nAn === 2 * nCat) {
    if (an === 'O' && RUTILO.includes(cat)) return { tipo: 'rutilo', certo: true };
    if (an === 'F' && ['Mg', 'Zn', 'Fe', 'Ni', 'Co', 'Mn'].includes(cat)) return { tipo: 'rutilo', certo: true };
    if (FLUORITA.includes(cat) && ['F', 'O', 'Cl'].includes(an) && !(an === 'Cl' && !['Sr'].includes(cat))) return { tipo: 'fluorita', certo: true, nota: cat === 'Zr' ? 'O ZrO₂ tem estrutura parecida com a fluorita, mas distorcida (monoclínica) à temperatura ambiente.' : '' };
    return { tipo: null, motivo: `A estrutura real do ${cat}${an}₂ não é das representadas aqui (muitos haletos MX₂, como o MgCl₂, formam camadas). Montar um retículo inventado seria incorreto.` };
  }
  if (nCat === 2 * nAn && ['O', 'S', 'Se', 'Te'].includes(an) && ['Li', 'Na', 'K', 'Rb'].includes(cat)) return { tipo: 'antifluorita', certo: true };
  return { tipo: null, motivo: `A proporção ${nCat} : ${nAn} corresponde a estruturas mais complexas (como a do coríndon, Al₂O₃), que esta bancada não monta.` };
}

/* sítios do cristal: cations/anions com proporção exata; tamanho 1, 2 ou 3 */
export function cristalIonico(tipo, zc, qc, za, qa, tamanho = 2) {
  const sc = byZ(zc).symbol, sa = byZ(za).symbol;
  const rIon = (z, q, nc) => (IONICO_NC[nc]?.[byZ(z).symbol] ?? raioIonico(z, q)) / 100;
  let cat = [], an = [], a, c = 0, centro;
  const nCub = 3;
  if (tipo === 'sal-gema') {
    a = 2 * (rIon(zc, qc, 6) + rIon(za, qa, 6));
    cat = cubica(FCC, a, nCub); an = cat.map((p) => [p[0] + a / 2, p[1], p[2]]);
    centro = [a / 4, a / 4, a / 4];
  } else if (tipo === 'cscl') {
    a = 2 * (rIon(zc, qc, 8) + rIon(za, qa, 8)) / SQ3;
    cat = cubica([[0, 0, 0]], a, 4); an = cat.map((p) => [p[0] + a / 2, p[1] + a / 2, p[2] + a / 2]);
    centro = [a / 4, a / 4, a / 4];
  } else if (tipo === 'blenda') {
    a = 4 * (rIon(zc, qc, 4) + rIon(za, qa, 4)) / SQ3;
    cat = cubica(FCC, a, nCub); an = cat.map((p) => [p[0] + a / 4, p[1] + a / 4, p[2] + a / 4]);
    centro = [a / 8, a / 8, a / 8];
  } else if (tipo === 'fluorita' || tipo === 'antifluorita') {
    const fl = tipo === 'fluorita';
    const [zM, qM, zX, qX] = fl ? [zc, qc, za, qa] : [za, qa, zc, qc]; // M: no retículo cfc (NC 8); X: nos sítios tetraédricos (NC 4)
    a = 4 * (rIon(zM, qM, 8) + rIon(zX, qX, 4)) / SQ3;
    const M = cubica(FCC, a, nCub), X = [];
    for (const p of M) { X.push([p[0] + a / 4, p[1] + a / 4, p[2] + a / 4]); X.push([p[0] + 3 * a / 4, p[1] + 3 * a / 4, p[2] + 3 * a / 4]); }
    if (fl) { cat = M; an = X; } else { an = M; cat = X; }
    centro = [a / 4, a / 4, a / 4];
  } else if (tipo === 'rutilo') {
    const d = rIon(zc, qc, 6) + rIon(za, qa, 6);
    a = 4.594 * d / 2.005; c = 0.644 * a;
    const u = 0.305;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) {
      cat.push([i * a, k * c, j * a], [(i + 0.5) * a, (k + 0.5) * c, (j + 0.5) * a]);
      for (const f of [[u, u, 0], [-u, -u, 0], [0.5 + u, 0.5 - u, 0.5], [0.5 - u, 0.5 + u, 0.5]]) an.push([(i + f[0]) * a, (k + f[2]) * c, (j + f[1]) * a]);
    }
    centro = [0, 0, 0];
  } else return null;
  const prop = { 'sal-gema': [1, 1], cscl: [1, 1], blenda: [1, 1], fluorita: [1, 2], antifluorita: [2, 1], rutilo: [1, 2] }[tipo];
  const quantos = { 'sal-gema': [4, 32, 108], cscl: [4, 32, 108], blenda: [4, 16, 40], fluorita: [4, 14, 32], antifluorita: [8, 28, 64], rutilo: [2, 9, 24] }[tipo][Math.max(0, Math.min(2, tamanho - 1))];
  let nC, nA;
  if (prop[0] === 1) { nC = quantos; nA = quantos * prop[1]; } else { nC = quantos; nA = quantos / 2; }
  const sel = (lista, n) => ordenar(lista, centro).slice(0, n).map((p) => [p[0] - centro[0], p[1] - centro[1], p[2] - centro[2]]);
  return { tipo, a, c, cations: sel(cat, nC), anions: sel(an, nA), ...TIPOS_CRISTAL[tipo], par: `${sc}${sa}` };
}

export const nomeReticulo = (tipo) => RETICULOS[tipo]?.nome || tipo;
