/* Painéis — Movimento retilíneo. A barra de tempo (Iniciar, recuar, avançar, linha do tempo), o modo
   (Explorar / Comparar / Guiado) e a tela cheia continuam à vista: são o essencial para começar. */
const COND = '[aria-labelledby="mr-cond-t"]';
export default {
  id: 'movimento-retilineo',
  palco: '#mr-palco',
  raiz: '#mr',
  classe: 'pnl-mr',
  ocultar: ['.mr-painel', '#mr-bancada', '#mr-aprender'],
  categorias: [
    { id: 'movimento', nome: 'Movimento', icone: 'movimento', titulo: 'Condições do movimento', descricao: 'Escolha o carrinho e ajuste uma grandeza por vez.',
      secoes: [
        { titulo: 'Carrinho e tipo de movimento', itens: [`${COND} > .mr-bloco-topo`, `${COND} > .mr-escolha`] },
        { titulo: 'Posição e velocidade iniciais', aberta: true, itens: [`${COND} > .mr-campo:has([id^="mr-x0"])`, `${COND} > .mr-campo:has(#mr-v0-faixa)`] },
        { titulo: 'Aceleração e frenagem', itens: [`${COND} > .mr-campo:has(#mr-a-faixa)`, '#mr-frenagem-campo'] },
        { titulo: 'Duração e atalhos', avancada: true, itens: [`${COND} > .mr-campo`, `${COND} > .mr-acoes`] }
      ] },
    { id: 'dados', nome: 'Gráficos', icone: 'dados', titulo: 'Dados e gráficos', descricao: 'Os gráficos são desenhados junto com o movimento.', largura: 'larga',
      secoes: [
        { titulo: 'Gráficos x(t), v(t) e a(t)', itens: ['#mr-graficos'] },
        { titulo: 'Leituras agora', aberta: true, itens: ['[aria-labelledby="mr-agora-t"]'] },
        { titulo: 'Encontros e chegada', descricao: 'Aparece no modo Comparar A × B.', itens: ['[aria-labelledby="mr-comp-t"]'] }
      ] },
    { id: 'instrumentos', nome: 'Medidas', icone: 'instrumentos', titulo: 'Instrumentos de medida', descricao: 'Sensores de passagem, registros e arquivo do experimento.',
      secoes: [
        { titulo: 'Sensores de passagem', itens: ['#mr-bancada .mr-instr:has(#mr-sens-t)'] },
        { titulo: 'Registros', itens: ['#mr-bancada .mr-instr:has(#mr-reg-t)'] },
        { titulo: 'Arquivo e dados (CSV)', avancada: true, itens: ['#mr-bancada .mr-instr:has(#mr-arq-t)'] }
      ] },
    { id: 'visualizacao', nome: 'Visualizar', icone: 'visualizacao', titulo: 'Visualização', descricao: 'Mudam só o jeito de ver; o movimento não muda.',
      secoes: [
        { titulo: 'Câmera', itens: ['#mr-seguir', '#mr-enquadrar'] },
        { titulo: 'Vetores e sensores na pista', descricao: 'v: vetor velocidade · a: vetor aceleração · ⊓: sensores.', aberta: true, itens: ['#mr-vetor-v', '#mr-vetor-a', '#mr-sensores-ver'] },
        { titulo: 'Qualidade gráfica', avancada: true, itens: ['#mr-qualidade-campo'] }
      ] },
    { id: 'aprender', nome: 'Aprender', icone: 'aprendizagem', titulo: 'Aprendizagem', descricao: 'Equações, conceitos, exemplos e desafios.',
      secoes: [
        { titulo: 'Equações deste movimento', itens: ['[aria-labelledby="mr-eq-t"]'] },
        { titulo: 'Conceitos e exemplos', itens: ['#mr-aprender .mr-aprender-grade'] },
        { titulo: 'Desafios', itens: ['#mr-aprender .mr-desafios'] },
        { titulo: 'Para o professor', avancada: true, itens: ['#mr-aprender .mr-professor'] }
      ] }
  ]
};
