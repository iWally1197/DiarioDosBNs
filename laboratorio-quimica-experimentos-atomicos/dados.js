/* Diário dos BNs — Laboratório de Experimentos Atômicos: textos das estações (sem desenho). */
export const ESTACOES = [
  {
    id: 'thomson', nome: 'Raios catódicos', cientista: 'J. J. Thomson', ano: 1897,
    resumo: 'Um feixe de elétrons, acelerado no vácuo, é desviado por campos elétrico e magnético. Equilibrando os dois, Thomson mediu a razão carga/massa do elétron.',
    acontece: [
      'O cátodo aquecido libera elétrons. A diferença de potencial entre cátodo e ânodo acelera esses elétrons: cada um ganha a energia eV, então a velocidade é v = √(2eV/m).',
      'Só passam os elétrons alinhados com o furo do ânodo e com o colimador. Os outros batem no metal e param ali: é a corrente que o ânodo recolhe.',
      'Entre as placas, o campo elétrico puxa os elétrons (carga negativa) para a placa positiva. Fora das placas não há força: o feixe segue em linha reta até a tela fluorescente, que brilha onde é atingida.',
      'As bobinas criam um campo magnético perpendicular ao feixe. A força magnética (qv × B) também desvia o feixe. Quando a força elétrica e a magnética se anulam, eE = evB, e a velocidade é v = E/B.'
    ],
    porque: 'O desvio era o mesmo para qualquer gás ou metal do cátodo: os “raios” eram partículas iguais, com carga negativa e uma razão e/m cerca de 1 800 vezes maior que a do íon de hidrogênio. Thomson concluiu que os átomos têm partes menores e mais leves que eles: os elétrons.',
    simplificacoes: [
      'Campos uniformes só entre as placas, sem efeito de borda; o campo das bobinas ocupa a mesma região.',
      'Movimento não relativístico: até 5 kV, a velocidade fica abaixo de 14 % da luz e o erro é menor que 1 %.',
      'Câmera lenta: 1 s na tela corresponde a 10 ns no tubo. Cada ponto luminoso representa um grande número de elétrons; os elétrons não são bolinhas visíveis.',
      'Não há eletrodo de foco: o feixe é formado só pelos furos (por isso a maior parte dos elétrons para no ânodo).',
      'O vidro não é atravessado: elétrons que o atingem param e fazem o vidro brilhar levemente, como nos tubos reais.'
    ],
    partes: {
      catodo: { title: 'Cátodo aquecido', text: 'Eletrodo negativo. Aquecido pelo filamento, libera elétrons (emissão termiônica) com energia de alguns décimos de elétron-volt.' },
      anodo: { title: 'Ânodo com furo', text: 'Eletrodo positivo. Acelera os elétrons; só os que passam pelo furo central seguem adiante. Os demais são absorvidos pelo metal.' },
      colimador: { title: 'Colimador', text: 'Segundo disco com furo: deixa passar só um feixe estreito e paralelo.' },
      placas: { title: 'Placas defletoras', text: 'Duas chapas paralelas com tensão entre elas: criam um campo elétrico E = V/d que desvia o feixe.' },
      bobinas: { title: 'Bobinas de Helmholtz', text: 'Duas bobinas iguais, separadas pelo próprio raio, criam um campo magnético quase uniforme entre elas.' },
      tela: { title: 'Tela fluorescente', text: 'Camada de material que emite luz quando atingida por elétrons. A posição do ponto luminoso mostra o desvio.' },
      vidro: { title: 'Tubo de vidro com vácuo', text: 'O ar foi retirado para que os elétrons não colidam com moléculas de gás. O vidro é um obstáculo sólido: os elétrons não o atravessam.' },
      fonteAT: { title: 'Fonte de alta tensão', text: 'Mantém a diferença de potencial entre cátodo e ânodo (centenas a milhares de volts).' }
    },
    roteiro: [
      { chave: 'tensao', texto: 'Mude a tensão de aceleração e veja a velocidade dos elétrons mudar.' },
      { chave: 'desvio', texto: 'Aplique tensão nas placas e observe o ponto luminoso subir ou descer.' },
      { chave: 'placa', texto: 'Com pouca aceleração e muita tensão nas placas, faça o feixe bater numa placa.' },
      { chave: 'equilibrio', texto: 'Use “Equilibrar E e B”: o feixe volta ao centro e o painel calcula e/m.' },
      { chave: 'medida', texto: 'Registre medidas e compare com a reta prevista no gráfico.' }
    ]
  },
  {
    id: 'millikan', nome: 'Gota de óleo', cientista: 'R. A. Millikan', ano: 1909,
    resumo: 'Gotas microscópicas de óleo, eletrizadas, caem entre duas placas. Medindo como elas sobem e descem com o campo elétrico, Millikan mostrou que a carga elétrica vem em múltiplos de um valor mínimo: a carga do elétron.',
    acontece: [
      'Sem campo, a gota cai: o peso (menos o empuxo do ar) é equilibrado pelo atrito do ar, e ela atinge rapidamente uma velocidade constante (terminal), dada pela lei de Stokes.',
      'Da velocidade de queda sai o raio da gota e, portanto, a sua massa.',
      'Com a tensão ligada, o campo elétrico E = V/d empurra a gota (que tem carga) para cima. Medindo a nova velocidade, sai a carga q.',
      'As cargas medidas nunca têm um valor qualquer: são sempre múltiplos inteiros de cerca de 1,6 × 10⁻¹⁹ C.'
    ],
    porque: 'A carga elétrica é quantizada: um corpo só ganha ou perde elétrons inteiros. Por isso toda carga medida é q = n·e, com n inteiro. Millikan obteve e com precisão de cerca de 1 %.',
    simplificacoes: [
      'A gota atinge a velocidade terminal em cerca de 10 microssegundos: a simulação usa sempre a velocidade terminal.',
      'Arrasto de Stokes com a correção de Cunningham (as gotas têm raio parecido com o livre caminho médio das moléculas do ar).',
      'O movimento browniano (os empurrões das moléculas do ar) é incluído pela difusão de Stokes–Einstein: ele espalha as medidas, como no experimento real.',
      'O campo entre as placas é uniforme. A imagem do microscópio aparece sem inversão (no aparelho real ela fica de cabeça para baixo).',
      'O raio e a carga de cada gota são sorteados quando ela é borrifada; o que você mede vem só do movimento dela.'
    ],
    partes: {
      placas: { title: 'Placas paralelas', text: 'Discos de metal separados por 16 mm. A tensão entre eles cria o campo elétrico que age sobre a gota.' },
      atomizador: { title: 'Atomizador', text: 'Borrifa uma névoa de gotas de óleo. O atrito na saída do bico deixa as gotas eletrizadas.' },
      microscopio: { title: 'Microscópio', text: 'Tem uma escala na ocular para medir quanto a gota anda e em quanto tempo.' },
      lampada: { title: 'Lâmpada', text: 'Ilumina as gotas de lado: elas aparecem como pontos brilhantes sobre fundo escuro.' },
      raiosx: { title: 'Fonte de raios X', text: 'Ioniza o ar: as gotas podem ganhar ou perder elétrons, e a carga muda de repente.' },
      camara: { title: 'Câmara', text: 'Protege o espaço entre as placas de correntes de ar e de variações de temperatura.' }
    },
    roteiro: [
      { chave: 'borrifar', texto: 'Borrife as gotas e escolha uma delas na ocular.' },
      { chave: 'parar', texto: 'Ajuste a tensão até a gota escolhida ficar parada.' },
      { chave: 'medir', texto: 'Use “Medir esta gota” (queda e subida) em várias gotas.' },
      { chave: 'raiosx', texto: 'Ligue os raios X e veja a carga da gota mudar de repente.' },
      { chave: 'quantizacao', texto: 'Com 5 medidas ou mais, veja as cargas se agruparem em múltiplos de e.' }
    ]
  },
  {
    id: 'rutherford', nome: 'Lâmina de ouro', cientista: 'Geiger, Marsden e Rutherford', ano: 1909,
    resumo: 'Partículas alfa atravessam uma lâmina finíssima de ouro. Quase todas passam direto, mas algumas são desviadas muito, e raríssimas voltam: a carga positiva do átomo está concentrada num núcleo minúsculo.',
    acontece: [
      'A fonte radioativa emite partículas alfa (núcleos de hélio, carga +2e). O bloco de chumbo e o colimador deixam sair só um feixe estreito.',
      'A lâmina tem cerca de 0,4 μm: mais de mil camadas de átomos. Cada partícula passa perto de muitos núcleos.',
      'Como o núcleo é minúsculo, quase sempre a partícula passa longe de todos eles e é desviada só um pouco (cerca de 1°).',
      'Quando passa muito perto de um núcleo (parâmetro de impacto pequeno), a repulsão elétrica é enorme e o desvio é grande: θ = 2·arctg(d / 2b).',
      'Um detector de sulfeto de zinco, girando ao redor da lâmina, pisca a cada partícula que o atinge: contam-se os clarões em cada ângulo.'
    ],
    porque: 'Se a carga positiva estivesse espalhada pelo átomo (modelo de Thomson), a força seria fraca e nenhuma partícula voltaria. Só uma carga concentrada num núcleo cerca de 20 000 vezes menor que o átomo produz desvios grandes. Como o núcleo ocupa uma fração ínfima do volume, a maioria das partículas atravessa a lâmina quase sem desvio.',
    simplificacoes: [
      'Câmara 3D: esquema fora de escala. Núcleos e desvios estão ampliados (a máxima aproximação, cerca de 250 vezes) para poderem ser vistos; no ouro real, só cerca de 1 em cada 8 000 partículas voltava. As trajetórias são integradas com a força de Coulomb dentro de cada átomo.',
      'Cada partícula sofre um desvio único, causado pelo núcleo mais próximo da sua reta; o parâmetro de impacto é sorteado pela densidade real de núcleos da lâmina.',
      'A soma dos milhares de desvios pequenos (espalhamento múltiplo) entra como uma distribuição gaussiana pela fórmula de Highland.',
      'O núcleo fica parado (é 49 vezes mais pesado que a alfa); a perda de energia na lâmina e o efeito dos elétrons são desprezados.',
      'Escalas: na bancada, as trajetórias desenhadas são as das partículas que chegaram ao detector, em tamanho do aparelho; na ampliação, o núcleo e as trajetórias estão em femtômetros (10⁻¹⁵ m), e a borda do átomo fica milhares de vezes além da vista.',
      'O tempo pode ser acelerado: a contagem usa as mesmas probabilidades, só que mais partículas por segundo.'
    ],
    partes: {
      fonte: { title: 'Fonte radioativa', text: 'Pequena amostra (por exemplo, polônio-210) dentro de um bloco de chumbo. Emite partículas alfa de energia definida. Aqui ela é só representada: não há nenhum risco.' },
      colimador: { title: 'Colimador de chumbo', text: 'Fenda estreita que seleciona um feixe fino de partículas, todas na mesma direção.' },
      lamina: { title: 'Lâmina de ouro', text: 'Ouro batido até cerca de 0,4 μm de espessura (umas 1 400 camadas de átomos). O ouro foi escolhido por poder ser laminado tão fino.' },
      detector: { title: 'Tela de sulfeto de zinco', text: 'Cada partícula alfa que a atinge produz um clarão minúsculo. Geiger e Marsden contavam os clarões olhando pelo microscópio.' },
      microscopio: { title: 'Microscópio giratório', text: 'Preso a um braço que gira em torno da lâmina, para contar as partículas em cada ângulo de desvio.' },
      camara: { title: 'Câmara de vácuo', text: 'Sem ar, as partículas alfa não perdem energia nem são desviadas por moléculas de gás antes de chegar à lâmina.' },
      alfa: { title: 'Partícula alfa', text: 'Núcleo de hélio-4: dois prótons e dois nêutrons, carga +2e. A câmera acompanha a partícula em que você clicar.' },
      nucleo: { title: 'Núcleo de ouro', text: 'Raio de cerca de 7 fm, com carga +79e. Concentra quase toda a massa do átomo num volume minúsculo.' }
    },
    roteiro: [
      { chave: 'feixe', texto: 'Ligue o feixe e observe: quase todas as partículas seguem em frente.' },
      { chave: 'angulo', texto: 'Gire o detector para ângulos maiores e compare as contagens.' },
      { chave: 'volta', texto: 'Acelere o tempo e registre uma partícula desviada mais de 90°.' },
      { chave: 'ampliar', texto: 'Abra a ampliação da região do núcleo e mude o parâmetro de impacto.' },
      { chave: 'curva', texto: 'Registre contagens em vários ângulos e compare com a curva de Rutherford.' }
    ]
  },
  {
    id: 'bohr', nome: 'Espectro do hidrogênio', cientista: 'N. Bohr', ano: 1913,
    resumo: 'O hidrogênio excitado emite luz só em alguns comprimentos de onda. Bohr explicou as linhas com níveis de energia: cada fóton tem exatamente a energia da diferença entre dois níveis.',
    acontece: [
      'No tubo de descarga, elétrons acelerados se chocam com os átomos de hidrogênio e os deixam em níveis de energia mais altos.',
      'O átomo excitado volta a níveis mais baixos em nanossegundos, emitindo um fóton com energia ΔE = Eᵢ − E_f = hc/λ.',
      'Como os níveis são discretos (Eₙ = −13,6 eV/n²), só aparecem algumas linhas: o espectro de linhas. As que terminam no nível 2 (série de Balmer) são visíveis.',
      'Um fóton só é absorvido se tiver a energia exata de uma transição a partir do nível em que o elétron está; senão, ele passa sem interagir.'
    ],
    porque: 'A energia do elétron no átomo é quantizada. No modelo de Bohr (1913), o elétron ocuparia órbitas circulares de raio n²a₀ e saltaria entre elas. Na descrição quântica atual não há órbita nem trajetória: o elétron é descrito por um orbital (distribuição de probabilidade), mas as energias do hidrogênio são as mesmas — por isso as linhas previstas por Bohr estão corretas.',
    simplificacoes: [
      'Níveis de 1 a 6, sem estrutura fina (a separação das linhas por efeitos relativísticos e de spin é menor que 0,02 nm).',
      'A probabilidade de cada decaimento usa os coeficientes de Einstein do hidrogênio (média sobre os subníveis), do banco de dados do NIST.',
      'Na descarga, a chance de excitar cada nível cai com 1/n³ (uma aproximação das seções de choque).',
      'Câmera lenta: os tempos de vida reais (de 2 a 70 ns) aparecem como frações de segundo.',
      'A largura real das linhas (~0,01 nm) é menor que o passo do seletor do laser (0,1 nm): a absorção aceita ±0,15 nm.'
    ],
    partes: {
      tubo: { title: 'Tubo de descarga', text: 'Tubo de vidro com hidrogênio a baixa pressão. A alta tensão produz uma descarga elétrica que excita os átomos; a mistura das linhas dá a cor rosada.' },
      fonte: { title: 'Fonte de alta tensão', text: 'Alguns milhares de volts entre os eletrodos do tubo mantêm a descarga.' },
      espectroscopio: { title: 'Espectroscópio de rede', text: 'Uma rede de difração separa a luz pelo comprimento de onda: sen θ = λ/d. Cada linha aparece numa posição.' },
      anteparo: { title: 'Anteparo do espectro', text: 'Onde as linhas são vistas. As linhas ultravioleta (Lyman) e infravermelhas (Paschen) são registradas por sensores, porque o olho não as vê.' },
      laser: { title: 'Laser sintonizável', text: 'Emite fótons de um único comprimento de onda, escolhido por você. Serve para testar a absorção.' },
      atomo: { title: 'Representação do átomo', text: 'Ampliação de um átomo de hidrogênio. Alterne entre a órbita do modelo de Bohr (histórico) e a nuvem de probabilidade da descrição quântica.' }
    },
    roteiro: [
      { chave: 'descarga', texto: 'Ligue a descarga e veja as linhas aparecerem no espectro.' },
      { chave: 'balmer', texto: 'Encontre as quatro linhas visíveis de Balmer (656, 486, 434 e 410 nm).' },
      { chave: 'absorcao', texto: 'No modo átomo único, faça o átomo absorver um fóton do laser.' },
      { chave: 'passa', texto: 'Tente um comprimento de onda que não corresponde a nenhuma transição: o fóton passa.' },
      { chave: 'rydberg', texto: 'Registre linhas e veja a reta que dá a constante de Rydberg.' }
    ]
  }
];
export const estacao = (id) => ESTACOES.find((e) => e.id === id) || ESTACOES[0];
