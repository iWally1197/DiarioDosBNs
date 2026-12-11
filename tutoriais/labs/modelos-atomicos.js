/* Tutorial — Modelos atômicos (/laboratorio-quimica-modelos-atomicos/). */
export default {
  id: 'modelos-atomicos',
  nome: 'Modelos atômicos',
  resumo: 'Compare os modelos de Dalton, Thomson, Rutherford, Bohr e o quântico, girando cada átomo em 3D.',
  passos: [
    { titulo: 'Os modelos', alvo: '.ma-modelos, [data-id="dalton"]', texto: 'Cada botão mostra um modelo do átomo, na ordem em que foram propostos.' },
    { titulo: 'Escolha o modelo de Bohr', alvo: '[data-id="bohr"]', texto: 'No modelo de Bohr os elétrons ficam em órbitas com energia definida.',
      acao: { tipo: 'clique', pedido: 'escolha Bohr.' }, feito: 'A cena mostra as órbitas; o painel explica o que o modelo resolveu e o que ficou faltando.' },
    { titulo: 'Gire o átomo', alvo: '#ma-canvas', texto: 'Arraste para girar; a roda do mouse aproxima.',
      acao: { tipo: 'arrastar', pedido: 'arraste o átomo.' }, feito: 'Os desenhos são modelos, não fotografias: o tamanho do núcleo está ampliado para aparecer.' },
    { titulo: 'Velocidade', alvo: '#ma-speed', texto: 'Deixe a animação mais lenta ou mais rápida.',
      acao: { tipo: 'mudar', pedido: 'mude a velocidade.' }, feito: 'Só o ritmo da animação mudou.' },
    { titulo: 'Experimentos históricos', alvo: '#ma-exp-open', texto: 'Veja os experimentos que levaram a cada modelo, como o de Rutherford.' },
    { titulo: 'Comparar modelos', alvo: '#ma-compare-open', texto: 'Compare dois modelos lado a lado.' },
    { titulo: 'Próximo modelo', alvo: '#ma-next', texto: 'Ande pela linha do tempo dos modelos.' }
  ]
};
