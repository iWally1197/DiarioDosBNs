/* Diário dos BNs — navegação do site (cabeçalho data-nav="2").
   O HTML do menu, das migalhas e do rodapé é gravado nas páginas por ferramentas/navegacao.mjs a partir de
   navegacao/mapa-do-site.js. Este módulo só dá comportamento a ele:
   · painéis do menu (mouse, clique e teclado) e a gaveta com acordeões no celular;
   · área da conta (Entrar / Criar conta, ou “Minha conta” depois do login — o estado vem de src-app.js);
   · lista de laboratórios de Física publicada (a mesma consulta do catálogo /laboratorio/);
   · busca geral (janela com sugestões, caixa da página inicial e a página /busca/);
   · visitas recentes (“Continue de onde parou”, guardadas só neste navegador). */
import { PAGINAS, ICONES, AREAS, ATALHOS, paginaDoCaminho } from './mapa-do-site.js?v=nav-20261230-1';

const VERSAO = 'nav-20261230-1';
const root = document.documentElement;
const header = document.querySelector('header.site-header[data-nav="2"]');
const celular = matchMedia('(max-width: 1080px)');
const mouseFino = matchMedia('(hover: hover) and (pointer: fine)');

export const icone = (nome, classe = 'nav2-svg') => `<svg class="${classe}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONES[nome] || ICONES.documento}</svg>`;
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cor = (area) => AREAS[area]?.cor || AREAS.sobre.cor;
const prazo = (promessa, ms) => Promise.race([promessa, new Promise((_, falha) => setTimeout(() => falha(new Error('tempo esgotado')), ms))]);

/* ------------------------------------------------------------------ menu principal */
function iniciarMenu() {
  const nav = header.querySelector('#primary-nav');
  if (!nav) return;
  const paineis = [...nav.querySelectorAll('.nav2-tem-painel')];
  const botao = (li) => li.querySelector(':scope > .nav2-topo');
  let aberto = null, abrirT = 0, fecharT = 0, abertoEm = 0;

  const fechar = (li, devolverFoco = false) => {
    if (!li) return;
    li.classList.remove('is-aberto');
    botao(li).setAttribute('aria-expanded', 'false');
    if (aberto === li) aberto = null;
    if (devolverFoco) botao(li).focus();
  };
  const abrir = (li, focarPrimeiro = false) => {
    if (aberto && aberto !== li && !celular.matches) fechar(aberto);
    li.classList.add('is-aberto');
    botao(li).setAttribute('aria-expanded', 'true');
    aberto = li;
    abertoEm = performance.now();
    if (li.dataset.secao === 'laboratorios') void preencherFisica();
    if (focarPrimeiro) li.querySelector('.nav2-painel a[href]:not([hidden])')?.focus();
  };

  for (const li of paineis) {
    const b = botao(li);
    b.addEventListener('click', () => {
      // logo depois de abrir pelo mouse, o clique confirma (não fecha)
      if (li.classList.contains('is-aberto') && !(mouseFino.matches && !celular.matches && performance.now() - abertoEm < 450)) fechar(li);
      else abrir(li);
    });
    b.addEventListener('keydown', (e) => {
      if (celular.matches) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); abrir(li, true); }
    });
    li.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || celular.matches) return;
      clearTimeout(fecharT); clearTimeout(abrirT);
      abrirT = setTimeout(() => abrir(li), aberto ? 0 : 110);
    });
    li.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse' || celular.matches) return;
      clearTimeout(abrirT);
      fecharT = setTimeout(() => { if (aberto === li) fechar(li); }, 260);
    });
    li.addEventListener('focusout', (e) => {
      if (!celular.matches && aberto === li && !li.contains(e.relatedTarget)) fechar(li);
    });
    // setas dentro do painel
    li.querySelector('.nav2-painel')?.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const links = [...li.querySelectorAll('.nav2-painel a[href]')].filter((a) => a.offsetParent);
      const i = links.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      links[(i + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length].focus();
    });
  }

  document.addEventListener('click', (e) => {
    if (aberto && !celular.matches && !aberto.contains(e.target)) fechar(aberto);
  });

  /* gaveta do celular */
  const toggle = header.querySelector('.menu-toggle');
  const rotulo = toggle?.querySelector('.sr-only');
  const gavetaAberta = () => nav.classList.contains('is-open');
  const setGaveta = (abrirGaveta) => {
    nav.classList.toggle('is-open', abrirGaveta);
    toggle?.setAttribute('aria-expanded', String(abrirGaveta));
    if (rotulo) rotulo.textContent = abrirGaveta ? 'Fechar menu' : 'Abrir menu';
    root.classList.toggle('nav2-gaveta-aberta', abrirGaveta);
    if (abrirGaveta) {
      // a seção atual já vem aberta
      const atual = paineis.find((li) => li.classList.contains('is-atual'));
      if (atual && !atual.classList.contains('is-aberto')) abrir(atual);
      nav.scrollTop = 0;
      requestAnimationFrame(() => nav.querySelector('a[href],button')?.focus());
    }
  };
  if (toggle) {
    toggle.dataset.diarioMenuBound = 'true';
    toggle.addEventListener('click', () => setGaveta(!gavetaAberta()));
  }
  nav.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (link && celular.matches && gavetaAberta()) setGaveta(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (celular.matches && gavetaAberta()) { setGaveta(false); toggle?.focus(); return; }
      if (aberto) fechar(aberto, true);
      return;
    }
    // Tab fica dentro da gaveta enquanto ela está aberta
    if (e.key === 'Tab' && celular.matches && gavetaAberta()) {
      const itens = [toggle, ...nav.querySelectorAll('a[href],button,input')].filter((el) => el && el.offsetParent !== null && !el.closest('[hidden]'));
      const primeiro = itens[0], ultimo = itens[itens.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    }
  });
  celular.addEventListener('change', () => {
    setGaveta(false);
    paineis.forEach((li) => fechar(li));
  });

  /* botão de busca dentro da gaveta (celular) */
  const buscaGaveta = document.createElement('button');
  buscaGaveta.type = 'button';
  buscaGaveta.className = 'nav2-gaveta-busca';
  buscaGaveta.dataset.abrirBusca = '';
  buscaGaveta.innerHTML = `${icone('busca')}<span>Buscar no site</span>`;
  nav.prepend(buscaGaveta);
  buscaGaveta.addEventListener('click', () => setGaveta(false));
}

/* ------------------------------------------------------------------ conta */
function iniciarConta() {
  const nav = header.querySelector('#primary-nav');
  const inicial = nav?.querySelector('[data-area-menu],.nav-account-links');
  if (!inicial) return;
  // envolve a área da conta: src-app.js troca o conteúdo (replaceWith) e o envoltório continua no lugar
  const area = document.createElement('div');
  area.className = 'nav2-conta';
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'nav2-conta-botao';
  botao.hidden = true;
  botao.setAttribute('aria-expanded', 'false');
  botao.setAttribute('aria-controls', 'nav2-conta-painel');
  botao.innerHTML = `${icone('conta')}<span>Minha conta</span><svg class="nav2-seta" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  inicial.before(area);
  area.append(botao, inicial);

  const fechar = () => { area.classList.remove('is-aberto'); botao.setAttribute('aria-expanded', 'false'); };
  botao.addEventListener('click', () => {
    const abrir = !area.classList.contains('is-aberto');
    area.classList.toggle('is-aberto', abrir);
    botao.setAttribute('aria-expanded', String(abrir));
    if (abrir) area.querySelector('.nav-account-links a:not([hidden]),.nav-account-links button:not([hidden])')?.focus();
  });
  document.addEventListener('click', (e) => { if (!area.contains(e.target)) fechar(); });
  area.addEventListener('keydown', (e) => { if (e.key === 'Escape' && area.classList.contains('is-aberto')) { e.stopPropagation(); fechar(); botao.focus(); } });
  area.addEventListener('focusout', (e) => { if (!area.contains(e.relatedTarget)) fechar(); });

  const sincronizar = () => {
    const links = area.querySelector('.nav-account-links,[data-area-menu]');
    if (!links) return;
    if (links.id !== 'nav2-conta-painel') links.id = 'nav2-conta-painel';
    const sair = links.querySelector('[data-logout]');
    const logado = Boolean(sair && !sair.hidden);
    if (header.classList.contains('nav2-logado') !== logado) header.classList.toggle('nav2-logado', logado);
    if (botao.hidden === logado) botao.hidden = !logado;
    if (!logado) fechar();
  };
  new MutationObserver(sincronizar).observe(area, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  sincronizar();
  void verificarSessao(area, botao);
}

/* sessão em todas as páginas: logado → some "Entrar / Criar conta", aparece o perfil (foto + nome) */
const DESTINO = { admin: '/admin/', professor: '/professor/', escola: '/escola/', aluno: '/aluno/' };
const ROTULO = { admin: 'administrador', professor: 'professor', escola: 'escola', aluno: 'aluno' };
function linksDaConta(area) {
  let links = area.querySelector('.nav-account-links,[data-area-menu]');
  if (links && !links.querySelector('[data-logout]')) {
    // páginas sem src-app.js: monta o mesmo menu (src-app.js reaproveita pelo data-account-links)
    const novo = document.createElement('div');
    novo.className = 'nav-account nav-account-links';
    novo.dataset.accountLinks = 'true';
    novo.innerHTML = '<a data-account-link data-area-profile href="/perfil/">Perfil</a><a data-account-link data-area-dashboard hidden></a><a data-account-link data-area-login href="/login/">Entrar</a><a data-account-link data-area-signup href="/cadastro/">Criar conta</a><button class="nav-signout" type="button" data-logout hidden>Sair</button>';
    links.replaceWith(novo);
    links = novo;
  }
  return links;
}
function mostrarPerfil(botao, nome, foto) {
  const primeiro = String(nome || '').trim().split(/\s+/)[0] || 'Minha conta';
  const txt = botao.querySelector('span');
  if (txt) txt.textContent = primeiro;
  botao.setAttribute('aria-label', `Conta de ${String(nome || '').trim() || 'usuário'}`);
  let av = botao.querySelector('.nav2-avatar');
  if (!av) {
    av = document.createElement('span');
    av.className = 'nav2-avatar';
    av.setAttribute('aria-hidden', 'true');
    botao.querySelector('svg.nav2-svg')?.replaceWith(av);
    if (!av.isConnected) botao.prepend(av);
  }
  av.replaceChildren();
  if (typeof foto === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(foto)) {
    const img = document.createElement('img');
    img.src = foto; img.alt = ''; img.width = 26; img.height = 26;
    av.append(img);
  } else {
    av.textContent = (primeiro[0] || '?').toLocaleUpperCase('pt-BR');
  }
}
function sessaoGuardada() {
  if (window.diarioSessaoGuardada) return window.diarioSessaoGuardada;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const chave = localStorage.key(i) || '';
      if (!/^sb-.+-auth-token$/.test(chave)) continue;
      const dado = JSON.parse(localStorage.getItem(chave) || 'null');
      const s = dado && (dado.currentSession || dado);
      if (s && s.refresh_token && s.user && s.user.id) return s;
    }
  } catch { /* sem localStorage */ }
  return null;
}
async function clienteSupabase() {
  try {
    const m = await import('/src-supabase.js?v=single-client-20261130-1');
    return await prazo(m.supabasePromise, 12000);
  } catch { return null; }
}
async function lerRest(caminho, token) {
  const { supabaseConfig: c } = await import('/supabase-config.js');
  const r = await prazo(fetch(`${c.url}/rest/v1/${caminho}`, { headers: { apikey: c.publishableKey, Authorization: `Bearer ${token}`, Accept: 'application/json' } }), 8000);
  if (!r.ok) throw new Error('consulta recusada');
  return r.json();
}
/* uso real dos laboratórios para o perfil: o servidor aceita só os nomes da lista e conta uma visita a cada 10 min */
const LABS_COM_REGISTRO = new Set(['movimento-retilineo', 'relatividade-geral', 'mru', 'mruv', 'queda-livre', 'espelhos', 'magnetismo', 'magnetismo-completo', 'faraday', 'vetores', 'vetores-avancado', 'experimento', 'tabela-periodica', 'modelos-atomicos', 'experimentos-atomicos', 'construcao-molecular', 'lab-antigo', 'lab-digital']);
async function registrarUsoLaboratorio(token) {
  const id = paginaDoCaminho(location.pathname);
  if (!token || !LABS_COM_REGISTRO.has(id)) return;
  try {
    const { supabaseConfig: c } = await import('/supabase-config.js');
    await fetch(`${c.url}/rest/v1/rpc/registrar_uso_laboratorio`, { method: 'POST', headers: { apikey: c.publishableKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_lab: id }) });
  } catch { /* sem registro desta vez */ }
}
/* tempo de uso para o perfil: um aviso por minuto com a página visível; o servidor ignora avisos repetidos */
function iniciarPresenca() {
  if (window.__dbnPresenca) return;
  window.__dbnPresenca = true;
  const avisar = async () => {
    if (document.visibilityState !== 'visible') return;
    const s = sessaoGuardada();
    if (!s || Number(s.expires_at) * 1000 < Date.now()) return;
    try {
      const { supabaseConfig: c } = await import('/supabase-config.js');
      await fetch(`${c.url}/rest/v1/rpc/registrar_presenca`, { method: 'POST', headers: { apikey: c.publishableKey, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json' }, body: '{}' });
    } catch { /* sem registro desta vez */ }
  };
  avisar();
  setInterval(avisar, 60000);
}
async function verificarSessao(area, botao) {
  const sessao = sessaoGuardada();
  if (!sessao) { header.classList.remove('nav2-sessao'); return; }
  header.classList.add('nav2-sessao');
  iniciarPresenca();
  const user = sessao.user;
  const links = linksDaConta(area);
  const q = (sel) => links.querySelector(sel);
  q('[data-area-login]').hidden = true;
  q('[data-area-signup]').hidden = true;
  const sair = q('[data-logout]');
  sair.hidden = false;
  if (!sair.dataset.logoutBound) {
    sair.dataset.logoutBound = 'true';
    sair.addEventListener('click', async () => {
      sair.disabled = true;
      const cliente = await clienteSupabase();
      try {
        if (cliente) { const { error } = await cliente.auth.signOut(); if (error) throw error; }
        else {
          const { supabaseConfig: c } = await import('/supabase-config.js');
          await fetch(`${c.url}/auth/v1/logout`, { method: 'POST', headers: { apikey: c.publishableKey, Authorization: `Bearer ${sessao.access_token}` } }).catch(() => {});
          for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i) || ''; if (/^sb-.+-auth-token/.test(k)) localStorage.removeItem(k); }
        }
        location.assign('/login/');
      } catch { sair.disabled = false; sair.title = 'Não foi possível sair. Confira sua conexão e tente novamente.'; }
    });
  }
  mostrarPerfil(botao, user.user_metadata?.display_name || user.user_metadata?.full_name || user.email?.split('@')[0] || '', null);
  // nome, foto e painel: pela API com o token guardado (não depende da biblioteca do Supabase)
  let token = sessao.access_token;
  if (Number(sessao.expires_at) * 1000 < Date.now() + 30000) {
    const cliente = await clienteSupabase(); // renova o token vencido
    try { const { data } = cliente ? await prazo(cliente.auth.getSession(), 8000) : { data: null }; token = data?.session?.access_token || null; } catch { token = null; }
    if (!token) return; // mantém o nome da sessão guardada
  }
  registrarUsoLaboratorio(token);
  try {
    const [perfil, papel] = await Promise.all([
      lerRest(`profiles?id=eq.${encodeURIComponent(user.id)}&select=display_name,avatar_path`, token),
      lerRest(`user_roles?user_id=eq.${encodeURIComponent(user.id)}&select=role,status`, token)
    ]);
    if (perfil?.[0]) mostrarPerfil(botao, perfil[0].display_name, perfil[0].avatar_path);
    const r = papel?.[0];
    const painel = q('[data-area-dashboard]');
    if (painel && r && r.status !== 'blocked' && DESTINO[r.role] && !painel.getAttribute('href')) {
      painel.href = DESTINO[r.role];
      painel.textContent = 'Painel de ' + ROTULO[r.role];
      painel.hidden = false;
    }
  } catch { /* mantém o nome da sessão guardada */ }
}

/* ------------------------------------------------------------------ laboratórios de Física publicados */
const ICONE_LAB = { 'movimento-retilineo': 'movimento', 'relatividade-geral': 'universo', mru: 'movimento', muv: 'movimento', projectile: 'experimento', 'optics-mirrors': 'espelho', 'lens-diverging': 'espelho', 'optica-visao': 'espelho', 'lab-magnetic-field': 'ima', 'faraday-induction': 'inducao', freefall: 'queda', 'lab-vectors': 'vetor' };
const NOME_CURTO = { 'movimento-retilineo': 'Movimento retilíneo', 'relatividade-geral': 'Relatividade geral', mru: 'MRU', muv: 'MRUV', 'lab-vectors': 'Vetores' };
let fisica = null;
export function laboratoriosDeFisica() {
  if (!fisica) fisica = (async () => {
    const L = await import('/laboratorio-lista.js?v=central-20261230-1');
    let visiveis;
    try {
      const { supabasePromise } = await import('/src-supabase.js?v=single-client-20261130-1');
      const cliente = await prazo(supabasePromise, 5000);
      if (!cliente) throw new Error('sem serviço');
      const { data, error } = await prazo(cliente.from('animations').select('slug').in('slug', L.laboratoryPublicationSlugs), 5000);
      if (error) throw error;
      const publicados = new Set((data || []).map((linha) => linha.slug));
      visiveis = L.allowedExperiments.filter((x) => L.isPublishedCatalogExperiment(x, publicados));
    } catch {
      visiveis = [...L.allowedExperiments]; // mesma regra do catálogo quando a consulta falha
    }
    return visiveis.map((x) => ({
      id: x.id,
      titulo: NOME_CURTO[x.id] || x.title.replace(/^Laboratório de /, '').replace(/^./, (c) => c.toUpperCase()),
      tituloLongo: x.title,
      descricao: x.description,
      categoria: x.category,
      url: L.labUrl(x),
      icone: ICONE_LAB[x.id] || 'experimento'
    }));
  })();
  return fisica;
}
let fisicaPreenchida = false;
async function preencherFisica() {
  if (fisicaPreenchida) return;
  fisicaPreenchida = true;
  let labs;
  try { labs = await laboratoriosDeFisica(); } catch { return; }
  const c = cor('fisica');
  // menu: até 7 laboratórios + “Todos os de Física”
  document.querySelectorAll('[data-dinamico="fisica"] .nav2-itens').forEach((ul) => {
    const todos = ul.querySelector('.nav2-todos-grupo');
    const itens = labs.slice(0, 7).map((x) => {
      const li = document.createElement('li');
      li.innerHTML = `<a class="nav2-link" href="${esc(x.url)}" style="--area:${c}"><span class="nav2-ic">${icone(x.icone)}</span><span class="nav2-txt"><b>${esc(x.titulo)}</b><small>${esc(x.categoria)}</small></span></a>`;
      if (location.pathname === new URL(x.url, location.origin).pathname) li.firstChild.setAttribute('aria-current', 'page');
      return li;
    });
    ul.replaceChildren(...itens, ...(todos ? [todos] : []));
  });
  // hub /laboratorios/: cartões
  document.querySelectorAll('[data-labs-fisica]').forEach((caixa) => {
    caixa.innerHTML = labs.map((x) => cartao({ u: x.url, t: x.tituloLongo, d: x.descricao, i: x.icone, a: 'fisica', meta: x.categoria })).join('')
      + cartao({ u: '/laboratorio/', t: 'Catálogo completo de Física', d: 'Filtre por assunto, nível e modo (2D ou 3D).', i: 'frasco', a: 'fisica' });
  });
  document.querySelectorAll('[data-conta-fisica]').forEach((el) => { el.textContent = `${labs.length} laboratório${labs.length === 1 ? '' : 's'} no ar →`; });
  // busca: entram só os publicados
  buscaModulo().then((B) => B.acrescentar(labs.map((x) => ({ t: x.tituloLongo, u: x.url, c: 'laboratorio', d: x.descricao, k: `física laboratório simulação experimento ${x.categoria} ${x.titulo}`, i: x.icone, a: 'fisica' })))).catch(() => {});
}
/* laboratórios de Química fora do ar no painel (Gerenciar laboratórios → Química): saem do menu, do rodapé,
   das novidades, dos cartões “Continue explorando” e da busca. O mapa do site lista todos; o filtro é aqui. */
async function ocultarQuimicaForaDoAr() {
  if (/^\/admin/.test(location.pathname)) return;
  let P, estado;
  try {
    P = await import('/laboratorio-quimica-publicacao.js?v=quimica-pub-20261220-1');
    estado = await P.lerEstadoQuimica();
  } catch { return; }
  const fora = P.QUIMICA_PUBLICACAO.filter((r) => !estado.visivel(r.id)).map((r) => r.pagina);
  if (!fora.length) return;
  const caminhoDe = (href) => { try { return new URL(href, location.href).pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '/'); } catch { return ''; } };
  const zonas = '#primary-nav, .site-footer, .nav2-novidades, .nav2-hub-secao, .nav2-inicio-secao, .nav2-rel';
  document.querySelectorAll(`:is(${zonas}) a[href]`).forEach((a) => {
    if (!fora.includes(caminhoDe(a.getAttribute('href')))) return;
    if (a.closest('.breadcrumbs, .nav2-migalhas')) return;
    (a.matches('.nav2-cartao') ? a : a.closest('li') || a).remove();
  });
  buscaModulo().then((B) => B.ocultar(fora)).catch(() => {});
}
/* laboratórios cadastrados pelo painel (tabela lab_catalog): entram no hub /laboratorios/ e na busca */
const AREA_LAB = { fisica: 'fisica', quimica: 'quimica' };
const NOME_AREA_LAB = { fisica: 'Física', quimica: 'Química', matematica: 'Matemática', biologia: 'Biologia', astronomia: 'Astronomia', outra: 'Outra área' };
let cadastradosFeito = false;
async function preencherCadastrados() {
  if (cadastradosFeito) return;
  cadastradosFeito = true;
  const cli = await clienteSupabase();
  if (!cli) return;
  let labs;
  try {
    const { data, error } = await prazo(cli.from('lab_catalog').select('slug,title,summary,area,level,url,featured,position').eq('status', 'published').order('featured', { ascending: false }).order('position').order('title'), 8000);
    if (error) return;
    labs = (data || []).filter((x) => /^(\/[a-z0-9/_-]*\/?(\?[a-z0-9=&_-]*)?|https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s<>"]*)?)$/.test(x.url));
  } catch { return; }
  if (!labs.length) return;
  const ultima = [...document.querySelectorAll('main .nav2-hub-secao')].pop();
  if (ultima && !document.querySelector('[data-labs-cadastrados]')) {
    const sec = document.createElement('section');
    sec.className = 'nav2-hub-secao';
    sec.setAttribute('aria-labelledby', 'lb-novos');
    sec.dataset.labsCadastrados = '';
    const cartoes = labs.map((x) => cartao({ u: x.url, t: x.title, d: x.summary || '', i: 'frasco', a: AREA_LAB[x.area] || 'sobre', meta: [NOME_AREA_LAB[x.area], x.level, /^https:/.test(x.url) ? 'site externo' : ''].filter(Boolean).join(' · ') })).join('');
    sec.innerHTML = '<div class="nav2-hub-tit"><h2 id="lb-novos">Mais laboratórios</h2><p>Simulações adicionadas pela equipe, incluindo ferramentas de outros sites.</p></div><div class="nav2-cartoes">' + cartoes + '</div>';
    ultima.after(sec);
  }
  buscaModulo().then((B) => B.acrescentar(labs.map((x) => ({ t: x.title, u: x.url, c: 'laboratorio', d: x.summary || '', k: `laboratório simulação ${NOME_AREA_LAB[x.area] || ''} ${x.title}`, i: 'frasco', a: AREA_LAB[x.area] || 'sobre' })))).catch(() => {});
}
export function cartao({ u, t, d, i, a, meta }) {
  return `<a class="nav2-cartao" href="${esc(u)}" style="--area:${cor(a)}"><span class="nav2-cartao-ic">${icone(i)}</span><span class="nav2-cartao-txt"><b>${esc(t)}</b><span>${esc(d)}</span>${meta ? `<span class="nav2-cartao-meta">${esc(meta)}</span>` : ''}</span><span class="nav2-cartao-ir" aria-hidden="true">→</span></a>`;
}

/* ------------------------------------------------------------------ visitas recentes */
const CHAVE_RECENTES = 'diario-bns-recentes';
const AREAS_REGISTRADAS = new Set(['aprender', 'biblioteca', 'fisica', 'quimica', 'exp3d', 'turmas']);
export function recentes() {
  try { const lista = JSON.parse(localStorage.getItem(CHAVE_RECENTES) || '[]'); return Array.isArray(lista) ? lista.filter((x) => x && x.u && x.t) : []; } catch { return []; }
}
function registrarVisita() {
  const id = paginaDoCaminho(location.pathname);
  const p = PAGINAS[id];
  if (!p || !AREAS_REGISTRADAS.has(p.area) || p.url.endsWith('/laboratorios/') || id === 'aprender') return;
  const comBusca = ['topico', 'animacao', 'experimento', 'tabela-periodica', 'construcao-molecular'].includes(id);
  const url = location.pathname.replace(/index\.html$/, '').replace(/\.html$/, '/') + (comBusca ? location.search : '');
  const salvar = (titulo) => {
    const lista = recentes().filter((x) => x.u !== url);
    lista.unshift({ u: url, t: titulo, i: p.icone || 'documento', a: p.area, s: AREAS[p.area]?.nome || '', h: Date.now() });
    try { localStorage.setItem(CHAVE_RECENTES, JSON.stringify(lista.slice(0, 8))); } catch {}
  };
  if (id === 'topico' || id === 'animacao' || id === 'experimento') {
    // o título dessas páginas chega depois (vem do banco ou do catálogo)
    setTimeout(() => {
      const h1 = document.querySelector('main h1')?.textContent?.replace(/\s+/g, ' ').trim();
      salvar(h1 && h1.length < 90 ? h1 : (p.tituloLongo || p.titulo));
    }, 1800);
  } else salvar(p.tituloLongo || p.titulo);
}
function mostrarRecentes() {
  document.querySelectorAll('[data-nav2-recentes]').forEach((caixa) => {
    const lista = recentes().slice(0, 4);
    const destino = caixa.querySelector('[data-nav2-recentes-lista]') || caixa;
    if (!lista.length) { caixa.hidden = true; return; }
    destino.innerHTML = lista.map((x) => cartao({ u: x.u, t: x.t, d: x.s ? `Visitado em ${x.s}` : 'Visitado recentemente', i: x.i, a: x.a })).join('');
    caixa.hidden = false;
  });
}

/* ------------------------------------------------------------------ busca */
let moduloBusca = null;
const buscaModulo = () => (moduloBusca ||= import(`./busca.js?v=${VERSAO}`));
const ICONE_CAT = { pagina: 'documento', laboratorio: 'frasco', assunto: 'play', topico: 'livro', elemento: 'tabela', molecula: 'molecula', conta: 'conta', acao: 'busca' };

function marcar(texto, termos) {
  const chars = [...String(texto)];
  let dobrado = '';
  const mapa = [];
  chars.forEach((c, i) => {
    const d = c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    for (const ch of d) { dobrado += ch; mapa.push(i); }
  });
  const marcado = new Array(chars.length).fill(false);
  for (const t of termos) {
    if (t.length < 2) continue;
    let k = dobrado.indexOf(t);
    while (k >= 0) {
      for (let j = k; j < k + t.length; j++) marcado[mapa[j]] = true;
      k = dobrado.indexOf(t, k + t.length);
    }
  }
  let out = '', dentro = false;
  chars.forEach((c, i) => {
    if (marcado[i] && !dentro) { out += '<mark>'; dentro = true; }
    if (!marcado[i] && dentro) { out += '</mark>'; dentro = false; }
    out += esc(c);
  });
  return dentro ? `${out}</mark>` : out;
}
const NOME_CAT = { pagina: 'Página', laboratorio: 'Laboratório', assunto: 'Assunto', topico: 'Biblioteca', elemento: 'Elemento', molecula: 'Molécula', conta: 'Conta', acao: 'Busca' };
function itemResultado(x, termos, n) {
  const area = x.a || (x.c === 'elemento' || x.c === 'molecula' ? 'quimica' : x.c === 'topico' ? 'biblioteca' : x.c === 'assunto' ? 'aprender' : 'sobre');
  return `<a class="nav2-r" role="option" id="nav2-op-${n}" href="${esc(x.u)}" style="--area:${cor(area)}" aria-selected="false"><span class="nav2-r-ic">${icone(x.i || ICONE_CAT[x.c])}</span><span class="nav2-r-txt"><b>${marcar(x.t, termos)}</b>${x.d ? `<small>${esc(x.d)}</small>` : ''}</span><em class="nav2-r-cat">${NOME_CAT[x.c] || ''}</em></a>`;
}
function listaAtalhos(n0 = 0) {
  let n = n0;
  const rec = recentes().slice(0, 4);
  let html = '';
  if (rec.length) {
    html += `<div class="nav2-r-grupo" role="group" aria-label="Visitados recentemente"><p class="nav2-r-titulo">Visitados recentemente</p>${rec.map((x) => itemResultado({ t: x.t, u: x.u, i: x.i, a: x.a, c: 'pagina', d: x.s }, [], n++)).join('')}</div>`;
  }
  html += `<div class="nav2-r-grupo" role="group" aria-label="Comece por aqui"><p class="nav2-r-titulo">Comece por aqui</p>${ATALHOS.map((id) => PAGINAS[id]).filter(Boolean).map((p) => itemResultado({ t: p.tituloLongo || p.titulo, u: p.url, i: p.icone, a: p.area, c: 'pagina', d: p.curta || '' }, [], n++)).join('')}</div>`;
  return { html, total: n - n0 };
}
function semResultados(q, B, n0 = 0) {
  let n = n0;
  const acoes = B.acoes(q);
  return {
    html: `<div class="nav2-r-vazio"><p><strong>Nada encontrado para “${esc(q)}”.</strong></p><p>Confira a grafia, tente uma palavra mais curta (ex.: “vetor”, “átomo”, “onda”) ou procure em outro lugar:</p></div>`
      + (acoes.length ? `<div class="nav2-r-grupo" role="group" aria-label="Procurar em outro lugar">${acoes.map((x) => itemResultado(x, [], n++)).join('')}</div>` : '')
      + `<div class="nav2-r-grupo" role="group" aria-label="Navegar"><p class="nav2-r-titulo">Ou navegue</p>${['aprender', 'laboratorios'].map((id) => PAGINAS[id]).map((p) => itemResultado({ t: p.tituloLongo || p.titulo, u: p.url, i: p.icone, a: p.area, c: 'pagina', d: p.curta || p.descricao }, [], n++)).join('')}</div>`,
    total: n - n0
  };
}
/* desenha sugestões agrupadas por categoria; devolve o número de opções */
function desenharSugestoes(caixa, q, B, { porCategoria = 4, comAcoes = true, verTodos = true } = {}) {
  const termos = B.dobrar(q).split(/[ .\-]+/).filter(Boolean);
  if (!B.dobrar(q)) { const r = listaAtalhos(); caixa.innerHTML = r.html; return r.total; }
  const resultados = B.buscar(q);
  if (!resultados.length) { const r = semResultados(q, B); caixa.innerHTML = r.html; return r.total; }
  let n = 0;
  let html = B.agrupar(resultados, porCategoria).map((g) => `<div class="nav2-r-grupo" role="group" aria-label="${esc(g.nome)}"><p class="nav2-r-titulo">${esc(g.nome)}<span>${g.total}</span></p>${g.itens.map((x) => itemResultado(x, termos, n++)).join('')}</div>`).join('');
  if (comAcoes) {
    const acoes = B.acoes(q);
    if (acoes.length) html += `<div class="nav2-r-grupo" role="group" aria-label="Procurar em outro lugar"><p class="nav2-r-titulo">Procurar em outro lugar</p>${acoes.map((x) => itemResultado(x, [], n++)).join('')}</div>`;
  }
  if (verTodos && resultados.length > porCategoria) html += `<a class="nav2-r-todos" id="nav2-op-${n++}" role="option" href="/busca/?q=${encodeURIComponent(q)}">Ver todos os ${resultados.length} resultados →</a>`;
  caixa.innerHTML = html;
  return n;
}
/* teclado de combobox: setas, Enter, Home/End */
function ligarTeclado(input, caixa, { aoEsc, aoEnter } = {}) {
  let ativo = -1;
  const opcoes = () => [...caixa.querySelectorAll('[role="option"]')];
  const marcarAtivo = (i) => {
    const lista = opcoes();
    lista.forEach((o, k) => o.setAttribute('aria-selected', String(k === i)));
    ativo = i;
    if (i >= 0 && lista[i]) { input.setAttribute('aria-activedescendant', lista[i].id); lista[i].scrollIntoView({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  };
  input.addEventListener('keydown', (e) => {
    const lista = opcoes();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!lista.length) return;
      e.preventDefault();
      marcarAtivo(e.key === 'ArrowDown' ? (ativo + 1) % lista.length : (ativo <= 0 ? lista.length - 1 : ativo - 1));
    } else if (e.key === 'Enter') {
      const alvo = lista[ativo] || null;
      if (alvo) { e.preventDefault(); alvo.click(); }
      else if (aoEnter) { e.preventDefault(); aoEnter(); }
    } else if (e.key === 'Escape' && aoEsc) { e.preventDefault(); e.stopPropagation(); aoEsc(); }
  });
  return { reiniciar: () => marcarAtivo(-1) };
}

/* janela de busca (botão “Buscar”, atalho / e Ctrl+K) */
let janela = null;
function criarJanela() {
  const el = document.createElement('div');
  el.className = 'nav2-busca';
  el.hidden = true;
  el.innerHTML = `<div class="nav2-busca-fundo" data-fechar></div>
  <div class="nav2-busca-caixa" role="dialog" aria-modal="true" aria-label="Buscar no Diário dos BNs">
    <div class="nav2-busca-campo">${icone('busca')}<input type="search" role="combobox" aria-expanded="true" aria-controls="nav2-busca-lista" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Busque um assunto, laboratório, elemento ou molécula" aria-label="O que você procura?"><button type="button" class="nav2-busca-fechar" data-fechar aria-label="Fechar a busca">Esc</button></div>
    <div class="nav2-busca-lista" id="nav2-busca-lista" role="listbox" aria-label="Resultados"></div>
    <p class="nav2-busca-status sr-only" role="status" aria-live="polite"></p>
    <div class="nav2-busca-dicas"><span><kbd>↑</kbd><kbd>↓</kbd> escolher</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Esc</kbd> fechar</span><a href="/busca/">Busca completa →</a></div>
  </div>`;
  document.body.append(el);
  const input = el.querySelector('input');
  const lista = el.querySelector('.nav2-busca-lista');
  const status = el.querySelector('[role="status"]');
  const completa = el.querySelector('.nav2-busca-dicas a');
  let quemAbriu = null, timer = 0;
  const teclado = ligarTeclado(input, lista, {
    aoEsc: () => fechar(),
    aoEnter: () => { const q = input.value.trim(); if (q) { fechar(false); location.href = `/busca/?q=${encodeURIComponent(q)}`; } }
  });
  const atualizar = async () => {
    const q = input.value;
    completa.href = q.trim() ? `/busca/?q=${encodeURIComponent(q.trim())}` : '/busca/';
    let B;
    try { B = await buscaModulo(); await B.carregarIndice(); } catch {
      lista.innerHTML = '<div class="nav2-r-vazio"><p>Não foi possível carregar a busca agora. Verifique a conexão e tente de novo.</p></div>';
      return;
    }
    if (input.value !== q) return;
    const total = desenharSugestoes(lista, q, B);
    teclado.reiniciar();
    status.textContent = q.trim() ? (B.buscar(q).length ? `${B.buscar(q).length} resultados para ${q}` : `Nada encontrado para ${q}`) : '';
    return total;
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(atualizar, 60); });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-fechar]')) { fechar(); return; }
    if (e.target.closest('a[href]')) fechar(false);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); fechar(); return; }
    if (e.key !== 'Tab') return;
    const itens = [...el.querySelectorAll('input,button,a[href]')].filter((x) => x.offsetParent);
    const primeiro = itens[0], ultimo = itens[itens.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  });
  const abrir = (texto = '') => {
    quemAbriu = document.activeElement;
    el.hidden = false;
    root.classList.add('nav2-busca-aberta');
    input.value = texto;
    input.focus();
    if (texto) input.setSelectionRange(texto.length, texto.length);
    void preencherFisica();
    void atualizar();
  };
  const fechar = (devolver = true) => {
    if (el.hidden) return;
    el.hidden = true;
    root.classList.remove('nav2-busca-aberta');
    if (devolver && quemAbriu && document.contains(quemAbriu)) quemAbriu.focus?.();
  };
  return { abrir, fechar, aberta: () => !el.hidden };
}
export function abrirBusca(texto = '') {
  if (!janela) janela = criarJanela();
  janela.abrir(texto);
}

function iniciarAtalhosBusca() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-abrir-busca]');
    if (!b) return;
    e.preventDefault();
    abrirBusca(b.dataset.abrirBusca || '');
  });
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || janela?.aberta()) return;
    const alvo = e.target;
    const digitando = alvo instanceof HTMLElement && (alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName));
    if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); abrirBusca(); return; }
    if (e.key === '/' && !digitando && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); abrirBusca(); }
  });
  // carrega o índice só quando a pessoa demonstra interesse
  header.querySelector('[data-abrir-busca]')?.addEventListener('pointerenter', () => { buscaModulo().then((B) => B.carregarIndice()).catch(() => {}); }, { once: true });
}

/* caixa com sugestões embutida (página inicial e hubs): <input data-nav2-sugerir> dentro de um <form> */
function iniciarCaixasInline() {
  document.querySelectorAll('input[data-nav2-sugerir]').forEach((input, k) => {
    const form = input.closest('form');
    const caixa = document.createElement('div');
    caixa.className = 'nav2-sugestoes';
    caixa.id = `nav2-sug-${k}`;
    caixa.setAttribute('role', 'listbox');
    caixa.setAttribute('aria-label', 'Sugestões');
    caixa.hidden = true;
    (form || input.parentElement).append(caixa);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-controls', caixa.id);
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    let timer = 0;
    const mostrar = (sim) => { caixa.hidden = !sim; input.setAttribute('aria-expanded', String(sim)); };
    const teclado = ligarTeclado(input, caixa, { aoEsc: () => mostrar(false) });
    const atualizar = async () => {
      const q = input.value;
      let B;
      try { B = await buscaModulo(); await B.carregarIndice(); } catch { return; }
      if (input.value !== q) return;
      desenharSugestoes(caixa, q, B, { porCategoria: 3 });
      teclado.reiniciar();
      mostrar(document.activeElement === input || caixa.contains(document.activeElement));
    };
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(atualizar, 60); });
    input.addEventListener('focus', () => { void preencherFisica(); void atualizar(); });
    input.addEventListener('blur', () => setTimeout(() => { if (!caixa.contains(document.activeElement) && document.activeElement !== input) mostrar(false); }, 150));
    // as opções são <a>: o mousedown não pode tirar o foco antes do clique
    caixa.addEventListener('mousedown', (e) => e.preventDefault());
    form?.addEventListener('submit', (e) => {
      if (!input.value.trim()) { e.preventDefault(); input.focus(); }
    });
  });
}

/* página /busca/: todos os resultados, filtros por categoria e endereço que pode ser compartilhado */
async function iniciarPaginaBusca() {
  const input = document.getElementById('busca-q');
  if (!input) return;
  const filtros = document.getElementById('busca-filtros');
  const status = document.getElementById('busca-status');
  const saida = document.getElementById('busca-resultados');
  const form = input.closest('form');
  const params = new URLSearchParams(location.search);
  input.value = params.get('q') || '';
  let categoria = params.get('categoria') || '';
  const abertos = new Set();
  status.textContent = 'Carregando o índice da busca…';
  let B;
  try { B = await buscaModulo(); await B.carregarIndice(); } catch {
    status.textContent = 'Não foi possível carregar a busca agora. Verifique a conexão e tente de novo.';
    return;
  }
  void preencherFisica().then(() => setTimeout(desenhar, 50));
  function desenhar() {
    const q = input.value.trim();
    const url = new URL(location.href);
    if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
    if (categoria) url.searchParams.set('categoria', categoria); else url.searchParams.delete('categoria');
    history.replaceState(null, '', url);
    document.title = q ? `“${q}” — Busca — Diário dos BNs` : 'Busca — Diário dos BNs';
    if (!q) {
      filtros.hidden = true;
      status.textContent = 'Digite o que você procura. Dica: aperte / em qualquer página para buscar.';
      const r = listaAtalhos();
      saida.innerHTML = `<div class="nav2-resultados-lista" role="list">${r.html}</div>`;
      return;
    }
    const todos = B.buscar(q, { limite: 1000 });
    if (!todos.length) {
      filtros.hidden = true;
      status.textContent = '';
      saida.innerHTML = semResultados(q, B).html;
      return;
    }
    const grupos = B.agrupar(todos);
    if (categoria && !grupos.some((g) => g.id === categoria)) categoria = '';
    filtros.hidden = grupos.length < 2;
    filtros.innerHTML = [`<button type="button" class="nav2-filtro" data-cat="" aria-pressed="${!categoria}">Todos <span>${todos.length}</span></button>`]
      .concat(grupos.map((g) => `<button type="button" class="nav2-filtro" data-cat="${g.id}" aria-pressed="${categoria === g.id}">${esc(g.nome)} <span>${g.total}</span></button>`)).join('');
    const visiveis = categoria ? grupos.filter((g) => g.id === categoria) : grupos;
    const termos = B.dobrar(q).split(/[ .\-]+/).filter(Boolean);
    let n = 0;
    status.textContent = `${todos.length} resultado${todos.length === 1 ? '' : 's'} para “${q}”${categoria ? ` em ${grupos.find((g) => g.id === categoria)?.nome}` : ''}.`;
    saida.innerHTML = visiveis.map((g) => {
      const limite = categoria || abertos.has(g.id) ? Infinity : 8;
      const itens = g.itens.slice(0, limite);
      const resto = g.total - itens.length;
      return `<section class="nav2-r-grupo nav2-r-secao" aria-label="${esc(g.nome)}"><h2 class="nav2-r-titulo">${esc(g.nome)}<span>${g.total}</span></h2><div role="list">${itens.map((x) => itemResultado(x, termos, n++).replace('role="option"', 'role="listitem"').replace(' aria-selected="false"', '')).join('')}</div>${resto > 0 ? `<button type="button" class="nav2-mais" data-mais="${g.id}">Mostrar mais ${resto}</button>` : ''}</section>`;
    }).join('') + `<section class="nav2-r-grupo nav2-r-secao" aria-label="Procurar em outro lugar"><h2 class="nav2-r-titulo">Procurar em outro lugar</h2><div role="list">${B.acoes(q).map((x) => itemResultado(x, [], n++).replace('role="option"', 'role="listitem"').replace(' aria-selected="false"', '')).join('')}</div></section>`;
  }
  let timer = 0;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(desenhar, 120); });
  form?.addEventListener('submit', (e) => { e.preventDefault(); desenhar(); saida.querySelector('a[href]')?.focus(); });
  filtros.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    categoria = b.dataset.cat;
    desenhar();
  });
  saida.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mais]');
    if (!b) return;
    abertos.add(b.dataset.mais);
    desenhar();
  });
  desenhar();
  if (!input.value) input.focus();
}

/* ------------------------------------------------------------------ início */
function iniciar() {
  if (!header) return;
  root.classList.add('nav2');
  iniciarMenu();
  iniciarConta();
  iniciarAtalhosBusca();
  iniciarCaixasInline();
  void iniciarPaginaBusca();
  registrarVisita();
  mostrarRecentes();
  void ocultarQuimicaForaDoAr();
  if (document.querySelector('[data-labs-fisica],[data-conta-fisica]')) void preencherFisica();
  if (document.querySelector('[data-labs-fisica]')) void preencherCadastrados();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true });
else iniciar();
