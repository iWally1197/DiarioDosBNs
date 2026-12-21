/* Diário dos BNs — publicação dos laboratórios de Química (20/12/2026).
   Mesmo mecanismo dos laboratórios de Física (laboratorio-publicacao.js): cada laboratório tem uma linha
   na tabela public.animations, identificada pelo slug; "is_published" é o estado individual.
   Uma linha a mais, a chave geral (lab-quimica-todos), suspende todos de uma vez sem mexer nos estados
   individuais: ao reativá-la, cada laboratório volta ao estado que tinha.
   Visitantes só leem as linhas publicadas (política do banco), então "no ar" = linha visível.
   Se o banco não responder, ou se os registros ainda não foram preparados (o painel os cria na primeira vez
   que a aba Química é aberta; o marcador "lab-quimica-registros", sempre publicado, diz que já foram),
   vale o estado padrão de cada registro (campo "padrao"). */
import { CHEM_EXPERIMENTS } from './laboratorio-quimica-lista.js?v=quimica-20261220-2';

export const TOPICO_QUIMICA = 'Laboratório de Química';

export const CHAVE_GERAL_QUIMICA = Object.freeze({
  slug: 'lab-quimica-todos', title: 'Laboratórios de Química — chave geral', topic: TOPICO_QUIMICA,
  summary: 'Controle geral: fora do ar, suspende todos os laboratórios de Química sem alterar o estado de cada um.', level: 'Ensino médio', padrao: true
});

export const MARCADOR_QUIMICA = Object.freeze({
  slug: 'lab-quimica-registros', title: 'Laboratórios de Química — registros preparados', topic: TOPICO_QUIMICA,
  summary: 'Marcador técnico: indica ao site que os controles de Química já existem no banco. Fica sempre publicado.', level: 'Ensino médio', padrao: true
});

/* laboratórios com bancada construída; "id" é o do cartão no catálogo (laboratorio-quimica-lista.js) */
const BASE = [
  { id: 'tabela-periodica', slug: 'lab-quimica-tabela-periodica', pagina: '/laboratorio-quimica-tabela-periodica/', padrao: true },
  { id: 'modelos-atomicos', slug: 'lab-quimica-modelos-atomicos', pagina: '/laboratorio-quimica-modelos-atomicos/', padrao: true },
  { id: 'experimentos-atomicos', slug: 'lab-quimica-experimentos-atomicos', pagina: '/laboratorio-quimica-experimentos-atomicos/', padrao: true },
  { id: 'ligacoes-quimicas', slug: 'lab-quimica-construcao-molecular', pagina: '/laboratorio-quimica-construcao-molecular/', padrao: true },
  { id: 'reacoes-quimicas', slug: 'lab-quimica-reacoes-quimicas', pagina: '/laboratorio-quimica-reacoes-quimicas/', padrao: false },
  { id: 'pilhas', slug: 'lab-quimica-pilhas', pagina: '/laboratorio-quimica-pilhas/', padrao: false }
];
/* cartões que abrem a página de outro laboratório e seguem o estado dele */
export const ACOMPANHA_QUIMICA = Object.freeze({ balanceamento: 'reacoes-quimicas' });

export const QUIMICA_PUBLICACAO = Object.freeze(BASE.map((r) => {
  const e = CHEM_EXPERIMENTS.find((x) => x.id === r.id) || {};
  return Object.freeze({ ...r, title: e.title || r.id, summary: e.description || '', level: e.level || 'Ensino médio', topic: TOPICO_QUIMICA, otimizacao: Boolean(e.otimizacao) });
}));
export const QUIMICA_SLUGS = Object.freeze([...QUIMICA_PUBLICACAO.map((r) => r.slug), CHAVE_GERAL_QUIMICA.slug, MARCADOR_QUIMICA.slug]);
export const registroQuimica = (id) => QUIMICA_PUBLICACAO.find((r) => r.id === (ACOMPANHA_QUIMICA[id] || id)) || null;

/* "/laboratorio-quimica-pilhas/", "/laboratorio-quimica-pilhas.html" ou ".../index.html" → registro */
export function registroPorCaminho(caminho) {
  const base = String(caminho || '').replace(/\/index\.html$/, '/').replace(/\.html$/, '/').replace(/\/?$/, '/');
  return QUIMICA_PUBLICACAO.find((r) => r.pagina === base) || null;
}

/* estado a partir dos slugs visíveis (publicados); sem dados ou sem o marcador = estado padrão */
export function montarEstado(publicados, fonte = 'banco') {
  const padrao = !publicados || !publicados.has(MARCADOR_QUIMICA.slug);
  const no = (slug, def) => (padrao ? def : publicados.has(slug));
  const suspensa = !no(CHAVE_GERAL_QUIMICA.slug, true);
  const individual = new Map(QUIMICA_PUBLICACAO.map((r) => [r.id, no(r.slug, r.padrao)]));
  return {
    fonte: padrao ? 'padrao' : fonte,
    suspensa,
    individual: (id) => { const r = registroQuimica(id); return r ? individual.get(r.id) : false; },
    visivel: (id) => { const r = registroQuimica(id); return Boolean(r) && !suspensa && individual.get(r.id); }
  };
}
export const estadoPadraoQuimica = () => montarEstado(null);

const CACHE = 'diario-bns-quimica-publicacao';
const VALIDADE = 60_000;
let pendente = null;
/* leitura anônima (a mesma que um visitante faz), com prazo e cache curto na aba */
export function lerEstadoQuimica({ prazo = 3000 } = {}) {
  if (pendente) return pendente;
  pendente = (async () => {
    try {
      const c = JSON.parse(sessionStorage.getItem(CACHE) || 'null');
      if (c && Date.now() - c.t < VALIDADE && Array.isArray(c.s)) return montarEstado(new Set(c.s), 'cache');
    } catch { /* sem sessionStorage */ }
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), prazo);
    try {
      const { supabaseConfig: cfg } = await import('./supabase-config.js');
      const r = await fetch(`${cfg.url}/rest/v1/animations?select=slug&slug=in.(${QUIMICA_SLUGS.join(',')})`, {
        headers: { apikey: cfg.publishableKey, Authorization: `Bearer ${cfg.publishableKey}`, Accept: 'application/json' },
        signal: ctrl.signal, credentials: 'omit', cache: 'no-store'
      });
      if (!r.ok) throw new Error(`Resposta ${r.status}`);
      const slugs = (await r.json()).map((x) => x.slug).filter((s) => QUIMICA_SLUGS.includes(s));
      try { sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), s: slugs })); } catch { /* ok */ }
      return montarEstado(new Set(slugs));
    } catch {
      return estadoPadraoQuimica();
    } finally { clearTimeout(timer); }
  })();
  return pendente;
}
export function esquecerEstadoQuimica() {
  pendente = null;
  try { sessionStorage.removeItem(CACHE); } catch { /* ok */ }
}
