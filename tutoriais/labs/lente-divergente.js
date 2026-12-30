/* Tutorial — Lentes divergentes (/laboratorio-lente-divergente/). */
export default {
  id: 'lente-divergente',
  nome: 'Lentes divergentes',
  resumo: 'Em menos de 2 minutos: mova o objeto, troque a lente, siga os raios e encontre os resultados.',
  passos: [
    { titulo: 'A bancada', alvo: '#ld-palco', texto: 'A lente fica no centro. A luz vai da esquerda para a direita. A seta cheia é o objeto; a tracejada, a imagem virtual.' },
    { titulo: 'Mova o objeto', alvo: '#ld-p-faixa', texto: 'A aba Objeto muda a distância e a altura. Também dá para arrastar a seta direto na bancada.',
      acao: { tipo: 'mudar', pedido: 'mude a distância até a lente.' }, feito: 'Raios, imagem e resultados mudaram juntos: tudo sai da mesma conta.' },
    { titulo: 'Troque a lente', alvo: '#ld-f-faixa', texto: 'Na aba Lente, a distância focal é negativa porque a lente é divergente.',
      acao: { tipo: 'mudar', pedido: 'mude a distância focal.' }, feito: 'Com o módulo de f menor, a lente abre mais os raios.' },
    { titulo: 'Os raios', alvo: '#ld-legenda', texto: 'A legenda mostra a cor e o número de cada raio. Tocar num item liga ou desliga.',
      acao: { tipo: 'clique', alvo: '#ld-prolong', pedido: 'toque no item tracejado, “Prolongamentos”.' }, feito: 'Os tracejados não são luz: mostram de onde os raios parecem vir. A cor e a espessura ficam na aba Raios.' },
    { titulo: 'Os resultados', alvo: '#ld-resultados', texto: 'Valores calculados, com unidade e sinal. O sinal de menos em p′ indica imagem virtual. As contas estão logo abaixo.' },
    { titulo: 'As ferramentas', alvo: '#ld-ferramentas', texto: 'Selecionar, mover, medir, marcar e aproximar. O nome aparece ao passar o mouse; Esc volta a Selecionar.',
      acao: { tipo: 'clique', alvo: '#ld-f-regua', pedido: 'escolha a régua.' }, feito: 'Arraste na bancada para medir. Clique de novo na régua para guardá-la.' },
    { titulo: 'Guiado e desafios', alvo: '#ld-menu-experimento, #ld-menu-unico', texto: 'No menu Experimento há etapas guiadas e desafios. Este tutorial fica em Ajuda.' }
  ]
};
