/* Diário dos BNs — Construção molecular VR: trava do "voltar".
   No Android, o botão B de muitos controles (e o voltar do aparelho) chega ao navegador como "voltar página":
   o aluno saía do site no meio da calibração ou do VR. Enquanto a preparação e o VR estão abertos, o site guarda
   uma entrada extra no histórico; o "voltar" só consome essa entrada, ela é recolocada e o laboratório recebe
   um aviso `cmvr-voltar` (a Entrada o trata como o botão B). Fechar a aba ainda pede confirmação.
   Volume, liga/desliga e a troca de modo do controle são do aparelho: a página não tem como bloqueá-los. */

export const EVENTO = 'cmvr-voltar';

/** Liga a trava; devolve a função que a desliga e tira a entrada extra do histórico (Promise). */
export function travarVoltar({ janela = globalThis } = {}) {
  const h = janela.history;
  if (!h?.pushState) return () => Promise.resolve();
  const marca = { cmvrTrava: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
  const nossa = (s) => s?.cmvrTrava === marca.cmvrTrava;
  const avisar = () => janela.dispatchEvent(new janela.CustomEvent(EVENTO));
  h.pushState(marca, '');
  const aoVoltar = () => {
    if (nossa(h.state)) return; // voltou para outra entrada nossa (não deveria acontecer)
    h.pushState(marca, ''); // recoloca: o próximo "voltar" também fica no site
    avisar();
  };
  /* uma entrada recolocada sem toque do aluno pode ser pulada pelo Chrome; tocar ou teclar renova a trava */
  const renovar = () => { if (!nossa(h.state)) h.pushState(marca, ''); };
  const tecla = (e) => {
    if (e.key === 'GoBack' || e.key === 'BrowserBack') { e.preventDefault(); e.stopPropagation(); avisar(); }
  };
  const sair = (e) => { e.preventDefault(); e.returnValue = ''; };
  janela.addEventListener('popstate', aoVoltar);
  janela.addEventListener('keydown', tecla, true);
  janela.addEventListener('pointerdown', renovar, true);
  janela.addEventListener('beforeunload', sair);
  let ligada = true;
  return () => {
    if (!ligada) return Promise.resolve();
    ligada = false;
    janela.removeEventListener('popstate', aoVoltar);
    janela.removeEventListener('keydown', tecla, true);
    janela.removeEventListener('pointerdown', renovar, true);
    janela.removeEventListener('beforeunload', sair);
    if (!nossa(h.state)) return Promise.resolve();
    // tira a entrada extra (mesma página: não recarrega) e espera o navegador terminar, para quem vier depois
    // (limpar o endereço com replaceState) mexer na entrada certa
    return new Promise((ok) => {
      const fim = () => { janela.removeEventListener('popstate', fim); clearTimeout(tm); ok(); };
      const tm = setTimeout(fim, 500);
      janela.addEventListener('popstate', fim);
      h.back();
    });
  };
}
