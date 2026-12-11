/* Tutorial — Laboratório Digital 3D (/laboratorio-digital/): bancadas com hologramas. */
export default {
  id: 'lab-digital',
  nome: 'Laboratório Digital 3D',
  resumo: 'Visite bancadas de matéria, mecânica, química e eletricidade e examine os hologramas de cada uma.',
  botao: { fixo: true },
  passos: [
    { titulo: 'Entre no laboratório', alvo: '[data-go-chapter="1"]', texto: 'Este botão leva à primeira bancada. Rolar a página também avança.',
      acao: { tipo: 'clique', pedido: 'entre no laboratório.' }, feito: 'Você chegou à primeira bancada; role para passar pelas outras.' },
    { titulo: 'Escolha um holograma', alvo: '.lab-picks', texto: 'Em cada bancada, escolha um objeto para ver de perto.' },
    { titulo: 'Examine o objeto', alvo: '[data-pick]', texto: 'Escolha um dos objetos da bancada.',
      acao: { tipo: 'clique', pedido: 'escolha um objeto.' }, feito: 'O painel mostra o que o objeto representa e a física (ou química) por trás dele.' },
    { titulo: 'Bancadas', alvo: '#cap2', texto: 'As bancadas seguem a ordem: matéria, mecânica e ondas, química, eletricidade e o portal final.' },
    { titulo: 'Configurações', alvo: '[data-open-settings]', texto: 'Este botão abre as configurações: qualidade gráfica, movimento e som.' }
  ]
};
