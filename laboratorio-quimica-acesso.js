/* Diário dos BNs — entrada dos laboratórios de Química (20/12/2026).
   A página carrega este arquivo no lugar do módulo do laboratório:
     <script type="module" src="laboratorio-quimica-acesso.js?v=…" data-modulo="laboratorio-quimica-X/laboratorio.js?v=…"></script>
   Se o laboratório estiver no ar (painel administrativo → Gerenciar laboratórios → Química), o módulo é
   carregado sem nenhuma mudança. Fora do ar, o visitante vê só um aviso e o laboratório não é carregado.
   - No computador de desenvolvimento (localhost / 127.0.0.1) o laboratório sempre abre (testes).
   - Uma conta de administrador ativa vê o laboratório fora do ar, com uma faixa avisando.
   - Se o banco não responder em 3 s, vale o estado padrão do registro. */
import { lerEstadoQuimica, registroPorCaminho } from './laboratorio-quimica-publicacao.js?v=quimica-pub-20261220-1';

const tag = document.querySelector('script[src*="laboratorio-quimica-acesso.js"][data-modulo]');
const modulo = tag?.dataset.modulo || '';
const valido = /^laboratorio-quimica-[a-z0-9-]+\/[a-z0-9-]+\.js\?v=[a-z0-9-]+$/.test(modulo);
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const registro = registroPorCaminho(location.pathname);
const carregar = () => import(`./${modulo}`);

/* Os painéis (paineis/paineis.js) movem controles da página e só podem fazer isso depois que o laboratório
   pegou as suas referências. Como o módulo agora é carregado por aqui, eles esperam por esta promessa,
   criada antes de qualquer "await" (este script vem antes deles na página). */
let pronto;
window.__labPronto = new Promise((resolve) => { pronto = resolve; });

if (valido) try {
  if (local || !registro) await carregar();
  else {
    // baixa o módulo enquanto a consulta responde (não executa nada)
    const pre = document.createElement('link'); pre.rel = 'modulepreload'; pre.href = new URL(`./${modulo}`, import.meta.url).href; document.head.appendChild(pre);
    const estado = await lerEstadoQuimica();
    if (estado.visivel(registro.id)) await carregar();
    else if (await administrador()) { await carregar(); faixaAdministrador(estado.suspensa); }
    else mostrarAviso(estado.suspensa);
  }
} finally { pronto(); }
else pronto();

/* só procura uma conta se já houver sessão guardada neste navegador (visitantes não baixam nada a mais) */
async function administrador() {
  try {
    let tem = false;
    for (let i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token$/.test(localStorage.key(i) || '')) tem = true;
    if (!tem) return false;
    const { supabasePromise } = await import('./src-supabase.js?v=single-client-20261130-1');
    const cliente = await Promise.race([supabasePromise, new Promise((r) => setTimeout(() => r(null), 6000))]);
    if (!cliente) return false;
    const { data: sessao } = await cliente.auth.getSession();
    const uid = sessao?.session?.user?.id;
    if (!uid) return false;
    const { data } = await cliente.from('user_roles').select('role,status').eq('user_id', uid).eq('role', 'admin').eq('status', 'active').maybeSingle();
    return data?.role === 'admin';
  } catch { return false; }
}

function faixaAdministrador(suspensa) {
  const faixa = document.createElement('div');
  faixa.setAttribute('role', 'status');
  faixa.textContent = suspensa
    ? 'Os laboratórios de Química estão suspensos para os visitantes. Você vê este laboratório porque é administrador.'
    : 'Este laboratório está fora do ar para os visitantes. Você o vê porque é administrador.';
  faixa.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2147483000;max-width:min(92vw,560px);padding:9px 14px;border-radius:999px;background:rgba(154,120,53,.92);color:#fff;font:600 .82rem/1.35 system-ui,sans-serif;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.3);pointer-events:none';
  document.body.appendChild(faixa);
  setTimeout(() => faixa.remove(), 9000);
}

function mostrarAviso(suspensa) {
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

  const otimizacao = registro.otimizacao && !suspensa;
  const secao = document.createElement('section');
  secao.className = 'otim-aviso';
  secao.setAttribute('aria-labelledby', 'otim-titulo');
  const selo = document.createElement('span'); selo.className = 'otim-selo'; selo.textContent = 'Temporariamente indisponível';
  const h1 = document.createElement('h1'); h1.id = 'otim-titulo'; h1.textContent = titulo;
  const p = document.createElement('p');
  p.textContent = otimizacao
    ? 'Este laboratório está temporariamente fora do ar enquanto o deixamos mais leve e rápido, inclusive no celular. Ele volta em breve.'
    : suspensa
      ? 'Os laboratórios de Química estão temporariamente fora do ar. Eles voltam em breve.'
      : 'Este laboratório está temporariamente fora do ar. Ele volta em breve.';
  const acoes = document.createElement('div'); acoes.className = 'otim-acoes';
  const links = suspensa
    ? [['/laboratorios/', 'Ver todos os laboratórios', 'button button-primary'], ['/', 'Página inicial', 'button']]
    : [['/laboratorio-quimica/', 'Ver os laboratórios de Química', 'button button-primary'], ['/laboratorios/', 'Todos os laboratórios', 'button']];
  for (const [href, texto, classe] of links) {
    const a = document.createElement('a'); a.href = href; a.className = classe; a.textContent = texto; acoes.appendChild(a);
  }
  secao.append(selo, h1, p, acoes);
  main.className = 'otim-pagina';
  main.replaceChildren(secao);
}
