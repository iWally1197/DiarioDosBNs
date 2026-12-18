/* Diário dos BNs — Reações Químicas 3D: base de substâncias reconhecidas.
   Três fontes, sem dado digitado duas vezes:
   • Moléculas: a biblioteca da Construção molecular (conectividade, nome, ebulição, ângulo medido) e
     algumas estruturas novas abaixo (MOLECULAS_NOVAS), escritas na mesma notação.
   • Compostos iônicos: gerados pela combinação de cátions e ânions de ions.js, com a proporção dada
     pelas cargas (Al³⁺ + SO₄²⁻ → Al₂(SO₄)₃). Pares que não existem como sólido estável ficam de fora.
   • Elementos: metais e alguns ametais sólidos representados por um átomo (o sólido real é um retículo
     ou moléculas maiores, como S₈ e P₄ — a nota diz isso).
   A chave de cada substância é a fórmula no sistema de Hill (textoContagem): isômeros têm a mesma chave,
   por isso a base guarda um só por fórmula (C₂H₆O = etanol; o éter dimetílico fica só na Construção). */
import { MOLECULAS, lerSpec } from '../../laboratorio-quimica-construcao-molecular/quimica/biblioteca.js?v=construcao-20261218-3';
import { lerFormula, textoContagem, formatar } from './formula.js?v=reacoes-20261216-1';
import { CATIONS, ANIONS, existeSal, poliatomico } from './ions.js?v=reacoes-20261216-1';

const FORA = new Set(['becl2', 'alcl3', 'ch3och3', 'nh4', 'h3o']);
const SOLIDOS = new Set(['i2', 'xef2', 'xef4', 'pcl5', 'h3po4']);
const MOLECULAS_NOVAS = [
  { id: 'h2co3', nome: 'Ácido carbônico', f: 'H₂CO₃', spec: 'C O O O H H|0=1 0-2 0-3 2-4 3-5', estado: 'aq', nota: 'Só existe dissolvido em água e se decompõe facilmente em CO₂ e H₂O (é o que faz o refrigerante perder gás).' },
  { id: 'h3po4', nome: 'Ácido fosfórico', f: 'H₃PO₄', spec: 'P O O O O H H H|0=1 0-2 0-3 0-4 2-5 3-6 4-7' },
  { id: 'c4h10', nome: 'Butano', f: 'C₄H₁₀', spec: 'C C C C H H H H H H H H H H|0-1 1-2 2-3 0-4 0-5 0-6 1-7 1-8 2-9 2-10 3-11 3-12 3-13', pe: -0.5, nota: 'Modelo do butano de cadeia normal. A fórmula C₄H₁₀ também corresponde ao metilpropano (isômero).' },
  { id: 'pcl3', nome: 'Tricloreto de fósforo', f: 'PCl₃', spec: 'P Cl Cl Cl|0-1 0-2 0-3', pe: 76.1 }
];
const NOMES = {
  hf: 'Fluoreto de hidrogênio (ácido fluorídrico)', hcl: 'Cloreto de hidrogênio (ácido clorídrico)', hbr: 'Brometo de hidrogênio (ácido bromídrico)',
  hi: 'Iodeto de hidrogênio (ácido iodídrico)', h2s: 'Sulfeto de hidrogênio (ácido sulfídrico)', hcn: 'Cianeto de hidrogênio (ácido cianídrico)',
  h2: 'Gás hidrogênio', o2: 'Gás oxigênio', n2: 'Gás nitrogênio', f2: 'Gás flúor', cl2: 'Gás cloro'
};
/* ácidos: ânion formado, hidrogênios ionizáveis e força em água */
const ACIDOS = {
  hf: ['F', 1, 'fraco'], hcl: ['Cl', 1, 'forte'], hbr: ['Br', 1, 'forte'], hi: ['I', 1, 'forte'], h2s: ['S', 2, 'fraco'],
  hno3: ['NO3', 1, 'forte'], h2so4: ['SO4', 2, 'forte'], h2co3: ['CO3', 2, 'fraco'], h3po4: ['PO4', 3, 'moderado'],
  ch3cooh: ['CH3COO', 1, 'fraco'], hcn: [null, 1, 'fraco']
};
const CLASSES = {
  nh3: 'base', h2o: 'agua', h2o2: 'peroxido',
  co: 'oxido', no: 'oxido', co2: 'oxido', so2: 'oxido', so3: 'oxido', no2: 'oxido', n2o: 'oxido',
  ch4: 'hidrocarboneto', c2h2: 'hidrocarboneto', c2h4: 'hidrocarboneto', c2h6: 'hidrocarboneto', c3h8: 'hidrocarboneto', c4h10: 'hidrocarboneto', c6h6: 'hidrocarboneto',
  ch3oh: 'alcool', c2h5oh: 'alcool',
  h2: 'simples', o2: 'simples', n2: 'simples', f2: 'simples', cl2: 'simples', br2: 'simples', i2: 'simples', o3: 'simples'
};
const ELEMENTOS = [
  ['Li', 'Lítio', 'metal'], ['Na', 'Sódio', 'metal'], ['K', 'Potássio', 'metal'], ['Mg', 'Magnésio', 'metal'], ['Ca', 'Cálcio', 'metal'],
  ['Ba', 'Bário', 'metal'], ['Al', 'Alumínio', 'metal'], ['Zn', 'Zinco', 'metal'], ['Fe', 'Ferro', 'metal'], ['Ni', 'Níquel', 'metal'],
  ['Sn', 'Estanho', 'metal'], ['Pb', 'Chumbo', 'metal'], ['Cu', 'Cobre', 'metal'], ['Ag', 'Prata', 'metal'], ['Hg', 'Mercúrio', 'metal', 'l'],
  ['Au', 'Ouro', 'metal'], ['Pt', 'Platina', 'metal'],
  ['C', 'Carbono (grafite)', 'atomica', 's', 'No grafite, cada carbono está ligado a outros três em camadas; aqui um átomo representa a substância.'],
  ['S', 'Enxofre', 'atomica', 's', 'O enxofre sólido é formado por anéis S₈; nas equações escolares ele é escrito como S.'],
  ['P', 'Fósforo', 'atomica', 's', 'O fósforo branco é formado por moléculas P₄; nas equações escolares ele é escrito como P.'],
  ['O', 'Oxigênio atômico', 'atomica', 'g', 'Átomo de oxigênio livre: muito reativo, aparece na alta atmosfera quando a luz ultravioleta quebra O₂, O₃ ou NO₂.']
];

const maiuscula = (s) => s[0].toUpperCase() + s.slice(1);
const mdc = (a, b) => (b ? mdc(b, a % b) : a);
const parte = (x, n) => (n === 1 ? x.formula : poliatomico(x) ? `(${x.formula})${n}` : x.formula + n);

function montar() {
  const lista = [];
  const add = (s) => { const r = lerFormula(s.formula); s.contagem = r.contagem; s.chave = textoContagem(r.contagem); lista.push(s); };
  for (const m of [...MOLECULAS, ...MOLECULAS_NOVAS]) {
    if (FORA.has(m.id)) continue;
    const ac = ACIDOS[m.id];
    const s = {
      id: m.id, formula: m.f, nome: NOMES[m.id] || m.nome, tipo: 'molecular', spec: m.spec, ang: m.ang, nota: m.nota,
      classe: ac ? 'acido' : CLASSES[m.id] || 'molecular',
      estado: m.estado || (SOLIDOS.has(m.id) ? 's' : m.pe != null && m.pe < 25 ? 'g' : 'l')
    };
    if (ac) s.acido = { anion: ac[0], nH: ac[1], forca: ac[2] };
    if (m.id === 'nh3') s.base = { fraca: true };
    add(s);
  }
  for (const c of CATIONS) for (const a of ANIONS) {
    if (!existeSal(c.id, a.id)) continue;
    const g = mdc(c.carga, -a.carga), nc = -a.carga / g, na = c.carga / g;
    const ascii = parte(c, nc) + parte(a, na);
    const classe = a.id === 'OH' ? 'base' : a.id === 'O' ? 'oxido' : 'sal';
    add({ id: ascii, formula: formatar(ascii), nome: maiuscula(`${a.id === 'HCO3' ? 'hidrogenocarbonato' : a.nome} de ${c.nome}`), tipo: 'ionica', classe, estado: 's', cation: c.id, anion: a.id, nc, na,
      apelido: a.id === 'HCO3' ? `bicarbonato de ${c.nome}` : undefined, ...(classe === 'base' ? { base: { fraca: !['Li', 'Na', 'K', 'Ba', 'Ca'].includes(c.id) } } : {}) });
  }
  for (const [sym, nome, tipo, estado = 's', nota] of ELEMENTOS) add({ id: sym, formula: sym, nome, tipo, classe: 'simples', estado, nota: nota || (tipo === 'metal' ? 'No metal sólido os átomos formam um retículo com elétrons livres (ligação metálica); aqui um átomo representa a substância.' : undefined) });
  return lista;
}

export const SUBSTANCIAS = montar();
const POR_CHAVE = new Map(SUBSTANCIAS.map((s) => [s.chave, s]));
const POR_ID = new Map(SUBSTANCIAS.map((s) => [s.id, s]));
export const substancia = (chave) => POR_CHAVE.get(chave) || null;
export const porId = (id) => POR_ID.get(id) || null;
export const daContagem = (cont) => POR_CHAVE.get(textoContagem(cont)) || null;

/* reconhecer(texto): fórmula válida e, se estiver na base, a substância */
export function reconhecer(texto) {
  const r = lerFormula(texto);
  if (!r.ok) return { ok: false, erro: r.erro, posicao: r.posicao, sugestao: r.sugestao };
  const sub = substancia(textoContagem(r.contagem));
  return sub ? { ok: true, sub, contagem: r.contagem, formula: sub.formula }
    : { ok: true, sub: null, contagem: r.contagem, formula: r.bonita, aviso: `${r.bonita} é uma fórmula válida, mas não está na base de substâncias do laboratório: dá para contar os átomos e calcular a massa molar, mas o laboratório não mostra estrutura 3D nem prevê reações com ela (exceto a combustão de compostos de C, H e O).` };
}
export { lerSpec };
