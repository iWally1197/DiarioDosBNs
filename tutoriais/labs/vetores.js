/* Tutorial — Vetores (/laboratorio-vetores/). */
export default {
  id: 'vetores',
  nome: 'Vetores — módulo, direção e sentido',
  resumo: 'Desenhe vetores na malha, mude módulo, direção e sentido, veja as componentes e some vetores pela regra do paralelogramo.',
  passos: [
    { titulo: 'Roteiros', alvo: '.sim-scenes', texto: 'Cada aba propõe uma investigação: começar, operações, componentes, deslocamento e outras.' },
    { titulo: 'A ferramenta de desenho', alvo: '[data-tool="draw"]', texto: 'Com "Desenhar" você cria um vetor arrastando na malha: o ponto onde começa é a origem e onde solta é a ponta.' },
    { titulo: 'Desenhe um vetor', alvo: '#sim-canvas', texto: 'Arraste na malha para desenhar um vetor (ou arraste a ponta de um vetor que já existe).',
      acao: { tipo: 'arrastar', pedido: 'arraste na malha.' }, feito: 'O comprimento da seta é o módulo; a reta em que ela está é a direção; para onde aponta é o sentido.' },
    { titulo: 'Adicionar pelo botão', alvo: '#vx-add', texto: 'Este botão cria um vetor novo sem precisar desenhar.',
      acao: { tipo: 'clique', pedido: 'adicione um vetor.' }, feito: 'Um vetor novo apareceu na lista; escolha-o para editar módulo e ângulo com números.' },
    { titulo: 'Componentes', alvo: '[data-view="components"]', texto: 'Mostre as componentes x e y de cada vetor.',
      acao: { tipo: 'mudar', pedido: 'ligue ou desligue as componentes.' }, feito: 'Cada vetor é a soma de uma parte horizontal e uma vertical: v = vₓ + v_y.' },
    { titulo: 'Operações', alvo: '[data-scene="operacoes"]', texto: 'O roteiro Operações soma e subtrai vetores.',
      acao: { tipo: 'clique', pedido: 'abra o roteiro Operações.' }, feito: 'A resultante aparece pela regra do paralelogramo (ou da poligonal).' },
    { titulo: 'Desfazer e modo didático', alvo: '#vx-undo', texto: 'Desfazer e Refazer corrigem um passo. Em "Modo de ensino" você escolhe entre explorar, aprender e professor.' }
  ]
};
