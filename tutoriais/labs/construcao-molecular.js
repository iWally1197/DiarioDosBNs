/* Tutorial — Construção molecular (/laboratorio-quimica-construcao-molecular/). */
const atomos = () => window.__cm?.b?.atomos?.size ?? window.__cm?.b?.atomos?.length ?? 0;
export default {
  id: 'construcao-molecular',
  nome: 'Construção molecular',
  resumo: 'Escolha elementos, coloque átomos na bancada, forme ligações e veja a molécula em 3D com nome, fórmula e geometria.',
  passos: [
    { titulo: 'Modos da bancada', alvo: '.cm-modos', texto: 'Escolha como trabalhar: montar livremente ou seguir os outros modos da bancada.' },
    { titulo: 'Escolha um elemento', alvo: '#cm-rapidos', texto: 'Toque em um elemento e depois na bancada — ou arraste o elemento até ela.',
      acao: { tipo: 'condicao', antes: atomos, condicao: (n0) => atomos() > n0, pedido: 'coloque um átomo na bancada.' },
      feito: 'O átomo entrou na bancada. Coloque outro perto dele para que se liguem conforme a valência.' },
    { titulo: 'Mais elementos', alvo: '#cm-tabela', texto: 'A tabela periódica completa, no painel Elementos, traz todos os elementos, não só os mais usados.' },
    { titulo: 'Gire a molécula', alvo: '#cm-canvas', texto: 'Arraste num espaço vazio para girar a molécula em 3D.',
      acao: { tipo: 'arrastar', pedido: 'arraste a cena.' }, feito: 'A geometria aparece melhor em 3D: os ângulos seguem a repulsão dos pares de elétrons.' },
    { titulo: 'Exemplos prontos', alvo: '#cm-bt-ex', texto: 'Monte moléculas conhecidas, como água, metano e gás carbônico.' },
    { titulo: 'Ferramentas de construção', alvo: '#cm-ferramentas', texto: 'Na barra à esquerda da bancada: Mover, Ajustar átomo e Girar escolhem o que o arraste faz; Desfazer, Refazer, Duplicar, Separar, Excluir e Limpar agem na bancada. Passe o mouse sobre um botão para ver o nome.' },
    { titulo: 'Painel da molécula', alvo: '#cm-painel-toggle', texto: 'O painel mostra fórmula, nome, massa molar, geometria e polaridade da molécula montada.' }
  ]
};
