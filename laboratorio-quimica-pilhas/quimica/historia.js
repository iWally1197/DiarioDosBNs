/* Diário dos BNs — Laboratório de Pilhas: evolução das pilhas — da primeira célula às baterias modernas.
   Dados conferidos em 17/12/2026 nas fontes citadas em cada ficha (Royal Society/APS, Science Museum, Nobel,
   Lemelson-MIT, IEEE, UNSW, entre outras). Ordem cronológica — o pedido listava chumbo-ácido (1859) depois de
   Leclanché (1866) e a alcalina antes do níquel-cádmio; aqui vale a data.
   Equações em notação estruturada: [coeficiente, fórmula ASCII], carga depois de "^" (Zn^2+, OH^-, e^-).
   Tensões: valores nominais/típicos da literatura, nunca leituras do laboratório. */

const SUB = '₀₁₂₃₄₅₆₇₈₉', SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻' };
/** "H2SO4" → "H₂SO₄"; "Zn^2+" → "Zn²⁺" */
export function formulaTexto(f) {
  const [base, carga] = f.split('^');
  return base.replace(/\d/g, (d) => SUB[+d]) + (carga ? carga.split('').map((c) => SUP[c]).join('') : '');
}
export const textoEquacao = (eq) => {
  const lado = (l) => l.map(([k, f]) => `${k === 1 ? '' : k + ' '}${formulaTexto(f)}`).join(' + ');
  return `${lado(eq.esq)} → ${lado(eq.dir)}`;
};
/** átomos e carga de uma fórmula ASCII (parênteses com índice; "e^-" é o elétron) */
export function contarFormula(f) {
  const [base, cs] = f.split('^');
  let carga = 0;
  if (cs) { const m = /^(\d*)([+-])$/.exec(cs); carga = (m[1] ? +m[1] : 1) * (m[2] === '+' ? 1 : -1); }
  const atomos = {};
  if (base === 'e') return { atomos, carga };
  const pilha = [{}];
  const re = /([A-Z][a-z]?)(\d*)|(\()|\)(\d*)/g;
  let m;
  while ((m = re.exec(base))) {
    if (m[1]) { const t = pilha[pilha.length - 1]; t[m[1]] = (t[m[1]] || 0) + (m[2] ? +m[2] : 1); }
    else if (m[3]) pilha.push({});
    else { const g = pilha.pop(), k = m[4] ? +m[4] : 1, t = pilha[pilha.length - 1]; for (const [el, n] of Object.entries(g)) t[el] = (t[el] || 0) + n * k; }
  }
  Object.assign(atomos, pilha[0]);
  return { atomos, carga };
}
export function conferirEquacao(eq) {
  const somar = (lado) => {
    const at = {}; let q = 0;
    for (const [k, f] of lado) { const c = contarFormula(f); for (const [el, n] of Object.entries(c.atomos)) at[el] = (at[el] || 0) + n * k; q += c.carga * k; }
    return { at: Object.fromEntries(Object.entries(at).sort()), q };
  };
  const a = somar(eq.esq), b = somar(eq.dir);
  return { ok: JSON.stringify(a.at) === JSON.stringify(b.at) && a.q === b.q, esq: a, dir: b };
}
const R = (rotulo, esq, dir) => ({ rotulo, eq: { esq, dir } });

export const HISTORIA = [
  {
    id: 'volta', nome: 'Pilha de Volta', ano: '1800', anoOrdem: 1800, pessoas: 'Alessandro Volta (Itália)',
    contexto: 'Volta discordava de Luigi Galvani, para quem a eletricidade que fazia a perna da rã se contrair vinha do animal. Para mostrar que bastavam dois metais diferentes e um meio úmido, empilhou discos de zinco e de cobre (ou prata) separados por papelão ou tecido embebido em salmoura. Descreveu a pilha numa carta de 20 de março de 1800 a Joseph Banks, presidente da Royal Society de Londres.',
    funcionamento: 'Cada par zinco | papelão úmido | cobre é uma célula. O zinco se oxida e cede elétrons; no cobre, que quase não reage, os elétrons reduzem a água (ou o oxigênio dissolvido) e formam bolhas de hidrogênio. Empilhar pares em série soma as tensões. As bolhas cobrem o metal e aumentam a resistência (polarização): a corrente cai em pouco tempo.',
    reacoes: [
      R('Ânodo (zinco)', [[1, 'Zn']], [[1, 'Zn^2+'], [2, 'e^-']]),
      R('Cátodo (cobre): redução da água', [[2, 'H2O'], [2, 'e^-']], [[1, 'H2'], [2, 'OH^-']]),
      R('Global', [[1, 'Zn'], [2, 'H2O']], [[1, 'Zn^2+'], [1, 'H2'], [2, 'OH^-']])
    ],
    tensao: 'Depende do número de pares: cada par zinco–cobre contribui com menos de 1 V, e a pilha soma os pares.',
    materiais: ['Discos de zinco', 'Discos de cobre (ou prata)', 'Papelão ou tecido embebido em salmoura (água com sal) ou ácido diluído'],
    aplicacoes: ['Primeira fonte de corrente contínua: semanas depois, Nicholson e Carlisle a usaram para decompor a água (eletrólise)', 'Experimentos de Humphry Davy, que isolou sódio e potássio'],
    importancia: 'Foi a primeira fonte de corrente elétrica contínua. Abriu caminho para a eletroquímica e o eletromagnetismo, e a unidade de tensão, o volt, leva o nome de Volta.',
    pecas: [['zinco', 'Disco de zinco', 'Ânodo: o zinco se oxida e cede elétrons.'], ['cobre', 'Disco de cobre', 'Onde os elétrons reduzem a água; quase não reage.'], ['papelao', 'Papelão com salmoura', 'Eletrólito: conduz íons entre os metais.'], ['fio', 'Fio externo', 'Leva os elétrons do topo à base da pilha.']],
    fontes: [{ titulo: 'APS News — March 20, 1800: Volta describes the Electric Battery', url: 'https://www.aps.org/apsnews/2006/03/this-month-in-physics-history' }, { titulo: 'IEEE Spectrum — The voltaic pile', url: 'https://spectrum.ieee.org/voltaic-pile-first-battery' }]
  },
  {
    id: 'daniell', nome: 'Pilha de Daniell', ano: '1836', anoOrdem: 1836, pessoas: 'John Frederic Daniell (Inglaterra)',
    contexto: 'As pilhas da época perdiam força por causa das bolhas de hidrogênio. Daniell resolveu o problema com dois eletrólitos: o zinco ficava num meio separado, e o cobre numa solução de sulfato de cobre, onde se deposita cobre em vez de se formar hidrogênio. A primeira separação foi feita com uma membrana animal; depois veio o vaso poroso de cerâmica.',
    funcionamento: 'É a pilha da bancada deste laboratório: o zinco se oxida, os íons Cu²⁺ se reduzem e se depositam como cobre, e a separação porosa (ou a ponte salina) deixa os íons passarem sem misturar as soluções. Como não forma gás, a tensão fica estável por muito tempo.',
    reacoes: [
      R('Ânodo (zinco)', [[1, 'Zn']], [[1, 'Zn^2+'], [2, 'e^-']]),
      R('Cátodo (cobre)', [[1, 'Cu^2+'], [2, 'e^-']], [[1, 'Cu']]),
      R('Global', [[1, 'Zn'], [1, 'Cu^2+']], [[1, 'Zn^2+'], [1, 'Cu']])
    ],
    tensao: 'Cerca de 1,1 V (1,10 V em condições-padrão).',
    materiais: ['Vaso de cobre com solução de sulfato de cobre (CuSO₄)', 'Vaso poroso de cerâmica', 'Bastão de zinco em solução de sulfato de zinco (ou ácido sulfúrico diluído)'],
    aplicacoes: ['Telégrafo elétrico, por décadas', 'Galvanoplastia e laboratórios'],
    importancia: 'Primeira pilha prática de tensão estável. Serviu de base para as unidades elétricas propostas em 1881, pensadas para que a força eletromotriz da Daniell fosse de cerca de 1 volt.',
    pecas: [['vaso', 'Vaso de cobre', 'Cátodo: o cobre se deposita na parede interna.'], ['solcu', 'Solução de CuSO₄', 'Fornece os íons Cu²⁺ que se reduzem.'], ['poroso', 'Vaso poroso', 'Separa as soluções e deixa os íons passarem.'], ['zinco', 'Bastão de zinco', 'Ânodo: se oxida.'], ['solzn', 'Solução do ânodo', 'Recebe os íons Zn²⁺.']],
    fontes: [{ titulo: 'Science Museum Group — Daniell cell used by Edward Davy, 1836-1839', url: 'https://collection.sciencemuseumgroup.org.uk/objects/co33732/daniell-cell-used-by-edward-davy-with-spare-pot-1836-1839-battery' }, { titulo: 'Linda Hall Library — John Frederic Daniell', url: 'https://www.lindahall.org/about/news/scientist-of-the-day/john-frederic-daniell/' }, { titulo: 'The Daniell Cell, Ohm’s Law and the Emergence of the SI (arXiv)', url: 'https://arxiv.org/pdf/1512.07306' }]
  },
  {
    id: 'grove', nome: 'Pilha de Grove', ano: '1839', anoOrdem: 1839, pessoas: 'William Robert Grove (País de Gales)',
    contexto: 'Grove buscava mais tensão e mais corrente. Colocou zinco em ácido sulfúrico diluído e platina em ácido nítrico concentrado, separados por um vaso poroso (no protótipo, o fornilho de um cachimbo de barro). Grove também é lembrado pela célula a combustível, a "pilha a gás".',
    funcionamento: 'O ácido nítrico é um oxidante forte: no cátodo de platina, ele recebe os elétrons e vira dióxido de nitrogênio, em vez de formar hidrogênio. Isso evita a polarização e dá quase o dobro da tensão da Daniell, mas libera NO₂, um gás tóxico e corrosivo, e a tensão cai à medida que o ácido se gasta.',
    reacoes: [
      R('Ânodo (zinco)', [[1, 'Zn']], [[1, 'Zn^2+'], [2, 'e^-']]),
      R('Cátodo (platina): redução do nitrato', [[1, 'NO3^-'], [2, 'H^+'], [1, 'e^-']], [[1, 'NO2'], [1, 'H2O']]),
      R('Global', [[1, 'Zn'], [1, 'H2SO4'], [2, 'HNO3']], [[1, 'ZnSO4'], [2, 'H2O'], [2, 'NO2']])
    ],
    tensao: 'Cerca de 1,9 V.',
    materiais: ['Zinco amalgamado', 'Ácido sulfúrico diluído', 'Vaso poroso de cerâmica', 'Platina', 'Ácido nítrico concentrado'],
    aplicacoes: ['Fonte preferida do telégrafo nos Estados Unidos entre 1840 e 1860'],
    importancia: 'Mostrou como um bom oxidante no cátodo aumenta a tensão. Foi abandonada pelo custo da platina, pelos gases tóxicos e pela tensão instável; voltou-se à Daniell.',
    pecas: [['vaso', 'Vaso de vidro', 'Contém o ácido sulfúrico diluído.'], ['zinco', 'Cilindro de zinco', 'Ânodo: se oxida.'], ['poroso', 'Vaso poroso', 'Separa os dois ácidos.'], ['platina', 'Lâmina de platina', 'Cátodo inerte: onde o nitrato é reduzido.'], ['nitrico', 'Ácido nítrico', 'Oxidante do cátodo.']],
    fontes: [{ titulo: 'W. B. Jensen — The Grove-Bunsen Cell (Oesper Collections)', url: 'https://homepages.uc.edu/~jensenwb/museum-notes/23.%20The%20Grove-Bunsen%20Cell.pdf' }, { titulo: 'Grove, W. R. (1839) — On voltaic series and the combination of gases by platinum', url: 'https://zenodo.org/record/1431021/files/article.pdf' }]
  },
  {
    id: 'plante', nome: 'Bateria de chumbo-ácido', ano: '1859', anoOrdem: 1859, pessoas: 'Gaston Planté (França)',
    contexto: 'Estudando a polarização de eletrodos, Planté enrolou duas folhas de chumbo separadas por tecido e as mergulhou em ácido sulfúrico. Depois de passar corrente, o conjunto devolvia energia: era a primeira bateria recarregável. Em 1860 ele apresentou à Academia de Ciências da França uma bateria de nove células. O uso em larga escala esperou a chegada dos dínamos para recarregar.',
    funcionamento: 'Na descarga, o chumbo da placa negativa e o dióxido de chumbo da placa positiva viram sulfato de chumbo, e o ácido fica mais diluído. Na recarga, uma corrente no sentido contrário desfaz a reação. Por isso a densidade do ácido indica o estado de carga.',
    reacoes: [
      R('Placa negativa (descarga)', [[1, 'Pb'], [1, 'HSO4^-']], [[1, 'PbSO4'], [1, 'H^+'], [2, 'e^-']]),
      R('Placa positiva (descarga)', [[1, 'PbO2'], [1, 'HSO4^-'], [3, 'H^+'], [2, 'e^-']], [[1, 'PbSO4'], [2, 'H2O']]),
      R('Global (descarga; a recarga é o inverso)', [[1, 'Pb'], [1, 'PbO2'], [2, 'H2SO4']], [[2, 'PbSO4'], [2, 'H2O']])
    ],
    tensao: 'Cerca de 2 V por célula; a bateria de carro tem 6 células (12 V).',
    materiais: ['Placas de chumbo', 'Dióxido de chumbo (PbO₂)', 'Ácido sulfúrico diluído', 'Separadores (tecido, depois borracha e plástico)'],
    aplicacoes: ['Partida de automóveis', 'Nobreaks e iluminação de emergência', 'Primeiro uso: luz de vagões de trem parados'],
    importancia: 'Primeira bateria recarregável e a de maior sucesso comercial da história. Ainda é usada em praticamente todos os carros.',
    pecas: [['caixa', 'Caixa', 'Recipiente resistente ao ácido.'], ['negativa', 'Placas negativas (Pb)', 'Se oxidam na descarga.'], ['positiva', 'Placas positivas (PbO₂)', 'Se reduzem na descarga.'], ['separador', 'Separadores', 'Impedem o contato entre placas.'], ['acido', 'Ácido sulfúrico', 'Eletrólito; participa da reação.']],
    fontes: [{ titulo: 'National MagLab — Planté Battery, 1859', url: 'https://nationalmaglab.org/magnet-academy/history-of-electricity-magnetism/museum/plante-battery-1859/' }, { titulo: 'Kurzweil (2010) — Gaston Planté and his invention of the lead-acid battery (J. Power Sources)', url: 'https://ui.adsabs.harvard.edu/abs/2010JPS...195.4424K/abstract' }]
  },
  {
    id: 'leclanche', nome: 'Pilha de Leclanché', ano: '1866', anoOrdem: 1866, pessoas: 'Georges Leclanché (França); pilha seca: Carl Gassner (Alemanha, década de 1880)',
    contexto: 'Leclanché trocou os ácidos por uma solução de cloreto de amônio, mais barata e menos perigosa. O cátodo era dióxido de manganês com um pouco de carbono, num vaso poroso com um bastão de carvão. Na década de 1880, Carl Gassner fez a versão seca: o próprio recipiente de zinco virou o ânodo e o eletrólito virou pasta.',
    funcionamento: 'O zinco se oxida; no cátodo, o dióxido de manganês recebe os elétrons (o bastão de carvão só coleta a corrente). A pilha funciona bem com uso curto e intermitente: em uso contínuo, a tensão cai e se recupera em repouso.',
    reacoes: [
      R('Ânodo (zinco)', [[1, 'Zn']], [[1, 'Zn^2+'], [2, 'e^-']]),
      R('Cátodo (MnO₂)', [[2, 'MnO2'], [2, 'NH4^+'], [2, 'e^-']], [[1, 'Mn2O3'], [2, 'NH3'], [1, 'H2O']]),
      R('Global (simplificada)', [[1, 'Zn'], [2, 'MnO2'], [2, 'NH4^+']], [[1, 'Zn^2+'], [1, 'Mn2O3'], [2, 'NH3'], [1, 'H2O']])
    ],
    tensao: 'Cerca de 1,4 a 1,5 V.',
    materiais: ['Zinco', 'Dióxido de manganês com carbono', 'Bastão de carvão', 'Cloreto de amônio (NH₄Cl)', 'Vaso poroso (na pilha seca: pasta com amido)'],
    aplicacoes: ['Campainhas, telégrafos e telefones', 'Pilha seca de zinco-carbono: lanternas e rádios'],
    importancia: 'Origem da pilha seca comum, a primeira pilha portátil vendida em massa.',
    pecas: [['zinco', 'Copo de zinco', 'Ânodo (na pilha seca, também é o recipiente).'], ['pasta', 'Pasta de NH₄Cl', 'Eletrólito.'], ['mno2', 'MnO₂ com carbono', 'Cátodo: recebe os elétrons.'], ['carvao', 'Bastão de carvão', 'Coletor de corrente do polo positivo.'], ['tampa', 'Tampa e selo', 'Fecham a pilha.']],
    fontes: [{ titulo: 'National MagLab — Leclanché Cell, 1866', url: 'https://nationalmaglab.org/magnet-academy/history-of-electricity-magnetism/museum/leclanche-cell-1866/' }, { titulo: 'American Chemical Society — The Columbia Dry Cell Battery', url: 'https://acs.org/education/whatischemistry/landmarks/drycellbattery.html' }]
  },
  {
    id: 'nicd', nome: 'Bateria de níquel-cádmio', ano: '1899', anoOrdem: 1899, pessoas: 'Waldemar Jungner (Suécia)',
    contexto: 'Jungner testou eletrodos de níquel e de ferro em eletrólito alcalino e patenteou em 1899 a bateria de níquel-cádmio, uma das primeiras recarregáveis alcalinas. A produção industrial começou em 1909; as versões seladas se espalharam no século XX.',
    funcionamento: 'Eletrólito de hidróxido de potássio (alcalino). Na descarga, o cádmio vira hidróxido de cádmio e o oxi-hidróxido de níquel vira hidróxido de níquel. O eletrólito não é consumido, e a tensão fica quase constante até o fim da descarga.',
    reacoes: [
      R('Ânodo (cádmio)', [[1, 'Cd'], [2, 'OH^-']], [[1, 'Cd(OH)2'], [2, 'e^-']]),
      R('Cátodo (níquel)', [[1, 'NiOOH'], [1, 'H2O'], [1, 'e^-']], [[1, 'Ni(OH)2'], [1, 'OH^-']]),
      R('Global (descarga)', [[1, 'Cd'], [2, 'NiOOH'], [2, 'H2O']], [[1, 'Cd(OH)2'], [2, 'Ni(OH)2']])
    ],
    tensao: 'Cerca de 1,2 V por célula.',
    materiais: ['Oxi-hidróxido de níquel (NiOOH)', 'Cádmio', 'Hidróxido de potássio (KOH)', 'Separador'],
    aplicacoes: ['Ferramentas sem fio e equipamentos portáteis (décadas de 1980 e 1990)', 'Iluminação de emergência e uso industrial'],
    importancia: 'Popularizou a bateria recarregável portátil. O cádmio é tóxico: a União Europeia restringiu seu uso em aparelhos de consumo em 2006.',
    pecas: [['caixa', 'Invólucro de aço', 'Polo negativo e recipiente.'], ['positivo', 'Eletrodo de níquel', 'Cátodo na descarga.'], ['negativo', 'Eletrodo de cádmio', 'Ânodo na descarga.'], ['separador', 'Separador com KOH', 'Eletrólito alcalino.'], ['tampa', 'Polo positivo', 'Contato e válvula de segurança.']],
    fontes: [{ titulo: 'IEEE TechNav — Nickel-cadmium batteries', url: 'https://technav.ieee.org/topic/nickel-cadmium-batteries' }, { titulo: 'Techniques de l’Ingénieur — Nickel-cadmium battery', url: 'https://www.techniques-ingenieur.fr/en/resources/article/ti301/rechargeable-batteries-d3353/nickel-cadmium-battery-1' }]
  },
  {
    id: 'alcalina', nome: 'Pilha alcalina', ano: '1957–1959', anoOrdem: 1959, pessoas: 'Lewis Urry, com Karl Kordesch e Paul A. Marsal (Union Carbide/Eveready, Estados Unidos)',
    contexto: 'Urry foi encarregado de fazer as pilhas de zinco-carbono durarem mais. Usou a mesma dupla zinco e dióxido de manganês, mas num eletrólito alcalino (KOH) e com zinco em pó, que tem muito mais superfície. O pedido de patente foi feito em 9 de outubro de 1957, e as pilhas chegaram às lojas em 1959.',
    funcionamento: 'O zinco em pó, misturado num gel com KOH, fica no centro; o dióxido de manganês forma um anel encostado no invólucro de aço. Um separador fica entre os dois. Com mais área de zinco e o eletrólito alcalino, a pilha fornece mais corrente e dura bem mais que a de zinco-carbono.',
    reacoes: [
      R('Ânodo (zinco em pó)', [[1, 'Zn'], [2, 'OH^-']], [[1, 'ZnO'], [1, 'H2O'], [2, 'e^-']]),
      R('Cátodo (MnO₂)', [[1, 'MnO2'], [1, 'H2O'], [1, 'e^-']], [[1, 'MnOOH'], [1, 'OH^-']]),
      R('Global', [[1, 'Zn'], [2, 'MnO2'], [1, 'H2O']], [[1, 'ZnO'], [2, 'MnOOH']])
    ],
    tensao: '1,5 V nominal.',
    materiais: ['Zinco em pó num gel', 'Dióxido de manganês com grafite', 'Hidróxido de potássio (KOH)', 'Separador', 'Invólucro de aço e prego coletor de latão'],
    aplicacoes: ['Controles remotos, brinquedos, lanternas, relógios'],
    importancia: 'Tornou-se a pilha descartável mais comum do mundo.',
    pecas: [['invólucro', 'Invólucro de aço', 'Polo positivo; contato do cátodo.'], ['mno2', 'Anel de MnO₂', 'Cátodo.'], ['separador', 'Separador', 'Isola o cátodo do ânodo e deixa passar íons.'], ['zinco', 'Gel de zinco em pó + KOH', 'Ânodo.'], ['prego', 'Prego coletor', 'Leva os elétrons do zinco ao polo negativo.'], ['base', 'Polo negativo', 'Contato na base.']],
    fontes: [{ titulo: 'Lemelson-MIT — Lewis Urry', url: 'https://lemelson.mit.edu/resources/lewis-urry' }, { titulo: 'Wikipedia — Lewis Urry (patente US 2.960.558, pedida em 9/10/1957)', url: 'https://en.wikipedia.org/wiki/Lewis_Urry' }]
  },
  {
    id: 'nimh', nome: 'Bateria de níquel-hidreto metálico', ano: '1967 (pesquisa) · 1989 (à venda)', anoOrdem: 1989, pessoas: 'Pesquisa no Battelle-Genebra (1967); ligas de Stanford Ovshinsky (Ovonic) e fabricantes japoneses',
    contexto: 'A ideia nasceu no centro Battelle de Genebra em 1967: guardar hidrogênio dentro de uma liga metálica, em vez de usar cádmio. Ligas melhores, como as de Stanford Ovshinsky, tornaram o produto viável, e as primeiras células de consumo chegaram ao mercado em 1989.',
    funcionamento: 'O eletrodo positivo é o mesmo da NiCd (níquel). O negativo é uma liga (M) que absorve hidrogênio e forma um hidreto (MH). Na descarga, o hidrogênio sai da liga e o níquel é reduzido; na recarga, o hidrogênio volta para a liga.',
    reacoes: [
      R('Ânodo (hidreto metálico)', [[1, 'MH'], [1, 'OH^-']], [[1, 'M'], [1, 'H2O'], [1, 'e^-']]),
      R('Cátodo (níquel)', [[1, 'NiOOH'], [1, 'H2O'], [1, 'e^-']], [[1, 'Ni(OH)2'], [1, 'OH^-']]),
      R('Global (descarga)', [[1, 'MH'], [1, 'NiOOH']], [[1, 'M'], [1, 'Ni(OH)2']])
    ],
    tensao: 'Cerca de 1,2 V por célula.',
    materiais: ['Hidróxido de níquel', 'Liga que absorve hidrogênio (terras-raras e níquel, ou titânio, vanádio, zircônio)', 'KOH', 'Separador'],
    aplicacoes: ['Pilhas recarregáveis AA e AAA', 'Carros híbridos (o Toyota Prius usou NiMH)'],
    importancia: 'Substituiu a NiCd no consumo, sem cádmio e com mais energia.',
    pecas: [['caixa', 'Invólucro de aço', 'Polo negativo.'], ['positivo', 'Eletrodo de níquel', 'Cátodo na descarga.'], ['negativo', 'Liga com hidrogênio (MH)', 'Ânodo na descarga.'], ['separador', 'Separador com KOH', 'Eletrólito alcalino.'], ['tampa', 'Polo positivo', 'Contato e válvula.']],
    fontes: [{ titulo: 'Wikipedia — Nickel–metal hydride battery (história)', url: 'https://en.wikipedia.org/wiki/Nickel%E2%80%93metal_hydride_battery' }, { titulo: 'AIP — Stanford Ovshinsky and the Creation of the NiMH Battery', url: 'https://www.aip.org/history/stanford-ovshinsky-and-the-creation-of-the-nickel-metal-hydride-battery-april-16-2015' }]
  },
  {
    id: 'ionlitio', nome: 'Bateria de íons de lítio', ano: '1970–1985 (pesquisa) · 1991 (à venda)', anoOrdem: 1991, pessoas: 'M. Stanley Whittingham, John B. Goodenough e Akira Yoshino (Nobel de Química de 2019)',
    contexto: 'Na crise do petróleo dos anos 1970, Whittingham fez a primeira bateria de lítio com cátodo de dissulfeto de titânio, mas o lítio metálico era perigoso. Em 1980, Goodenough mostrou que o óxido de cobalto com lítio dava cerca de 4 V. Em 1985, Yoshino trocou o lítio metálico por carbono que guarda íons de lítio. A bateria chegou ao mercado em 1991.',
    funcionamento: 'Não há metal se dissolvendo: os íons Li⁺ vão e voltam entre o grafite e o óxido (intercalação), atravessando um eletrólito orgânico, enquanto os elétrons passam pelo circuito. Na descarga, o lítio sai do grafite e entra no óxido de cobalto.',
    reacoes: [
      R('Ânodo (grafite com lítio, descarga)', [[1, 'LiC6']], [[1, 'C6'], [1, 'Li^+'], [1, 'e^-']]),
      R('Cátodo (óxido de cobalto, descarga)', [[1, 'CoO2'], [1, 'Li^+'], [1, 'e^-']], [[1, 'LiCoO2']]),
      R('Global (descarga, forma simplificada)', [[1, 'LiC6'], [1, 'CoO2']], [[1, 'C6'], [1, 'LiCoO2']])
    ],
    tensao: 'Cerca de 3,6 a 3,7 V por célula.',
    materiais: ['Grafite', 'Óxido de lítio e cobalto (ou de níquel, manganês e cobalto)', 'Eletrólito orgânico com sal de lítio', 'Separador poroso de polímero', 'Folhas de cobre e de alumínio'],
    aplicacoes: ['Celulares e computadores portáteis', 'Carros elétricos', 'Armazenamento de energia solar e eólica'],
    importancia: 'Leve, recarregável e com muita energia: tornou possível a eletrônica portátil e os carros elétricos.',
    pecas: [['caixa', 'Invólucro', 'Protege o rolo de eletrodos.'], ['grafite', 'Ânodo de grafite', 'Guarda os íons de lítio entre as camadas de carbono.'], ['separador', 'Separador', 'Deixa passar íons, impede curto-circuito.'], ['catodo', 'Cátodo de LiCoO₂', 'Recebe os íons de lítio na descarga.'], ['tampa', 'Tampa', 'Polo positivo e dispositivos de segurança.']],
    fontes: [{ titulo: 'Nobel Prize — Chemistry 2019, popular information', url: 'https://www.nobelprize.org/prizes/chemistry/2019/popular-information/' }, { titulo: 'Royal Swedish Academy of Sciences — Nobel Prize in Chemistry 2019', url: 'https://kva.se/en/news/nobelpriset-i-kemi-2019-2' }]
  },
  {
    id: 'atuais', nome: 'Tecnologias atuais de armazenamento', ano: '1984 em diante', anoOrdem: 2021, pessoas: 'Maria Skyllas-Kazacos (fluxo de vanádio, UNSW); grupo de Goodenough (fosfato de ferro-lítio, 1997); CATL (sódio-íon, 2021); muitos grupos (estado sólido)',
    contexto: 'Com carros elétricos e energia solar e eólica, cresceu a busca por baterias mais baratas, seguras e com materiais abundantes. Algumas já estão em uso: bateria de fluxo de vanádio (UNSW, primeira célula em 1984, patente em 1986), fosfato de ferro-lítio (LFP, descrito em 1997) e sódio-íon (a CATL anunciou produção em 2021). A bateria de estado sólido, com eletrólito sólido no lugar do líquido, ainda está em desenvolvimento.',
    funcionamento: 'O modelo mostra uma bateria de fluxo: a energia fica em dois tanques de solução com íons de vanádio, bombeadas para uma célula com membrana. A potência depende do tamanho da célula, e a energia guardada, do tamanho dos tanques — bom para guardar energia da rede elétrica por horas.',
    reacoes: [
      R('Fluxo de vanádio: lado positivo (descarga)', [[1, 'VO2^+'], [2, 'H^+'], [1, 'e^-']], [[1, 'VO^2+'], [1, 'H2O']]),
      R('Fluxo de vanádio: lado negativo (descarga)', [[1, 'V^2+']], [[1, 'V^3+'], [1, 'e^-']]),
      R('Fluxo de vanádio: global', [[1, 'VO2^+'], [1, 'V^2+'], [2, 'H^+']], [[1, 'VO^2+'], [1, 'V^3+'], [1, 'H2O']]),
      R('Fosfato de ferro-lítio (LFP): global da descarga', [[1, 'LiC6'], [1, 'FePO4']], [[1, 'C6'], [1, 'LiFePO4']])
    ],
    tensao: 'Fluxo de vanádio: cerca de 1,15 a 1,55 V por célula; LFP: cerca de 3,2 V por célula.',
    materiais: ['Soluções de vanádio em ácido sulfúrico e membrana de troca iônica (fluxo)', 'Fosfato de ferro-lítio (LFP)', 'Sódio e carbono duro (sódio-íon)', 'Eletrólitos sólidos cerâmicos ou poliméricos (estado sólido)'],
    aplicacoes: ['Armazenamento em grande escala para a rede elétrica', 'Carros elétricos e ônibus', 'Veículos comerciais em climas frios (sódio-íon)'],
    importancia: 'Guardar energia limpa em grande quantidade é uma das peças da transição energética; cada tecnologia troca custo, segurança, energia por quilograma e durabilidade.',
    pecas: [['tanquePos', 'Tanque positivo', 'Solução com VO₂⁺/VO²⁺.'], ['tanqueNeg', 'Tanque negativo', 'Solução com V²⁺/V³⁺.'], ['celula', 'Célula com membrana', 'Onde acontecem as reações; a membrana deixa passar íons H⁺.'], ['bombas', 'Bombas e tubos', 'Fazem as soluções circularem.']],
    fontes: [{ titulo: 'UNSW — Meeting the demand for large-scale energy storage (fluxo de vanádio)', url: 'https://www.unsw.edu.au/engineering/research-technology/is/meeting-the-demand-for-large-scale-energy-storage' }, { titulo: 'pv magazine — CATL claims to have made sodium-ion batteries a commercial reality (2021)', url: 'https://www.pv-magazine.com/2021/07/29/catl-claims-to-have-made-sodium-ion-batteries-a-commercial-reality/' }, { titulo: 'Padhi, Nanjundaswamy e Goodenough (1997) — Phospho-olivines as positive-electrode materials (J. Electrochem. Soc.)', url: 'https://iopscience.iop.org/article/10.1149/1.1837571' }]
  }
];
