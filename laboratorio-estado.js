/* Diário dos BNs — leitura do estado de publicação dos laboratórios (Física e Química), para todo o site público.
   Uma única consulta traz os laboratórios publicados: tabela public.animations, endereços (slug) "lab-…".
   A leitura é sempre ANÔNIMA, mesmo com alguém na conta. Era aqui o defeito de 30/12/2026: o catálogo e o menu de Física
   consultavam com a sessão da pessoa e deduziam "linha visível = publicado"; para o administrador o banco devolve também os
   que estão fora do ar, e o laboratório retirado continuava aparecendo como disponível.
   Sem cache: cada página pergunta ao banco. A última resposta fica guardada só para quando o banco não responder. */
const MEMORIA = 'diario-bns-labs-publicados';
let pendente = null;

async function consultar(prazo) {
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), prazo);
  try {
    const { supabaseConfig: cfg } = await import('./supabase-config.js');
    const r = await fetch(`${cfg.url}/rest/v1/animations?select=slug&slug=like.lab-*&is_published=eq.true`, {
      headers: { apikey: cfg.publishableKey, Authorization: `Bearer ${cfg.publishableKey}`, Accept: 'application/json' },
      signal: ctrl.signal, credentials: 'omit', cache: 'no-store'
    });
    if (!r.ok) throw new Error(`Resposta ${r.status}`);
    const linhas = await r.json();
    if (!Array.isArray(linhas)) throw new Error('Resposta inesperada');
    return linhas.map((x) => x.slug).filter((s) => typeof s === 'string');
  } finally { clearTimeout(t); }
}

/** { fonte: 'banco' | 'memoria' | 'padrao', publicados: Set | null }. "padrao" = banco sem resposta e nada guardado:
    quem chama usa o estado padrão de cada registro. */
export function lerPublicados({ prazo = 5000, novo = false } = {}) {
  if (novo) pendente = null;
  return (pendente ||= (async () => {
    let falha;
    for (let i = 0; i < 2; i++) try {
      const slugs = await consultar(prazo);
      try { localStorage.setItem(MEMORIA, JSON.stringify(slugs)); } catch { /* sem armazenamento */ }
      return { fonte: 'banco', publicados: new Set(slugs) };
    } catch (erro) { falha = erro; }
    console.warn('[laboratórios] estado de publicação não confirmado:', falha?.message || falha);
    pendente = null; // a próxima chamada tenta de novo
    try { const m = JSON.parse(localStorage.getItem(MEMORIA) || 'null'); if (Array.isArray(m)) return { fonte: 'memoria', publicados: new Set(m) }; } catch { /* ok */ }
    return { fonte: 'padrao', publicados: null };
  })());
}
export const esquecerPublicados = () => { pendente = null; };

/** Ao voltar para uma aba com a lista aberta (ou pelo botão Voltar), confere de novo. */
export function aoVoltarParaPagina(refazer, intervalo = 5000) {
  let ultima = Date.now();
  const conferir = () => { if (document.visibilityState !== 'visible' || Date.now() - ultima < intervalo) return; ultima = Date.now(); esquecerPublicados(); refazer(); };
  document.addEventListener('visibilitychange', conferir);
  addEventListener('pageshow', (e) => { if (e.persisted) { ultima = 0; conferir(); } });
}

/** Conta de administrador ativa? Só procura se já houver sessão guardada (visitante não baixa nada a mais). */
export async function contaAdministradora() {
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
