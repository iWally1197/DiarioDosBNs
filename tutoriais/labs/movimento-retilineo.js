/* Tutorial — Movimento retilíneo (MRU e MRUV) (/laboratorio-movimento-retilineo/). */
export default {
  id: 'movimento-retilineo',
  nome: 'Movimento retilíneo — MRU e MRUV',
  resumo: 'Faça um carrinho andar numa pista 3D, mude posição, velocidade e aceleração e veja os gráficos x(t), v(t) e a(t) se formarem juntos.',
  passos: [
    { titulo: 'A pista', alvo: '#mr-canvas', texto: 'O carrinho anda sobre uma pista reta com régua. A origem e o sentido positivo ficam marcados.' },
    { titulo: 'Escolha o modo', alvo: '.mr-modo', texto: 'Explorar usa um carrinho; Comparar A × B põe dois carrinhos lado a lado; Guiado propõe previsões para conferir.' },
    { titulo: 'MRU ou MRUV', alvo: '[data-mr-tipo="mruv"]', texto: 'No MRU a velocidade é constante. No MRUV existe aceleração.',
      acao: { tipo: 'clique', pedido: 'escolha MRUV.' }, feito: 'Com MRUV, o controle de aceleração passa a valer e a velocidade muda com o tempo.' },
    { titulo: 'Velocidade inicial', alvo: '#mr-v0-faixa', texto: 'Este controle define a velocidade no instante zero. Valores negativos andam no sentido oposto.',
      acao: { tipo: 'mudar', pedido: 'mova o controle da velocidade inicial.' }, feito: 'A velocidade inicial mudou: ela é a inclinação inicial do gráfico x(t).' },
    { titulo: 'Aceleração', alvo: '#mr-a-faixa', texto: 'A aceleração diz quanto a velocidade muda a cada segundo.',
      acao: { tipo: 'mudar', pedido: 'mova o controle da aceleração.' }, feito: 'Com aceleração, x(t) vira uma parábola e v(t) uma reta inclinada.' },
    { titulo: 'Inicie o movimento', alvo: '#mr-tocar', texto: 'Iniciar põe o carrinho em movimento; o mesmo botão pausa.',
      acao: { tipo: 'clique', pedido: 'aperte Iniciar.' }, feito: 'O carrinho anda e os três gráficos são desenhados no mesmo ritmo do movimento.' },
    { titulo: 'Os gráficos', alvo: '#mr-g-x', texto: 'O gráfico x(t) mostra a posição em cada instante. Os botões acima dele mostram a inclinação, a área e o experimento inteiro.' },
    { titulo: 'Linha do tempo', alvo: '#mr-linha', texto: 'Arraste a linha do tempo para ver o carrinho e os gráficos em qualquer instante.',
      acao: { tipo: 'mudar', pedido: 'arraste a linha do tempo.' }, feito: 'O carrinho e as marcas dos gráficos foram para o instante escolhido.' },
    { titulo: 'Sensores de passagem', alvo: '#mr-registrar', texto: 'Os sensores S1 e S2 medem os instantes de passagem; "Registrar" guarda o instante atual na tabela.' }
  ]
};
