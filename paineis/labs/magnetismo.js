/* Painéis — Ímãs e eletroímãs. Ficam à vista: roteiros, Iniciar/avançar/reiniciar, zoom, ajuda e tela cheia. */
export default {
  id: 'magnetismo',
  palco: '#sim-stage',
  raiz: '#sim-shell',
  classe: 'pnl-sim',
  ocultar: ['#sim-panel', '#sim-panel-toggle', '#sim-settings', '#sim-settings-open', '.sim-learn'],
  categorias: [
    { id: 'objetos', nome: 'Objetos', icone: 'objetos', titulo: 'Objetos da bancada', descricao: 'Adicione ímãs, eletroímãs, bússolas e medidores; arraste-os na bancada.',
      secoes: [
        { titulo: 'Adicionar à bancada', itens: ['.sim-toolbox'] },
        { titulo: 'Objeto selecionado', descricao: 'Escolha um objeto na bancada para ver e mudar suas propriedades.', aberta: true, itens: ['#sim-selected'] }
      ] },
    { id: 'visualizar', nome: 'Visualizar', icone: 'campo', titulo: 'Visualização do campo', descricao: 'Camadas que mostram o mesmo campo de formas diferentes.',
      secoes: [
        { titulo: 'O que mostrar', itens: ['.sim-card:has(#sim-view-title)'] },
        { titulo: 'Legenda', itens: ['.sim-legend'] }
      ] },
    { id: 'ajustes', nome: 'Ajustes', icone: 'configuracoes', titulo: 'Ajustes do experimento', descricao: 'Condições da bancada e do desenho do campo.',
      secoes: [
        { titulo: 'Bancada e Terra', itens: ['#sim-settings label:has([data-setting="friction"])', '#sim-settings label:has([data-setting="earth"])', '#sim-settings label:has([data-setting="grid"])'] },
        { titulo: 'Desenho das linhas', itens: ['#sim-settings label:has([data-setting="density"])'] },
        { titulo: 'Outros ajustes', avancada: true, itens: ['#sim-settings > :not(.sim-settings-head)'] }
      ] },
    { id: 'aprender', nome: 'Aprender', icone: 'aprendizagem', titulo: 'O que observar', descricao: 'Conceitos para investigar com a bancada.',
      secoes: [
        { titulo: 'Investigue', itens: ['.sim-learn-grid'] },
        { titulo: 'O modelo e seus limites', avancada: true, itens: ['.sim-learn .sim-model'] }
      ] }
  ]
};
