/* Diário dos BNs — "Tela cheia" onde o navegador não oferece a API (Safari no iPhone).
   Sem ela o botão dos laboratórios não fazia nada. Aqui o elemento pedido passa a ocupar a janela por CSS, e o resto do
   laboratório continua igual: document.fullscreenElement, exitFullscreen(), o evento "fullscreenchange" e a tecla Esc
   funcionam como na API, e as regras ":fullscreen" das folhas de estilo do site são repetidas para a classe .tela-cheia-css.
   Onde a API existe, este arquivo não faz nada. Entra nas páginas pelo gerador (ferramentas/navegacao.mjs). */
(() => {
  const E = Element.prototype, D = Document.prototype;
  if (E.requestFullscreen || E.webkitRequestFullscreen) return;
  let atual = null, folhas = false;
  const copiarRegras = () => {
    if (folhas) return; folhas = true;
    const nova = document.head.appendChild(document.createElement('style')).sheet, por = (texto) => { try { nova.insertRule(texto, nova.cssRules.length); } catch { /* regra que este navegador não aceita */ } };
    por('.tela-cheia-css { position: fixed !important; inset: 0 !important; z-index: 9990 !important; box-sizing: border-box !important; width: 100% !important; max-width: none !important; height: 100vh !important; height: 100dvh !important; max-height: none !important; margin: 0 !important; border-radius: 0 !important; overflow: auto; background-color: var(--bg, #0b1220); }');
    por('.tela-cheia-pai { transform: none !important; filter: none !important; perspective: none !important; contain: none !important; animation: none !important; backdrop-filter: none !important; will-change: auto !important; }'); // um pai com transform prenderia o "fixed" dentro dele
    por('html.tem-tela-cheia, html.tem-tela-cheia body { overflow: hidden !important; }');
    const visitar = (regras, embrulho) => { for (const r of regras) {
      if (r.selectorText?.includes(':fullscreen')) por(embrulho(r.cssText.replaceAll(':fullscreen', '.tela-cheia-css')));
      else if (r instanceof CSSMediaRule) visitar(r.cssRules, (t) => embrulho(`@media ${r.conditionText} { ${t} }`));
    } };
    for (const f of [...document.styleSheets]) { if (f === nova) continue; try { visitar(f.cssRules, (t) => t); } catch { /* folha de outra origem */ } }
  };
  const mudar = (el) => {
    atual?.classList.remove('tela-cheia-css'); atual = el;
    document.querySelectorAll('.tela-cheia-pai').forEach((n) => n.classList.remove('tela-cheia-pai')); for (let n = el?.parentElement; n && n !== document.documentElement; n = n.parentElement) n.classList.add('tela-cheia-pai');
    el?.classList.add('tela-cheia-css'); document.documentElement.classList.toggle('tem-tela-cheia', Boolean(el));
    document.dispatchEvent(new Event('fullscreenchange', { bubbles: true })); window.dispatchEvent(new Event('resize'));
  };
  E.requestFullscreen = async function () { copiarRegras(); mudar(this); };
  D.exitFullscreen = async () => { if (atual) mudar(null); };
  Object.defineProperty(D, 'fullscreenElement', { configurable: true, get: () => atual });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && atual) mudar(null); });
})();
