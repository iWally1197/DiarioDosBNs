/* Diário dos BNs — Construção Molecular 3D: dados dos elementos usados pela bancada.
   Fontes e critérios:
   • Nome, massa atômica (IUPAC), eletronegatividade (Pauling) e categoria vêm da Tabela Periódica 3D
     do site (../laboratorio-quimica-tabela-periodica/elementos.js), para que nada seja digitado duas vezes.
   • Cores: convenção CPK/Jmol, a mais usada em modelos moleculares.
   • Raios (pm): empírico (Slater, 1964), calculado, de van der Waals (Bondi/Alvarez), covalentes de
     ligação simples e tripla (Pyykkö), metálico (NC 12) — compilação pública Periodic-Table-JSON.
     Raios covalentes de ligação dupla: Pyykkö e Atsumi (2009), só para os elementos que formam ligações π.
   • Raios iônicos: Shannon (1976), número de coordenação 6 salvo indicação (N³⁻ com NC 4; P³⁻ e H⁻ são estimativas).
   • Comprimentos de ligação típicos (pm) de moléculas conhecidas substituem a soma de raios quando existem.
   • Estrutura cristalina dos metais à temperatura ambiente e pressão de 1 atm. */
import { ELEMENTS, CATEGORIES, byZ, bySymbol, categoryOf } from '../../laboratorio-quimica-tabela-periodica/elementos.js?v=tabela-20261211-1';
export { ELEMENTS, CATEGORIES, byZ, bySymbol, categoryOf };

// [cor CPK, raio empírico, calculado, van der Waals, covalente simples, covalente tripla, metálico] — pm
const RAIOS = [['ffffff',25,53,120,32,null,null],['d9ffff',120,31,140,46,null,null],['cc80ff',145,167,182,133,null,152],['c2ff00',105,112,153,102,85,112],['ffb5b5',85,87,192,85,73,null],['909090',70,67,170,75,60,null],['3050f8',65,56,155,71,54,null],['ff0d0d',60,48,152,63,53,null],['90e050',50,42,147,64,53,null],['b3e3f5',160,38,154,67,null,null],['ab5cf2',180,190,227,155,null,186],['8aff00',150,145,173,139,127,160],['bfa6a6',125,118,184,126,111,143],['f0c8a0',110,111,210,116,102,null],['ff8000',100,98,180,111,94,null],['ffff30',100,88,180,103,95,null],['1ff01f',100,79,175,99,93,null],['80d1e3',71,71,188,96,96,null],['8f40d4',220,243,275,196,null,227],['3dff00',180,194,231,171,133,197],['e6e6e6',160,184,211,148,114,162],['bfc2c7',140,176,null,136,108,147],['a6a6ab',135,171,null,134,106,134],['8a99c7',140,166,null,122,103,128],['9c7ac7',140,161,null,119,103,127],['e06633',140,156,null,116,102,126],['f090a0',135,152,null,111,96,125],['50d050',135,149,163,110,101,124],['c88033',135,145,140,112,120,128],['7d80b0',135,142,139,118,null,134],['c28f8f',130,136,187,124,121,135],['668f8f',125,125,211,121,114,null],['bd80e3',115,114,185,121,106,null],['ffa100',115,103,190,116,107,null],['a62929',115,94,185,114,110,null],['5cb8d1',null,88,202,117,108,null],['702eb0',235,265,303,210,null,248],['00ff00',200,219,249,185,139,215],['94ffff',180,212,null,163,124,180],['94e0e0',155,206,null,154,121,160],['73c2c9',145,198,null,147,116,146],['54b5b5',145,190,null,138,113,139],['3b9e9e',135,183,null,128,110,136],['248f8f',130,178,null,125,103,134],['0a7d8c',135,173,null,125,106,134],['006985',140,169,163,120,112,137],['c0c0c0',160,165,172,128,137,144],['ffd98f',155,161,158,136,null,151],['a67573',155,156,193,142,146,167],['668080',145,145,217,140,132,null],['9e63b5',145,133,206,140,127,null],['d47a00',140,123,206,136,121,null],['940094',140,115,198,133,125,null],['429eb0',null,108,216,131,122,null],['57178f',260,298,343,232,null,265],['00c900',215,253,268,196,149,222],['70d4ff',195,226,null,180,139,187],['ffffc7',185,210,null,163,131,181.8],['d9ffc7',185,247,null,176,128,182.4],['c7ffc7',185,206,null,174,null,181.4],['a3ffc7',185,205,null,173,null,183.4],['8fffc7',185,238,null,172,null,180.4],['61ffc7',185,231,null,168,null,180.4],['45ffc7',180,233,null,169,132,180.4],['30ffc7',175,225,null,168,null,177.3],['1fffc7',175,228,null,167,null,178.1],['00ff9c',175,226,null,166,null,176.2],['00e675',175,226,null,165,null,176.1],['00d452',175,222,null,164,null,175.9],['00bf38',175,222,null,170,null,176],['00ab24',175,217,null,162,131,173.8],['4dc2ff',155,208,null,152,122,159],['4da6ff',145,200,null,146,119,146],['2194d6',135,193,null,137,115,139],['267dab',135,188,null,131,110,137],['266696',130,185,null,129,109,135],['175487',135,180,null,122,107,135.5],['d0d0e0',135,177,175,123,110,138.5],['ffd123',135,174,166,124,123,144],['b8b8d0',150,171,155,133,null,151],['a6544d',190,156,196,144,150,170],['575961',180,154,202,144,137,null],['9e4fb5',160,143,207,151,135,null],['ab5c00',190,135,197,145,129,null],['754f45',null,127,202,147,138,null],['428296',null,120,220,142,133,null],['420066',null,null,348,null,null,null],['007d00',215,null,283,201,159,null],['70abfa',195,null,null,186,140,null],['00baff',180,null,null,175,136,179],['00a1ff',180,null,null,169,129,163],['008fff',175,null,186,170,118,156],['0080ff',175,null,null,171,116,155],['006bff',175,null,null,172,null,159],['545cf2',175,null,null,166,null,173],['785ce3',176,null,null,166,null,174],['8a4fe3',null,null,null,null,null,170],['a136d4',null,null,null,null,null,186],['b31fd4',null,null,null,null,null,186],['b31fba',null,null,null,null,null,null],['b30da6',null,null,null,null,null,null],['bd0d87',null,null,null,null,null,null],['c70066',null,null,null,null,null,null],['cc0059',null,null,null,null,131,null],['d1004f',null,null,null,null,126,null],['d90045',null,null,null,null,121,null],['e00038',null,null,null,null,119,null],['e6002e',null,null,null,null,118,null],['eb0026',null,null,null,null,113,null],['',null,null,null,null,112,null],['',null,null,null,null,118,null],['',null,null,null,null,130,null],['',null,null,null,null,null,null],['',null,null,null,null,null,null],['',null,null,null,null,null,null],['',null,null,null,null,null,null],['',null,null,null,null,null,null],['',null,null,null,null,null,null]];

const DUPLA = { 3: 124, 4: 90, 5: 78, 6: 67, 7: 60, 8: 57, 9: 59, 10: 96, 11: 160, 12: 132, 13: 113, 14: 107, 15: 102, 16: 94, 17: 95, 18: 107, 19: 193, 20: 147, 31: 117, 32: 111, 33: 106, 34: 107, 35: 109, 36: 121, 49: 136, 50: 130, 51: 133, 52: 128, 53: 129, 54: 135 };

/* comprimentos típicos (pm); chave: símbolos em ordem de código + ordem da ligação */
const LIGACAO_TIPICA = {
  'H-H-1': 74, 'O-O-2': 121, 'N-N-3': 110, 'F-F-1': 142, 'Cl-Cl-1': 199, 'Br-Br-1': 228, 'I-I-1': 267,
  'F-H-1': 92, 'Cl-H-1': 127, 'Br-H-1': 141, 'H-I-1': 161, 'H-O-1': 96, 'H-N-1': 101, 'C-H-1': 109, 'H-S-1': 134, 'H-P-1': 142, 'H-Si-1': 148, 'B-H-1': 119,
  'C-C-1': 154, 'C-C-2': 134, 'C-C-3': 120, 'C-O-1': 143, 'C-O-2': 120, 'C-O-3': 113, 'C-N-1': 147, 'C-N-2': 128, 'C-N-3': 116,
  'C-Cl-1': 177, 'C-F-1': 135, 'C-Br-1': 194, 'C-I-1': 214, 'C-S-1': 182, 'C-S-2': 155, 'O-S-2': 143, 'O-O-1': 148, 'N-N-1': 145, 'N-N-2': 125, 'N-O-2': 118, 'N-O-1': 136,
  'B-F-1': 131, 'B-Cl-1': 175, 'F-S-1': 156, 'Cl-P-1': 204, 'F-P-1': 156, 'O-P-2': 146, 'F-N-1': 137, 'Cl-F-1': 170, 'F-Xe-1': 197, 'O-Xe-2': 176, 'Cl-S-1': 201, 'F-O-1': 141, 'Cl-O-1': 170, 'Cl-O-2': 147,
  'F-Si-1': 156, 'Cl-Si-1': 202, 'Be-Cl-1': 180, 'Al-Cl-1': 206, 'Br-F-1': 178, 'F-I-1': 192
};

/* raios iônicos (pm) */
const IONICO = {
  Li: { 1: 76 }, Na: { 1: 102 }, K: { 1: 138 }, Rb: { 1: 152 }, Cs: { 1: 167 }, Fr: { 1: 180 },
  Be: { 2: 45 }, Mg: { 2: 72 }, Ca: { 2: 100 }, Sr: { 2: 118 }, Ba: { 2: 135 }, Ra: { 2: 148 },
  Al: { 3: 53.5 }, Ga: { 3: 62 }, In: { 3: 80 }, Tl: { 1: 150, 3: 88.5 }, Sn: { 2: 118, 4: 69 }, Pb: { 2: 119, 4: 77.5 }, Bi: { 3: 103 },
  Sc: { 3: 74.5 }, Ti: { 2: 86, 3: 67, 4: 60.5 }, V: { 2: 79, 3: 64, 4: 58, 5: 54 }, Cr: { 2: 80, 3: 61.5 }, Mn: { 2: 83, 3: 64.5, 4: 53 },
  Fe: { 2: 78, 3: 64.5 }, Co: { 2: 74.5, 3: 61 }, Ni: { 2: 69 }, Cu: { 1: 77, 2: 73 }, Zn: { 2: 74 },
  Y: { 3: 90 }, Zr: { 4: 72 }, Nb: { 5: 64 }, Mo: { 4: 65 }, Ru: { 3: 68 }, Rh: { 3: 66.5 }, Pd: { 2: 86 }, Ag: { 1: 115 }, Cd: { 2: 95 },
  Hf: { 4: 71 }, Ta: { 5: 64 }, W: { 4: 66 }, Re: { 4: 63 }, Os: { 4: 63 }, Ir: { 3: 68 }, Pt: { 2: 80 }, Au: { 1: 137, 3: 85 }, Hg: { 2: 102 },
  La: { 3: 103.2 }, Ce: { 3: 101, 4: 87 }, Pr: { 3: 99 }, Nd: { 3: 98.3 }, Pm: { 3: 97 }, Sm: { 3: 95.8 }, Eu: { 2: 117, 3: 94.7 }, Gd: { 3: 93.8 },
  Tb: { 3: 92.3 }, Dy: { 3: 91.2 }, Ho: { 3: 90.1 }, Er: { 3: 89 }, Tm: { 3: 88 }, Yb: { 2: 102, 3: 86.8 }, Lu: { 3: 86.1 },
  Ac: { 3: 112 }, Th: { 4: 94 }, U: { 4: 89 },
  F: { '-1': 133 }, Cl: { '-1': 181 }, Br: { '-1': 196 }, I: { '-1': 220 }, O: { '-2': 140 }, S: { '-2': 184 }, Se: { '-2': 198 }, Te: { '-2': 221 },
  N: { '-3': 146 }, P: { '-3': 212 }, H: { '-1': 140 }
};
/* NC 8 (retículo tipo CsCl e fluorita) e NC 4 (blenda) — usados só na montagem dos cristais */
export const IONICO_NC = { 8: { Cs: 174, Rb: 161, K: 151, Ca: 112, Sr: 126, Ba: 142, Cd: 110, Pb: 129, Th: 105, U: 100, Ce: 97, O: 142, F: 131 }, 4: { Zn: 60, Cd: 78, Be: 27, Cu: 60, Ag: 100, Li: 59, Na: 99, O: 138, F: 131, S: 184, Se: 198, Te: 221 } };

/* carga mais comum de cada metal em compostos iônicos (as alternativas vêm da tabela de raios) */
const ION_PADRAO = {
  Li: 1, Na: 1, K: 1, Rb: 1, Cs: 1, Fr: 1, Be: 2, Mg: 2, Ca: 2, Sr: 2, Ba: 2, Ra: 2, Al: 3, Ga: 3, In: 3, Tl: 1, Sn: 2, Pb: 2, Bi: 3,
  Sc: 3, Ti: 4, V: 3, Cr: 3, Mn: 2, Fe: 3, Co: 2, Ni: 2, Cu: 2, Zn: 2, Y: 3, Zr: 4, Nb: 5, Mo: 4, Ru: 3, Rh: 3, Pd: 2, Ag: 1, Cd: 2,
  Hf: 4, Ta: 5, W: 4, Re: 4, Os: 4, Ir: 3, Pt: 2, Au: 3, Hg: 2, Ac: 3, Th: 4, U: 4
};
const ANION = { F: -1, Cl: -1, Br: -1, I: -1, O: -2, S: -2, Se: -2, Te: -2, N: -3, P: -3, H: -1 };

/* estrutura dos metais à temperatura ambiente */
const LISTA = (s) => s.split(' ');
const ESTRUTURAS = {
  ccc: LISTA('Li Na K Rb Cs Fr Ba Ra V Cr Fe Nb Mo Ta W Eu'),
  cfc: LISTA('Ca Sr Al Ni Cu Rh Pd Ag Ir Pt Au Pb Ce Yb Th Ac'),
  hc: LISTA('Be Mg Sc Ti Co Zn Y Zr Tc Ru Cd Hf Re Os Tl Gd Tb Dy Ho Er Tm Lu'),
  dhc: LISTA('La Pr Nd Pm Am Cm'),
  cs: LISTA('Po')
};
const OUTRAS = {
  Mn: ['ccc', 'cúbica complexa (manganês α, com 58 átomos por célula unitária)'],
  Ga: ['cfc', 'ortorrômbica, com pares de átomos fortemente ligados'],
  In: ['cfc', 'tetragonal de corpo centrado, uma cfc levemente esticada'],
  Sn: ['ccc', 'tetragonal (estanho β, o “estanho branco”); abaixo de 13 °C converte-se lentamente no estanho α, cinzento e quebradiço'],
  Hg: ['cs', 'romboédrica — e só abaixo de −39 °C: à temperatura ambiente o mercúrio é líquido'],
  Sm: ['hc', 'romboédrica (empilhamento de nove camadas, “tipo samário”)'],
  Bi: ['cs', 'romboédrica, em camadas pregueadas (o bismuto é um semimetal)'],
  U: ['ccc', 'ortorrômbica (urânio α); a forma cúbica de corpo centrado só existe acima de 776 °C'],
  Np: ['ccc', 'ortorrômbica (netúnio α)'],
  Pu: ['cfc', 'monoclínica (plutônio α), uma das estruturas mais complexas entre os metais'],
  Pa: ['ccc', 'tetragonal de corpo centrado']
};
export const RETICULOS = {
  ccc: { nome: 'cúbica de corpo centrado (ccc)', nc: 8, empacotamento: 0.68 },
  cfc: { nome: 'cúbica de face centrada (cfc)', nc: 12, empacotamento: 0.74 },
  hc: { nome: 'hexagonal compacta (hc)', nc: 12, empacotamento: 0.74 },
  dhc: { nome: 'hexagonal compacta dupla (empilhamento ABAC)', nc: 12, empacotamento: 0.74 },
  cs: { nome: 'cúbica simples', nc: 6, empacotamento: 0.52 }
};
const CA = { Be: 1.568, Mg: 1.624, Sc: 1.594, Ti: 1.587, Co: 1.623, Zn: 1.856, Y: 1.571, Zr: 1.593, Tc: 1.604, Ru: 1.582, Cd: 1.886, Hf: 1.581, Re: 1.615, Os: 1.579, Tl: 1.598 };
/* pontos de fusão (°C) dos metais mais usados nas comparações */
const FUSAO = { Li: 180.5, Na: 97.8, K: 63.5, Rb: 39.3, Cs: 28.5, Mg: 650, Ca: 842, Ba: 727, Al: 660.3, Ti: 1668, Cr: 1907, Mn: 1246, Fe: 1538, Co: 1495, Ni: 1455, Cu: 1084.6, Zn: 419.5, Ag: 961.8, Cd: 321.1, Sn: 231.9, W: 3422, Pt: 1768, Au: 1064.2, Hg: -38.8, Pb: 327.5 };

export const el = (z) => byZ(z);
export const sym = (s) => bySymbol.get(String(s).toLowerCase());
export const zOf = (s) => sym(s)?.z;
export const massa = (z) => { const e = byZ(z); return e.mass != null ? Number(e.mass) : e.isotope.A; };
export const en = (z) => byZ(z).en;

const hexRgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const CAT_COR = { 'gas-nobre': 'c4a8f0', transicao: 'b9a7a0', lantanideo: '70d4ff', actinideo: '4d9fff' };
export function corHex(z) {
  const c = RAIOS[z - 1][0];
  if (c && c.length === 6) return c;
  return CAT_COR[byZ(z).category] || 'e0607e';
}
export const cor = (z) => hexRgb(corHex(z));

export function classe(z) {
  const c = byZ(z).category;
  if (c === 'gas-nobre') return 'gas-nobre';
  if (c === 'ametal' || c === 'halogenio') return 'ametal';
  if (c === 'semimetal') return 'semimetal';
  return 'metal';
}
export const ehMetal = (z) => classe(z) === 'metal';

const r = (z, i) => RAIOS[z - 1][i];
export function raioVdW(z) { return r(z, 3) ?? Math.round((r(z, 6) ?? r(z, 4) ?? 150) * 1.25); }
export function raioCovalente(z, ordem = 1) {
  const r1 = r(z, 4) ?? r(z, 2) ?? 150;
  if (ordem === 3) return r(z, 5) ?? Math.round(r1 * 0.82);
  if (ordem === 2) return DUPLA[z] ?? Math.round(((r(z, 5) ?? r1 * 0.82) + r1) / 2);
  return r1;
}
/* tamanho do átomo neutro (raio empírico; gases nobres, raio covalente) — usado no modelo de bolas */
export function raioAtomico(z) {
  if (classe(z) === 'gas-nobre') return r(z, 4) ?? 100;
  return r(z, 1) ?? r(z, 2) ?? r(z, 4) ?? 150;
}
export function raioMetalico(z) {
  const m = r(z, 6);
  if (m) return m;
  return { Sn: 158, Pb: 175, Bi: 182, Po: 168, Ra: 223, Ac: 188, Fr: 260 }[byZ(z).symbol] ?? r(z, 1) ?? 150;
}
export function raioIonico(z, carga) {
  const t = IONICO[byZ(z).symbol];
  if (t && t[carga] != null) return t[carga];
  if (!carga) return raioAtomico(z);
  // estimativa: cátions encolhem e ânions crescem em relação ao átomo neutro
  const base = raioAtomico(z);
  return Math.round(carga > 0 ? base * Math.max(0.35, 0.62 - 0.08 * (carga - 1)) : base * (1.45 + 0.1 * (-carga - 1)));
}
export const raioIonicoTabelado = (z, carga) => IONICO[byZ(z).symbol]?.[carga] != null;

export function comprimentoLigacao(za, zb, ordem = 1) {
  const a = byZ(za).symbol, b = byZ(zb).symbol;
  const k = [a, b].sort().join('-') + '-' + ordem;
  if (LIGACAO_TIPICA[k]) return { pm: LIGACAO_TIPICA[k], tipico: true };
  return { pm: raioCovalente(za, ordem) + raioCovalente(zb, ordem), tipico: false };
}

/* elétrons de valência (camada de valência dos elementos representativos) */
export function eletronsValencia(z) {
  const e = byZ(z);
  if (z === 2) return 2;
  if (e.series) return 3;
  const g = e.group;
  if (g <= 2) return g;
  if (g >= 13) return g - 10;
  return 2; // metais de transição: elétrons s (os d também podem participar)
}

export function cargasIon(z) {
  const s = byZ(z).symbol;
  if (ANION[s] != null) return [ANION[s]];
  const t = IONICO[s];
  if (!t) return [];
  return Object.keys(t).map(Number).filter((q) => q > 0).sort((a, b) => a - b);
}
export function cargaIonPadrao(z) {
  const s = byZ(z).symbol;
  if (ANION[s] != null) return ANION[s];
  return ION_PADRAO[s] ?? cargasIon(z)[0] ?? null;
}
export const cargaAnion = (z) => ANION[byZ(z).symbol] ?? null;

export function estruturaMetal(z) {
  const s = byZ(z).symbol;
  for (const tipo in ESTRUTURAS) if (ESTRUTURAS[tipo].includes(s)) return { tipo, real: RETICULOS[tipo].nome, simplificada: false, ca: CA[s] ?? 1.633 };
  const o = OUTRAS[s];
  if (o) return { tipo: o[0], real: o[1], simplificada: true, ca: 1.633 };
  return null;
}
export const pontoFusao = (z) => FUSAO[byZ(z).symbol] ?? null;

/* elétrons que cada átomo cede ao “mar de elétrons” no modelo de ligação metálica (contagem simplificada) */
export function eletronsDeslocalizados(z) {
  const e = byZ(z);
  if (e.series) return 3;
  if (e.group <= 2) return e.group;
  if (e.group >= 13) return e.group - 10;
  return 2;
}
