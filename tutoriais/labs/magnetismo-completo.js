/* Tutorial — Ímãs e eletroímãs, bancada avançada (/laboratorio-magnetismo-completo/). */
export default {
  id: 'magnetismo-completo',
  nome: 'Ímãs e eletroímãs — bancada avançada',
  resumo: 'Investigue ímãs permanentes, eletroímãs e o campo magnético com sensor, bússola, gráficos e controles numéricos.',
  passos: [
    { titulo: 'Os modos', alvo: '#mode-tab-permanent', texto: 'As abas do topo escolhem o assunto: ímã permanente, eletroímã, campo magnético, interação entre ímãs e experimentos com gráficos.' },
    { titulo: 'A bancada', alvo: '#magnet-canvas', texto: 'Arraste o ímã, a bússola ou o sensor na cena.',
      acao: { tipo: 'arrastar', pedido: 'arraste um objeto na cena.' }, feito: 'O campo é recalculado na hora: as linhas e o sensor acompanham a nova posição.' },
    { titulo: 'Orientação do ímã', alvo: '#magnet-angle', texto: 'Gire o ímã com este controle.',
      acao: { tipo: 'mudar', pedido: 'mude a orientação.' }, feito: 'As linhas giram junto com o ímã: o campo depende da orientação dos polos.' },
    { titulo: 'Inverter os polos', alvo: '#invert-magnet', texto: 'Este botão troca o norte com o sul.',
      acao: { tipo: 'clique', pedido: 'inverta os polos.' }, feito: 'O sentido do campo se inverteu em todos os pontos; o desenho das linhas é o mesmo.' },
    { titulo: 'O que mostrar', alvo: '#show-lines', texto: 'Estas caixas mostram linhas de campo, vetores B, mapa de intensidade e grade.',
      acao: { tipo: 'mudar', pedido: 'ligue ou desligue uma camada.' }, feito: 'As camadas mudam só a visualização, não o campo.' },
    { titulo: 'Objetos', alvo: '#action-menu-toggle', texto: 'Por este menu você adiciona, remove e configura ímãs, bússolas e sensores.' },
    { titulo: 'Experimentos e gráficos', alvo: '#mode-tab-graphs', texto: 'Nesta aba ficam os experimentos com medidas e gráficos do campo.' },
    { titulo: 'Modo avançado', alvo: '#complexity-toggle', texto: 'O modo avançado mostra mais controles numéricos, como magnetização e densidade das linhas.' }
  ]
};
