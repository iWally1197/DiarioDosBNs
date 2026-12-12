/* Painéis — Construção molecular. Ficam à vista: modos, Exemplos, Experimentos e a bancada 3D. */
export default {
  id: 'construcao-molecular',
  palco: '#cm-palco',
  raiz: '#cm-lab',
  classe: 'pnl-cm',
  ocultar: ['#cm-tabela-painel', '#cm-lateral', '.cm-sobre'],
  categorias: [
    { id: 'elementos', nome: 'Elementos', icone: 'objetos', titulo: 'Elementos', descricao: 'Toque num elemento e depois na bancada, ou arraste-o até ela.',
      secoes: [
        { titulo: 'Mais usados', itens: ['#cm-rapidos'] },
        { titulo: 'Tabela periódica completa', descricao: 'Busque pelo nome ou símbolo; a ficha do elemento aparece embaixo.', itens: ['#cm-tabela-corpo'] }
      ] },
    { id: 'editar', nome: 'Editar', icone: 'ferramentas', titulo: 'Construção', descricao: 'Como o arraste age e as ações sobre a seleção.',
      secoes: [
        { titulo: 'Ao arrastar um átomo', itens: ['#cm-lateral .cm-seg'] },
        { titulo: 'Desfazer, duplicar e excluir', itens: ['#cm-lateral .cm-icones'] }
      ] },
    { id: 'molecula', nome: 'Molécula', icone: 'propriedades', titulo: 'Molécula na bancada', descricao: 'Fórmula, nome, massa, geometria e polaridade.', largura: 'larga',
      secoes: [{ titulo: 'Propriedades e geometria', itens: ['#cm-painel'] }] },
    { id: 'exibir', nome: 'Exibir', icone: 'visualizacao', titulo: 'Exibição', descricao: 'Modelos e camadas da representação; a química não muda.',
      secoes: [
        { titulo: 'Modelo e camadas', itens: ['.cm-exibir'] },
        { titulo: 'Câmera', itens: ['.cm-camera'] }
      ] },
    { id: 'aprender', nome: 'Aprender', icone: 'aprendizagem', titulo: 'Aprendizagem', descricao: 'Ligações, valência e geometria molecular.',
      secoes: [{ titulo: 'Conceitos', itens: ['.cm-sobre > :not(h2)'] }] }
  ]
};
