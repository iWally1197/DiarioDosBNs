/* Tutorial — Indução eletromagnética, lei de Faraday (/laboratorio-faraday/). */
export default {
  id: 'faraday',
  nome: 'Indução eletromagnética — lei de Faraday',
  resumo: 'Gire uma bobina num campo magnético e veja o fluxo e a força eletromotriz induzida variarem no gráfico.',
  passos: [
    { titulo: 'A bobina', alvo: '#faraday-scene', texto: 'Uma bobina gira entre os polos de um ímã. O fluxo magnético que atravessa a bobina muda durante a volta.' },
    { titulo: 'Vista 3D', alvo: '[data-mode="3d"]', texto: 'Alterne entre a vista 2D e a vista 3D.',
      acao: { tipo: 'clique', pedido: 'escolha a Vista 3D.' }, feito: 'A mesma bobina, agora em perspectiva; arraste a cena para girar a câmera.' },
    { titulo: 'Número de espiras', alvo: '#faraday-turns', texto: 'Mais espiras somam mais fluxo.',
      acao: { tipo: 'mudar', pedido: 'mude o número de espiras.' }, feito: 'A fem é proporcional ao número de espiras: ε = N·B·A·ω·sen(ωt).' },
    { titulo: 'Inicie a rotação', alvo: '.faraday-actions [data-play]', texto: 'Iniciar põe a bobina para girar.',
      acao: { tipo: 'clique', pedido: 'aperte Iniciar.' }, feito: 'A bobina gira e o gráfico desenha o fluxo e a fem, defasados de um quarto de volta.' },
    { titulo: 'O gráfico', alvo: '#faraday-chart', texto: 'O fluxo é máximo quando a fem é zero, e vice-versa: a fem depende de quanto o fluxo varia.' },
    { titulo: 'Frequência', alvo: '#faraday-frequency', texto: 'Gire mais rápido para ver a fem crescer.',
      acao: { tipo: 'mudar', pedido: 'mude a frequência de rotação.' }, feito: 'Com rotação mais rápida o fluxo varia mais depressa e a fem fica maior.' },
    { titulo: 'Passo a passo', alvo: '.faraday-actions [data-step="0.1"]', texto: 'Avance ou volte 0,1 s para estudar um instante. "Restaurar" volta ao início e aos parâmetros iniciais.' }
  ]
};
