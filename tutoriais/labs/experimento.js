/* Tutorial — Página de experimento do catálogo de Física (/laboratorio-experimento/?topico=…).
   A mesma página mostra o lançamento oblíquo, o pêndulo ou a bancada geral: cada passo aponta para o controle
   equivalente que estiver visível. */
export default {
  id: 'experimento',
  nome: 'Experimento do laboratório de Física',
  resumo: 'Ajuste os parâmetros, rode a simulação e leia o gráfico do experimento escolhido no catálogo.',
  passos: [
    { titulo: 'A cena', alvo: '#projectile-canvas, #pendulum-canvas, #workspace-canvas', texto: 'Aqui acontece o experimento. A descrição embaixo diz o que está sendo mostrado.' },
    { titulo: 'Ajuste um parâmetro', alvo: '#projectile-angle, #pendulum-length, #workspace-controls input[type="range"]', texto: 'Os controles mudam as condições do experimento, como ângulo, comprimento ou distância.',
      acao: { tipo: 'mudar', pedido: 'mova este controle.' }, feito: 'A cena e os números já usam o novo valor; uma variável por vez deixa a comparação clara.' },
    { titulo: 'Rode a simulação', alvo: '#projectile-play, #pendulum-play, #workspace-play', texto: 'Iniciar põe o experimento em andamento; o mesmo botão pausa.',
      acao: { tipo: 'clique', pedido: 'aperte Iniciar.' }, feito: 'O experimento está rodando e o gráfico é desenhado junto.' },
    { titulo: 'O gráfico', alvo: '#projectile-chart, #pendulum-chart, #workspace-graph', texto: 'O gráfico mostra uma grandeza ao longo do tempo. O valor atual também aparece nos números ao lado.' },
    { titulo: 'Velocidade da reprodução', alvo: '#projectile-speed-playback, #pendulum-playback, #workspace-speed', texto: 'Câmera lenta ajuda a ver detalhes; o tempo físico continua correto.',
      acao: { tipo: 'mudar', pedido: 'mude a velocidade da reprodução.' }, feito: 'Só o ritmo da animação mudou: os resultados da física são os mesmos.' },
    { titulo: 'Recomeçar', alvo: '#projectile-reset, #pendulum-reset, #workspace-reset', texto: 'Recomeçar volta o experimento ao instante zero para uma nova tentativa.' },
    { titulo: 'Tela cheia', alvo: '[data-lab-special-fullscreen], #workspace-fullscreen', texto: 'A tela cheia dá mais espaço para a cena; Esc sai dela.' }
  ]
};
