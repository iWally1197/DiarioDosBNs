/* Painéis — Relatividade geral. Ficam à vista: título, Experimentos, Aprenda investigando, tela cheia,
   configurações e a barra de baixo (Iniciar, reiniciar, velocidade, relógio, gráficos e instrumentos). */
export default {
  id: 'relatividade-geral',
  palco: '#rg-palco',
  raiz: '#rg-lab',
  classe: 'pnl-rg',
  ocultar: ['.rg-esq', '.rg-dir'],
  categorias: [
    { id: 'construir', nome: 'Construir', icone: 'construcao', titulo: 'Construtor do universo', descricao: 'Arraste um corpo até a malha, ou escolha-o e aperte Enter.',
      secoes: [
        { titulo: 'Catálogo de corpos celestes', itens: ['#rg-categorias', '#rg-catalogo'] },
        { titulo: 'Posição e velocidade inicial', descricao: 'Coordenadas numéricas, velocidade e quando o corpo começa a se mover.', itens: ['#rg-opcoes'] }
      ] },
    { id: 'universo', nome: 'Universo', icone: 'universo', titulo: 'Meu universo', descricao: 'Os corpos que estão na simulação.',
      secoes: [
        { titulo: 'Corpos na simulação', itens: ['#rg-universo'] },
        { titulo: 'Cenário (fora da física)', descricao: 'Nebulosas, aglomerados e galáxias são só paisagem.', itens: ['#rg-cenario'] }
      ] },
    { id: 'propriedades', nome: 'Propriedades', icone: 'propriedades', titulo: 'Corpo selecionado', descricao: 'Massa, raio, rotação e velocidade do corpo escolhido.',
      secoes: [{ titulo: 'Propriedades do corpo', itens: ['#rg-propriedades'] }] },
    { id: 'simulacao', nome: 'Simulação', icone: 'experimento', titulo: 'Simulação', descricao: 'Como os corpos se atraem e o que acontece no tempo.',
      secoes: [
        { titulo: 'Modelo de gravitação', descricao: 'Newton, ou Newton com a correção relativística (1PN).', itens: ['.rg-campo:has(#rg-modelo)'] },
        { titulo: 'Rastros', itens: ['#rg-limpar-rastros'] },
        { titulo: 'Centro de Controle Científico', avancada: true, itens: ['#rg-abrir-centro'] }
      ] },
    { id: 'espaco-tempo', nome: 'Espaço-tempo', icone: 'espaco', titulo: 'Espaço-tempo', descricao: 'A malha é uma analogia visual da curvatura.',
      secoes: [
        { titulo: 'Malha do espaço-tempo', itens: ['.rg-campo:has(#rg-modo-malha)'] },
        { titulo: 'Intensidade visual', itens: ['.rg-campo:has(#rg-intensidade)'] },
        { titulo: 'Região do universo', avancada: true, itens: ['.rg-campo:has(#rg-regiao)'] }
      ] },
    { id: 'geodesicas', nome: 'Geodésicas', icone: 'geodesica', titulo: 'Geodésicas', descricao: 'Lance partículas e luz: a trajetória segue a métrica exata do corpo que mais atrai.',
      secoes: [{ titulo: 'Lançar partícula ou fóton', itens: ['section.rg-lancar'] }] },
    { id: 'investigar', nome: 'Investigar', icone: 'investigacao', titulo: 'Aprenda investigando', descricao: 'Compreender, Experimentar e Interpretar o experimento aberto.',
      secoes: [{ titulo: 'Experimento aberto', itens: ['#rg-aprender'] }] }
  ],
  // o botão "Aprenda investigando" e a escolha de um experimento abrem a categoria Investigar
  ligar(api) {
    /* o Centro de Controle abre atrás do painel que o chamou: recolhe o painel para as abas dele ficarem à mão */
    const centro = document.querySelector('#rg-centro');
    if (centro) new MutationObserver(() => { if (!centro.hidden) api.fechar(); }).observe(centro, { attributes: true, attributeFilter: ['hidden'] });
    document.querySelector('#rg-abrir-aprender')?.addEventListener('click', () => api.abrir('investigar'));
    document.querySelector('#rg-biblioteca')?.addEventListener('close', () => { if (new URLSearchParams(location.search).get('experimento')) api.abrir('investigar', { focar: false }); });
  }
};
