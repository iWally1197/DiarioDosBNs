/* Painéis — Construção molecular. Ficam à vista: modos, Exemplos, Experimentos, a bancada 3D e a barra de ferramentas
   de construção (#cm-ferramentas, à esquerda da bancada — não é um painel). */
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
