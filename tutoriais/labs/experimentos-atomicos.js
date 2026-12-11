/* Tutorial — Experimentos atômicos (/laboratorio-quimica-experimentos-atomicos/). */
export default {
  id: 'experimentos-atomicos',
  nome: 'Experimentos atômicos',
  resumo: 'Refaça experimentos que revelaram o átomo — Thomson, Millikan, Rutherford e outros — medindo com os instrumentos da bancada.',
  passos: [
    { titulo: 'As estações', alvo: '#xa-estacoes', texto: 'Cada estação é um experimento histórico. Você começa no tubo de raios catódicos de Thomson.' },
    { titulo: 'A bancada', alvo: '#xa-canvas', texto: 'Arraste para girar a bancada e ver o aparelho por outro ângulo.',
      acao: { tipo: 'arrastar', pedido: 'arraste a cena.' }, feito: 'A câmera mudou; o experimento continua igual.' },
    { titulo: 'Ajuste um controle', alvo: '#xa-controles input[type="range"]', texto: 'Os controles mudam as condições do experimento, como tensão ou campo.',
      acao: { tipo: 'mudar', pedido: 'mova um controle.' }, feito: 'O feixe (ou a gota, ou as partículas) respondeu ao novo valor.' },
    { titulo: 'Registre uma medida', alvo: '[data-acao="registrar"]', texto: 'Registrar guarda a medida atual na tabela.',
      acao: { tipo: 'clique', pedido: 'registre uma medida.' }, feito: 'A medida entrou na tabela e no gráfico. Várias medidas permitem encontrar a grandeza procurada.' },
    { titulo: 'O gráfico', alvo: '#xa-grafico', texto: 'O gráfico reúne as medidas registradas e o ajuste.' },
    { titulo: 'Outras estações', alvo: '[data-id="millikan"]', texto: 'Mude de estação para fazer o experimento seguinte, como a gota de óleo de Millikan.' }
  ]
};
