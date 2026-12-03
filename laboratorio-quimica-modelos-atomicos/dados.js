/* Diário dos BNs — Laboratório de Modelos Atômicos: conteúdo histórico e científico.
   Um registro por modelo (linha do tempo, painel e comparação) e as explicações das partes clicáveis. */

export const MODELS = [
  {
    id: 'dalton', name: 'Dalton', title: 'Modelo de Dalton', nickname: 'bola de bilhar', year: '1808', period: '1803–1808',
    scientist: 'John Dalton (1766–1844), químico e físico inglês',
    context: 'As leis ponderais tinham acabado de ser descobertas: a conservação da massa (Lavoisier, 1789) e as proporções definidas (Proust, 1797–1799). Faltava uma explicação para elas. Dalton retomou a ideia grega de átomo e a transformou numa teoria testável, publicada no livro “Um novo sistema de filosofia química” (1808).',
    idea: 'Toda matéria é formada por átomos: esferas maciças, indivisíveis e indestrutíveis. Os átomos de um mesmo elemento são idênticos (mesma massa); os de elementos diferentes têm massas diferentes. Compostos se formam pela união de átomos em proporções de números inteiros simples, e uma reação química só rearranja os átomos.',
    evidence: ['Lei da conservação da massa (Lavoisier)', 'Lei das proporções definidas (Proust)', 'Lei das proporções múltiplas, formulada pelo próprio Dalton (por exemplo, no CO e no CO₂ a massa de oxigênio ligada à mesma massa de carbono está na razão 1 : 2)'],
    contributions: ['Primeira teoria atômica com base experimental', 'Primeira tabela de massas atômicas relativas', 'Explicou as leis ponderais com a ideia de átomos que se rearranjam'],
    limitations: ['O átomo é divisível: tem elétrons e núcleo', 'Não explica a natureza elétrica da matéria (cargas, eletrização, eletrólise)', 'Átomos de um mesmo elemento podem ter massas diferentes (isótopos)', 'Supôs fórmulas erradas, como HO para a água'],
    simplifications: ['A cor e o brilho da esfera são só para dar forma ao objeto: no modelo, o átomo não tem cor nem textura.', 'Os tamanhos relativos dos átomos da combinação são ilustrativos.'],
    nucleus: 'Não tem', electron: 'Desconhecido (o elétron só seria descoberto em 1897)', energy: '—'
  },
  {
    id: 'thomson', name: 'Thomson', title: 'Modelo de Thomson', nickname: '“pudim de passas”', year: '1904', period: '1897–1904',
    scientist: 'Joseph John Thomson (1856–1940), físico inglês, Nobel de Física de 1906',
    context: 'Estudando os raios catódicos, Thomson mostrou em 1897 que eles são formados por partículas negativas muito mais leves que qualquer átomo e presentes em todos os materiais: os elétrons. Como os átomos são neutros, precisava existir também uma parte positiva.',
    idea: 'O átomo é uma esfera de carga positiva, distribuída de modo uniforme por todo o volume, com elétrons incrustados nela, em posições de equilíbrio (em anéis ou camadas). A carga positiva total cancela a dos elétrons, e o átomo é neutro. Não há núcleo.',
    evidence: ['Desvio dos raios catódicos por campos elétricos e magnéticos', 'Medida da razão carga/massa do elétron (1897)', 'O mesmo tipo de elétron aparece com qualquer metal no cátodo'],
    contributions: ['Mostrou que o átomo é divisível', 'Descobriu a primeira partícula subatômica, o elétron', 'Deu ao átomo uma estrutura elétrica'],
    limitations: ['Não explica os grandes desvios de partículas alfa observados por Geiger e Marsden (1909)', 'Não explica os espectros de linhas dos elementos', 'Não tem núcleo'],
    simplifications: ['A carga positiva é desenhada como um meio translúcido e sinais “+”; no modelo ela é contínua, não formada por partículas.', 'Os elétrons oscilam em torno do equilíbrio quando perturbados: Thomson atribuía a emissão de luz a vibrações assim.', 'O nome “pudim de passas” é popular; não foi dado por Thomson.'],
    nucleus: 'Não tem', electron: 'Partículas incrustadas na esfera positiva, em equilíbrio', energy: 'Não quantizada'
  },
  {
    id: 'rutherford', name: 'Rutherford', title: 'Modelo de Rutherford', nickname: 'modelo nuclear', year: '1911', period: '1909–1911',
    scientist: 'Ernest Rutherford (1871–1937), físico neozelandês, Nobel de Química de 1908',
    context: 'Em 1909, Hans Geiger e Ernest Marsden, alunos de Rutherford, lançaram partículas alfa contra uma lâmina finíssima de ouro. A maioria atravessou quase sem desvio, mas algumas foram muito desviadas e cerca de uma em cada 8 000 chegou a voltar. Pelo modelo de Thomson, isso seria impossível.',
    idea: 'Quase toda a massa e toda a carga positiva estão num núcleo minúsculo e denso no centro do átomo. Os elétrons ficam ao redor, numa região enorme e praticamente vazia: o átomo é dezenas de milhares de vezes maior que o núcleo.',
    evidence: ['Experimento da lâmina de ouro (Geiger e Marsden, 1909)', 'A fórmula de espalhamento de Rutherford (1911) previu como o número de partículas desviadas varia com o ângulo, confirmado por Geiger e Marsden em 1913'],
    contributions: ['Descoberta do núcleo atômico', 'Mostrou que o átomo é quase todo espaço vazio', 'Abriu caminho para a descoberta do próton (Rutherford, 1919) e do nêutron (Chadwick, 1932)'],
    limitations: ['Pelo eletromagnetismo clássico, um elétron girando irradiaria energia e cairia no núcleo em uma fração de segundo: o átomo seria instável', 'Não explica os espectros de linhas', 'Não diz como os elétrons se organizam'],
    simplifications: ['As trajetórias dos elétrons são ilustrativas: Rutherford não definiu como eles se movem.', 'Na escala ilustrativa, o núcleo aparece milhares de vezes maior que o real. Use “Proporção real” para ver a diferença.', 'Na lâmina de ouro, distâncias e chance de grandes desvios estão exageradas para que possam ser vistas.', 'O núcleo é desenhado com prótons e nêutrons, a descrição atual: em 1911 eles ainda não tinham sido identificados.'],
    nucleus: 'Sim: pequeno, denso e positivo', electron: 'Ao redor do núcleo, sem organização definida', energy: 'Não quantizada'
  },
  {
    id: 'bohr', name: 'Bohr', title: 'Modelo de Bohr', nickname: 'órbitas quantizadas', year: '1913', period: '1913',
    scientist: 'Niels Bohr (1885–1962), físico dinamarquês, Nobel de Física de 1922',
    context: 'O modelo de Rutherford era instável pela física clássica. Ao mesmo tempo, a luz do hidrogênio aquecido mostrava só algumas cores (linhas), descritas por fórmulas de Balmer (1885) e Rydberg (1888). Bohr juntou o núcleo de Rutherford às ideias quânticas de Planck (1900) e Einstein (1905).',
    idea: 'O elétron só pode ocupar certas órbitas circulares, chamadas estados estacionários, cada uma com uma energia definida. Nelas ele não emite energia. Ao passar de uma órbita para outra, o átomo absorve ou emite um fóton cuja energia é exatamente a diferença entre os níveis: ΔE = h·f.',
    evidence: ['Calcula as linhas do espectro do hidrogênio (séries de Lyman, Balmer, Paschen…)', 'Calcula a constante de Rydberg a partir de constantes fundamentais', 'Explica a energia de ionização do hidrogênio (13,6 eV)'],
    contributions: ['Quantização da energia no átomo', 'Níveis de energia e transições eletrônicas', 'Origem da ideia de camadas eletrônicas (K, L, M…)'],
    limitations: ['Só dá resultados exatos para o hidrogênio e íons com um elétron', 'Não explica a estrutura fina das linhas, suas intensidades nem as ligações químicas', 'Supõe trajetórias definidas, o que contraria o princípio da incerteza (1927)'],
    simplifications: ['As velocidades dos elétrons nas órbitas são ilustrativas (no modelo, o período cresce com n³).', 'O salto entre órbitas é instantâneo: o elétron não percorre o caminho entre elas.', 'Para elementos além do hidrogênio, a distribuição 2-8-8-2 é a das camadas dos livros, não um cálculo do modelo de Bohr.', 'Os nêutrons do núcleo só foram descobertos em 1932; aparecem aqui como na descrição atual.'],
    nucleus: 'Sim', electron: 'Em órbitas circulares permitidas, com energia quantizada', energy: 'Quantizada (níveis n = 1, 2, 3…)'
  },
  {
    id: 'sommerfeld', name: 'Sommerfeld', title: 'Modelo de Sommerfeld', nickname: 'órbitas elípticas', year: '1916', period: '1915–1916',
    scientist: 'Arnold Sommerfeld (1868–1951), físico alemão',
    context: 'Com espectroscópios melhores, viu-se que cada linha do hidrogênio é, na verdade, um grupo de linhas muito próximas (a estrutura fina). O modelo de Bohr, só com órbitas circulares, não explicava isso.',
    idea: 'Para cada nível n existem n órbitas permitidas: uma circular e as outras elípticas, com o núcleo num dos focos. Elas são numeradas por um segundo número quântico, k = 1, 2, …, n: quanto menor k, mais achatada a elipse. Os diferentes k são a origem dos subníveis (s, p, d, f; na notação atual, l = k − 1). Com a relatividade, as elipses precessionam e as energias se separam ligeiramente.',
    evidence: ['Estrutura fina das linhas espectrais do hidrogênio', 'Fórmula da estrutura fina, com a constante α ≈ 1/137 introduzida por Sommerfeld'],
    contributions: ['Segundo número quântico: subníveis de energia', 'Primeira correção relativística na física atômica', 'Quantização espacial das órbitas (com Debye, 1916)'],
    limitations: ['Continua com trajetórias definidas', 'Falha para átomos com muitos elétrons', 'Não inclui o spin do elétron', 'Foi substituído pela mecânica quântica (1925–1927)'],
    simplifications: ['As órbitas elípticas são um modelo histórico, não a forma dos orbitais atuais.', 'A precessão relativística aparece muito exagerada para ser visível.', 'Os tamanhos seguem a = n² (em raios de Bohr); as velocidades são ilustrativas, mas respeitam a 2ª lei de Kepler (mais rápido perto do núcleo).'],
    nucleus: 'Sim', electron: 'Em órbitas circulares e elípticas permitidas', energy: 'Quantizada, com subníveis'
  },
  {
    id: 'quantico', name: 'Quântico', title: 'Modelo quântico atual', nickname: 'orbitais', year: '1926', period: '1924–1928',
    scientist: 'Louis de Broglie (1924), Werner Heisenberg (1925–1927), Erwin Schrödinger (1926), Max Born (1926), Wolfgang Pauli (1925), Paul Dirac (1928) e outros',
    context: 'De Broglie propôs que o elétron também se comporta como onda (1924). Schrödinger escreveu a equação dessa onda (1926), Born mostrou que ela dá a probabilidade de encontrar o elétron e Heisenberg mostrou que posição e velocidade não podem ser conhecidas juntas com precisão total (1927).',
    idea: 'O elétron é descrito por uma função de onda ψ. Não há trajetória: |ψ|² dá a probabilidade de encontrar o elétron em cada região. Um orbital é uma dessas funções, identificada pelos números quânticos n, l e m; cada orbital comporta no máximo 2 elétrons, com spins opostos (Pauli).',
    evidence: ['Difração de elétrons (Davisson e Germer; G. P. Thomson, 1927)', 'Espectros de átomos com vários elétrons e efeito Zeeman', 'A forma da tabela periódica e as ligações químicas'],
    contributions: ['Base de toda a química moderna: orbitais, ligações e geometria das moléculas', 'Explica a tabela periódica pela distribuição eletrônica', 'Base de tecnologias como laser, semicondutores e ressonância magnética'],
    limitations: ['A equação só tem solução exata para o hidrogênio e íons com um elétron: os outros átomos exigem aproximações', 'Pequenos efeitos (como o desvio de Lamb) só aparecem na eletrodinâmica quântica, uma teoria mais completa'],
    simplifications: ['As nuvens mostram orbitais do hidrogênio (Z = 1), calculados exatamente; nos outros átomos as formas são parecidas, mas os tamanhos mudam.', 'Azul e laranja indicam o sinal (fase) da função de onda, não carga elétrica.', 'A nuvem é uma distribuição de probabilidade: não é matéria nem o caminho do elétron.', 'O núcleo aparece só como referência, muito fora de escala.'],
    nucleus: 'Sim', electron: 'Função de onda: orbitais (regiões de probabilidade)', energy: 'Quantizada (n, l, m, spin)'
  }
];
export const modelById = (id) => MODELS.find((m) => m.id === id);
export const modelIndex = (id) => MODELS.findIndex((m) => m.id === id);

/* explicações curtas das partes clicáveis */
export const PARTS = {
  esfera: { title: 'Átomo de Dalton', text: 'Esfera maciça e indivisível, sem partes internas. Para Dalton, átomos do mesmo elemento são idênticos e não podem ser criados, destruídos nem divididos.' },
  corte: { title: 'Interior maciço', text: 'Cortando o átomo de Dalton, não aparece nada por dentro: ele é uniforme e sem estrutura. Essa ideia caiu com a descoberta do elétron (1897).' },
  combinacao: { title: 'Combinação de átomos', text: 'Para Dalton, compostos são átomos unidos em proporções simples. O carbono forma dois óxidos: num, 1 carbono para 1 oxigênio; no outro, 1 para 2 — a lei das proporções múltiplas.' },
  'esfera-positiva': { title: 'Esfera de carga positiva', text: 'No modelo de Thomson, a carga positiva preenche todo o volume do átomo de forma uniforme. Ela atrai os elétrons para o centro, enquanto eles se repelem entre si.' },
  'eletron-thomson': { title: 'Elétron', text: 'Partícula negativa cerca de 1 836 vezes mais leve que o átomo de hidrogênio. No modelo de Thomson, fica parada numa posição de equilíbrio dentro da esfera positiva e oscila se for perturbada.' },
  nucleo: { title: 'Núcleo', text: 'Concentra mais de 99,9% da massa e toda a carga positiva do átomo, mas ocupa um volume minúsculo: seu diâmetro é dezenas de milhares de vezes menor que o do átomo.' },
  proton: { title: 'Próton', text: 'Partícula do núcleo com carga positiva (+1). O número de prótons, chamado número atômico (Z), define o elemento químico.' },
  neutron: { title: 'Nêutron', text: 'Partícula do núcleo sem carga elétrica, com massa quase igual à do próton. Descoberto por James Chadwick em 1932; ajuda a manter o núcleo coeso.' },
  'eletron-rutherford': { title: 'Elétron', text: 'No modelo de Rutherford, os elétrons ficam ao redor do núcleo, a grande distância. As trajetórias desenhadas são ilustrativas: o modelo não dizia como eles se movem.' },
  vazio: { title: 'Espaço vazio', text: 'Quase todo o volume do átomo não tem matéria: por isso a maioria das partículas alfa atravessou a lâmina de ouro sem desviar.' },
  'eletron-bohr': { title: 'Elétron', text: 'No modelo de Bohr, o elétron fica numa órbita permitida, com energia definida, e não emite energia enquanto permanece nela. Clique nele e escolha um nível para fazer uma transição.' },
  orbita: { title: 'Órbita (camada / nível de energia)', text: 'Trajetória circular permitida, de raio rₙ = n²·a₀ e energia Eₙ = −13,6 eV/n² no hidrogênio. Quanto maior n, mais longe do núcleo e maior (menos negativa) a energia. Uma órbita não é um orbital.' },
  foton: { title: 'Fóton', text: 'Pacote de energia luminosa. Sua energia é exatamente a diferença entre os dois níveis da transição (ΔE = h·f), e por isso cada transição tem uma cor (comprimento de onda) própria.' },
  elipse: { title: 'Órbita elíptica', text: 'No modelo de Sommerfeld, para cada nível n existem n órbitas: k = n é circular e as outras são elipses, tanto mais achatadas quanto menor k. Todas do mesmo n têm o mesmo semieixo maior e, sem a relatividade, a mesma energia.' },
  foco: { title: 'Núcleo no foco', text: 'Como os planetas em torno do Sol, o elétron percorre a elipse com o núcleo num dos focos, mais rápido quando passa perto dele (2ª lei de Kepler).' },
  'orbita-bohr': { title: 'Órbita de Bohr para comparar', text: 'Círculo de mesmo nível n do modelo de Bohr. A órbita circular de Sommerfeld (k = n) coincide com ele.' },
  nuvem: { title: 'Nuvem de probabilidade', text: 'Mostra |ψ|², a probabilidade de encontrar o elétron em cada região. Mais densa, mais provável. Não é uma nuvem de matéria nem o caminho do elétron: é uma distribuição de probabilidade.' },
  superficie: { title: 'Superfície de contorno', text: 'Região que contém 90% da probabilidade de encontrar o elétron. É o desenho de orbital dos livros de Química.' },
  no: { title: 'Nó', text: 'Superfície onde a função de onda muda de sinal e a probabilidade de encontrar o elétron é zero. Nós radiais são esferas (n − l − 1); nós angulares são planos ou cones (l).' },
  orbital: { title: 'Orbital', text: 'Função de onda de um elétron, definida pelos números quânticos n (nível), l (subnível: s, p, d, f) e m (orientação). Cada orbital comporta até 2 elétrons. Orbital não é órbita: não há trajetória.' },
  alfa: { title: 'Partícula alfa', text: 'Núcleo de hélio (2 prótons e 2 nêutrons), com carga +2, emitido por materiais radioativos. Foi o “projétil” do experimento de Geiger e Marsden.' }
};

/* experiências guiadas: cada etapa é conferida pelo laboratório a partir dos eventos do modelo */
export const EXPERIMENTS = [
  {
    id: 1, model: 'thomson', title: 'A estrutura do átomo de Thomson',
    intro: 'Os elétrons ficam onde a atração da esfera positiva (para o centro) equilibra a repulsão entre eles. Mude o número de elétrons e veja como eles se arrumam.',
    steps: [
      { key: 'n2', text: 'Deixe o átomo com 2 elétrons: cada um fica na metade do caminho entre o centro e a borda.' },
      { key: 'n8', text: 'Aumente para 8 ou mais elétrons e observe a camada que se forma.' },
      { key: 'perturbar', text: 'Clique em “Perturbar” e acompanhe os elétrons oscilando até voltar ao equilíbrio.' },
      { key: 'parte-esfera', text: 'Clique na esfera positiva para ver o que ela representa.' }
    ],
    conclusion: 'No modelo de Thomson, não há núcleo: a carga positiva ocupa todo o átomo. Thomson esperava que as vibrações dos elétrons explicassem a luz emitida pelos átomos — o que não funcionou.'
  },
  {
    id: 2, model: 'rutherford', title: 'O núcleo de Rutherford',
    intro: 'O núcleo é minúsculo: se o átomo fosse um estádio de futebol, o núcleo seria uma bolinha de gude no meio do gramado. Compare a escala e depois repita o experimento da lâmina de ouro.',
    steps: [
      { key: 'real', text: 'Ative “Proporção real” e procure o núcleo.' },
      { key: 'viagem', text: 'Faça a “Viagem até o núcleo” e acompanhe a escala.' },
      { key: 'lamina-thomson', text: 'Na lâmina de ouro, use átomos de Thomson: nenhuma partícula volta.' },
      { key: 'lamina-rutherford', text: 'Troque para átomos de Rutherford e espere uma partícula ser desviada mais de 90°.' }
    ],
    conclusion: 'Só uma carga concentrada num núcleo minúsculo produz desvios grandes. Por isso a maioria das partículas atravessa, e raríssimas voltam.'
  },
  {
    id: 3, model: 'bohr', title: 'Os níveis de energia de Bohr',
    intro: 'No hidrogênio, o elétron só muda de nível absorvendo ou emitindo um fóton com a energia exata da diferença. Selecione o elétron e escolha o nível de destino.',
    steps: [
      { key: 'selecionar', text: 'Clique no elétron para selecioná-lo.' },
      { key: 'absorver', text: 'Faça o elétron absorver energia e subir de nível.' },
      { key: 'balmer-vermelho', text: 'Produza a linha vermelha do hidrogênio: emissão de n = 3 para n = 2 (656 nm).' },
      { key: 'lyman', text: 'Produza uma linha ultravioleta: qualquer emissão que termine em n = 1 (série de Lyman).' }
    ],
    conclusion: 'Cada transição tem uma energia fixa; por isso o hidrogênio emite só algumas cores. A absorção leva o elétron para um nível mais alto; a emissão devolve a energia como luz.'
  },
  {
    id: 4, model: 'quantico', title: 'Conhecendo os orbitais',
    intro: 'Os orbitais s, p e d têm formas diferentes. Observe a nuvem, a superfície de 90% e os nós, onde a probabilidade é zero.',
    steps: [
      { key: 'ver-1s', text: 'Veja o orbital 1s: esférico, sem nós.' },
      { key: 'ver-p', text: 'Escolha um orbital p: dois lobos separados por um plano nodal.' },
      { key: 'ver-d', text: 'Escolha um orbital d: quatro lobos (ou o dz², com um anel).' },
      { key: 'ver-2s', text: 'Veja o 2s com os nós ligados: há uma esfera nodal por dentro.' }
    ],
    conclusion: 'A forma vem do número quântico l (s esférico, p com dois lobos, d com quatro); os nós radiais crescem com n. A nuvem é probabilidade, não trajetória.'
  }
];

/* o que levou de cada modelo ao seguinte (usado na comparação) */
export const STEPS = {
  'dalton>thomson': 'A descoberta do elétron (1897) mostrou que o átomo não é indivisível: ele tem partes com carga elétrica.',
  'thomson>rutherford': 'A lâmina de ouro (1909) mostrou que a carga positiva não está espalhada: ela se concentra num núcleo minúsculo.',
  'rutherford>bohr': 'O espectro de linhas do hidrogênio levou à ideia de que o elétron só pode ter certas energias (órbitas estacionárias).',
  'bohr>sommerfeld': 'A estrutura fina das linhas levou às órbitas elípticas e a um segundo número quântico, origem dos subníveis.',
  'sommerfeld>quantico': 'A natureza ondulatória do elétron eliminou as trajetórias: entram a função de onda e os orbitais de probabilidade.'
};
export function changesBetween(a, b) {
  const ids = MODELS.map((m) => m.id);
  let i = ids.indexOf(a), j = ids.indexOf(b);
  if (i === j) return [];
  const forward = i < j;
  if (!forward) [i, j] = [j, i];
  const out = [];
  for (let k = i; k < j; k++) out.push(STEPS[`${ids[k]}>${ids[k + 1]}`]);
  return out;
}

/* pares sugeridos para comparar */
export const PAIRS = [['dalton', 'thomson'], ['thomson', 'rutherford'], ['rutherford', 'bohr'], ['bohr', 'sommerfeld'], ['sommerfeld', 'quantico']];
export const COMPARE_ROWS = [
  ['Ano', (m) => m.period],
  ['Cientista', (m) => m.scientist],
  ['Ideia central', (m) => m.idea],
  ['Núcleo', (m) => m.nucleus],
  ['Elétron', (m) => m.electron],
  ['Energia', (m) => m.energy],
  ['Evidências', (m) => m.evidence.join('; ')],
  ['Avanços', (m) => m.contributions.join('; ')],
  ['Limitações', (m) => m.limitations.join('; ')]
];
