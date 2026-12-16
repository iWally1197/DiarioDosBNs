/* Tutorial — Reações químicas 3D (/laboratorio-quimica-reacoes-quimicas/). */
export default {
  id: 'reacoes-quimicas',
  nome: 'Reações químicas 3D',
  resumo: 'Monte a equação com os reagentes, escolha o tipo de reação, investigue as moléculas em 3D e balanceie.',
  passos: [
    { titulo: 'Digite um reagente', alvo: '#rq-formula', texto: 'Escreva a fórmula com maiúsculas e minúsculas como na tabela periódica (H2O, CO2, Ca(OH)2). O laboratório confere a fórmula enquanto você digita.',
      acao: { tipo: 'mudar', pedido: 'digite, por exemplo, H2.' }, feito: 'Abaixo do campo aparecem o nome e a massa molar — ou o motivo, se a fórmula tiver erro.' },
    { titulo: 'Adicione à lista', alvo: '#rq-add', texto: 'O botão + coloca a fórmula na lista de reagentes. Cada item pode ser editado (✎) ou removido (×).',
      acao: { tipo: 'clique', pedido: 'toque em + (adicione também O2 para formar água).' }, feito: 'O reagente entrou na lista e o modelo 3D dele apareceu na equação.' },
    { titulo: 'Escolha a categoria', alvo: '#rq-categoria', texto: 'Primeiro a categoria (combinação, decomposição, deslocamento, dupla troca, oxirredução ou combustão)…',
      acao: { tipo: 'mudar', pedido: 'escolha “A. Reações de combinação”.' }, feito: 'Agora a lista de tipos específicos foi liberada.' },
    { titulo: '…e o tipo específico', alvo: '#rq-tipo', texto: 'Cada categoria tem tipos específicos. O laboratório confere se os reagentes servem para o tipo escolhido.',
      acao: { tipo: 'mudar', pedido: 'escolha “Síntese ou adição”.' }, feito: 'Abaixo da lista aparece o que caracteriza esse tipo de reação.' },
    { titulo: 'Inicie a reação', alvo: '#rq-iniciar', texto: 'Os produtos saem de regras químicas e dados conhecidos. Se os dados não bastarem, o laboratório avisa em vez de inventar.',
      acao: { tipo: 'clique', pedido: 'toque em Iniciar reação.' }, feito: 'A equação aparece sem balanceamento: antes (reagentes), a seta e depois (produtos).' },
    { titulo: 'Investigue os modelos', alvo: '#rq-equacao', texto: 'Arraste um modelo para girá-lo, use a roda ou dois dedos para aproximar e clique num átomo, numa ligação ou no fundo do cartão para ver as informações.' },
    { titulo: 'Compare os átomos', alvo: '#rq-atomos', texto: 'A tabela conta os átomos de cada elemento nos dois lados e marca o que ainda está diferente. Ela muda sozinha quando você troca um coeficiente.' },
    { titulo: 'Balanceie sozinho', alvo: '#rq-verificar', texto: 'Mude os coeficientes e toque em “Verificar meu balanceamento”: você recebe dicas, sem a resposta pronta.', seNaoVisivel: 'O botão aparece depois de iniciar uma reação.' },
    { titulo: 'Ou peça a resolução', alvo: '#rq-balancear', texto: 'O balanceamento automático resolve um sistema de equações e explica os passos. Ele só acontece quando você pede.' },
    { titulo: 'Entenda a reação', alvo: '#rq-aba-exp', texto: 'A explicação mostra as ligações quebradas e formadas, a oxidação e a redução (quando há) e a conservação da massa.' }
  ]
};
