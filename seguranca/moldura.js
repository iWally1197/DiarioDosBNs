/* Diário dos BNs — proteção contra clickjacking nas páginas de conta e administração.
   O GitHub Pages não envia X-Frame-Options nem CSP frame-ancestors, então a página nasce escondida
   (html[data-protecao-moldura] body { display: none }) e só aparece quando não está dentro de um
   iframe de outro site. Se estiver, tenta abrir a página fora do iframe; se o site hospedeiro impedir,
   a página continua escondida. */
(() => {
  'use strict';
  let emMoldura = true;
  try { emMoldura = window.self !== window.top; } catch { emMoldura = true; }
  if (!emMoldura) {
    document.documentElement.removeAttribute('data-protecao-moldura');
    return;
  }
  try { window.top.location.replace(window.self.location.href); } catch { /* bloqueado: segue escondida */ }
})();
