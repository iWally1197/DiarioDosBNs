/* Diário dos BNs — Laboratório Antigo: dados reais do site.
   Lê do Supabase só o que já é público (mesmas tabelas e regras do site clássico):
   public_account_counts (totais da comunidade) e site_settings.live_video (transmissão).
   Nada é inventado: se a leitura falhar, a interface diz que os dados não estão disponíveis. */
import { supabaseConfig } from '../supabase-config.js';

async function rest(path, timeout = 9000) {
  if (!supabaseConfig?.url || !supabaseConfig?.publishableKey) throw new Error('Serviço não configurado.');
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(`${supabaseConfig.url}/rest/v1/${path}`, {
      headers: { apikey: supabaseConfig.publishableKey, Authorization: `Bearer ${supabaseConfig.publishableKey}`, Accept: 'application/json' },
      signal: ctrl.signal, credentials: 'omit'
    });
    if (!r.ok) throw new Error(`Resposta ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

export async function fetchCounts() {
  const rows = await rest('public_account_counts?select=students,teachers,schools,updated_at&id=eq.true');
  const d = Array.isArray(rows) ? rows[0] : null;
  if (!d) throw new Error('Os totais não estão disponíveis.');
  const out = {};
  for (const k of ['students', 'teachers', 'schools']) {
    const n = Number(d[k]);
    if (!Number.isFinite(n) || n < 0) throw new Error('Contagem inválida.');
    out[k] = Math.floor(n);
  }
  out.updatedAt = d.updated_at ? new Date(d.updated_at) : null;
  return out;
}

export function youtubeEmbed(value) {
  let url;
  try { url = new URL(String(value || '').trim()); } catch { return ''; }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const id = host === 'youtu.be' ? url.pathname.split('/').filter(Boolean)[0]
    : !['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host) ? ''
      : url.pathname === '/watch' ? url.searchParams.get('v')
        : (() => { const p = url.pathname.split('/').filter(Boolean); const i = p.findIndex((x) => ['live', 'embed', 'shorts'].includes(x)); return i >= 0 ? p[i + 1] : ''; })();
  return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : '';
}

export async function fetchLive() {
  const rows = await rest('site_settings?select=value&key=eq.live_video');
  const v = (Array.isArray(rows) && rows[0]?.value) || { enabled: false };
  const embed = youtubeEmbed(v.youtube_url);
  return { enabled: v.enabled === true && Boolean(embed), configured: v.enabled === true, title: String(v.title || 'Diário dos BNs ao vivo'), description: String(v.description || ''), embed };
}

export async function fetchTopics() {
  const r = await fetch('/topics.json', { credentials: 'same-origin' });
  if (!r.ok) throw new Error('Tópicos indisponíveis.');
  const list = await r.json();
  return list.map((t) => ({ id: t.id, name: t.name, area: t.area, intro: t.intro, count: (t.animations || []).length }));
}
