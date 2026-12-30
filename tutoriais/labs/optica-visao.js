/* Tutorial — Óptica da visão (/laboratorio-optica-visao/). */
export default {
  id: 'optica-visao',
  nome: 'Óptica da visão',
  resumo: 'Em menos de 2 minutos: siga a luz no olho, mude o grau, coloque a lente e compare.',
  passos: [
    { titulo: 'Escolha um laboratório', alvo: '#ov-lista, #ov-menu', texto: 'Cada condição visual tem o seu laboratório. Miopia é um bom começo.',
      acao: { tipo: 'condicao', condicao: () => Boolean(window.__visao?.estado().lab), pedido: 'abra um dos laboratórios.' }, feito: 'Você pode trocar de laboratório quando quiser: cada um guarda o que você mudou.' },
    { titulo: 'O olho e a luz', alvo: '#ov-grade', texto: 'A luz vem da esquerda e entra pela córnea. O ponto marcado é onde os raios se juntam. Ao lado, a imagem calculada com esses raios.' },
    { titulo: 'Mude o olho', alvo: '#ov-g-olho', texto: 'A aba Olho muda a distância do objeto e as medidas do olho.',
      acao: { tipo: 'mudar', pedido: 'mude um dos valores.' }, feito: 'Raios, imagem e resultados mudaram juntos: tudo sai da mesma conta.' },
    { titulo: 'Troque a lente', alvo: '#ov-g-lentes', texto: 'Na aba Lente há seis tipos. Logo abaixo, “Ajustar para corrigir” calcula a potência em passos de 0,25 di.' },
    { titulo: 'Compare', alvo: '#ov-vistas', texto: 'Veja o olho sem correção, com correção ou os dois lado a lado.' },
    { titulo: 'Os raios', alvo: '#ov-legenda', texto: 'Toque num número para ligar ou desligar um raio. Linha cheia é luz; tracejada é prolongamento.' },
    { titulo: 'Guiado e desafio', alvo: '#ov-modos', texto: 'O modo guiado propõe experiências passo a passo. No desafio, o grau fica escondido e você escolhe a correção.' }
  ]
};
