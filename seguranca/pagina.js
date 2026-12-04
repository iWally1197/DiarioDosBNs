/* Diário dos BNs — comportamentos que antes ficavam em atributos inline (onload, onsubmit).
   A política de segurança de conteúdo (CSP) do site bloqueia atributos inline, então eles moram aqui. */
(() => {
  'use strict';
  // fontes do Google carregadas sem travar a página: o <link> chega com media="print" e vira "all" ao carregar
  const ativar = (link) => { link.media = 'all'; };
  document.querySelectorAll('link[data-fonte-assincrona]').forEach((link) => {
    if (link.sheet) ativar(link);
    else link.addEventListener('load', () => ativar(link), { once: true });
  });
  // formulários de configuração dos laboratórios não enviam nada para o servidor
  document.addEventListener('submit', (event) => {
    if (event.target instanceof HTMLFormElement && event.target.hasAttribute('data-sem-envio')) event.preventDefault();
  }, true);
})();
