/* Tutorial — Ímãs e eletroímãs (/laboratorio-magnetismo/). */
export default {
  id: 'magnetismo',
  nome: 'Ímãs e eletroímãs',
  resumo: 'Posicione ímãs, bússolas e um medidor na bancada, veja as linhas de campo e compare ímãs com eletroímãs.',
  botao: { seletor: '#sim-help-open', onde: 'antes' },
  passos: [
    { titulo: 'Roteiros', alvo: '.sim-scenes', texto: 'Cada aba monta uma bancada: ímã em barra, atração e repulsão, eletroímã, ímã com eletroímã ou bancada livre.' },
    { titulo: 'Mova o ímã', alvo: '#sim-canvas', texto: 'Arraste o ímã na bancada. Pelo teclado: com o foco na bancada, use as setas.',
      acao: { tipo: 'arrastar', teclado: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], pedido: 'arraste o ímã.' }, feito: 'As linhas de campo acompanham o ímã: saem do polo norte e entram no polo sul.' },
    { titulo: 'Ponha uma bússola', alvo: '[data-add="compass"]', texto: 'A caixa de ferramentas adiciona objetos à bancada.',
      acao: { tipo: 'clique', pedido: 'adicione uma bússola.' }, feito: 'A agulha da bússola se alinha ao campo magnético onde ela está.' },
    { titulo: 'Linhas de campo', alvo: '[data-view="lines"]', texto: 'Estas caixas ligam e desligam o que aparece: linhas, setas de B, grade de bússolas e mapa de intensidade.',
      acao: { tipo: 'mudar', pedido: 'ligue ou desligue as linhas de campo.' }, feito: 'Cada camada é só uma forma de ver o mesmo campo; o campo não muda.' },
    { titulo: 'Eletroímã', alvo: '[data-scene="eletroima"]', texto: 'Um eletroímã é uma bobina com corrente: a corrente cria o campo.',
      acao: { tipo: 'clique', pedido: 'abra o roteiro Eletroímã.' }, feito: 'Agora a bancada tem um eletroímã: mude a corrente para ver o campo mudar de intensidade e de sentido.' },
    { titulo: 'Rode e avance', alvo: '#sim-play', texto: 'Iniciar anima a bancada; "Avançar um passo" anda um passo por vez.' },
    { titulo: 'Zoom', alvo: '#sim-zoom-fit', texto: 'Aproxime, afaste ou enquadre tudo com estes botões.' },
    { titulo: 'Ajuda e conceitos', alvo: '#sim-help-open', texto: 'Aqui ficam os conceitos e os atalhos de teclado. "Reiniciar experimento" volta a bancada ao começo.' }
  ]
};
