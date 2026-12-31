/* Painéis — Queda livre. Ficam à vista: a cena, Iniciar/pausar/recomeçar e os controles de vista. */
export default {
  id: 'queda-livre',
  palco: '.freefall-stage',
  raiz: '#freefall-lab',
  classe: 'pnl-ff',
  compacto: true,
  botaoAntigo: '#freefall-panel-toggle',
  abaixoDe: ['.freefall-toolbar', '.lab-view-controls-overlay'],
  ocultar: ['#freefall-controls'],
  categorias: [
    { id: 'parametros', nome: 'Parâmetros', icone: 'configuracoes', titulo: 'Parâmetros da queda', descricao: 'Mude uma grandeza por vez e compare.',
      secoes: [
        { titulo: 'Massas dos objetos', itens: ['label:has(#freefall-mass-a)', 'label:has(#freefall-mass-b)'] },
        { titulo: 'Altura e gravidade', aberta: true, itens: ['label:has(#freefall-height-input)', 'label:has(#freefall-gravity-input)'] },
        { titulo: 'Velocidade da animação', avancada: true, itens: ['label:has(#freefall-playback-input)'] }
      ] },
    { id: 'dados', nome: 'Dados', icone: 'dados', titulo: 'Dados e gráfico', descricao: 'Leituras dos dois objetos e o gráfico escolhido.', largura: 'larga',
      secoes: [
        { titulo: 'Leituras agora', itens: ['#freefall-readouts'] },
        { titulo: 'Gráfico', aberta: true, itens: ['.freefall-chart-heading', '#freefall-chart', '.freefall-chart-hint'] }
      ] },
    { id: 'aprender', nome: 'Aprender', icone: 'aprendizagem', titulo: 'Aprendizagem', descricao: 'Equações e limites do modelo.',
      secoes: [
        { titulo: 'Equações', itens: ['.freefall-equations'] },
        { titulo: 'Observação', itens: ['.freefall-note'] },
        { titulo: 'Modelo e limitações', avancada: true, itens: ['.freefall-model'] }
      ] }
  ]
};
