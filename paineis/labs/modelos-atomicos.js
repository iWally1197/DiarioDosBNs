/* Painéis — Modelos atômicos. Ficam à vista: a linha do tempo dos modelos, os menus do topo e a barra da cena. */
const abrirSeAparecer = (api, seletor, categoria) => {
  const alvo = document.querySelector(seletor);
  if (alvo) new MutationObserver(() => { if (!alvo.hidden) api.abrir(categoria, { focar: false }); }).observe(alvo, { attributes: true, attributeFilter: ['hidden'] });
};
export default {
  id: 'modelos-atomicos',
  palco: '#ma-stage',
  raiz: '#ma-lab',
  classe: 'pnl-ma',
  ocultar: ['#ma-panel'],
  categorias: [
    { id: 'explorar', nome: 'Explorar', icone: 'configuracoes', titulo: 'Explorar o modelo', descricao: 'Controles e partes do átomo no modelo escolhido.',
      secoes: [
        { titulo: 'Controles do modelo', itens: ['#ma-controls'] },
        { titulo: 'Partes do átomo', itens: ['#ma-components'] }
      ] },
    { id: 'experimento', nome: 'Experimento', icone: 'experimento', titulo: 'Experimento histórico', descricao: 'Aparece quando você abre um experimento pelo menu Experimentos.',
      secoes: [
        { titulo: 'Experimento em andamento', itens: ['#ma-exp'] },
        { titulo: 'Mais sobre o modelo', itens: ['#ma-extra'] }
      ] },
    { id: 'historia', nome: 'História', icone: 'aprendizagem', titulo: 'História do modelo', descricao: 'Quem propôs, o que explicou e o que ficou faltando.',
      secoes: [{ titulo: 'Linha do tempo e limites', itens: ['#ma-history'] }] }
  ],
  ligar(api) { abrirSeAparecer(api, '#ma-exp', 'experimento'); }
};
