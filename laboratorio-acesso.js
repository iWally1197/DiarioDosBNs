/* Diário dos BNs — entrada das páginas de laboratório (Física e Química).
   A página carrega a entrada no lugar do módulo do laboratório (atributo data-modulo). Se o laboratório estiver no ar
   (Admin → Laboratórios), o módulo é carregado sem nenhuma mudança. Fora do ar, o visitante vê só um aviso e o código do
   laboratório não é executado, mesmo abrindo o endereço direto.
   - No computador de desenvolvimento (localhost / 127.0.0.1) o laboratório sempre abre (testes).
   - Uma conta de administrador ativa vê o laboratório fora do ar, com uma faixa avisando.
   - Se o banco não responder, vale o último estado conhecido neste navegador ou o estado padrão do registro. */
import { contaAdministradora } from './laboratorio-estado.js?v=pub-20261230-1';

const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

/* Os painéis (paineis/paineis.js) movem controles da página e só podem fazer isso depois que o laboratório pegou as
   suas referências: esperam por window.__labPronto, criada aqui antes de qualquer espera. */
export async function entrar({ modulos, situacao, faixa }) {
  let pronto;
  window.__labPronto = new Promise((resolve) => { pronto = resolve; });
  const carregar = async () => { for (const m of modulos) await import(m); };
  try {
    if (local || !situacao) return await carregar();
    // baixa os módulos enquanto a consulta responde (não executa nada)
    for (const m of modulos) { const pre = document.createElement('link'); pre.rel = 'modulepreload'; pre.href = m; document.head.appendChild(pre); }
    const s = await situacao();
    if (s.visivel) await carregar();
    else if (await contaAdministradora()) { await carregar(); faixaAdministrador(faixa(s)); }
    else mostrarAviso(s.aviso);
  } finally { pronto(); }
}

function faixaAdministrador(texto) {
  const faixa = document.createElement('div');
  faixa.setAttribute('role', 'status');
  faixa.textContent = texto;
  faixa.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2147483000;max-width:min(92vw,560px);padding:9px 14px;border-radius:999px;background:rgba(154,120,53,.92);color:#fff;font:600 .82rem/1.35 system-ui,sans-serif;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.3);pointer-events:none';
  document.body.appendChild(faixa);
  setTimeout(() => faixa.remove(), 9000);
}

export function mostrarAviso({ texto, links }) {
  // o tutorial pode ter começado enquanto a consulta respondia: fecha e esconde
  try { window.__tutorialBNs?.fechar?.(); } catch { /* ok */ }
  if (!window.__tutorialBNs) window.__tutorialBNs = { bloqueado: 'fora do ar' };
  const main = document.getElementById('conteudo');
  if (!main) return;
  const titulo = (document.title.split(' — ')[0] || 'Este laboratório').trim();
  document.body.classList.add('lab-fora-do-ar');
  document.querySelector('.skip-link')?.remove();

  const estilo = document.createElement('style');
  estilo.textContent = `
    body.lab-fora-do-ar { overflow: auto !important; }
    body.lab-fora-do-ar [class*="tut-"] { display: none !important; }
    .otim-aviso { max-width: 640px; margin: clamp(48px, 12vh, 140px) auto; padding: 32px clamp(20px, 5vw, 40px);
      border: 1px solid var(--linha, rgba(127,127,127,.3)); border-radius: 18px; background: var(--superficie, transparent); text-align: center; }
    .otim-aviso .otim-selo { display: inline-block; font: 600 .78rem/1 var(--fonte-mono, monospace); letter-spacing: .08em; text-transform: uppercase;
      padding: 7px 12px; border-radius: 999px; background: rgba(217,164,65,.16); color: #d9a441; margin-bottom: 18px; }
    .otim-aviso h1 { margin: 0 0 12px; font-size: clamp(1.5rem, 4vw, 2.1rem); }
    .otim-aviso p { margin: 0 auto 22px; max-width: 46ch; line-height: 1.55; opacity: .88; }
    .otim-aviso .otim-acoes { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }`;
  document.head.appendChild(estilo);

  const secao = document.createElement('section');
  secao.className = 'otim-aviso';
  secao.setAttribute('aria-labelledby', 'otim-titulo');
  const selo = document.createElement('span'); selo.className = 'otim-selo'; selo.textContent = 'Temporariamente indisponível';
  const h1 = document.createElement('h1'); h1.id = 'otim-titulo'; h1.textContent = titulo;
  const p = document.createElement('p');
  p.textContent = texto;
  const acoes = document.createElement('div'); acoes.className = 'otim-acoes';
  for (const [href, rotulo, classe] of links) {
    const a = document.createElement('a'); a.href = href; a.className = classe; a.textContent = rotulo; acoes.appendChild(a);
  }
  secao.append(selo, h1, p, acoes);
  main.className = 'otim-pagina';
  main.replaceChildren(secao);
}
