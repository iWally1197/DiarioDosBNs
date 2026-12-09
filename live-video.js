/* Seção "ao vivo" da página inicial.
   Desde 09/12/2026 lê a agenda de transmissões (função transmissoes_agenda): mostra a que está no ar,
   senão a próxima agendada, senão o vídeo fixado; e lista as próximas. Se a função não existir
   (banco antigo), cai na configuração antiga site_settings.live_video. */
(() => {
  const section = document.querySelector('.live-video-section');
  const player = document.querySelector('#live-video-player');
  if (!section || !player) return;

  const status = document.querySelector('#live-video-status');
  const liveNav = document.querySelector('a[href="#ao-vivo"]');
  const title = document.querySelector('#live-video-name');
  const description = document.querySelector('#live-video-description');
  const info = document.querySelector('.live-video-info');

  function showOffline(message) {
    player.replaceChildren();
    const empty = document.createElement('div');
    empty.className = 'live-video-empty';
    const icon = document.createElement('span'); icon.setAttribute('aria-hidden', 'true'); icon.textContent = '▶';
    const strong = document.createElement('strong'); strong.textContent = 'O vídeo ao vivo aparecerá aqui';
    const text = document.createElement('p'); text.textContent = message || 'A transmissão ainda não foi configurada.';
    empty.append(icon, strong, text);
    player.append(empty);
    setStatus('AGUARDANDO TRANSMISSÃO', false);
  }
  function setStatus(text, live) {
    if (!status) return;
    status.textContent = text;
    status.classList.toggle('is-live', Boolean(live));
  }

  function youtubeEmbed(value) {
    let url;
    try { url = new URL(String(value || '').trim()); } catch { return ''; }
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) : '';
    }
    if (!['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) return '';
    if (url.pathname === '/watch') {
      const id = url.searchParams.get('v');
      return id ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) : '';
    }
    const parts = url.pathname.split('/').filter(Boolean);
    const marker = parts.findIndex((part) => ['live', 'embed', 'shorts'].includes(part));
    const id = marker >= 0 ? parts[marker + 1] : '';
    return id ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) : '';
  }
  const dataHora = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' });
  };

  function showVideo(item, badge, live) {
    if (title) title.textContent = item.titulo || 'Diário dos BNs ao vivo';
    if (description) description.textContent = item.descricao || 'Acompanhe as transmissões e aulas ao vivo do projeto.';
    const src = youtubeEmbed(item.url);
    if (!src) { showOffline('O link configurado não é um vídeo válido do YouTube.'); return; }
    const frame = document.createElement('iframe');
    frame.src = src + '?rel=0&modestbranding=1';
    frame.title = item.titulo || 'Transmissão ao vivo do Diário dos BNs';
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allowFullscreen = true;
    frame.loading = 'lazy';
    player.replaceChildren(frame);
    setStatus(badge, live);
  }

  function showAgenda(proximas) {
    info?.querySelector('.live-video-agenda')?.remove();
    if (!info || !proximas.length) return;
    const box = document.createElement('div');
    box.className = 'live-video-agenda';
    const h = document.createElement('h4'); h.textContent = 'Próximas transmissões';
    const ul = document.createElement('ul'); ul.setAttribute('role', 'list');
    for (const p of proximas.slice(0, 4)) {
      const li = document.createElement('li');
      const quando = document.createElement('time'); quando.dateTime = p.inicio; const txt = dataHora(p.inicio); quando.textContent = txt.charAt(0).toUpperCase() + txt.slice(1);
      const nome = document.createElement('span'); nome.textContent = p.titulo;
      li.append(quando, nome); ul.append(li);
    }
    box.append(h, ul);
    info.append(box);
  }

  async function client() {
    const module = await import('./src-supabase.js?v=single-client-20261130-1');
    const c = await module.supabasePromise;
    if (!c) throw new Error(module.supabaseLoadError || 'Serviço de configuração indisponível.');
    return c;
  }

  async function carregar() {
    const c = await client();
    const agenda = await c.rpc('transmissoes_agenda');
    if (!agenda.error) return { tipo: 'agenda', itens: agenda.data || [] };
    // banco ainda sem a agenda: configuração antiga
    const { data, error } = await c.from('site_settings').select('value').eq('key', 'live_video').maybeSingle();
    if (error) throw error;
    return { tipo: 'antigo', config: data?.value || { enabled: false } };
  }

  function mostrar(r) {
    if (r.tipo === 'antigo') {
      const cfg = r.config;
      section.hidden = cfg.enabled !== true;
      if (liveNav) liveNav.hidden = section.hidden;
      if (section.hidden) return;
      showVideo({ titulo: cfg.title, descricao: cfg.description, url: cfg.youtube_url }, 'VÍDEO CONFIGURADO', true);
      return;
    }
    const itens = r.itens;
    const aoVivo = itens.find((i) => i.situacao === 'ao_vivo');
    const proximas = itens.filter((i) => i.situacao === 'agendada').sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
    const fixada = itens.find((i) => i.fixada);
    const principal = aoVivo || proximas[0] || fixada;
    section.hidden = !principal;
    if (liveNav) liveNav.hidden = section.hidden;
    if (!principal) return;
    if (aoVivo) showVideo(aoVivo, 'AO VIVO AGORA', true);
    else if (principal === proximas[0]) showVideo(principal, `AGENDADA · ${dataHora(principal.inicio).toUpperCase()}`, false);
    else showVideo(fixada, 'VÍDEO EM DESTAQUE', false);
    showAgenda(proximas.filter((p) => p !== principal));
  }

  let ultimo = '';
  const atualizar = () => carregar().then((r) => {
    const chave = JSON.stringify(r);
    if (chave === ultimo) return; // não recarrega o vídeo se nada mudou
    ultimo = chave; mostrar(r);
  });
  atualizar().catch(() => {
    section.hidden = true;
    if (liveNav) liveNav.hidden = true;
  });
  // confere de novo a cada 2 minutos (uma transmissão agendada pode começar com a página aberta)
  setInterval(() => { if (document.visibilityState === 'visible') atualizar().catch(() => {}); }, 120000);
})();
