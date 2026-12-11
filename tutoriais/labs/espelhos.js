/* Tutorial — Laboratórios de espelhos (/laboratorio-espelhos/): escolha do tipo de espelho e entrada no laboratório. */
export default {
  id: 'espelhos',
  nome: 'Laboratórios de espelhos',
  resumo: 'Escolha um tipo de espelho — plano, côncavo, convexo ou parabólico —, leia o modelo usado e abra o laboratório de raios de luz.',
  passos: [
    { titulo: 'Os tipos de espelho', alvo: '#mirror-category-tabs', texto: 'Cada aba é um tipo de espelho. Só aparecem os laboratórios publicados.',
      seNaoVisivel: 'As abas aparecem depois que a página confere quais laboratórios estão publicados. Se aparecer "Tentar novamente", use esse botão.' },
    { titulo: 'Escolha um espelho', alvo: '#tab-concavo', texto: 'Escolha o espelho esférico côncavo.',
      acao: { tipo: 'clique', pedido: 'abra a aba Côncavo esférico.' }, feito: 'A explicação mostra as equações do espelho: f = R/2, 1/f = 1/dₒ + 1/dᵢ e m = −dᵢ/dₒ.' },
    { titulo: 'O modelo', alvo: '.mirror-physics-note', texto: 'Em todos os espelhos, o laboratório calcula o ponto real de reflexão e aplica a lei da reflexão.' },
    { titulo: 'Abra o laboratório', alvo: '.mirror-category-panel:not([hidden]) .lab-card', texto: 'O cartão abre o laboratório desse espelho, com raios, lanterna e objetos. Lá há outro tutorial, próprio daquela página.' },
    { titulo: 'Voltar', alvo: '.mirror-back a', texto: 'Este botão volta para a lista de laboratórios de Física.' }
  ]
};
