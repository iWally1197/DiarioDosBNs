/* Painéis — Vetores. Ficam à vista: roteiros, a malha, o tempo, o zoom, ajuda e tela cheia. */
export default {
  id: 'vetores',
  palco: '#sim-stage',
  raiz: '#sim-shell',
  classe: 'pnl-sim',
  ocultar: ['#sim-panel', '#sim-panel-toggle', '#sim-settings', '#sim-settings-open', '.sim-learn'],
  categorias: [
    { id: 'ferramentas', nome: 'Ferramentas', icone: 'ferramentas', titulo: 'Ferramentas', descricao: 'Desenhe vetores arrastando na malha, ou crie um pelo botão.',
      secoes: [{ titulo: 'Criar, mover e desfazer', itens: ['.sim-toolbox'] }] },
    { id: 'vetores', nome: 'Vetores', icone: 'operacoes', titulo: 'Vetores e operações', descricao: 'Módulo, direção e sentido de cada vetor, operações e o que mostrar na malha.',
      secoes: [{ titulo: 'Vetores do roteiro', itens: ['#sim-panel-body'] }] },
    { id: 'ajustes', nome: 'Ajustes', icone: 'configuracoes', titulo: 'Ajustes', descricao: 'Grade, encaixe e unidade de ângulo.',
      secoes: [
        { titulo: 'Grade e ângulos', itens: ['#sim-settings label:has([data-setting="grid"])', '#sim-settings label:has([data-setting="gridStep"])', '#sim-settings label:has([data-setting="snap"])', '#sim-settings label:has([data-setting="angleUnit"])'] },
        { titulo: 'Salvar e exportar', avancada: true, itens: ['#sim-settings .sim-btn-row'] },
        { titulo: 'Outros ajustes', avancada: true, itens: ['#sim-settings > :not(.sim-settings-head)'] }
      ] },
    { id: 'aprender', nome: 'Aprender', icone: 'aprendizagem', titulo: 'Aprendizagem', descricao: 'Conceitos de vetores para investigar na malha.',
      secoes: [
        { titulo: 'Investigue', itens: ['.sim-learn-grid'] },
        { titulo: 'O modelo e seus limites', avancada: true, itens: ['.sim-learn .sim-model'] }
      ] }
  ]
};
