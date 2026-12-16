/* Diário dos BNs — Reações Químicas 3D: íons usados nos compostos iônicos, ácidos, bases e sais.
   • Cargas: as usuais em solução aquosa e nos sólidos estudados no Ensino Médio.
   • Íons poliatômicos: conectividade de uma estrutura de Lewis + carga em átomos de oxigênio (ou no N do
     amônio). A geometria sai do VSEPR da Construção molecular. Nos íons com ressonância (carbonato,
     nitrato, sulfato, fosfato, acetato) as ligações reais são equivalentes; o ângulo medido fica em "ang".
   • Solubilidade em água a 25 °C: regras de solubilidade usuais (ver solubilidade()). "pouco" = pouco
     solúvel (forma precipitado quando as soluções são concentradas, como CaSO₄, PbCl₂ e Ag₂SO₄). */

export const CATIONS = [
  { id: 'Li', formula: 'Li', nome: 'lítio', carga: 1, z: 3 },
  { id: 'Na', formula: 'Na', nome: 'sódio', carga: 1, z: 11 },
  { id: 'K', formula: 'K', nome: 'potássio', carga: 1, z: 19 },
  { id: 'NH4', formula: 'NH4', nome: 'amônio', carga: 1, spec: 'N H H H H|0-1 0-2 0-3 0-4', cargas: { 0: 1 }, ang: 109.5 },
  { id: 'Ag', formula: 'Ag', nome: 'prata', carga: 1, z: 47 },
  { id: 'Mg', formula: 'Mg', nome: 'magnésio', carga: 2, z: 12 },
  { id: 'Ca', formula: 'Ca', nome: 'cálcio', carga: 2, z: 20 },
  { id: 'Ba', formula: 'Ba', nome: 'bário', carga: 2, z: 56 },
  { id: 'Zn', formula: 'Zn', nome: 'zinco', carga: 2, z: 30 },
  { id: 'Cu', formula: 'Cu', nome: 'cobre(II)', carga: 2, z: 29 },
  { id: 'Fe2', formula: 'Fe', nome: 'ferro(II)', carga: 2, z: 26 },
  { id: 'Fe3', formula: 'Fe', nome: 'ferro(III)', carga: 3, z: 26 },
  { id: 'Pb', formula: 'Pb', nome: 'chumbo(II)', carga: 2, z: 82 },
  { id: 'Hg', formula: 'Hg', nome: 'mercúrio(II)', carga: 2, z: 80 },
  { id: 'Al', formula: 'Al', nome: 'alumínio', carga: 3, z: 13 }
];

export const ANIONS = [
  { id: 'F', formula: 'F', nome: 'fluoreto', carga: -1, z: 9 },
  { id: 'Cl', formula: 'Cl', nome: 'cloreto', carga: -1, z: 17 },
  { id: 'Br', formula: 'Br', nome: 'brometo', carga: -1, z: 35 },
  { id: 'I', formula: 'I', nome: 'iodeto', carga: -1, z: 53 },
  { id: 'O', formula: 'O', nome: 'óxido', carga: -2, z: 8 },
  { id: 'S', formula: 'S', nome: 'sulfeto', carga: -2, z: 16 },
  { id: 'OH', formula: 'OH', nome: 'hidróxido', carga: -1, spec: 'O H|0-1', cargas: { 0: -1 } },
  { id: 'NO3', formula: 'NO3', nome: 'nitrato', carga: -1, spec: 'N O O O|0=1 0-2 0-3', cargas: { 2: -1 }, ang: 120, ressonancia: true },
  { id: 'SO4', formula: 'SO4', nome: 'sulfato', carga: -2, spec: 'S O O O O|0=1 0=2 0-3 0-4', cargas: { 3: -1, 4: -1 }, ang: 109.5, ressonancia: true },
  { id: 'CO3', formula: 'CO3', nome: 'carbonato', carga: -2, spec: 'C O O O|0=1 0-2 0-3', cargas: { 2: -1, 3: -1 }, ang: 120, ressonancia: true },
  { id: 'HCO3', formula: 'HCO3', nome: 'bicarbonato (hidrogenocarbonato)', carga: -1, spec: 'C O O O H|0=1 0-2 0-3 3-4', cargas: { 2: -1 } },
  { id: 'PO4', formula: 'PO4', nome: 'fosfato', carga: -3, spec: 'P O O O O|0=1 0-2 0-3 0-4', cargas: { 2: -1, 3: -1, 4: -1 }, ang: 109.5, ressonancia: true },
  { id: 'CH3COO', formula: 'CH3COO', nome: 'acetato', carga: -1, spec: 'C C O O H H H|0-1 1=2 1-3 0-4 0-5 0-6', cargas: { 3: -1 }, ressonancia: true },
  { id: 'ClO3', formula: 'ClO3', nome: 'clorato', carga: -1, spec: 'Cl O O O|0=1 0=2 0-3', cargas: { 3: -1 } }
];

const POR_ID = new Map([...CATIONS, ...ANIONS].map((x) => [x.id, x]));
export const ion = (id) => POR_ID.get(id) || null;
export const poliatomico = (x) => Boolean(x.spec);

const G1 = new Set(['Li', 'Na', 'K', 'NH4']);
/* regras de solubilidade em água (25 °C) */
export function solubilidade(cat, an) {
  if (G1.has(cat)) return 'soluvel';
  switch (an) {
    case 'NO3': case 'CH3COO': case 'ClO3': return cat === 'Ag' && an === 'CH3COO' ? 'pouco' : 'soluvel';
    case 'Cl': case 'Br': case 'I':
      if (cat === 'Ag') return 'insoluvel';
      if (cat === 'Pb') return an === 'Cl' ? 'pouco' : 'insoluvel';
      if (cat === 'Hg' && an !== 'Cl') return 'insoluvel';
      return 'soluvel';
    case 'F': return ['Ca', 'Mg', 'Ba', 'Pb'].includes(cat) ? 'insoluvel' : 'soluvel';
    case 'SO4':
      if (cat === 'Ba' || cat === 'Pb') return 'insoluvel';
      if (cat === 'Ca' || cat === 'Ag') return 'pouco';
      return 'soluvel';
    case 'OH':
      if (cat === 'Ba') return 'soluvel';
      if (cat === 'Ca') return 'pouco';
      return 'insoluvel';
    case 'HCO3': return 'soluvel';
    case 'O': return 'insoluvel'; // óxidos metálicos: os dos grupos 1 e 2 reagem com a água (formam hidróxidos)
    default: return 'insoluvel'; // CO₃²⁻, PO₄³⁻, S²⁻ fora do grupo 1 e do amônio
  }
}

/* pares que não existem como sólidos estáveis (ou só em solução) — a base não os cria */
const NAO_EXISTE = new Set([
  'Ag|OH', 'NH4|O', 'NH4|OH', 'NH4|S', 'Cu|I', 'Fe3|I', 'Fe3|CO3', 'Fe3|HCO3', 'Fe3|S', 'Al|CO3', 'Al|HCO3', 'Al|S',
  'Cu|HCO3', 'Fe2|HCO3', 'Zn|HCO3', 'Mg|HCO3', 'Ca|HCO3', 'Ba|HCO3', 'Pb|HCO3', 'Ag|HCO3', 'Li|HCO3', 'Hg|HCO3',
  'Ag|ClO3', 'Hg|ClO3', 'Fe3|ClO3', 'Al|ClO3', 'Fe2|ClO3', 'Cu|ClO3', 'Pb|ClO3', 'Zn|ClO3', 'Mg|ClO3', 'Li|ClO3', 'Ca|ClO3',
  'Hg|F', 'Hg|Br', 'Hg|I', 'Hg|OH', 'Hg|SO4', 'Hg|CO3', 'Hg|PO4', 'Hg|CH3COO', 'Fe3|CH3COO', 'Al|CH3COO'
]);
export const existeSal = (cat, an) => !NAO_EXISTE.has(`${cat}|${an}`);
