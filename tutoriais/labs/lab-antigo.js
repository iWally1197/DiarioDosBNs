/* Tutorial — Laboratório antigo em 3D (/laboratorio-antigo/): visita com rolagem guiada. */
export default {
  id: 'lab-antigo',
  nome: 'Laboratório antigo em 3D',
  resumo: 'Percorra um laboratório antigo rolando a página e, nas simulações, lance projéteis mudando ângulo e velocidade.',
  botao: { fixo: true },
  passos: [
    { titulo: 'Role para visitar', alvo: '#t1', texto: 'Este laboratório é uma visita: role a página (ou use as setas e a barra de espaço) para andar pelas salas.' },
    { titulo: 'Simulações físicas', alvo: '#t7', texto: 'Na sala de simulações, você mesmo lança um projétil.' },
    { titulo: 'Ângulo de lançamento', alvo: '#ol-angle', texto: 'Escolha o ângulo de lançamento.',
      acao: { tipo: 'mudar', pedido: 'mude o ângulo.' }, feito: 'O ângulo mudou: sem ar, 45° dá o maior alcance.' },
    { titulo: 'Velocidade', alvo: '#ol-speed', texto: 'Escolha a velocidade de lançamento.',
      acao: { tipo: 'mudar', pedido: 'mude a velocidade.' }, feito: 'Dobrar a velocidade quadruplica o alcance (sem ar).' },
    { titulo: 'Lance', alvo: '#ol-launch', texto: 'Lance o projétil com os valores escolhidos.',
      acao: { tipo: 'clique', pedido: 'lance o projétil.' }, feito: 'A trajetória é uma parábola: o movimento horizontal é uniforme e o vertical é acelerado.' },
    { titulo: 'Acessibilidade e saída', alvo: '#t10', texto: 'No fim da visita ficam os ajustes de acessibilidade e a saída do laboratório.' }
  ]
};
