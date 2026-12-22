/* Diário dos BNs — circuitos elétricos: acesso restrito.
   O laboratório ainda NÃO está aberto ao público: só uma conta de administrador ativa carrega a bancada.
   Qualquer outra pessoa (ou qualquer falha na consulta) vê o aviso, e o código do laboratório não é carregado.
   No computador de desenvolvimento (localhost) a bancada abre direto, para os testes.
   Para abrir ao público: troque PUBLICO para true e registre o laboratório no catálogo de Física. */
const PUBLICO = false;
const VERSAO = 'circuitos-20261222-1';
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && !new URLSearchParams(location.search).has('visitante');
const raiz = document.getElementById('ce');

async function administrador() {
  let tem = false;
  for (let i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token$/.test(localStorage.key(i) || '')) tem = true;
  if (!tem) return false;
  const { supabasePromise } = await import('/src-supabase.js?v=single-client-20261130-1');
  const cliente = await Promise.race([supabasePromise, new Promise((r) => setTimeout(() => r(null), 12000))]);
  if (!cliente) return false;
  const { data: sessao } = await cliente.auth.getSession();
  const uid = sessao?.session?.user?.id;
  if (!uid) return false;
  const { data } = await cliente.from('user_roles').select('role,status').eq('user_id', uid).eq('role', 'admin').eq('status', 'active').maybeSingle();
  return data?.role === 'admin';
}
function aviso() {
  const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
  const caixa = el('section', 'ce-restrito'), acoes = el('div', 'ce-restrito-acoes');
  for (const [href, texto, classe] of [['/laboratorios/', 'Ver os laboratórios', 'bn-botao bn-botao--primario'], ['/login/', 'Entrar', 'bn-botao bn-botao--secundario']]) { const a = el('a', classe, texto); a.href = href; acoes.append(a); }
  caixa.append(el('h1', 'bn-t2', 'Laboratório em preparação'), el('p', '', 'Esta página ainda não está aberta. Só a administração do site tem acesso por enquanto.'), acoes);
  raiz.replaceChildren(caixa);
}
let pode = PUBLICO || local;
if (!pode) try { pode = await administrador(); } catch { pode = false; }
if (pode) (await import(`./app.js?v=${VERSAO}`)).iniciar(raiz, { restrito: !PUBLICO });
else aviso();
