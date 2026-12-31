/* Painéis — Indução eletromagnética (Faraday). Ficam à vista: a cena, Iniciar e os passos de tempo. */
export default {
  id: 'faraday',
  palco: '.faraday-stage',
  raiz: '#faraday-lab',
  classe: 'pnl-fd',
  compacto: true,
  botaoAntigo: '#faraday-panel-toggle',
  abaixoDe: ['.faraday-toolbar'],
  ocultar: ['#faraday-controls'],
  categorias: [
    { id: 'bobina', nome: 'Bobina', icone: 'campo', titulo: 'Bobina e campo', descricao: 'O que define o fluxo magnético: N, B e A.',
      secoes: [
        { titulo: 'Número de espiras e área', itens: ['label:has(#faraday-turns)', 'label:has(#faraday-area)'] },
        { titulo: 'Campo magnético', itens: ['label:has(#faraday-field)'] }
      ] },
    { id: 'rotacao', nome: 'Rotação', icone: 'experimento', titulo: 'Rotação da bobina', descricao: 'Quanto mais rápido o fluxo muda, maior a fem.',
      secoes: [
        { titulo: 'Frequência de rotação', itens: ['label:has(#faraday-frequency)'] },
        { titulo: 'Fase inicial', itens: ['label:has(#faraday-phase)'] },
        { titulo: 'Velocidade da animação', avancada: true, itens: ['label:has(#faraday-speed)'] }
      ] },
    { id: 'visualizar', nome: 'Visualizar', icone: 'visualizacao', titulo: 'Visualização', descricao: 'Vista 2D ou 3D da mesma bobina.',
      secoes: [{ titulo: 'Vista', itens: ['.faraday-mode', '#faraday-help'] }] },
    { id: 'dados', nome: 'Dados', icone: 'dados', titulo: 'Dados e gráfico', descricao: 'Fluxo e força eletromotriz ao longo do tempo.', largura: 'larga',
      secoes: [
        { titulo: 'Leituras agora', itens: ['#faraday-readouts'] },
        { titulo: 'Gráfico', aberta: true, itens: ['.faraday-chart-heading', '#faraday-chart'] }
      ] },
    { id: 'aprender', nome: 'Aprender', icone: 'aprendizagem', titulo: 'Aprendizagem', descricao: 'A lei de Faraday e os limites do modelo.',
      secoes: [
        { titulo: 'Equação', itens: ['.faraday-equation'] },
        { titulo: 'Observação', itens: ['.faraday-note'] },
        { titulo: 'Modelo e limitações', avancada: true, itens: ['.faraday-model'] }
      ] }
  ]
};
