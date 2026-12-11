/* Tutorial — Queda livre (/laboratorio-queda-livre/). */
export default {
  id: 'queda-livre',
  nome: 'Queda livre — comparação de massas',
  resumo: 'Solte dois objetos de massas diferentes da mesma altura e confira, no gráfico, que sem ar eles caem juntos.',
  passos: [
    { titulo: 'A cena', alvo: '#freefall-scene', texto: 'Dois objetos, A e B, caem da mesma altura. Não há resistência do ar neste modelo.' },
    { titulo: 'Mude uma massa', alvo: '#freefall-mass-b', texto: 'Este controle muda a massa do objeto B.',
      acao: { tipo: 'mudar', pedido: 'mude a massa do objeto B.' }, feito: 'A massa mudou, mas a aceleração continua g: sem ar, a massa não muda o tempo de queda.' },
    { titulo: 'Altura inicial', alvo: '#freefall-height-input', texto: 'Escolha de que altura os objetos começam a cair.',
      acao: { tipo: 'mudar', pedido: 'mude a altura inicial.' }, feito: 'Quanto maior a altura, maior o tempo de queda: t = √(2h/g).' },
    { titulo: 'Solte os objetos', alvo: '.freefall-actions [data-play]', texto: 'Iniciar solta os dois objetos ao mesmo tempo.',
      acao: { tipo: 'clique', pedido: 'aperte Iniciar.' }, feito: 'Os dois caem lado a lado e chegam juntos ao chão.' },
    { titulo: 'O gráfico', alvo: '#freefall-chart-select', texto: 'Escolha a grandeza do gráfico: altura, velocidade ou aceleração.',
      acao: { tipo: 'mudar', pedido: 'escolha outra grandeza.' }, feito: 'As curvas de A e B ficam uma sobre a outra: o movimento é o mesmo.' },
    { titulo: 'Leia o gráfico', alvo: '#freefall-chart', texto: 'Clique no gráfico (ou use as setas do teclado nele) para ler os valores em um instante.' },
    { titulo: 'A gravidade', alvo: '#freefall-gravity-input', texto: 'Mude a aceleração da gravidade para simular a Lua (1,62 m/s²) ou Marte (3,71 m/s²).' },
    { titulo: 'A vista', alvo: '.lab-view-controls-overlay', texto: 'Aproxime, afaste, mova a vista ou enquadre tudo de novo com estes botões.' }
  ]
};
