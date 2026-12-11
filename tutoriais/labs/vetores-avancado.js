/* Tutorial — Vetores avançado, 2D e 3D (/laboratorio-vetores-avancado/). */
export default {
  id: 'vetores-avancado',
  nome: 'Vetores — laboratório avançado',
  resumo: 'Crie e edite vetores em 2D e em 3D, veja componentes, produto escalar e vetorial e organize suas construções.',
  passos: [
    { titulo: 'Ferramentas', alvo: '[data-tool="select"]', texto: 'Escolha a ferramenta: selecionar, desenhar e outras. A ferramenta ativa fica destacada.' },
    { titulo: 'Crie um vetor', alvo: '#vl-add', texto: 'Este botão cria um vetor novo.',
      acao: { tipo: 'clique', pedido: 'adicione um vetor.' }, feito: 'O vetor apareceu na cena e na lista, com módulo e ângulo editáveis.' },
    { titulo: 'Arraste na cena', alvo: '#vl-canvas', texto: 'Arraste a ponta de um vetor para mudar módulo e direção.',
      acao: { tipo: 'arrastar', pedido: 'arraste na cena.' }, feito: 'Os números do vetor mudaram junto com o desenho.' },
    { titulo: 'Menu Visualização', alvo: '.vl-toolbar-menu:has(#vl-components-toggle) > summary', texto: 'O menu Visualização guarda o que aparece na cena: componentes, grade e rótulos.',
      acao: { tipo: 'clique', pedido: 'abra o menu Visualização.' }, feito: 'O menu abriu; nele você liga e desliga cada camada.' },
    { titulo: 'Componentes', alvo: 'label:has(#vl-components-toggle)', texto: 'Mostre as componentes dos vetores.',
      seNaoVisivel: 'Esta opção fica dentro do menu Visualização. Volte um passo para abri-lo, ou pule esta etapa.',
      acao: { tipo: 'mudar', alvo: '#vl-components-toggle', pedido: 'ligue ou desligue as componentes.' }, feito: 'As componentes são as projeções do vetor nos eixos.' },
    { titulo: '2D e 3D', alvo: '[data-dimension="3"]', texto: 'Passe para três dimensões; em 3D, arrastar num espaço vazio gira a câmera.',
      acao: { tipo: 'clique', pedido: 'escolha 3D.' }, feito: 'Agora cada vetor tem também a componente z.' },
    { titulo: 'Enquadrar e desfazer', alvo: '#vl-fit', texto: 'Enquadre todos os vetores; Desfazer e Refazer ficam ao lado.' },
    { titulo: 'Opções avançadas', alvo: '#vl-advanced-toggle', texto: 'Aqui ficam produto escalar, produto vetorial e outras opções.' }
  ]
};
