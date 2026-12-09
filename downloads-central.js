/* Central de downloads (09/12/2026): materiais enviados pelo painel (PDF, ZIP, .blend, MP4…),
   por categoria e com capa. Cada pessoa vê só o que o banco libera para ela (público, estudantes
   ou professores); o download usa link temporário assinado. */
import { supabasePromise } from '/src-supabase.js?v=single-client-20261130-1';

const alvo = document.querySelector('#central-downloads');
const el = (tag, attrs = {}, ...filhos) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v); }
  for (const f of filhos.flat()) if (f != null && f !== false) n.append(f);
  return n;
};
const tamanho = (b) => (b == null ? '' : b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const extensao = (nome) => (String(nome).match(/\.([a-z0-9]{2,5})$/i)?.[1] || 'arquivo').toUpperCase();

async function montar() {
  if (!alvo) return;
  const db = await supabasePromise;
  if (!db) return;
  const { data, error } = await db.from('downloads').select('id,title,description,file_name,storage_bucket,storage_path,cover_path,file_size,visibility,download_categories(name,position)').eq('is_published', true).order('title');
  if (error || !data?.length) return; // sem materiais (ou sem permissão): a seção continua oculta
  const grupos = new Map();
  for (const d of data) {
    const nome = d.download_categories?.name || 'Outros materiais';
    if (!grupos.has(nome)) grupos.set(nome, { pos: d.download_categories?.position ?? 9999, itens: [] });
    grupos.get(nome).itens.push(d);
  }
  const ordem = [...grupos.entries()].sort((a, b) => a[1].pos - b[1].pos || a[0].localeCompare(b[0], 'pt-BR'));
  const cartao = (d) => {
    const capa = el('div', { class: 'central-capa', 'aria-hidden': 'true' }, el('span', { text: extensao(d.file_name) }));
    if (d.cover_path) db.storage.from('downloads').createSignedUrl(d.cover_path, 3600).then(({ data: s }) => { if (s?.signedUrl) capa.replaceChildren(el('img', { src: s.signedUrl, alt: '', loading: 'lazy' })); });
    const botao = el('button', { type: 'button', class: 'download-button' }, 'Baixar ', el('span', { text: extensao(d.file_name).toLowerCase() }), el('b', { 'aria-hidden': 'true', text: ' ↓' }));
    botao.setAttribute('aria-label', `Baixar ${d.title}`);
    const st = el('small', { class: 'central-status', role: 'status' });
    botao.addEventListener('click', async () => {
      botao.disabled = true; st.textContent = '';
      const { data: s, error: e } = await db.storage.from(d.storage_bucket || 'downloads').createSignedUrl(d.storage_path, 60, { download: d.file_name });
      botao.disabled = false;
      if (e || !s?.signedUrl) { st.textContent = 'Entre na sua conta para baixar este material.'; return; }
      location.assign(s.signedUrl);
    });
    return el('article', { class: 'central-item' }, capa,
      el('div', { class: 'central-txt' }, el('h3', { text: d.title }), d.description ? el('p', { text: d.description }) : null,
        el('small', { text: [d.file_name, tamanho(d.file_size), d.visibility === 'teachers' ? 'para professores' : d.visibility === 'students' ? 'para quem tem conta' : ''].filter(Boolean).join(' · ') })),
      el('div', { class: 'central-acao' }, botao, st));
  };
  alvo.replaceChildren(
    el('div', { class: 'section-kicker', text: 'CENTRAL DE MATERIAIS' }), el('h2', { text: 'Materiais para baixar' }),
    el('p', { class: 'central-intro', text: 'Arquivos publicados pela equipe: apostilas, roteiros, projetos e vídeos. Alguns ficam disponíveis só para quem tem conta.' }),
    ...ordem.map(([nome, g]) => el('section', { class: 'central-grupo', 'aria-label': nome }, ordem.length > 1 ? el('h3', { class: 'central-cat', text: nome }) : null, el('div', { class: 'central-lista' }, ...g.itens.map(cartao)))));
  alvo.hidden = false;
}
montar().catch(() => {});
