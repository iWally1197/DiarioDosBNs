/* Tutorial — Laboratório de Relatividade Geral (/laboratorio-relatividade-geral/). Controles conferidos na página. */
const corpos = () => window.__rg?.sim?.mundo?.quantidade ?? 0;
export default {
  id: 'relatividade-geral',
  nome: 'Relatividade geral — construa seu próprio universo',
  resumo: 'Monte um universo em 3D com estrelas, planetas e buracos negros, veja a malha do espaço-tempo se curvar e lance luz e partículas pelas geodésicas.',
  botao: { seletor: '#rg-tela-cheia', onde: 'antes' },
  passos: [
    { titulo: 'O universo 3D', alvo: '#rg-canvas', texto: 'Este é o seu universo. A malha mostra como a massa curva o espaço-tempo. Ela é uma analogia visual, não uma membrana de verdade.' },
    { titulo: 'O menu de painéis', alvo: '.pnl-trilho', texto: 'À esquerda da cena fica o menu: cada ícone abre um painel (Construir, Universo, Propriedades, Espaço-tempo…). Só um painel fica aberto por vez.' },
    { titulo: 'O Construtor do Universo', alvo: '.pnl-categoria[data-categoria="construir"]', texto: 'Os corpos celestes ficam no painel Construir, organizados por categoria.',
      acao: { tipo: 'clique', pedido: 'abra o painel Construir.' }, feito: 'Aqui estão as estrelas, os planetas e os corpos compactos, com massa e raio típicos.' },
    { titulo: 'Coloque um corpo celeste', alvo: '#rg-catalogo', texto: 'Arraste um corpo do catálogo até a malha. Pelo teclado: chegue a um item com Tab e aperte Enter.',
      seNaoVisivel: 'O catálogo fica no painel Construir. Volte um passo para abri-lo, ou pule esta etapa.',
      acao: { tipo: 'condicao', antes: corpos, condicao: (n0) => corpos() > n0, pedido: 'coloque um corpo celeste no universo.' },
      feito: 'O corpo entrou no universo e a malha afundou ao redor dele: quanto mais massa e menor o raio, mais funda a curvatura.' },
    { titulo: 'Mova a câmera', alvo: '#rg-canvas', texto: 'Arraste num espaço vazio da cena para girar a câmera. A roda do mouse (ou o gesto de pinça) aproxima e afasta.',
      acao: { tipo: 'arrastar', pedido: 'arraste num espaço vazio da cena.' }, feito: 'A câmera girou; a simulação continua igual. Arrastar em cima de um corpo move o corpo.' },
    { titulo: 'Troque a malha', alvo: '#rg-modo-malha', texto: 'A malha pode mostrar coisas diferentes: a superfície espacial embutida, a curvatura, o potencial e outras.',
      acao: { tipo: 'mudar', pedido: 'escolha outro modo de malha.' }, feito: 'Cada modo mostra uma grandeza diferente do mesmo espaço-tempo. A física não muda, só a forma de ver.' },
    { titulo: 'Rode a simulação', alvo: '#rg-play', texto: 'O botão Iniciar põe os corpos em movimento sob a gravitação. A barra mostra quanto tempo físico passa a cada segundo.',
      acao: { tipo: 'clique', pedido: 'aperte Iniciar (e depois Pausar, quando quiser).' }, feito: 'Os corpos se movem; o mesmo botão pausa. O seletor "Gravitação" troca entre Newton e a correção relativística.' },
    { titulo: 'Lance luz ou uma partícula', alvo: '[data-ferramenta="foton"]', texto: 'Escolha Fóton (ou Partícula com massa) e depois pressione no espaço e arraste para dar a direção.',
      acao: { tipo: 'clique', pedido: 'escolha a ferramenta Fóton.' }, feito: 'Agora pressione na cena e arraste: a trajetória desenhada é uma geodésica da métrica exata do corpo que mais atrai.' },
    { titulo: 'Experimentos prontos', alvo: '#rg-abrir-biblioteca', texto: 'Em Experimentos há 15 experimentos guiados (órbitas, buracos negros, lentes, relógios, ondas gravitacionais). Abrir um deles monta um universo novo.' },
    { titulo: 'Aprenda investigando', alvo: '#rg-abrir-aprender', texto: 'Cada experimento tem três etapas — Compreender, Experimentar e Interpretar — em três níveis: básico, intermediário e avançado.' },
    { titulo: 'Ocultar painéis', alvo: '.pnl-ocultar', texto: 'Este botão esconde o menu e os painéis para a cena ficar inteira. "Mostrar painéis" traz tudo de volta, do jeito que estava.' },
    { titulo: 'Gráficos e instrumentos', alvo: '#rg-abrir-dock', texto: 'Aqui ficam os gráficos (com zoom e dados em CSV) e os instrumentos de cada experimento, como relógios e a lente gravitacional.' }
  ]
};
