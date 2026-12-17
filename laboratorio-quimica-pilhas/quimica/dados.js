/* Diário dos BNs — Laboratório de Pilhas: dados eletroquímicos.
   Fontes:
   • Potenciais-padrão de redução a 25 °C (1 mol/L, 1 bar): série de A. J. Bard, R. Parsons e J. Jordan,
     "Standard Potentials in Aqueous Solution" (IUPAC, 1985), na forma compilada no CRC Handbook of Chemistry
     and Physics ("Electrochemical Series"). Mostrados com 2 casas na interface; os cálculos usam o valor da tabela.
   • Nome, número atômico e massa atômica: vêm de laboratorio-quimica-tabela-periodica/elementos.js (fonte única).
   • Constantes: CODATA 2018 (valores exatos no SI desde 2019): R = 8,314462618 J/(mol·K), F = 96485,33212 C/mol.
   • Produtos de solubilidade a 25 °C (CRC Handbook, "Solubility Product Constants"): ver pilha.js.
   • Densidades dos metais (g/cm³, temperatura ambiente): CRC Handbook, "Physical Constants of Inorganic Compounds".
   • Concentração usada em todo o laboratório = concentração do CÁTION [Mᶻ⁺] (a que entra na equação de Nernst).
   Simplificações declaradas: atividade = concentração em mol/L (sem coeficientes de atividade); E° tabelado a
   25 °C usado em qualquer temperatura (dE°/dT desprezado); potencial de junção líquida desprezado. */
import { bySymbol } from '../../laboratorio-quimica-tabela-periodica/elementos.js?v=tabela-20261211-1';

export const R = 8.314462618;
export const F = 96485.33212;
export const C_MIN = 0.001, C_MAX = 1, T_MIN = 0, T_MAX = 80;
/* volume de solução em cada béquer de 600 mL (o desenho usa a mesma altura de líquido) */
export const VOLUME_L = 0.4;
/* parte mergulhada de cada chapa (3 cm × 5,8 cm × 0,22 cm) — só ela reage; o desenho usa as mesmas medidas */
export const CHAPA_MERGULHADA_CM3 = 3 * 5.8 * 0.22;
/* Resistência interna (etapa 2): quase toda vem da ponte salina. Tubo de ≈ 40 cm com seção de 0,61 cm²
   (raio interno 0,44 cm) cheio de eletrólito a 1 mol/L; condutividade do KCl 1 mol/L a 25 °C ≈ 0,1113 S/cm
   (solução-padrão de condutividade). r = L/(κ·A) ≈ 40/(0,1113 × 0,61) ≈ 590 Ω. Aproximação declarada: o mesmo valor
   para as 5 pontes (condutividades parecidas) e a resistência das soluções (bem menor) desprezada. */
export const R_INTERNA = 40 / (0.1113 * Math.PI * 0.44 ** 2);

const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const sub = (n) => (n === 1 ? '' : String(n).split('').map((d) => SUB[d]).join(''));
export const sup = (n) => String(n).split('').map((d) => SUP[d]).join('');
/** carga como sobrescrito: 2 → ²⁺, 1 → ⁺, −1 → ⁻ */
export const cargaTxt = (q) => (Math.abs(q) === 1 ? '' : sup(Math.abs(q))) + (q > 0 ? '⁺' : '⁻');

/* cores em sRGB (0–1); eps = absortividade visual usada no desenho (Beer-Lambert), não um dado medido.
   Cu²⁺ com muito cloreto forma clorocomplexos ([CuCl₄]²⁻, amarelo) e a solução fica verde-azulada. */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const BASE = {
  Zn: {
    densidade: 7.14,
    E0: -0.7618, carga: 2, cor3d: rgb('#a9b2bb'), brilho: 0.62,
    solucao: { anions: ['sulfato', 'nitrato', 'cloreto'], padrao: 'sulfato' },
    cor: { cation: null },
    aparencia: 'Metal cinza-azulado, pouco brilhante quando exposto ao ar (forma uma película fina de carbonato básico).',
    propriedades: [
      'Mais redutor que o cobre, o ferro, o níquel e o chumbo: cede elétrons com facilidade.',
      'É o ânodo clássico da pilha de Daniell e das pilhas secas (Leclanché e alcalina).',
      'Usado na galvanização: protege o aço oxidando-se no lugar dele (proteção catódica).'
    ]
  },
  Cu: {
    densidade: 8.96,
    E0: 0.3419, carga: 2, cor3d: rgb('#c9774a'), brilho: 0.78,
    solucao: { anions: ['sulfato', 'nitrato', 'cloreto'], padrao: 'sulfato' },
    cor: { cation: rgb('#2f7fe0'), eps: 0.55, comCloreto: rgb('#2a9d9a') },
    aparencia: 'Metal avermelhado, muito brilhante e ótimo condutor elétrico.',
    propriedades: [
      'Potencial-padrão positivo: o íon Cu²⁺ recebe elétrons com mais facilidade que o H⁺.',
      'O íon Cu²⁺ hidratado, [Cu(H₂O)₆]²⁺, absorve luz vermelha e deixa a solução azul.',
      'Na pilha de Daniell é o cátodo: o cobre metálico se deposita sobre a chapa.'
    ]
  },
  Fe: {
    densidade: 7.87,
    E0: -0.447, carga: 2, cor3d: rgb('#6f757c'), brilho: 0.55,
    solucao: { anions: ['sulfato', 'nitrato', 'cloreto'], padrao: 'sulfato' },
    cor: { cation: rgb('#a8cf9a'), eps: 0.15 },
    aparencia: 'Metal cinza-escuro; enferruja ao ar úmido.',
    propriedades: [
      'O par considerado é Fe²⁺/Fe. O ferro também forma Fe³⁺, que exige outro potencial (Fe³⁺/Fe²⁺ = +0,771 V).',
      'O íon Fe²⁺ hidratado tem cor verde-clara.',
      'A corrosão do ferro é uma pilha natural: o ferro é o ânodo e o oxigênio dissolvido é reduzido.'
    ],
    observacao: 'Em contato com o ar, o Fe²⁺ da solução vai se oxidando a Fe³⁺ (amarelado), o que muda a solução com o tempo.'
  },
  Mg: {
    densidade: 1.74,
    E0: -2.372, carga: 2, cor3d: rgb('#d7dade'), brilho: 0.7,
    solucao: { anions: ['sulfato', 'nitrato', 'cloreto'], padrao: 'sulfato' },
    cor: { cation: null },
    aparencia: 'Metal leve, prateado; queima com chama branca muito intensa.',
    propriedades: [
      'É o metal mais redutor da lista: o maior poder de ceder elétrons.',
      'Usado como "ânodo de sacrifício" para proteger cascos de navios e tubulações.'
    ],
    observacao: 'O magnésio reage lentamente com a água (Mg + 2 H₂O → Mg(OH)₂ + H₂) e se recobre de Mg(OH)₂; por isso a tensão medida numa pilha real fica bem abaixo do valor teórico.'
  },
  Al: {
    densidade: 2.70,
    E0: -1.662, carga: 3, cor3d: rgb('#c6ccd2'), brilho: 0.66,
    solucao: { anions: ['sulfato', 'nitrato', 'cloreto'], padrao: 'sulfato' },
    cor: { cation: null },
    aparencia: 'Metal leve, prateado-fosco.',
    propriedades: [
      'Muito redutor pelo E°, mas na prática é protegido por uma camada de óxido.',
      'Cede 3 elétrons por átomo (Al → Al³⁺ + 3 e⁻).'
    ],
    observacao: 'O alumínio é recoberto por uma película fina e aderente de óxido (Al₂O₃) que bloqueia a troca de elétrons (passivação): a tensão de uma pilha real com alumínio fica muito abaixo da prevista pelo E°.'
  },
  Ag: {
    densidade: 10.50,
    E0: 0.7996, carga: 1, cor3d: rgb('#e4e6e9'), brilho: 0.9,
    solucao: { anions: ['nitrato'], padrao: 'nitrato' },
    cor: { cation: null },
    aparencia: 'Metal branco-prateado, o de maior condutividade elétrica.',
    propriedades: [
      'Potencial-padrão alto: o Ag⁺ é reduzido com muita facilidade, por isso a prata quase sempre é o cátodo.',
      'Recebe 1 elétron por íon (Ag⁺ + e⁻ → Ag).',
      'Só o nitrato de prata é bem solúvel: o cloreto (AgCl) é insolúvel e o sulfato (Ag₂SO₄), pouco solúvel.'
    ]
  },
  Pb: {
    densidade: 11.34,
    E0: -0.1262, carga: 2, cor3d: rgb('#7c838d'), brilho: 0.42,
    solucao: { anions: ['nitrato'], padrao: 'nitrato' },
    cor: { cation: null },
    aparencia: 'Metal cinza-azulado, mole e denso.',
    propriedades: [
      'Potencial-padrão um pouco abaixo de zero: fica entre o níquel e o hidrogênio.',
      'É a base da bateria de chumbo-ácido dos automóveis (Planté, 1859).',
      'Só o nitrato de chumbo(II) é bem solúvel: PbSO₄ é insolúvel e PbCl₂, pouco solúvel.'
    ],
    observacao: 'Chumbo e seus sais são tóxicos: num laboratório real, use luvas e descarte em recipiente próprio.'
  },
  Ni: {
    densidade: 8.91,
    E0: -0.257, carga: 2, cor3d: rgb('#b8b2a6'), brilho: 0.68,
    solucao: { anions: ['sulfato', 'nitrato', 'cloreto'], padrao: 'sulfato' },
    cor: { cation: rgb('#3fae6a'), eps: 0.4 },
    aparencia: 'Metal prateado com reflexo levemente amarelado, resistente à corrosão.',
    propriedades: [
      'O íon Ni²⁺ hidratado, [Ni(H₂O)₆]²⁺, deixa a solução verde.',
      'Usado em niquelação e nas baterias de níquel-cádmio e níquel-hidreto metálico.'
    ]
  }
};

export const ORDEM_METAIS = ['Zn', 'Cu', 'Fe', 'Mg', 'Al', 'Ag', 'Pb', 'Ni'];
export const METAIS = Object.freeze(Object.fromEntries(ORDEM_METAIS.map((s) => {
  const el = bySymbol.get(s.toLowerCase());
  return [s, Object.freeze({ sim: s, nome: el.name, z: el.z, massa: Number(el.mass), ...BASE[s] })];
})));

export const ANIONS = Object.freeze({
  sulfato: { id: 'sulfato', formula: 'SO₄²⁻', base: 'SO₄', poliatomico: true, nome: 'sulfato', carga: -2, atomos: { S: 1, O: 4 } },
  nitrato: { id: 'nitrato', formula: 'NO₃⁻', base: 'NO₃', poliatomico: true, nome: 'nitrato', carga: -1, atomos: { N: 1, O: 3 } },
  cloreto: { id: 'cloreto', formula: 'Cl⁻', base: 'Cl', poliatomico: false, nome: 'cloreto', carga: -1, atomos: { Cl: 1 } }
});

/* sais que não servem de solução do eletrodo (o motivo vira a mensagem) */
const SAL_RUIM = {
  'Ag|sulfato': 'O sulfato de prata (Ag₂SO₄) é pouco solúvel (Ksp ≈ 1,2·10⁻⁵): não dá para preparar a solução nas concentrações do laboratório. Use nitrato de prata.',
  'Ag|cloreto': 'O cloreto de prata (AgCl) é insolúvel (Ksp ≈ 1,8·10⁻¹⁰): não existe solução de AgCl. Use nitrato de prata.',
  'Pb|sulfato': 'O sulfato de chumbo(II) (PbSO₄) é insolúvel (Ksp ≈ 2,5·10⁻⁸). Use nitrato de chumbo(II).',
  'Pb|cloreto': 'O cloreto de chumbo(II) (PbCl₂) é pouco solúvel (Ksp ≈ 1,7·10⁻⁵). Use nitrato de chumbo(II).'
};
const NOME_CATION = { Zn: 'zinco', Cu: 'cobre(II)', Fe: 'ferro(II)', Mg: 'magnésio', Al: 'alumínio', Ag: 'prata', Pb: 'chumbo(II)', Ni: 'níquel(II)' };
const mdc = (a, b) => (b ? mdc(b, a % b) : a);

/** sal(metal, ânion) → fórmula do sal, nome e íons em solução (com coeficientes da dissociação) */
export function sal(metal, anionId) {
  const M = METAIS[metal], A = ANIONS[anionId];
  if (!M || !A) throw new Error('Metal ou ânion desconhecido.');
  const ruim = SAL_RUIM[`${metal}|${anionId}`];
  if (ruim) throw new Error(ruim);
  const q = -A.carga, z = M.carga, g = mdc(z, q);
  const nM = q / g, nA = z / g;
  const anionTxt = nA > 1 && A.poliatomico ? `(${A.base})${sub(nA)}` : `${A.base}${sub(nA)}`;
  const formula = `${metal}${sub(nM)}${anionTxt}`;
  const atomos = { [metal]: nM };
  for (const [el, k] of Object.entries(A.atomos)) atomos[el] = (atomos[el] || 0) + k * nA;
  return {
    formula, nome: `${A.nome === 'cloreto' ? 'cloreto' : A.nome} de ${NOME_CATION[metal]}`,
    cation: { formula: `${metal}${cargaTxt(z)}`, carga: z, coef: nM },
    anion: { formula: A.formula, carga: A.carga, coef: nA },
    dissociacao: `${formula}(s) → ${nM > 1 ? nM + ' ' : ''}${metal}${cargaTxt(z)}(aq) + ${nA > 1 ? nA + ' ' : ''}${A.formula}(aq)`,
    atomos
  };
}
export const anionsPossiveis = (metal) => METAIS[metal].solucao.anions;

/* pontes salinas: concentração do eletrólito no modelo = 1,0 mol/L */
export const C_PONTE = 1;
export const PONTES = Object.freeze({
  KNO3: { id: 'KNO3', formula: 'KNO₃', nome: 'nitrato de potássio', ions: [{ id: 'K', formula: 'K⁺', carga: 1, n: 1 }, { id: 'NO3', formula: 'NO₃⁻', carga: -1, n: 1 }] },
  NaNO3: { id: 'NaNO3', formula: 'NaNO₃', nome: 'nitrato de sódio', ions: [{ id: 'Na', formula: 'Na⁺', carga: 1, n: 1 }, { id: 'NO3', formula: 'NO₃⁻', carga: -1, n: 1 }] },
  KCl: { id: 'KCl', formula: 'KCl', nome: 'cloreto de potássio', ions: [{ id: 'K', formula: 'K⁺', carga: 1, n: 1 }, { id: 'Cl', formula: 'Cl⁻', carga: -1, n: 1 }] },
  NH4NO3: { id: 'NH4NO3', formula: 'NH₄NO₃', nome: 'nitrato de amônio', ions: [{ id: 'NH4', formula: 'NH₄⁺', carga: 1, n: 1 }, { id: 'NO3', formula: 'NO₃⁻', carga: -1, n: 1 }] },
  Na2SO4: { id: 'Na2SO4', formula: 'Na₂SO₄', nome: 'sulfato de sódio', ions: [{ id: 'Na', formula: 'Na⁺', carga: 1, n: 2 }, { id: 'SO4', formula: 'SO₄²⁻', carga: -2, n: 1 }] }
});
export const ORDEM_PONTES = ['KNO3', 'NaNO3', 'KCl', 'NH4NO3', 'Na2SO4'];
