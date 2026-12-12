/* Painéis — Experimentos atômicos. Ficam à vista: as estações, a bancada 3D e a barra do experimento. */
export default {
  id: 'experimentos-atomicos',
  palco: '#xa-palco',
  raiz: '#xa-lab',
  classe: 'pnl-xa',
  ocultar: ['.xa-painel', '.xa-sobre'],
  categorias: [
    { id: 'controles', nome: 'Controles', icone: 'configuracoes', titulo: 'Controles da estação', descricao: 'Tensões, campos e o que mais o experimento permitir mudar.',
      secoes: [
        { titulo: 'Controles', itens: ['#xa-controles'] },
        { titulo: 'Ajustes extras', itens: ['#xa-extra'] }
      ] },
    { id: 'medidas', nome: 'Medidas', icone: 'dados', titulo: 'Medidas e gráfico', descricao: 'Leituras, tabela de registros e o gráfico com o ajuste.', largura: 'larga',
      secoes: [
        { titulo: 'Leituras e registros', itens: ['#xa-leituras', '#xa-tabela'] },
        { titulo: 'Gráfico', itens: ['#xa-grafico-card > :not(h3)'] }
      ] },
    { id: 'investigar', nome: 'Investigue', icone: 'investigacao', titulo: 'Investigue', descricao: 'Roteiro de medidas desta estação.',
      secoes: [{ titulo: 'Roteiro', itens: ['#xa-roteiro'] }] },
    { id: 'aprender', nome: 'Aprender', icone: 'aprendizagem', titulo: 'O que acontece', descricao: 'A física do experimento e suas simplificações.',
      secoes: [
        { titulo: 'O que acontece e por quê', itens: ['.xa-texto > :not(h3):not(details)'] },
        { titulo: 'Simplificações deste modelo', avancada: true, itens: ['.xa-texto details.xa-simpl'] },
        { titulo: 'Sobre os experimentos', avancada: true, itens: ['.xa-sobre > :not(h2)'] }
      ] }
  ]
};
