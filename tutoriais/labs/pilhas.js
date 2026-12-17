/* Tutorial — Pilhas e eletroquímica 3D (/laboratorio-quimica-pilhas/). */
export default {
  id: 'pilhas',
  nome: 'Pilhas e eletroquímica 3D',
  resumo: 'Conheça a bancada: a pilha de Daniell, os eletrodos, as soluções, a ponte salina e o voltímetro.',
  passos: [
    { titulo: 'A bancada', alvo: '#pl-palco', texto: 'A pilha de Daniell está sobre a mesa: zinco em sulfato de zinco, cobre em sulfato de cobre, a ponte salina entre os béqueres e os fios ligados ao voltímetro. Arraste para girar e use a roda ou dois dedos para aproximar.' },
    { titulo: 'Clique numa peça', alvo: '#pl-canvas', texto: 'Cada peça é clicável: chapas metálicas, béqueres, ponte salina, fios e voltímetro. As informações aparecem no painel da direita.',
      acao: { tipo: 'clique', pedido: 'clique numa das chapas metálicas.' }, feito: 'A ficha mostra o elemento, o potencial-padrão de redução e o papel do eletrodo na pilha.' },
    { titulo: 'Troque um eletrodo', alvo: '#pl-metal1', texto: 'Escolha outro metal para o eletrodo 1. O laboratório consulta os potenciais-padrão e decide de novo quem é o ânodo e quem é o cátodo.',
      acao: { tipo: 'clique', pedido: 'escolha o magnésio (Mg).' }, feito: 'A chapa, a solução, os polos, as semirreações e a leitura do voltímetro mudaram juntos.' },
    { titulo: 'Mude a concentração', alvo: '#pl-c2', texto: 'Fora de 1 mol/L, a tensão segue a equação de Nernst. Diluir os íons do cátodo diminui a tensão; diluir os do ânodo aumenta.',
      acao: { tipo: 'mudar', pedido: 'arraste a concentração da solução 2.' }, feito: 'Veja a leitura e o ponto no gráfico de Nernst se moverem.' },
    { titulo: 'Escolha a ponte salina', alvo: '#pl-ponte', texto: 'A ponte salina mantém as soluções neutras. Alguns eletrólitos reagem com os íons da solução: o cloreto, por exemplo, precipita AgCl com íons prata.' },
    { titulo: 'Leia o voltímetro', alvo: '#pl-leitura', texto: 'A leitura é calculada pelo modelo ideal — não é uma medição. O cabo preto (COM) está no eletrodo 1 e o vermelho (V) no eletrodo 2: uma leitura negativa quer dizer que o polo positivo está no cabo preto.' },
    { titulo: 'Veja o cálculo', alvo: '.pl-pecas [data-peca="voltimetro"]', texto: 'Na ficha do voltímetro, o cálculo aparece passo a passo: E°pilha = E°cátodo − E°ânodo, o número de elétrons e a equação de Nernst.',
      acao: { tipo: 'clique', pedido: 'toque em Voltímetro.' }, feito: 'Cada passo traz os números da montagem atual.' },
    { titulo: 'Elétrons e íons', alvo: '#pl-fluxo', texto: 'Ligue o fluxo para ver o sentido dos elétrons no fio (do ânodo para o cátodo) e o dos íons na ponte salina. Elétrons não passam pela solução.' },
    { titulo: 'Feche o circuito', alvo: '#pl-ligado', texto: 'Com o interruptor fechado, a pilha fornece corrente à carga. Repare que a leitura cai: parte da força eletromotriz fica na resistência interna (U = E − I·r).',
      acao: { tipo: 'clique', pedido: 'feche o interruptor.' }, feito: 'Agora passa corrente, e a ficha da carga mostra I, U e a potência.' },
    { titulo: 'Deixe o tempo correr', alvo: '#pl-iniciar', texto: 'A simulação usa a lei de Faraday: a carga que passa pelo fio consome o zinco e o Cu²⁺ e deposita cobre. A tensão cai devagar, conforme a equação de Nernst.',
      acao: { tipo: 'clique', pedido: 'toque em Iniciar.' }, feito: 'Veja o relógio, as concentrações e as chapas mudando.' },
    { titulo: 'Olhe por dentro', alvo: '[data-modo="micro"]', texto: 'A visão microscópica mostra os átomos saindo da rede do ânodo, os elétrons no fio, os íons chegando ao cátodo e os íons da ponte, na proporção certa da reação.' },
    { titulo: 'Analise os dados', alvo: '.pl-graf-tipo', texto: 'Os gráficos de tensão, corrente e concentração usam os dados que a simulação acabou de gerar — não são medições reais.' },
    { titulo: 'Compare pilhas', alvo: '[data-lab="comparar"]', texto: 'No modo Comparação, até 4 pilhas ficam lado a lado na mesma mesa, com uma tabela e gráficos que mudam sozinhos quando você troca um metal.' },
    { titulo: 'Monte a sua pilha', alvo: '[data-lab="livre"]', texto: 'Na Montagem livre você coloca cada peça. Se algo estiver errado ou fora do comum, o laboratório explica o problema e como corrigir.' },
    { titulo: 'Evolução das pilhas', alvo: '[data-lab="historia"]', texto: 'Uma linha do tempo com 10 marcos, da pilha de Volta (1800) às baterias atuais. Cada um tem um modelo 3D com peças clicáveis, que pode ficar transparente ou explodido, e uma ficha com contexto, reações e fontes.' },
    { titulo: 'Aprenda e se desafie', alvo: '#pl-abrir-aprender', texto: 'Em Aprender ficam 9 lições curtas, cada uma com um exemplo tirado da pilha que está na sua bancada, e 8 desafios que o laboratório confere sozinho enquanto você mexe.' }
  ]
};
