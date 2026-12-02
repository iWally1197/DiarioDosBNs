/* Diário dos BNs — Tabela Periódica 3D: distribuição eletrônica.
   A configuração do estado fundamental é gerada pela ordem de Madelung (o “diagrama de Linus Pauling”
   dos livros) e corrigida pelas exceções medidas espectroscopicamente (NIST). Para Z ≥ 103 a
   configuração é prevista por cálculos. Tudo aqui é puro (sem DOM) e testado em eletrosfera.test.mjs. */

export const L_LETTER = ['s', 'p', 'd', 'f'];
export const SHELL_LETTERS = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];
const CAP = [2, 6, 10, 14];
const NOBLE = [[2, 'He'], [10, 'Ne'], [18, 'Ar'], [36, 'Kr'], [54, 'Xe'], [86, 'Rn'], [118, 'Og']];

/* ordem de preenchimento (n + l crescente; empate: n menor primeiro) */
export const MADELUNG = (() => {
  const list = [];
  for (let n = 1; n <= 7; n++) for (let l = 0; l < Math.min(n, 4); l++) list.push({ n, l });
  return list.sort((a, b) => (a.n + a.l) - (b.n + b.l) || a.n - b.n).filter((s) => s.n + s.l <= 8);
})();
const energyIndex = (s) => MADELUNG.findIndex((m) => m.n === s.n && m.l === s.l);

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const sup = (k) => String(k).split('').map((d) => SUP[+d]).join('');
export const subLabel = (s) => `${s.n}${L_LETTER[s.l]}`;
export const capacity = (n) => 2 * n * n;
export const orbitalsIn = (l) => 2 * l + 1;

/* exceções do estado fundamental (em relação à regra de Madelung) */
const R = {
  half: 'um elétron do subnível s passa para o d, que fica semipreenchido (d⁵) — um arranjo de menor energia',
  full: 'um elétron do subnível s passa para o d, que fica completo (d¹⁰) — um arranjo de menor energia',
  close: 'as energias dos subníveis d e s são muito próximas, e no estado de menor energia medido um elétron s ocupa o subnível d',
  fd: 'as energias dos subníveis f e d são muito próximas, e no estado de menor energia medido um elétron ocupa o subnível d'
};
export const EXCEPTIONS = {
  24: ['[Ar] 3d5 4s1', R.half], 29: ['[Ar] 3d10 4s1', R.full],
  41: ['[Kr] 4d4 5s1', R.close], 42: ['[Kr] 4d5 5s1', R.half], 44: ['[Kr] 4d7 5s1', R.close], 45: ['[Kr] 4d8 5s1', R.close],
  46: ['[Kr] 4d10', 'os dois elétrons 5s passam para o 4d, que fica completo (4d¹⁰): o paládio não tem elétrons na quinta camada'],
  47: ['[Kr] 4d10 5s1', R.full],
  57: ['[Xe] 5d1 6s2', 'o elétron entra no subnível 5d, e não no 4f'], 58: ['[Xe] 4f1 5d1 6s2', R.fd],
  64: ['[Xe] 4f7 5d1 6s2', `${R.fd}, mantendo o 4f semipreenchido (f⁷)`],
  78: ['[Xe] 4f14 5d9 6s1', R.close], 79: ['[Xe] 4f14 5d10 6s1', R.full],
  89: ['[Rn] 6d1 7s2', 'o elétron entra no subnível 6d, e não no 5f'],
  90: ['[Rn] 6d2 7s2', 'o tório não tem elétrons 5f no estado fundamental: os dois elétrons entram no 6d'],
  91: ['[Rn] 5f2 6d1 7s2', R.fd], 92: ['[Rn] 5f3 6d1 7s2', R.fd], 93: ['[Rn] 5f4 6d1 7s2', R.fd],
  96: ['[Rn] 5f7 6d1 7s2', `${R.fd}, mantendo o 5f semipreenchido (f⁷)`],
  103: ['[Rn] 5f14 7s2 7p1', 'efeitos relativísticos tornam o 7p mais estável que o 6d, e o último elétron ocupa o 7p']
};

/* configurações só previstas que diferem da analogia com o elemento de cima no grupo */
const PREDICTION_NOTES = {
  110: 'Cálculos relativísticos preveem 6d⁸ 7s², e não 6d⁹ 7s¹ como na platina, logo acima no grupo.',
  111: 'Cálculos relativísticos preveem 6d⁹ 7s², e não 6d¹⁰ 7s¹ como no ouro, logo acima no grupo.'
};

/* configuração pela regra de Madelung, em ordem de preenchimento */
export function madelungConfig(z) {
  const out = [];
  let left = z;
  for (const s of MADELUNG) {
    if (left <= 0) break;
    const e = Math.min(CAP[s.l], left);
    out.push({ n: s.n, l: s.l, e });
    left -= e;
  }
  return out;
}

function parseConfig(str) {
  const out = [];
  for (const tok of str.trim().split(/\s+/)) {
    const core = tok.match(/^\[(\w+)\]$/);
    if (core) {
      const z = NOBLE.find(([, sym]) => sym === core[1])[0];
      out.push(...madelungConfig(z));
      continue;
    }
    const m = tok.match(/^(\d)([spdf])(\d+)$/);
    out.push({ n: +m[1], l: L_LETTER.indexOf(m[2]), e: +m[3] });
  }
  return out;
}

export const sortByEnergy = (subs) => [...subs].sort((a, b) => energyIndex(a) - energyIndex(b));
export const sortByShell = (subs) => [...subs].sort((a, b) => a.n - b.n || a.l - b.l);

/* estado fundamental: { subshells (ordem de energia), exception, predicted } */
export function groundConfig(z) {
  const ex = EXCEPTIONS[z];
  const subshells = sortByEnergy(ex ? parseConfig(ex[0]) : madelungConfig(z)).filter((s) => s.e > 0);
  return {
    subshells,
    exception: ex ? { reason: ex[1], madelung: madelungConfig(z) } : null,
    predicted: z >= 103,
    predictionNote: PREDICTION_NOTES[z] || null
  };
}

export function nobleCore(z) {
  let core = null;
  for (const [nz, sym] of NOBLE) if (nz < z) core = { z: nz, symbol: sym };
  return core;
}

/* texto da distribuição: order 'energy' (diagrama de Pauling) ou 'shell' (por camadas);
   abbreviated usa o cerne de gás nobre: [Ar] 3d⁶ 4s² */
export function formatConfig(subs, { order = 'energy', abbreviated = false, z = null } = {}) {
  let list = order === 'shell' ? sortByShell(subs) : sortByEnergy(subs);
  let prefix = '';
  if (abbreviated && z != null) {
    const core = nobleCore(z);
    if (core) {
      const coreSubs = madelungConfig(core.z);
      const inCore = (s) => coreSubs.some((c) => c.n === s.n && c.l === s.l && c.e === s.e);
      list = sortByShell(list.filter((s) => !inCore(s)));
      prefix = `[${core.symbol}]`;
    }
  }
  const body = list.map((s) => `${subLabel(s)}${sup(s.e)}`).join(' ');
  return [prefix, body].filter(Boolean).join(' ');
}

export function shellCounts(subs) {
  const counts = [];
  for (const s of subs) counts[s.n - 1] = (counts[s.n - 1] || 0) + s.e;
  for (let i = 0; i < counts.length; i++) counts[i] = counts[i] || 0;
  return counts;
}

/* camada n: capacidade, elétrons e subníveis ocupados */
export function shellInfo(subs, n) {
  const own = sortByShell(subs.filter((s) => s.n === n));
  return {
    n, letter: SHELL_LETTERS[n - 1], capacity: capacity(n),
    electrons: own.reduce((a, s) => a + s.e, 0),
    subshells: own,
    possibleSubshells: Math.min(n, 4) // s, p, d, f existentes na camada (até f nos elementos conhecidos)
  };
}

/* elétrons de valência — contagem usual em cada bloco da tabela */
export function valenceInfo(el, subs) {
  const nmax = Math.max(...subs.map((s) => s.n));
  const outer = subs.filter((s) => s.n === nmax);
  const outerCount = outer.reduce((a, s) => a + s.e, 0);
  let set, kind, note = '';
  if (el.series) {
    const p = el.period;
    set = subs.filter((s) => (s.n === p && s.l <= 1) || (s.n === p - 1 && s.l === 2) || (s.n === p - 2 && s.l === 3 && s.e < 14));
    kind = 'f';
    note = 'Nos lantanídeos e actinídeos não há uma contagem única de elétrons de valência. Aqui contamos os elétrons fora do cerne de gás nobre que podem participar de ligações: ns, (n−1)d e o (n−2)f incompleto.';
  } else if (el.group >= 3 && el.group <= 12) {
    const p = el.period;
    set = subs.filter((s) => (s.n === p && s.l === 0) || (s.n === p - 1 && s.l === 2));
    kind = 'd';
    note = el.group === 12
      ? 'No grupo 12 o subnível d está completo e quase nunca participa das ligações: na prática, só os 2 elétrons s são usados.'
      : 'Nos metais de transição, os elétrons (n−1)d também participam das ligações; por isso a contagem soma ns + (n−1)d. A camada mais externa só tem os elétrons s.';
  } else {
    set = subs.filter((s) => s.n === nmax && s.l <= 1);
    kind = 'sp';
  }
  const count = set.reduce((a, s) => a + s.e, 0);
  const keys = new Set(set.map(subLabel));
  return { count, subshells: sortByShell(set), keys, kind, note, outer: { n: nmax, letter: SHELL_LETTERS[nmax - 1], count: outerCount } };
}

/* diagrama de orbitais (regra de Hund): cada caixa = [spin ↑, spin ↓] */
export function hundBoxes(l, e) {
  const k = orbitalsIn(l);
  return Array.from({ length: k }, (_, i) => [e > i, e > k + i]);
}
export const unpairedIn = (l, e) => hundBoxes(l, e).filter(([u, d]) => u && !d).length;

/* carga nuclear efetiva pelas regras de Slater (usada na nuvem eletrônica hidrogenoide) */
const SLATER = [['1s'], ['2s', '2p'], ['3s', '3p'], ['3d'], ['4s', '4p'], ['4d'], ['4f'], ['5s', '5p'], ['5d'], ['5f'], ['6s', '6p'], ['6d'], ['7s', '7p']];
const slaterGroup = (n, l) => SLATER.findIndex((g) => g.includes(`${n}${L_LETTER[l]}`));
export function slaterZeff(z, subs, n, l) {
  const g = slaterGroup(n, l);
  let S = 0;
  for (const s of subs) {
    const gi = slaterGroup(s.n, s.l);
    const count = s.e - (s.n === n && s.l === l ? 1 : 0);
    if (count <= 0) continue;
    if (gi === g) S += count * (n === 1 ? 0.30 : 0.35);
    else if (gi < g) {
      if (l <= 1) S += count * (s.n === n - 1 ? 0.85 : 1);
      else S += count;
    }
  }
  return Math.max(1, z - S);
}

/* tudo o que a interface precisa, calculado uma vez por elemento */
const cache = new Map();
export function analyze(el) {
  if (cache.has(el.z)) return cache.get(el.z);
  const g = groundConfig(el.z);
  const subs = g.subshells;
  const result = {
    ...g,
    shells: shellCounts(subs),
    energyText: formatConfig(subs, { order: 'energy' }),
    shellText: formatConfig(subs, { order: 'shell' }),
    shortText: formatConfig(subs, { abbreviated: true, z: el.z }),
    madelungText: g.exception ? formatConfig(g.exception.madelung, { abbreviated: true, z: el.z }) : null,
    valence: valenceInfo(el, subs),
    electrons: el.z,
    protons: el.z,
    neutrons: el.isotope.A - el.z
  };
  cache.set(el.z, result);
  return result;
}
