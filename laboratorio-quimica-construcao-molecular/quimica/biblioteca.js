/* Diário dos BNs — Construção Molecular 3D: espécies conhecidas.
   Cada molécula tem a conectividade (átomos e ligações), o nome, e — quando existe — o ângulo de ligação
   e a temperatura de ebulição medidos (1 atm). Esses valores experimentais servem para comparar com a
   previsão do modelo VSEPR e para relacionar forças intermoleculares a propriedades.
   Notação das ligações: "0-1" simples, "0=1" dupla, "0#1" tripla (índices na lista de átomos). */

const SUB = '₀₁₂₃₄₅₆₇₈₉', SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻' };
export const sub = (n) => String(n).split('').map((d) => SUB[+d]).join('');
export const supCarga = (q) => (q === 0 ? '' : (Math.abs(q) === 1 ? '' : String(Math.abs(q)).split('').map((d) => SUP[d]).join('')) + (q > 0 ? '⁺' : '⁻'));

/* chave de fórmula no sistema de Hill (C, H e depois ordem alfabética; sem C, tudo alfabético) */
export function chaveFormula(cont) {
  const els = [...cont.keys()];
  const temC = cont.has('C');
  const ord = temC ? ['C', 'H', ...els.filter((e) => e !== 'C' && e !== 'H').sort()] : els.sort();
  return ord.filter((e) => cont.has(e)).map((e) => e + (cont.get(e) > 1 ? cont.get(e) : '')).join('');
}
export function contagem(simbolos) {
  const m = new Map();
  for (const s of simbolos) m.set(s, (m.get(s) || 0) + 1);
  return m;
}
/* assinatura da conectividade: fórmula + ambiente de cada átomo (distingue isômeros como etanol e éter) */
export function assinatura(simbolos, ligs) {
  const viz = simbolos.map(() => []);
  for (const [i, j, o] of ligs) { const m = o === 1 ? '-' : o === 2 ? '=' : '#'; viz[i].push(m + simbolos[j]); viz[j].push(m + simbolos[i]); }
  const env = simbolos.map((s, i) => s + '(' + viz[i].sort().join(',') + ')').sort();
  return chaveFormula(contagem(simbolos)) + '|' + env.join(';');
}
export function lerSpec(spec) {
  const [a, b = ''] = spec.split('|');
  const atomos = a.trim().split(/\s+/);
  const ligs = b.trim() ? b.trim().split(/\s+/).map((t) => { const m = t.match(/^(\d+)([-=#])(\d+)$/); return [+m[1], +m[3], m[2] === '-' ? 1 : m[2] === '=' ? 2 : 3]; }) : [];
  return { atomos, ligs };
}

/* ---------- moléculas e íons poliatômicos (exemplos prontos e reconhecimento) ---------- */
// pe: ebulição (°C); sub: sublima a essa temperatura; ang: ângulo de ligação medido no átomo central
export const MOLECULAS = [
  { id: 'h2', nome: 'Hidrogênio', f: 'H₂', spec: 'H H|0-1', pe: -252.9, grupo: 'Diatômicas' },
  { id: 'o2', nome: 'Oxigênio', f: 'O₂', spec: 'O O|0=1', pe: -183.0, grupo: 'Diatômicas', nota: 'A estrutura de Lewis (O=O, todos os elétrons emparelhados) não explica um fato medido: o O₂ é atraído por ímãs (paramagnético), porque tem dois elétrons desemparelhados. Quem explica é a teoria dos orbitais moleculares.' },
  { id: 'n2', nome: 'Nitrogênio', f: 'N₂', spec: 'N N|0#1', pe: -195.8, grupo: 'Diatômicas', nota: 'A ligação tripla N≡N é uma das mais fortes que existem (≈ 945 kJ/mol): por isso o N₂ do ar é tão pouco reativo.' },
  { id: 'f2', nome: 'Flúor', f: 'F₂', spec: 'F F|0-1', pe: -188.1, grupo: 'Diatômicas' },
  { id: 'cl2', nome: 'Cloro', f: 'Cl₂', spec: 'Cl Cl|0-1', pe: -34.0, grupo: 'Diatômicas' },
  { id: 'br2', nome: 'Bromo', f: 'Br₂', spec: 'Br Br|0-1', pe: 58.8, grupo: 'Diatômicas' },
  { id: 'i2', nome: 'Iodo', f: 'I₂', spec: 'I I|0-1', pe: 184.3, grupo: 'Diatômicas' },
  { id: 'hf', nome: 'Fluoreto de hidrogênio', f: 'HF', spec: 'H F|0-1', pe: 19.5, grupo: 'Diatômicas' },
  { id: 'hcl', nome: 'Cloreto de hidrogênio', f: 'HCl', spec: 'H Cl|0-1', pe: -85.1, grupo: 'Diatômicas' },
  { id: 'hbr', nome: 'Brometo de hidrogênio', f: 'HBr', spec: 'H Br|0-1', pe: -66.8, grupo: 'Diatômicas' },
  { id: 'hi', nome: 'Iodeto de hidrogênio', f: 'HI', spec: 'H I|0-1', pe: -35.4, grupo: 'Diatômicas' },
  { id: 'co', nome: 'Monóxido de carbono', f: 'CO', spec: 'C O|0#1', pe: -191.5, grupo: 'Diatômicas', nota: 'Na estrutura C≡O o carbono fica com carga formal −1 e o oxigênio com +1 — por isso o momento de dipolo do CO é muito pequeno, apesar da diferença de eletronegatividade.' },
  { id: 'no', nome: 'Monóxido de nitrogênio', f: 'NO', spec: 'N O|0=1', pe: -151.8, grupo: 'Diatômicas', radical: true, nota: 'Tem número ímpar de elétrons (11 de valência): é um radical estável, sem como completar o octeto de todos os átomos.' },
  { id: 'h2o', nome: 'Água', f: 'H₂O', spec: 'O H H|0-1 0-2', pe: 100.0, ang: 104.5, grupo: 'Geometrias' },
  { id: 'h2s', nome: 'Sulfeto de hidrogênio', f: 'H₂S', spec: 'S H H|0-1 0-2', pe: -60.3, ang: 92.1, grupo: 'Comparações', nota: 'O ângulo medido (92°) fica longe da previsão do VSEPR (≈ 104°): nos hidretos dos elementos do 3º período em diante, o modelo deixa de funcionar bem.' },
  { id: 'co2', nome: 'Dióxido de carbono', f: 'CO₂', spec: 'C O O|0=1 0=2', pe: -78.5, sub: true, ang: 180, grupo: 'Geometrias' },
  { id: 'so2', nome: 'Dióxido de enxofre', f: 'SO₂', spec: 'S O O|0=1 0=2', pe: -10.0, ang: 119.5, grupo: 'Geometrias' },
  { id: 'o3', nome: 'Ozônio', f: 'O₃', spec: 'O O O|0=1 0-2', pe: -111.9, ang: 116.8, grupo: 'Comparações', nota: 'Nenhuma estrutura de Lewis sozinha descreve o O₃: as duas ligações O–O são iguais (intermediárias entre simples e dupla). Isso se chama ressonância.' },
  { id: 'hcn', nome: 'Cianeto de hidrogênio', f: 'HCN', spec: 'C H N|0-1 0#2', pe: 25.6, ang: 180, grupo: 'Geometrias' },
  { id: 'no2', nome: 'Dióxido de nitrogênio', f: 'NO₂', spec: 'N O O|0=1 0-2', pe: 21.2, ang: 134.1, grupo: 'Comparações', radical: true, nota: 'Radical com 17 elétrons de valência: o elétron desemparelhado ocupa menos espaço que um par isolado, e o ângulo (134°) fica maior que 120°.' },
  { id: 'n2o', nome: 'Óxido nitroso', f: 'N₂O', spec: 'N N O|0=1 1=2', pe: -88.5, ang: 180, grupo: 'Comparações' },
  { id: 'becl2', nome: 'Cloreto de berílio (vapor)', f: 'BeCl₂', spec: 'Be Cl Cl|0-1 0-2', ang: 180, grupo: 'Geometrias', nota: 'Molécula isolada só no vapor, acima de 750 °C. No sólido, o BeCl₂ forma cadeias em que cada Be se liga a 4 Cl.' },
  { id: 'xef2', nome: 'Difluoreto de xenônio', f: 'XeF₂', spec: 'Xe F F|0-1 0-2', pe: 114, sub: true, ang: 180, grupo: 'Geometrias' },
  { id: 'of2', nome: 'Difluoreto de oxigênio', f: 'OF₂', spec: 'O F F|0-1 0-2', pe: -144.8, ang: 103.1, grupo: 'Comparações' },
  { id: 'nh3', nome: 'Amônia', f: 'NH₃', spec: 'N H H H|0-1 0-2 0-3', pe: -33.3, ang: 107, grupo: 'Geometrias' },
  { id: 'ph3', nome: 'Fosfina', f: 'PH₃', spec: 'P H H H|0-1 0-2 0-3', pe: -87.7, ang: 93.5, grupo: 'Comparações' },
  { id: 'nf3', nome: 'Trifluoreto de nitrogênio', f: 'NF₃', spec: 'N F F F|0-1 0-2 0-3', pe: -129.1, ang: 102.2, grupo: 'Polaridade', nota: 'Tem a mesma geometria da amônia, mas é bem menos polar: os dipolos das ligações N–F apontam para os F, no sentido oposto ao do par isolado, e quase se cancelam.' },
  { id: 'bf3', nome: 'Trifluoreto de boro', f: 'BF₃', spec: 'B F F F|0-1 0-2 0-3', pe: -100.3, ang: 120, grupo: 'Geometrias', nota: 'O boro fica com só 6 elétrons na camada de valência (octeto incompleto) e, mesmo assim, a molécula é estável.' },
  { id: 'so3', nome: 'Trióxido de enxofre', f: 'SO₃', spec: 'S O O O|0=1 0=2 0=3', pe: 45, ang: 120, grupo: 'Geometrias' },
  { id: 'h2co', nome: 'Metanal (formaldeído)', f: 'H₂CO', spec: 'C O H H|0=1 0-2 0-3', pe: -19, grupo: 'Geometrias' },
  { id: 'clf3', nome: 'Trifluoreto de cloro', f: 'ClF₃', spec: 'Cl F F F|0-1 0-2 0-3', pe: 11.8, grupo: 'Geometrias' },
  { id: 'h2o2', nome: 'Peróxido de hidrogênio', f: 'H₂O₂', spec: 'O O H H|0-1 0-2 1-3', pe: 150.2, grupo: 'Comparações' },
  { id: 'c2h2', nome: 'Etino (acetileno)', f: 'C₂H₂', spec: 'C C H H|0#1 0-2 1-3', pe: -84, sub: true, grupo: 'Orgânicas' },
  { id: 'ch4', nome: 'Metano', f: 'CH₄', spec: 'C H H H H|0-1 0-2 0-3 0-4', pe: -161.5, ang: 109.5, grupo: 'Geometrias' },
  { id: 'ccl4', nome: 'Tetraclorometano', f: 'CCl₄', spec: 'C Cl Cl Cl Cl|0-1 0-2 0-3 0-4', pe: 76.7, ang: 109.5, grupo: 'Polaridade' },
  { id: 'chcl3', nome: 'Triclorometano (clorofórmio)', f: 'CHCl₃', spec: 'C H Cl Cl Cl|0-1 0-2 0-3 0-4', pe: 61.2, grupo: 'Polaridade' },
  { id: 'ch2cl2', nome: 'Diclorometano', f: 'CH₂Cl₂', spec: 'C H H Cl Cl|0-1 0-2 0-3 0-4', pe: 39.6, grupo: 'Polaridade' },
  { id: 'ch3cl', nome: 'Clorometano', f: 'CH₃Cl', spec: 'C H H H Cl|0-1 0-2 0-3 0-4', pe: -24.2, grupo: 'Polaridade' },
  { id: 'sih4', nome: 'Silano', f: 'SiH₄', spec: 'Si H H H H|0-1 0-2 0-3 0-4', pe: -111.9, ang: 109.5, grupo: 'Comparações' },
  { id: 'sf4', nome: 'Tetrafluoreto de enxofre', f: 'SF₄', spec: 'S F F F F|0-1 0-2 0-3 0-4', pe: -38, grupo: 'Geometrias' },
  { id: 'xef4', nome: 'Tetrafluoreto de xenônio', f: 'XeF₄', spec: 'Xe F F F F|0-1 0-2 0-3 0-4', pe: 115.7, sub: true, ang: 90, grupo: 'Geometrias' },
  { id: 'pcl5', nome: 'Pentacloreto de fósforo (vapor)', f: 'PCl₅', spec: 'P Cl Cl Cl Cl Cl|0-1 0-2 0-3 0-4 0-5', pe: 160, sub: true, grupo: 'Geometrias', nota: 'Molécula bipiramidal trigonal no vapor. No sólido, o PCl₅ é iônico: [PCl₄]⁺[PCl₆]⁻.' },
  { id: 'brf5', nome: 'Pentafluoreto de bromo', f: 'BrF₅', spec: 'Br F F F F F|0-1 0-2 0-3 0-4 0-5', pe: 40.3, grupo: 'Geometrias' },
  { id: 'sf6', nome: 'Hexafluoreto de enxofre', f: 'SF₆', spec: 'S F F F F F F|0-1 0-2 0-3 0-4 0-5 0-6', pe: -64, sub: true, ang: 90, grupo: 'Geometrias' },
  { id: 'alcl3', nome: 'Cloreto de alumínio (monômero, vapor)', f: 'AlCl₃', spec: 'Al Cl Cl Cl|0-1 0-2 0-3', ang: 120, grupo: 'Comparações', nota: 'Monômero só no vapor muito quente. Abaixo de ≈ 400 °C, o vapor é formado por dímeros Al₂Cl₆; o sólido tem estrutura em camadas.' },
  { id: 'c2h4', nome: 'Eteno (etileno)', f: 'C₂H₄', spec: 'C C H H H H|0=1 0-2 0-3 1-4 1-5', pe: -103.7, grupo: 'Orgânicas' },
  { id: 'c2h6', nome: 'Etano', f: 'C₂H₆', spec: 'C C H H H H H H|0-1 0-2 0-3 0-4 1-5 1-6 1-7', pe: -88.6, grupo: 'Orgânicas' },
  { id: 'c3h8', nome: 'Propano', f: 'C₃H₈', spec: 'C C C H H H H H H H H|0-1 1-2 0-3 0-4 0-5 1-6 1-7 2-8 2-9 2-10', pe: -42.1, grupo: 'Orgânicas' },
  { id: 'ch3oh', nome: 'Metanol', f: 'CH₃OH', spec: 'C O H H H H|0-1 0-2 0-3 0-4 1-5', pe: 64.7, grupo: 'Orgânicas' },
  { id: 'c2h5oh', nome: 'Etanol', f: 'C₂H₅OH', spec: 'C C O H H H H H H|0-1 1-2 0-3 0-4 0-5 1-6 1-7 2-8', pe: 78.4, grupo: 'Orgânicas' },
  { id: 'ch3och3', nome: 'Metoximetano (éter dimetílico)', f: 'CH₃OCH₃', spec: 'C O C H H H H H H|0-1 1-2 0-3 0-4 0-5 2-6 2-7 2-8', pe: -24, grupo: 'Orgânicas', nota: 'Mesma fórmula do etanol (C₂H₆O), outra estrutura: é um isômero. Sem H ligado ao O, não faz ligações de hidrogênio entre suas moléculas — e ferve mais de 100 °C abaixo do etanol.' },
  { id: 'ch3cooh', nome: 'Ácido etanoico (acético)', f: 'CH₃COOH', spec: 'C C O O H H H H|0-1 1=2 1-3 0-4 0-5 0-6 3-7', pe: 118.1, grupo: 'Orgânicas' },
  { id: 'c6h6', nome: 'Benzeno', f: 'C₆H₆', spec: 'C C C C C C H H H H H H|0=1 1-2 2=3 3-4 4=5 5-0 0-6 1-7 2-8 3-9 4-10 5-11', pe: 80.1, grupo: 'Orgânicas', nota: 'As seis ligações C–C do benzeno são iguais (139 pm): os elétrons π ficam deslocalizados no anel. As ligações simples e duplas alternadas são só uma das estruturas de ressonância.' },
  { id: 'hno3', nome: 'Ácido nítrico', f: 'HNO₃', spec: 'N O O O H|0=1 0-2 0-3 3-4', pe: 83, grupo: 'Comparações' },
  { id: 'h2so4', nome: 'Ácido sulfúrico', f: 'H₂SO₄', spec: 'S O O O O H H|0=1 0=2 0-3 0-4 3-5 4-6', pe: 337, grupo: 'Comparações' },
  { id: 'nh4', nome: 'Íon amônio', f: 'NH₄⁺', spec: 'N H H H H|0-1 0-2 0-3 0-4', ang: 109.5, grupo: 'Íons', ion: 1 },
  { id: 'h3o', nome: 'Íon hidrônio', f: 'H₃O⁺', spec: 'O H H H|0-1 0-2 0-3', grupo: 'Íons', ion: 1 }
];
export const molecula = (id) => MOLECULAS.find((m) => m.id === id);
const PORASS = new Map();
for (const m of MOLECULAS) { const s = lerSpec(m.spec); m.assinatura = assinatura(s.atomos, s.ligs); PORASS.set(m.assinatura, m); }
export const porAssinatura = (a) => PORASS.get(a) || null;

/* íons poliatômicos reconhecidos pela fórmula (chave de Hill) e carga */
export const IONS = {
  'HO|-1': ['hidróxido', 'OH⁻'], 'CN|-1': ['cianeto', 'CN⁻'], 'NO3|-1': ['nitrato', 'NO₃⁻'], 'NO2|-1': ['nitrito', 'NO₂⁻'],
  'CO3|-2': ['carbonato', 'CO₃²⁻'], 'CHO3|-1': ['bicarbonato (hidrogenocarbonato)', 'HCO₃⁻'], 'O4S|-2': ['sulfato', 'SO₄²⁻'], 'HO4S|-1': ['hidrogenossulfato', 'HSO₄⁻'],
  'O3S|-2': ['sulfito', 'SO₃²⁻'], 'O4P|-3': ['fosfato', 'PO₄³⁻'], 'HO4P|-2': ['hidrogenofosfato', 'HPO₄²⁻'], 'H2O4P|-1': ['di-hidrogenofosfato', 'H₂PO₄⁻'],
  'ClO|-1': ['hipoclorito', 'ClO⁻'], 'ClO2|-1': ['clorito', 'ClO₂⁻'], 'ClO3|-1': ['clorato', 'ClO₃⁻'], 'ClO4|-1': ['perclorato', 'ClO₄⁻'],
  'BrO3|-1': ['bromato', 'BrO₃⁻'], 'IO3|-1': ['iodato', 'IO₃⁻'], 'C2H3O2|-1': ['acetato', 'CH₃COO⁻'], 'O2|-2': ['peróxido', 'O₂²⁻'],
  'BF4|-1': ['tetrafluoroborato', 'BF₄⁻'], 'BH4|-1': ['tetra-hidroborato', 'BH₄⁻'], 'CNS|-1': ['tiocianato', 'SCN⁻'], 'HS|-1': ['hidrogenossulfeto', 'HS⁻'],
  'N3|-1': ['azida', 'N₃⁻'], 'H4N|1': ['amônio', 'NH₄⁺'], 'H3O|1': ['hidrônio', 'H₃O⁺']
};
/* radicais estáveis conhecidos (número ímpar de elétrons) */
export const RADICAIS = { NO: 'monóxido de nitrogênio', NO2: 'dióxido de nitrogênio', ClO2: 'dióxido de cloro' };

/* ânions monoatômicos */
export const ANIONS = { F: 'fluoreto', Cl: 'cloreto', Br: 'brometo', I: 'iodeto', O: 'óxido', S: 'sulfeto', Se: 'seleneto', Te: 'telureto', N: 'nitreto', P: 'fosfeto', H: 'hidreto' };

/* compostos iônicos para os exemplos (pf: fusão em °C) */
export const IONICOS = [
  { id: 'nacl', nome: 'Cloreto de sódio', f: 'NaCl', cat: 'Na', an: 'Cl', pf: 801 },
  { id: 'kcl', nome: 'Cloreto de potássio', f: 'KCl', cat: 'K', an: 'Cl', pf: 770 },
  { id: 'lif', nome: 'Fluoreto de lítio', f: 'LiF', cat: 'Li', an: 'F', pf: 845 },
  { id: 'kbr', nome: 'Brometo de potássio', f: 'KBr', cat: 'K', an: 'Br', pf: 734 },
  { id: 'cscl', nome: 'Cloreto de césio', f: 'CsCl', cat: 'Cs', an: 'Cl', pf: 645 },
  { id: 'mgo', nome: 'Óxido de magnésio', f: 'MgO', cat: 'Mg', an: 'O', pf: 2852 },
  { id: 'cao', nome: 'Óxido de cálcio', f: 'CaO', cat: 'Ca', an: 'O', pf: 2613 },
  { id: 'mgcl2', nome: 'Cloreto de magnésio', f: 'MgCl₂', cat: 'Mg', an: 'Cl', pf: 714 },
  { id: 'caf2', nome: 'Fluoreto de cálcio (fluorita)', f: 'CaF₂', cat: 'Ca', an: 'F', pf: 1418 },
  { id: 'na2o', nome: 'Óxido de sódio', f: 'Na₂O', cat: 'Na', an: 'O', pf: 1132 },
  { id: 'al2o3', nome: 'Óxido de alumínio', f: 'Al₂O₃', cat: 'Al', an: 'O', pf: 2072 },
  { id: 'zns', nome: 'Sulfeto de zinco (blenda)', f: 'ZnS', cat: 'Zn', an: 'S', pf: null },
  { id: 'tio2', nome: 'Dióxido de titânio (rutilo)', f: 'TiO₂', cat: 'Ti', an: 'O', pf: 1843 }
];
export const PF_IONICO = Object.fromEntries(IONICOS.filter((x) => x.pf).map((x) => [x.f.replace(/[₀-₉]/g, (c) => String(SUB.indexOf(c))), x.pf]));
export const METAIS_EXEMPLO = ['Na', 'Mg', 'Al', 'Fe', 'Cu', 'Zn', 'Ag', 'Au', 'Ti', 'W'];
