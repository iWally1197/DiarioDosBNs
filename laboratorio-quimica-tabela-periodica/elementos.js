/* Diário dos BNs — Tabela Periódica 3D: dados dos 118 elementos.
   Fontes:
   • Massa atômica relativa: valores-padrão abreviados da IUPAC/CIAAW (5 algarismos significativos).
     Elementos sem composição isotópica natural característica não têm massa atômica-padrão
     (massa: null); para eles mostramos o número de massa do isótopo de referência entre colchetes.
   • Eletronegatividade: escala de Pauling (valores compilados da literatura; os marcados como
     estimados vêm de previsões, não de medidas diretas).
   • Estados de oxidação: os mais comuns em compostos (não a lista completa dos possíveis).
   • Isótopo do modelo 3D: isótopo estável mais abundante na natureza; sem isótopo estável,
     o de meia-vida mais longa conhecida. A abundância é a fração aproximada de átomos.
   A configuração eletrônica NÃO está aqui: ela é gerada em eletrosfera.js (regra de Madelung
   + exceções medidas), para que nenhum valor seja digitado à mão duas vezes. */

export const CATEGORIES = [
  { key: 'alcalino', name: 'Metais alcalinos', one: 'Metal alcalino', color: '#ee6b5b' },
  { key: 'alcalino-terroso', name: 'Metais alcalino-terrosos', one: 'Metal alcalino-terroso', color: '#f09a46' },
  { key: 'transicao', name: 'Metais de transição', one: 'Metal de transição', color: '#5a9ee0' },
  { key: 'pos-transicao', name: 'Metais pós-transição', one: 'Metal pós-transição', color: '#5fbf7f' },
  { key: 'semimetal', name: 'Semimetais', one: 'Semimetal', color: '#3ab7ad' },
  { key: 'ametal', name: 'Ametais', one: 'Ametal', color: '#d3c246' },
  { key: 'halogenio', name: 'Halogênios', one: 'Halogênio', color: '#e86a9a' },
  { key: 'gas-nobre', name: 'Gases nobres', one: 'Gás nobre', color: '#a77ce2' },
  { key: 'lantanideo', name: 'Lantanídeos', one: 'Lantanídeo', color: '#7c83e6' },
  { key: 'actinideo', name: 'Actinídeos', one: 'Actinídeo', color: '#cf7ad0' }
];
export const categoryOf = (key) => CATEGORIES.find((c) => c.key === key);

const NAMED_GROUPS = { 1: 'metais alcalinos', 2: 'metais alcalino-terrosos', 13: 'família do boro', 14: 'família do carbono', 15: 'família do nitrogênio', 16: 'calcogênios', 17: 'halogênios', 18: 'gases nobres' };
// notação antiga (A/B), ainda comum nos livros brasileiros
const OLD_GROUP = { 1: '1A', 2: '2A', 3: '3B', 4: '4B', 5: '5B', 6: '6B', 7: '7B', 8: '8B', 9: '8B', 10: '8B', 11: '1B', 12: '2B', 13: '3A', 14: '4A', 15: '5A', 16: '6A', 17: '7A', 18: '8A' };

/* [Z, símbolo, nome, massa (texto) | null, categoria, estado (s/l/g/null), eletronegatividade | null,
    estados de oxidação comuns, isótopo: [A, abundância % | null, meia-vida | null], descrição, notas] */
const RAW = [
  [1, 'H', 'Hidrogênio', '1.0080', 'ametal', 'g', 2.20, [1, -1], [1, 99.985], 'O elemento mais leve e mais abundante do Universo: forma cerca de três quartos da massa da matéria comum. Na Terra está sobretudo na água e nos compostos orgânicos; o gás H₂ é inflamável e estudado como combustível limpo.', { catNote: 'Fica no grupo 1 por ter um elétron de valência, mas é um ametal, não um metal alcalino.' }],
  [2, 'He', 'Hélio', '4.0026', 'gas-nobre', 'g', null, [], [4, 99.9998], 'Gás nobre incolor e quase inerte, o segundo elemento mais abundante do Universo. Leve e não inflamável, enche balões; liquefeito (−269 °C), resfria os ímãs supercondutores dos aparelhos de ressonância magnética.', { catNote: 'Tem configuração 1s², do bloco s, mas fica no grupo 18 por ter a camada completa, como os outros gases nobres.' }],
  [3, 'Li', 'Lítio', '6.94', 'alcalino', 's', 0.98, [1], [7, 92.41], 'O metal mais leve, macio a ponto de ser cortado com uma faca. Reage com a água liberando hidrogênio. É essencial nas baterias de íon-lítio de celulares e carros elétricos, e seus sais são usados em medicamentos.'],
  [4, 'Be', 'Berílio', '9.0122', 'alcalino-terroso', 's', 1.57, [2], [9, 100], 'Metal leve, duro e de alto ponto de fusão. Ligas de cobre-berílio e janelas de berílio (transparentes aos raios X) são usadas em instrumentos e na indústria aeroespacial. Sua poeira e seus compostos são tóxicos.'],
  [5, 'B', 'Boro', '10.81', 'semimetal', 's', 2.04, [3], [11, 80.1], 'Semimetal duro e escuro, presente no bórax e no ácido bórico. Está no vidro borossilicato, resistente ao calor, e em fibras muito resistentes. Absorve nêutrons, por isso ajuda a controlar reatores nucleares.'],
  [6, 'C', 'Carbono', '12.011', 'ametal', 's', 2.55, [-4, 2, 4], [12, 98.93], 'Base da química orgânica e de toda a vida conhecida. Forma cadeias e anéis com facilidade e aparece em formas alotrópicas muito diferentes, como grafite, diamante, fulerenos e grafeno.'],
  [7, 'N', 'Nitrogênio', '14.007', 'ametal', 'g', 3.04, [-3, 3, 5], [14, 99.636], 'Gás que forma cerca de 78% do ar, como N₂, uma molécula muito estável (ligação tripla). Está nas proteínas, no DNA e nos fertilizantes; a amônia (NH₃) é produzida em larga escala pelo processo Haber-Bosch.'],
  [8, 'O', 'Oxigênio', '15.999', 'ametal', 'g', 3.44, [-2], [16, 99.757], 'Gás que forma cerca de 21% do ar e é o elemento mais abundante da crosta terrestre, combinado em silicatos e na água. Muito eletronegativo e reativo, participa da respiração e da combustão; O₃ é o ozônio.', { oxNote: '−1 nos peróxidos.' }],
  [9, 'F', 'Flúor', '18.998', 'halogenio', 'g', 3.98, [-1], [19, 100], 'O elemento mais eletronegativo e o mais reativo de todos: reage com quase todas as substâncias. Gás amarelo-pálido e tóxico. Fluoretos são usados em cremes dentais, e o teflon é um polímero com flúor.'],
  [10, 'Ne', 'Neônio', '20.180', 'gas-nobre', 'g', null, [], [20, 90.48], 'Gás nobre inerte que, sob descarga elétrica, emite a luz vermelho-alaranjada dos letreiros “de neon”. Existe no ar em pequena quantidade e é obtido da destilação fracionada do ar líquido.'],
  [11, 'Na', 'Sódio', '22.990', 'alcalino', 's', 0.93, [1], [23, 100], 'Metal alcalino macio e muito reativo: reage violentamente com a água e é guardado sob óleo. Seus compostos são abundantes, como o cloreto de sódio (sal de cozinha) e o bicarbonato; o íon Na⁺ é vital para os nervos.'],
  [12, 'Mg', 'Magnésio', '24.305', 'alcalino-terroso', 's', 1.31, [2], [24, 78.99], 'Metal leve e prateado que queima com luz branca intensa. Usado em ligas leves para aviões, carros e eletrônicos. É o átomo central da clorofila e essencial para centenas de enzimas.'],
  [13, 'Al', 'Alumínio', '26.982', 'pos-transicao', 's', 1.61, [3], [27, 100], 'O metal mais abundante da crosta terrestre, leve e resistente à corrosão graças a uma fina camada de óxido. Obtido da bauxita por eletrólise, é usado em latas, janelas, cabos elétricos e aviões.'],
  [14, 'Si', 'Silício', '28.085', 'semimetal', 's', 1.90, [-4, 4], [28, 92.22], 'Semimetal que forma, com o oxigênio, a maior parte das rochas (sílica e silicatos). Ultrapuro, é o semicondutor dos chips e das células solares; também está no vidro, no cimento e nos silicones.'],
  [15, 'P', 'Fósforo', '30.974', 'ametal', 's', 2.19, [-3, 3, 5], [31, 100], 'Ametal com várias formas alotrópicas; o fósforo branco brilha no escuro e inflama no ar. Os fosfatos estão no DNA, no ATP, nos ossos e nos dentes, e são componentes essenciais dos fertilizantes.'],
  [16, 'S', 'Enxofre', '32.06', 'ametal', 's', 2.58, [-2, 4, 6], [32, 94.99], 'Ametal amarelo, encontrado puro perto de vulcões. O ácido sulfúrico é um dos produtos químicos mais fabricados no mundo. Está em aminoácidos e é usado na vulcanização da borracha.'],
  [17, 'Cl', 'Cloro', '35.45', 'halogenio', 'g', 3.16, [-1, 1, 3, 5, 7], [35, 75.76], 'Halogênio, gás amarelo-esverdeado e tóxico. Combinado ao sódio forma o sal de cozinha. É usado no tratamento da água, em alvejantes e na produção de PVC.'],
  [18, 'Ar', 'Argônio', '39.95', 'gas-nobre', 'g', null, [], [40, 99.6], 'Gás nobre, o terceiro gás mais abundante do ar (cerca de 0,93%). Por ser inerte, protege metais durante a soldagem e preenche lâmpadas incandescentes.'],
  [19, 'K', 'Potássio', '39.098', 'alcalino', 's', 0.82, [1], [39, 93.26], 'Metal alcalino macio que reage vigorosamente com a água, com chama lilás. O íon K⁺ é essencial para as células, os nervos e as plantas — por isso o potássio é componente dos fertilizantes.'],
  [20, 'Ca', 'Cálcio', '40.078', 'alcalino-terroso', 's', 1.00, [2], [40, 96.94], 'Metal alcalino-terroso. Seus compostos formam calcário, mármore, gesso e cimento. Nos seres vivos, está em ossos, dentes e conchas e participa da contração muscular.'],
  [21, 'Sc', 'Escândio', '44.956', 'transicao', 's', 1.36, [3], [45, 100], 'Metal de transição leve, raro e caro. Pequenas quantidades em ligas de alumínio aumentam muito a resistência; essas ligas aparecem em peças aeroespaciais e equipamentos esportivos.'],
  [22, 'Ti', 'Titânio', '47.867', 'transicao', 's', 1.54, [3, 4], [48, 73.72], 'Metal resistente, leve e à prova de corrosão, bem tolerado pelo corpo humano (próteses e implantes). O dióxido de titânio é o pigmento branco de tintas, papéis e protetores solares.'],
  [23, 'V', 'Vanádio', '50.942', 'transicao', 's', 1.63, [2, 3, 4, 5], [51, 99.75], 'Metal de transição duro que fortalece o aço de ferramentas e molas. O pentóxido de vanádio catalisa a produção de ácido sulfúrico, e baterias de fluxo de vanádio armazenam energia.'],
  [24, 'Cr', 'Cromo', '51.996', 'transicao', 's', 1.66, [2, 3, 6], [52, 83.79], 'Metal duro e brilhante, resistente à corrosão: o cromado e o aço inoxidável dependem dele. Seus compostos são coloridos — o nome vem do grego chroma, cor.'],
  [25, 'Mn', 'Manganês', '54.938', 'transicao', 's', 1.55, [2, 4, 7], [55, 100], 'Metal de transição essencial na fabricação do aço. Tem muitos estados de oxidação, de +2 a +7 (o permanganato é roxo). Está nas pilhas alcalinas e é micronutriente de plantas e animais.'],
  [26, 'Fe', 'Ferro', '55.845', 'transicao', 's', 1.83, [2, 3], [56, 91.75], 'O metal mais usado pela humanidade, base do aço. O núcleo da Terra é rico em ferro. Na hemoglobina, o íon de ferro transporta o oxigênio no sangue.'],
  [27, 'Co', 'Cobalto', '58.933', 'transicao', 's', 1.88, [2, 3], [59, 100], 'Metal ferromagnético usado em superligas, ímãs e baterias de íon-lítio. Dá a cor azul a vidros e cerâmicas e faz parte da vitamina B₁₂.'],
  [28, 'Ni', 'Níquel', '58.693', 'transicao', 's', 1.91, [2], [58, 68.08], 'Metal ferromagnético e resistente à corrosão, usado no aço inoxidável, em moedas, na niquelação e em baterias. Também catalisa a hidrogenação de óleos vegetais.'],
  [29, 'Cu', 'Cobre', '63.546', 'transicao', 's', 1.90, [1, 2], [63, 69.15], 'Metal avermelhado, excelente condutor de calor e de eletricidade, usado em fios e circuitos. Forma o bronze (com estanho) e o latão (com zinco).'],
  [30, 'Zn', 'Zinco', '65.38', 'transicao', 's', 1.65, [2], [64, 49.2], 'Metal usado na galvanização, que protege o aço da ferrugem, em pilhas e no latão. É essencial para muitas enzimas e para o sistema imunológico.', { catNote: 'Zinco, cádmio, mercúrio e copernício (grupo 12) têm o subnível d completo; muitos livros os incluem entre os metais de transição, como aqui, mas a IUPAC os trata à parte.' }],
  [31, 'Ga', 'Gálio', '69.723', 'pos-transicao', 's', 1.81, [3], [69, 60.11], 'Metal que derrete na mão (29,8 °C) e permanece líquido numa faixa enorme de temperatura. O arseneto e o nitreto de gálio são semicondutores de LEDs, lasers e carregadores rápidos.', { phaseNote: 'Funde a 29,8 °C: é sólido a 25 °C.' }],
  [32, 'Ge', 'Germânio', '72.630', 'semimetal', 's', 2.01, [2, 4], [74, 36.5], 'Semimetal semicondutor, usado nos primeiros transistores. Hoje está em fibras ópticas, lentes para infravermelho e células solares de alta eficiência.'],
  [33, 'As', 'Arsênio', '74.922', 'semimetal', 's', 2.18, [-3, 3, 5], [75, 100], 'Semimetal conhecido pela toxicidade de seus compostos. Em pequenas quantidades é usado em semicondutores (arseneto de gálio) e, no passado, em pesticidas e conservantes de madeira.'],
  [34, 'Se', 'Selênio', '78.971', 'ametal', 's', 2.55, [-2, 4, 6], [80, 49.61], 'Ametal fotocondutor (conduz melhor sob luz), usado em fotocopiadoras antigas e em vidros. É um micronutriente essencial, mas tóxico em excesso.'],
  [35, 'Br', 'Bromo', '79.904', 'halogenio', 'l', 2.96, [-1, 1, 3, 5], [79, 50.69], 'Halogênio e um dos dois únicos elementos líquidos à temperatura ambiente: vermelho-escuro, com vapor irritante. Compostos de bromo são usados como retardantes de chama e em medicamentos.'],
  [36, 'Kr', 'Criptônio', '83.798', 'gas-nobre', 'g', 3.00, [2], [84, 56.99], 'Gás nobre raro no ar, usado em lâmpadas, flashes e lasers. Forma pouquíssimos compostos, como o difluoreto de criptônio (KrF₂).', { oxNote: 'Só em raros compostos com flúor.' }],
  [37, 'Rb', 'Rubídio', '85.468', 'alcalino', 's', 0.82, [1], [85, 72.17], 'Metal alcalino muito reativo, que pode inflamar em contato com o ar. Usado em relógios atômicos, células fotoelétricas e pesquisas com átomos ultrafrios.'],
  [38, 'Sr', 'Estrôncio', '87.62', 'alcalino-terroso', 's', 0.95, [2], [88, 82.58], 'Metal alcalino-terroso cujos sais dão a cor vermelha aos fogos de artifício. Relógios atômicos ópticos de estrôncio estão entre os mais precisos do mundo.'],
  [39, 'Y', 'Ítrio', '88.906', 'transicao', 's', 1.22, [3], [89, 100], 'Metal de transição presente em minerais de terras-raras. Usado em fósforos de telas e LEDs brancos, em lasers (Nd:YAG) e em supercondutores cerâmicos (YBCO).'],
  [40, 'Zr', 'Zircônio', '91.222', 'transicao', 's', 1.33, [4], [90, 51.45], 'Metal muito resistente à corrosão e quase transparente aos nêutrons, por isso reveste o combustível dos reatores nucleares. A zircônia (ZrO₂) é usada em próteses dentárias e cerâmicas.'],
  [41, 'Nb', 'Nióbio', '92.906', 'transicao', 's', 1.60, [3, 5], [93, 100], 'Metal de transição usado em aços de alta resistência e em ímãs supercondutores. O Brasil tem as maiores reservas e é, de longe, o maior produtor mundial.'],
  [42, 'Mo', 'Molibdênio', '95.95', 'transicao', 's', 2.16, [4, 6], [98, 24.3], 'Metal de altíssimo ponto de fusão, usado em aços resistentes ao calor. É micronutriente essencial de enzimas, inclusive das bactérias que fixam o nitrogênio do ar.'],
  [43, 'Tc', 'Tecnécio', null, 'transicao', 's', 1.90, [4, 7], [98, null, '≈ 4,2 milhões de anos'], 'O elemento mais leve sem isótopos estáveis; quase todo o tecnécio é produzido artificialmente. O tecnécio-99m é o radioisótopo mais usado em exames de medicina nuclear.', { isoNote: 'O tecnécio-97 tem meia-vida praticamente igual (≈ 4,2 milhões de anos).' }],
  [44, 'Ru', 'Rutênio', '101.07', 'transicao', 's', 2.20, [3, 4], [102, 31.55], 'Metal do grupo da platina, duro e raro. Usado em contatos elétricos, em discos rígidos e como catalisador.'],
  [45, 'Rh', 'Ródio', '102.91', 'transicao', 's', 2.28, [3], [103, 100], 'Um dos metais mais raros e caros. Muito resistente à corrosão, é usado nos catalisadores automotivos (reduz óxidos de nitrogênio) e em revestimentos refletores.'],
  [46, 'Pd', 'Paládio', '106.42', 'transicao', 's', 2.20, [2, 4], [106, 27.33], 'Metal do grupo da platina capaz de absorver grandes volumes de hidrogênio. Usado em catalisadores automotivos e em reações da indústria química e farmacêutica.'],
  [47, 'Ag', 'Prata', '107.87', 'transicao', 's', 1.93, [1], [107, 51.84], 'O metal com maior condutividade elétrica e térmica. Usado em joias, espelhos, contatos elétricos e, no passado, na fotografia. Íons de prata têm ação antimicrobiana.'],
  [48, 'Cd', 'Cádmio', '112.41', 'transicao', 's', 1.69, [2], [114, 28.73], 'Metal macio e tóxico, usado em baterias de níquel-cádmio, em pigmentos amarelos e em barras de controle de reatores. Seu uso é cada vez mais restrito por causa da toxicidade.'],
  [49, 'In', 'Índio', '114.82', 'pos-transicao', 's', 1.78, [1, 3], [115, 95.72, '≈ 4,4 × 10¹⁴ anos'], 'Metal muito macio. O óxido de índio e estanho (ITO) é transparente e conduz eletricidade, por isso está nas telas sensíveis ao toque e nos painéis de LCD.'],
  [50, 'Sn', 'Estanho', '118.71', 'pos-transicao', 's', 1.96, [2, 4], [120, 32.58], 'Metal usado desde a Idade do Bronze. Reveste latas (folha de flandres) contra a corrosão e forma soldas e o bronze. Abaixo de 13 °C pode se transformar lentamente no frágil estanho cinzento.'],
  [51, 'Sb', 'Antimônio', '121.76', 'semimetal', 's', 2.05, [-3, 3, 5], [121, 57.21], 'Semimetal frágil, usado em ligas com chumbo (baterias), em retardantes de chama e em semicondutores. Seu mineral, a estibina, era usado como cosmético na Antiguidade.'],
  [52, 'Te', 'Telúrio', '127.60', 'semimetal', 's', 2.10, [-2, 4, 6], [130, 34.08, '≈ 8 × 10²⁰ anos'], 'Semimetal raro, usado em ligas, em células solares de telureto de cádmio e em materiais termoelétricos, que transformam diferença de temperatura em eletricidade.'],
  [53, 'I', 'Iodo', '126.90', 'halogenio', 's', 2.66, [-1, 1, 5, 7], [127, 100], 'Halogênio sólido, cinza-escuro, que ao ser aquecido forma um vapor violeta. É essencial para os hormônios da tireoide (por isso o sal é iodado) e é usado como antisséptico.'],
  [54, 'Xe', 'Xenônio', '131.29', 'gas-nobre', 'g', 2.60, [2, 4, 6], [132, 26.91], 'Gás nobre raro e pesado. Usado em faróis e flashes, em anestesia e nos motores iônicos de naves espaciais. Forma compostos com flúor e oxigênio, como XeF₂ e XeF₄.'],
  [55, 'Cs', 'Césio', '132.91', 'alcalino', 's', 0.79, [1], [133, 100], 'Metal alcalino macio e dourado que funde a 28,5 °C e reage explosivamente com a água. A frequência de uma transição do césio-133 define o segundo nos relógios atômicos.', { phaseNote: 'Funde a 28,5 °C: é sólido a 25 °C.' }],
  [56, 'Ba', 'Bário', '137.33', 'alcalino-terroso', 's', 0.89, [2], [138, 71.7], 'Metal alcalino-terroso reativo. O sulfato de bário, insolúvel, é usado como contraste em radiografias do aparelho digestivo; sais de bário dão a cor verde aos fogos de artifício.'],
  [57, 'La', 'Lantânio', '138.91', 'lantanideo', 's', 1.10, [3], [139, 99.91], 'Primeiro lantanídeo. Usado em lentes de alta qualidade, em catalisadores do refino de petróleo e nas baterias de níquel-hidreto metálico de carros híbridos.'],
  [58, 'Ce', 'Cério', '140.12', 'lantanideo', 's', 1.12, [3, 4], [140, 88.45], 'O lantanídeo mais abundante. O óxido de cério é usado para polir vidros e em catalisadores automotivos; ligas de cério produzem as faíscas das pedras de isqueiro.'],
  [59, 'Pr', 'Praseodímio', '140.91', 'lantanideo', 's', 1.13, [3], [141, 100], 'Lantanídeo usado com o neodímio em ímãs permanentes fortes, em ligas para motores de avião e para dar cor amarela a vidros e esmaltes.'],
  [60, 'Nd', 'Neodímio', '144.24', 'lantanideo', 's', 1.14, [3], [142, 27.2], 'Lantanídeo dos ímãs mais fortes conhecidos (Nd₂Fe₁₄B), presentes em motores elétricos, turbinas eólicas, fones de ouvido e discos rígidos. Também é usado em lasers.'],
  [61, 'Pm', 'Promécio', null, 'lantanideo', 's', 1.13, [3], [145, null, '≈ 17,7 anos'], 'Lantanídeo radioativo sem isótopos estáveis, extremamente raro na natureza. Já foi usado em tintas luminosas e em baterias nucleares de longa duração.', { enNote: 'estimada' }],
  [62, 'Sm', 'Samário', '150.36', 'lantanideo', 's', 1.17, [2, 3], [152, 26.75], 'Lantanídeo usado em ímãs de samário-cobalto, que funcionam em altas temperaturas, e em barras de controle de reatores. O samário-153 alivia a dor de cânceres ósseos.'],
  [63, 'Eu', 'Európio', '151.96', 'lantanideo', 's', 1.20, [2, 3], [153, 52.19], 'O lantanídeo mais reativo. Seus compostos emitem luz vermelha ou azul e são usados em telas, lâmpadas fluorescentes e nas marcas de segurança das notas de euro.'],
  [64, 'Gd', 'Gadolínio', '157.25', 'lantanideo', 's', 1.20, [3], [158, 24.84], 'Lantanídeo com propriedades magnéticas notáveis: seus complexos são usados como contraste em ressonância magnética. É um dos melhores absorvedores de nêutrons.'],
  [65, 'Tb', 'Térbio', '158.93', 'lantanideo', 's', 1.10, [3, 4], [159, 100], 'Lantanídeo usado em fósforos verdes de telas e lâmpadas e em ligas magnetostritivas (Terfenol-D), que mudam de forma sob um campo magnético.'],
  [66, 'Dy', 'Disprósio', '162.50', 'lantanideo', 's', 1.22, [3], [164, 28.26], 'Lantanídeo adicionado aos ímãs de neodímio para que mantenham a magnetização em altas temperaturas, como nos motores de carros elétricos.'],
  [67, 'Ho', 'Hólmio', '164.93', 'lantanideo', 's', 1.23, [3], [165, 100], 'Lantanídeo com um dos maiores momentos magnéticos entre os elementos; usado em peças polares de ímãs muito intensos e em lasers cirúrgicos.'],
  [68, 'Er', 'Érbio', '167.26', 'lantanideo', 's', 1.24, [3], [166, 33.5], 'Lantanídeo que dá cor rosa a vidros. É usado nos amplificadores de fibra óptica, essenciais para a internet de longa distância, e em lasers dermatológicos.'],
  [69, 'Tm', 'Túlio', '168.93', 'lantanideo', 's', 1.25, [3], [169, 100], 'Um dos lantanídeos menos abundantes. O túlio-170 serve de fonte de raios X em aparelhos portáteis; o elemento também é usado em lasers.'],
  [70, 'Yb', 'Itérbio', '173.05', 'lantanideo', 's', 1.10, [2, 3], [174, 32.03], 'Lantanídeo usado em relógios atômicos ópticos muito precisos, em lasers de fibra e como aditivo de aços.'],
  [71, 'Lu', 'Lutécio', '174.97', 'lantanideo', 's', 1.27, [3], [175, 97.4], 'Último lantanídeo e o mais denso e duro deles. Usado em detectores de tomografia por emissão de pósitrons (PET); o lutécio-177 é usado em terapias contra alguns tipos de câncer.'],
  [72, 'Hf', 'Háfnio', '178.49', 'transicao', 's', 1.30, [4], [180, 35.08], 'Metal quimicamente muito parecido com o zircônio, mas que absorve nêutrons; por isso é usado em barras de controle de reatores. O óxido de háfnio está nos chips modernos.'],
  [73, 'Ta', 'Tântalo', '180.95', 'transicao', 's', 1.50, [5], [181, 99.988], 'Metal denso e muito resistente à corrosão. Capacitores de tântalo estão em celulares e computadores; por ser bem tolerado pelo corpo, é usado em implantes.'],
  [74, 'W', 'Tungstênio', '183.84', 'transicao', 's', 2.36, [4, 6], [184, 30.64], 'O metal com o maior ponto de fusão (3 422 °C). Usado em filamentos de lâmpadas, eletrodos de solda e, como carbeto de tungstênio, em ferramentas de corte. Também chamado volfrâmio, daí o símbolo W.'],
  [75, 'Re', 'Rênio', '186.21', 'transicao', 's', 1.90, [4, 7], [187, 62.6, '≈ 4,1 × 10¹⁰ anos'], 'Um dos elementos mais raros da crosta, com ponto de fusão altíssimo. Usado em superligas de turbinas de avião e em catalisadores do refino de petróleo.'],
  [76, 'Os', 'Ósmio', '190.23', 'transicao', 's', 2.20, [4, 8], [192, 40.78], 'O elemento mais denso (cerca de 22,6 g/cm³). Ligas de ósmio, muito duras, já foram usadas em pontas de canetas-tinteiro e contatos elétricos; o tetróxido de ósmio é tóxico.'],
  [77, 'Ir', 'Irídio', '192.22', 'transicao', 's', 2.20, [3, 4], [193, 62.7], 'Metal muito denso e o mais resistente à corrosão. Usado em velas de ignição e cadinhos. Uma camada de rocha rica em irídio marca o impacto do asteroide que extinguiu os dinossauros.'],
  [78, 'Pt', 'Platina', '195.08', 'transicao', 's', 2.28, [2, 4], [195, 33.78], 'Metal precioso, pouco reativo e excelente catalisador (conversores catalíticos, células a combustível). Compostos de platina, como a cisplatina, são usados no tratamento do câncer.'],
  [79, 'Au', 'Ouro', '196.97', 'transicao', 's', 2.54, [1, 3], [197, 100], 'Metal precioso, amarelo e quase inalterável ao ar. Muito maleável: um grama pode virar uma folha de cerca de 1 m². Usado em joias, reservas financeiras e contatos eletrônicos.'],
  [80, 'Hg', 'Mercúrio', '200.59', 'transicao', 'l', 2.00, [1, 2], [202, 29.86], 'O único metal líquido à temperatura ambiente. Já foi usado em termômetros e barômetros; seus vapores e compostos são muito tóxicos e se acumulam na cadeia alimentar.'],
  [81, 'Tl', 'Tálio', '204.38', 'pos-transicao', 's', 1.62, [1, 3], [205, 70.48], 'Metal pós-transição macio e muito tóxico. Usado em alguns detectores de radiação e em exames do coração (tálio-201); no passado, em venenos para ratos.'],
  [82, 'Pb', 'Chumbo', '207.2', 'pos-transicao', 's', 1.87, [2, 4], [208, 52.4], 'Metal denso e macio, usado desde a Antiguidade. Hoje está sobretudo em baterias de automóveis e em blindagens contra radiação. É tóxico e se acumula no organismo.', { enNote: 'para o chumbo(II); cerca de 2,33 no estado +4' }],
  [83, 'Bi', 'Bismuto', '208.98', 'pos-transicao', 's', 2.02, [3, 5], [209, 100, '≈ 2 × 10¹⁹ anos'], 'Metal pós-transição pouco tóxico, usado em ligas de baixo ponto de fusão, cosméticos e remédios para o estômago. Seu único isótopo natural é radioativo, mas dura mais de um bilhão de vezes a idade do Universo.'],
  [84, 'Po', 'Polônio', null, 'pos-transicao', 's', 2.00, [2, 4], [209, null, '≈ 124 anos'], 'Elemento raro e muito radioativo, descoberto por Marie e Pierre Curie e nomeado em homenagem à Polônia, terra natal de Marie. É um intenso emissor de partículas alfa.'],
  [85, 'At', 'Astato', null, 'halogenio', 's', 2.20, [-1, 1], [210, null, '≈ 8,1 horas'], 'Halogênio radioativo e um dos elementos mais raros da crosta: nunca foi visto em quantidade visível. Tem propriedades intermediárias entre halogênio e semimetal. O astato-211 é estudado em terapias contra o câncer.', { phaseNote: 'Presumido: nunca foi obtido em quantidade macroscópica.', oxNote: 'Química pouco conhecida.', enNote: 'estimada' }],
  [86, 'Rn', 'Radônio', null, 'gas-nobre', 'g', 2.20, [2], [222, null, '≈ 3,8 dias'], 'Gás nobre radioativo formado no decaimento do urânio e do rádio presentes no solo. Pode se acumular em porões e é a segunda maior causa de câncer de pulmão, depois do cigarro.', { oxNote: 'Poucos compostos conhecidos, como o fluoreto de radônio.', enNote: 'estimada' }],
  [87, 'Fr', 'Frâncio', null, 'alcalino', null, 0.79, [1], [223, null, '≈ 22 minutos'], 'Metal alcalino extremamente raro e radioativo: seu isótopo mais estável dura cerca de 22 minutos. Por isso as propriedades do elemento em grande quantidade nunca foram medidas.', { phaseNote: 'Nunca foi visto em quantidade macroscópica; estimativas apontam fusão perto de 27 °C.', enNote: 'estimada' }],
  [88, 'Ra', 'Rádio', null, 'alcalino-terroso', 's', 0.90, [2], [226, null, '≈ 1 600 anos'], 'Metal alcalino-terroso radioativo descoberto pelo casal Curie. Já foi usado em tintas luminosas de relógios; hoje o rádio-223 é usado no tratamento do câncer de próstata.'],
  [89, 'Ac', 'Actínio', null, 'actinideo', 's', 1.10, [3], [227, null, '≈ 21,8 anos'], 'Primeiro actinídeo, tão radioativo que brilha em azul-claro no escuro. O actínio-225 é estudado em terapias contra o câncer.'],
  [90, 'Th', 'Tório', '232.04', 'actinideo', 's', 1.30, [4], [232, 100, '≈ 14 bilhões de anos'], 'Actinídeo radioativo de meia-vida muito longa, cerca de três vezes mais abundante que o urânio na crosta. É estudado como combustível nuclear alternativo.'],
  [91, 'Pa', 'Protactínio', '231.04', 'actinideo', 's', 1.50, [4, 5], [231, 100, '≈ 32 800 anos'], 'Actinídeo radioativo, raro e tóxico, encontrado em pequenas quantidades nos minérios de urânio. Tem poucas aplicações fora da pesquisa.'],
  [92, 'U', 'Urânio', '238.03', 'actinideo', 's', 1.38, [4, 6], [238, 99.27, '≈ 4,5 bilhões de anos'], 'Actinídeo radioativo, o elemento natural mais pesado encontrado em quantidade. O urânio-235 sofre fissão nuclear e é o combustível das usinas nucleares.'],
  [93, 'Np', 'Netúnio', null, 'actinideo', 's', 1.36, [5], [237, null, '≈ 2,1 milhões de anos'], 'Primeiro elemento transurânico, produzido em reatores nucleares. O netúnio-237 é usado para produzir o plutônio-238, fonte de energia de sondas espaciais.'],
  [94, 'Pu', 'Plutônio', null, 'actinideo', 's', 1.28, [3, 4, 6], [244, null, '≈ 80 milhões de anos'], 'Actinídeo radioativo produzido em reatores. O plutônio-239 é físsil (combustível e armas nucleares), e o plutônio-238 alimenta geradores de sondas como as Voyager.'],
  [95, 'Am', 'Amerício', null, 'actinideo', 's', 1.13, [3], [243, null, '≈ 7 400 anos'], 'Actinídeo sintético. O amerício-241 é a fonte de radiação dos detectores de fumaça por ionização.', { enNote: 'estimada' }],
  [96, 'Cm', 'Cúrio', null, 'actinideo', 's', 1.28, [3], [247, null, '≈ 15,6 milhões de anos'], 'Actinídeo sintético nomeado em homenagem a Marie e Pierre Curie. Tão radioativo que brilha no escuro, foi usado como fonte de partículas alfa em instrumentos de robôs enviados a Marte.', { enNote: 'estimada' }],
  [97, 'Bk', 'Berquélio', null, 'actinideo', 's', 1.30, [3, 4], [247, null, '≈ 1 380 anos'], 'Actinídeo sintético produzido em quantidades mínimas em reatores. É usado sobretudo como alvo para criar elementos mais pesados, como o tenesso.', { enNote: 'estimada' }],
  [98, 'Cf', 'Califórnio', null, 'actinideo', 's', 1.30, [3], [251, null, '≈ 900 anos'], 'Actinídeo sintético. O califórnio-252 é uma fonte intensa de nêutrons, usada para dar a partida em reatores, analisar materiais e detectar explosivos.', { enNote: 'estimada' }],
  [99, 'Es', 'Einstênio', null, 'actinideo', 's', 1.30, [3], [252, null, '≈ 472 dias'], 'Actinídeo sintético descoberto nos resíduos do primeiro teste de bomba de hidrogênio (1952) e nomeado em homenagem a Albert Einstein. É produzido em quantidades de microgramas.', { enNote: 'estimada' }],
  [100, 'Fm', 'Férmio', null, 'actinideo', null, 1.30, [3], [257, null, '≈ 100 dias'], 'Actinídeo sintético descoberto com o einstênio e nomeado em homenagem a Enrico Fermi. É o elemento mais pesado que pode ser formado por captura de nêutrons.', { enNote: 'estimada' }],
  [101, 'Md', 'Mendelévio', null, 'actinideo', null, 1.30, [2, 3], [258, null, '≈ 51 dias'], 'Actinídeo sintético nomeado em homenagem a Dmitri Mendeleiev, o criador da tabela periódica. Produzido poucos átomos de cada vez, em aceleradores.', { enNote: 'estimada' }],
  [102, 'No', 'Nobélio', null, 'actinideo', null, 1.30, [2, 3], [259, null, '≈ 58 minutos'], 'Actinídeo sintético nomeado em homenagem a Alfred Nobel. Diferentemente da maioria dos actinídeos, seu estado de oxidação mais estável em solução é +2.', { enNote: 'estimada' }],
  [103, 'Lr', 'Laurêncio', null, 'actinideo', null, 1.30, [3], [266, null, '≈ 11 horas'], 'Último actinídeo, sintético, nomeado em homenagem a Ernest Lawrence, inventor do cíclotron. Sua configuração termina em 7p¹, e não em 6d¹, por causa de efeitos relativísticos.', { enNote: 'estimada' }],
  [104, 'Rf', 'Rutherfórdio', null, 'transicao', null, null, [4], [267, null, null], 'Primeiro elemento superpesado (transactinídeo), sintético. Experimentos com poucos átomos mostram que ele se comporta como o háfnio e o zircônio, do mesmo grupo.', { oxNote: 'Observado em experimentos com poucos átomos.' }],
  [105, 'Db', 'Dúbnio', null, 'transicao', null, null, [5], [268, null, null], 'Elemento sintético superpesado, nomeado em homenagem a Dubna (Rússia), sede de um importante laboratório de síntese de elementos.', { oxNote: 'Observado em experimentos com poucos átomos.' }],
  [106, 'Sg', 'Seabórgio', null, 'transicao', null, null, [6], [269, null, null], 'Elemento sintético nomeado em homenagem a Glenn Seaborg, que reorganizou a tabela ao propor a série dos actinídeos. Em experimentos com poucos átomos, comporta-se como o tungstênio.', { oxNote: 'Observado em experimentos com poucos átomos.' }],
  [107, 'Bh', 'Bóhrio', null, 'transicao', null, null, [7], [270, null, null], 'Elemento sintético nomeado em homenagem a Niels Bohr, autor do modelo atômico de camadas. Seus isótopos duram de segundos a minutos.', { oxNote: 'Observado em experimentos com poucos átomos.' }],
  [108, 'Hs', 'Hássio', null, 'transicao', null, null, [8], [269, null, null], 'Elemento sintético nomeado em homenagem ao estado alemão de Hesse. Forma um tetróxido volátil (HsO₄), como o ósmio, seu vizinho de grupo.', { oxNote: 'Observado em experimentos com poucos átomos.' }],
  [109, 'Mt', 'Meitnério', null, 'transicao', null, null, [], [278, null, null], 'Elemento sintético nomeado em homenagem à física Lise Meitner, uma das descobridoras da fissão nuclear. Suas propriedades químicas são apenas previstas.'],
  [110, 'Ds', 'Darmstádio', null, 'transicao', null, null, [], [281, null, null], 'Elemento sintético nomeado em homenagem à cidade de Darmstadt (Alemanha), onde foi produzido pela primeira vez. Suas propriedades são previstas teoricamente.'],
  [111, 'Rg', 'Roentgênio', null, 'transicao', null, null, [], [282, null, null], 'Elemento sintético nomeado em homenagem a Wilhelm Röntgen, descobridor dos raios X. Está no grupo do ouro; suas propriedades são previstas.'],
  [112, 'Cn', 'Copernício', null, 'transicao', null, null, [], [285, null, null], 'Elemento sintético nomeado em homenagem a Nicolau Copérnico. Está no grupo do mercúrio, e experimentos indicam que é bastante volátil.'],
  [113, 'Nh', 'Nihônio', null, 'pos-transicao', null, null, [], [286, null, null], 'Elemento sintético produzido no Japão e nomeado a partir de Nihon, “Japão” em japonês. Suas propriedades são, em grande parte, previstas.'],
  [114, 'Fl', 'Fleróvio', null, 'pos-transicao', null, null, [], [289, null, null], 'Elemento sintético nomeado em homenagem ao Laboratório Flerov (Rússia). Experimentos sugerem um metal volátil, menos reativo que o chumbo, que fica no mesmo grupo.'],
  [115, 'Mc', 'Moscóvio', null, 'pos-transicao', null, null, [], [290, null, null], 'Elemento sintético nomeado em homenagem à região de Moscou. Só foi produzido átomo a átomo, em aceleradores; suas propriedades são previstas.'],
  [116, 'Lv', 'Livermório', null, 'pos-transicao', null, null, [], [293, null, null], 'Elemento sintético nomeado em homenagem ao Laboratório Nacional Lawrence Livermore (EUA). Suas propriedades são previstas teoricamente.'],
  [117, 'Ts', 'Tenesso', null, 'halogenio', null, null, [], [294, null, null], 'Elemento sintético nomeado em homenagem ao estado do Tennessee (EUA). Está no grupo dos halogênios, mas deve se comportar de modo bem diferente do iodo.'],
  [118, 'Og', 'Oganessônio', null, 'gas-nobre', null, null, [], [294, null, null], 'O elemento mais pesado conhecido, nomeado em homenagem ao físico Yuri Oganessian. Está no grupo dos gases nobres, mas cálculos indicam que deve ser sólido e mais reativo que eles.']
];

/* Posição na tabela: período, grupo e coordenadas da grade (lantanídeos e actinídeos nas linhas de baixo). */
export function positionOf(z) {
  const periodStarts = [1, 3, 11, 19, 37, 55, 87, 119];
  let period = 1;
  while (z >= periodStarts[period]) period++;
  let group = null, series = null;
  if (z >= 57 && z <= 71) series = 'lantanideo';
  if (z >= 89 && z <= 103) series = 'actinideo';
  if (series) {
    const col = 3 + (z - (series === 'lantanideo' ? 57 : 89));
    return { period, group: null, series, row: series === 'lantanideo' ? 9 : 10, col };
  }
  if (z === 1) group = 1;
  else if (z === 2) group = 18;
  else if (period <= 3) {
    const k = z - periodStarts[period - 1];
    group = k < 2 ? k + 1 : k + 11;
  } else {
    const k = z - periodStarts[period - 1];
    if (period <= 5) group = k + 1;
    else group = k < 2 ? k + 1 : k - 13; // pula as 14 posições da série f
  }
  return { period, group, series: null, row: period, col: group };
}

export const ELEMENTS = RAW.map(([z, symbol, name, mass, category, phase, en, ox, iso, description, notes = {}]) => {
  const pos = positionOf(z);
  const [A, abundance = null, halfLife = null] = iso;
  return Object.freeze({
    z, symbol, name, mass, category, phase, en, ox, description, notes,
    ...pos,
    isotope: { A, abundance, halfLife, stable: abundance != null && halfLife == null },
    predicted: z >= 109, // classificação e propriedades previstas teoricamente
    superheavy: z >= 104
  });
});

export const bySymbol = new Map(ELEMENTS.map((e) => [e.symbol.toLowerCase(), e]));
export const byZ = (z) => ELEMENTS[z - 1];

/* ---------- textos prontos para a interface ---------- */
const num = (x, d) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

export function massText(el) {
  if (el.mass == null) return `[${el.isotope.A}]`;
  const d = (el.mass.split('.')[1] || '').length;
  return num(el.mass, d);
}
export function groupText(el) {
  if (el.series) return el.series === 'lantanideo' ? 'Série dos lantanídeos (bloco f)' : 'Série dos actinídeos (bloco f)';
  const named = NAMED_GROUPS[el.group];
  const base = `Grupo ${el.group} (família ${OLD_GROUP[el.group]})`;
  if (el.group === 1 && el.z === 1) return base;
  return named ? `${base} — ${named}` : base;
}
export const oldGroup = (g) => OLD_GROUP[g] || '';
export const groupLabel = (g) => NAMED_GROUPS[g] || '';

export function phaseText(el) {
  if (!el.phase) return 'Não determinado';
  return { s: 'Sólido', l: 'Líquido', g: 'Gasoso' }[el.phase];
}
export function oxText(el) {
  if (!el.ox.length) return el.predicted ? 'Não determinados (só previsões teóricas)' : (el.category === 'gas-nobre' ? 'Não forma compostos estáveis (0)' : 'Não determinados');
  return el.ox.map((v) => (v > 0 ? `+${v}` : `−${-v}`)).join(', ');
}
export function enText(el) {
  if (el.en == null) return el.category === 'gas-nobre' && el.z <= 18 ? 'Não definida (quase não forma ligações)' : 'Não determinada';
  const t = Number(el.en).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  return t + (el.notes.enNote ? ` (${el.notes.enNote})` : '');
}
export function abundanceText(ab) {
  if (ab == null) return '';
  if (ab === 100) return '100 %';
  if (ab >= 99.95) return '> 99,9 %';
  if (ab >= 98) return `≈ ${num(ab, 1)} %`;
  return `≈ ${Math.round(ab)} %`;
}
export function isotopeText(el) {
  const iso = el.isotope;
  const label = `${el.name}-${iso.A}`;
  if (iso.stable) {
    const why = iso.abundance === 100 ? 'único isótopo estável, presente em todos os átomos do elemento na natureza'
      : `isótopo estável mais abundante na natureza (${abundanceText(iso.abundance)} dos átomos)`;
    return { label, why };
  }
  if (iso.abundance != null) {
    return { label, why: `isótopo mais abundante na natureza (${abundanceText(iso.abundance)}); é radioativo, mas tem meia-vida de ${iso.halfLife}` };
  }
  const t = iso.halfLife ? `meia-vida de ${iso.halfLife}` : 'meia-vida curta, medida com poucos átomos';
  return { label, why: `não há isótopos estáveis: usamos o de vida mais longa conhecido (${t})${el.notes.isoNote ? '. ' + el.notes.isoNote : ''}` };
}

const fold = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
/* busca por número atômico, símbolo ou nome (sem acento); devolve a lista em ordem de relevância */
export function searchElements(query) {
  const q = fold(query);
  if (!q) return [];
  const n = Number(q.replace(/^z\s*=?\s*/, ''));
  if (Number.isInteger(n) && n >= 1 && n <= 118) return [byZ(n)];
  const exact = bySymbol.get(q);
  const scored = [];
  for (const e of ELEMENTS) {
    const name = fold(e.name), sym = e.symbol.toLowerCase();
    let s = -1;
    if (e === exact) s = 0;
    else if (name === q) s = 1;
    else if (name.startsWith(q)) s = 2;
    else if (sym.startsWith(q)) s = 3;
    else if (name.includes(q)) s = 4;
    if (s >= 0) scored.push([s, e]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].z - b[1].z).map(([, e]) => e);
}
