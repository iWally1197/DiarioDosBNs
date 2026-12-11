/* Tutorial — Tabela periódica interativa (/laboratorio-quimica-tabela-periodica/). */
export default {
  id: 'tabela-periodica',
  nome: 'Tabela periódica interativa',
  resumo: 'Procure elementos, filtre por família e abra o modelo 3D de cada átomo com suas camadas eletrônicas.',
  passos: [
    { titulo: 'A tabela', alvo: '#pt-grid', texto: 'Os 118 elementos em ordem de número atômico. As cores indicam a categoria; o nome da categoria também aparece no elemento.' },
    { titulo: 'Busque um elemento', alvo: '#pt-search', texto: 'Digite o nome, o símbolo ou o número atômico.',
      acao: { tipo: 'mudar', pedido: 'digite, por exemplo, "ferro" ou "Fe".' }, feito: 'Os elementos que combinam ficam em destaque; os outros esmaecem.' },
    { titulo: 'Filtre por família', alvo: '.pt-chip', texto: 'A legenda filtra por categoria: metais alcalinos, gases nobres e outras.',
      acao: { tipo: 'clique', pedido: 'escolha uma categoria na legenda.' }, feito: 'Só os elementos da categoria ficam em destaque. Clique de novo para tirar o filtro.' },
    { titulo: 'Abra um átomo', alvo: '.pt-el[data-z="6"]', texto: 'Cada elemento abre o seu átomo em 3D.',
      acao: { tipo: 'clique', alvo: '.pt-el', pedido: 'abra o carbono (ou qualquer elemento).' }, feito: 'O modelo mostra o núcleo e as camadas eletrônicas; arraste para girar.' },
    { titulo: 'Modelos do átomo', alvo: '[data-mode="nuvem"]', texto: 'Troque entre camadas, nuvem eletrônica e orbitais.', seNaoVisivel: 'Estes botões aparecem quando um átomo está aberto.' },
    { titulo: 'Anterior, próximo e comparar', alvo: '#pt-next', texto: 'Ande pela tabela elemento por elemento ou compare dois átomos.', seNaoVisivel: 'Estes botões aparecem quando um átomo está aberto.' },
    { titulo: 'Voltar à tabela', alvo: '#pt-back', texto: 'Este botão volta para a tabela completa.', seNaoVisivel: 'Este botão aparece quando um átomo está aberto.' }
  ]
};
