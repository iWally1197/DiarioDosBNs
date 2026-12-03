(() => {
  if (window.diarioQuickMenuLoaded) return;
  window.diarioQuickMenuLoaded = true;

  const trimTrailingSlash = (value) => {
    while (value.length > 1 && value.endsWith('/')) value = value.slice(0, -1);
    return value;
  };
  const teacherResourcePath = trimTrailingSlash(new URL('/professores/', document.baseURI).pathname);
  let teacherAccessAllowed = false;
  const isTeacherResourceLink = (link) => {
    try {
      const url = new URL(link.getAttribute('href'), document.baseURI);
      return url.origin === location.origin && trimTrailingSlash(url.pathname) === teacherResourcePath;
    } catch { return false; }
  };
  const markTeacherLinks = () => {
    document.querySelectorAll('a[href]').forEach((link) => {
      if (isTeacherResourceLink(link)) link.dataset.teacherOnly = 'true';
    });
  };
  const applyTeacherVisibility = (allowed) => {
    teacherAccessAllowed = Boolean(allowed);
    document.querySelectorAll('[data-teacher-only]').forEach((element) => {
      element.hidden = !teacherAccessAllowed;
      if (teacherAccessAllowed) element.style.removeProperty('display');
      else element.style.setProperty('display', 'none', 'important');
    });
  };
  markTeacherLinks();
  applyTeacherVisibility(false);
  const checkTeacherAccess = async () => {
    try {
      const { supabasePromise, supabaseReady } = await import('./src-supabase.js?v=single-client-20261130-1');
      if (!supabaseReady) return;
      const client = await supabasePromise;
      if (!client) return;
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError || !sessionData?.session?.user?.id) return;
      const { data: role, error: roleError } = await client
        .from('user_roles')
        .select('role,status')
        .eq('user_id', sessionData.session.user.id)
        .maybeSingle();
      if (roleError) return;
      applyTeacherVisibility(Boolean(
        role?.role === 'professor' && role.status !== 'blocked' ||
        role?.role === 'admin' && role.status === 'active'
      ));
    } catch { /* Se a sessão ou o serviço não puder ser validado, mantenha a área oculta. */ }
  };
  void checkTeacherAccess();

  // Páginas com o cabeçalho novo (navegacao/navegacao.js): o menu e a gaveta são montados lá; aqui fica
  // só a verificação de acesso de professor (acima), que continua valendo para os itens data-teacher-only.
  if (document.querySelector('header.site-header[data-nav="2"]')) {
    try { localStorage.removeItem('diario-bnz-widget-visible:v1'); localStorage.removeItem('diario-bnz-widget-pinned:v1'); } catch {}
    return;
  }

  const essentials = [
    ['Início', '/'],
    ['Física', '/#animacoes'],
    ['Questões de Física', '/questoes/'],
    ['Turmas', '/turmas/'],
    ['Downloads', '/downloads/'],
    ['Aprender Blender', '/blender/'],
    ['Laboratório', '/laboratorio/'],
    ['Professores', '/professores/', true],
    ['Pesquisa', '/pesquisa/'],
    ['Apoiar com Pix', '/apoie/'],
    ['Contato', '/#contato'],
    ['Entrar', '/login/'],
    ['Criar conta', '/cadastro/']
  ];

  const style = document.createElement('style');
  style.textContent = `
    .site-header { position: sticky; top: 0; z-index: 1000; }
    .site-header .menu-toggle {
      display: flex !important; flex: 0 0 46px; flex-direction: column;
      justify-content: center; gap: 5px; width: 46px; height: 46px;
      margin-left: 12px; padding: 0; border: 1px solid var(--line, #334155);
      border-radius: 8px; background: transparent; cursor: pointer;
    }
    .site-header .menu-toggle span:not(.sr-only) {
      display: block; width: 18px; height: 2px; margin-inline: auto;
      border-radius: 2px; background: var(--text, #f8fafc);
    }
    .quick-access-panel {
      display: none; position: absolute; top: 100%; right: 12px; z-index: 1002;
      width: min(320px, calc(100vw - 24px)); max-height: min(75vh, 560px);
      overflow-y: auto; padding: 10px 16px; background: var(--bg, #08101f);
      border: 1px solid var(--line, #334155); border-radius: 0 0 12px 12px;
      box-shadow: 0 14px 35px rgba(0,0,0,.32); flex-direction: column;
    }
    .quick-access-panel.is-open { display: flex; }
    .quick-access-panel a { min-height: 44px; padding: 12px 4px; color: var(--text, #f8fafc); text-decoration: none; border-bottom: 1px solid var(--line, #334155); }
    .quick-access-panel a:focus-visible { outline: 3px solid var(--accent, #e6c477); outline-offset: 2px; }
    @media (max-width: 1450px) {
      .site-header .menu-toggle { margin-left: auto; }
      .site-header .nav {
        display: none !important; position: absolute; top: 100%; left: 0; right: 0;
        z-index: 1001; max-height: min(75vh, 560px); overflow-y: auto;
        padding: 12px 22px 18px; background: var(--bg, #08101f);
        border-bottom: 1px solid var(--line, #334155);
        flex-direction: column; align-items: stretch; gap: 0;
      }
      .site-header .nav.is-open { display: flex !important; }
      .site-header .nav > a { min-height: 44px; padding: 12px 4px; border-bottom: 1px solid var(--line, #334155); }
      .quick-access-panel { display: none !important; }
      .quick-menu-extra { display: block !important; }
    }
    [data-teacher-only][hidden] { display: none !important; }
    @media (min-width: 1451px) { .quick-menu-extra { display: none !important; } }
  `;
  document.head.append(style);

  const mobileMenu = window.matchMedia('(max-width: 1450px)');
  document.querySelectorAll('header.site-header').forEach((header, headerIndex) => {
    let nav = header.querySelector('nav.nav');
    if (!nav) {
      nav = document.createElement('nav');
      nav.className = 'nav';
      nav.setAttribute('aria-label', 'Navegação principal');
      header.append(nav);
    }
    if (!nav.id) nav.id = `quick-site-nav-${headerIndex + 1}`;

    essentials.forEach(([label, href, teacherOnly = false]) => {
      let target;
      try { target = new URL(href, document.baseURI); } catch { return; }
      const exists = Array.from(nav.querySelectorAll('a')).some((link) => {
        try {
          const current = new URL(link.getAttribute('href'), document.baseURI);
          return current.pathname === target.pathname && current.hash === target.hash;
        } catch { return false; }
      });
      if (exists) return;
      const link = document.createElement('a');
      link.className = 'quick-menu-extra';
      link.href = href;
      link.textContent = label;
      if (teacherOnly) link.dataset.teacherOnly = 'true';
      nav.append(link);
    });

    let toggle = header.querySelector('.menu-toggle');
    if (!toggle) {
      toggle = document.createElement('button');
      toggle.className = 'menu-toggle';
      toggle.innerHTML = '<span class="sr-only">Abrir acesso rápido</span><span></span><span></span><span></span>';
      header.insertBefore(toggle, nav);
    }
    const iconBars = Array.from(toggle.children).filter((child) => child.tagName === 'SPAN' && !child.classList.contains('sr-only'));
    iconBars.slice(3).forEach((bar) => bar.remove());
    while (iconBars.length < 3) {
      const bar = document.createElement('span');
      toggle.append(bar);
      iconBars.push(bar);
    }
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir acesso rápido');

    const themeToggle = header.querySelector('.theme-toggle');
    header.insertBefore(toggle, themeToggle || null);

    let quickPanel = header.querySelector('.quick-access-panel');
    if (!quickPanel) {
      quickPanel = document.createElement('nav');
      quickPanel.className = 'quick-access-panel';
      quickPanel.setAttribute('aria-label', 'Acesso rápido ao site');
      quickPanel.id = `quick-access-panel-${headerIndex + 1}`;
      essentials.forEach(([label, href, teacherOnly = false]) => {
        const link = document.createElement('a');
        link.href = href;
        link.textContent = label;
        if (teacherOnly) link.dataset.teacherOnly = 'true';
        quickPanel.append(link);
      });
      header.append(quickPanel);
    } else if (!quickPanel.id) {
      quickPanel.id = `quick-access-panel-${headerIndex + 1}`;
    }
    markTeacherLinks();
    applyTeacherVisibility(teacherAccessAllowed);
    toggle.setAttribute('aria-controls', `${nav.id} ${quickPanel.id}`);

    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    const syncMenu = (open, { focus = false, restoreFocus = false } = {}) => {
      const mobile = mobileMenu.matches;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fechar acesso rápido' : 'Abrir acesso rápido');
      nav.hidden = mobile && !open;
      nav.classList.toggle('is-open', mobile && open);
      quickPanel.hidden = mobile || !open;
      quickPanel.classList.toggle('is-open', !mobile && open);
      if (focus) {
        const target = mobile ? nav : quickPanel;
        target.querySelector('a[href]:not([hidden])')?.focus();
      } else if (restoreFocus) {
        toggle.focus();
      }
    };

    syncMenu(false);
    toggle.addEventListener('click', (event) => {
      const open = !isOpen();
      syncMenu(open, { focus: open && event.detail === 0 });
    });

    [nav, quickPanel].forEach((region) => region.addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('a[href]')) syncMenu(false);
    }));

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !isOpen()) return;
      event.preventDefault();
      syncMenu(false, { restoreFocus: true });
    });

    document.addEventListener('pointerdown', (event) => {
      if (!isOpen()) return;
      const target = event.target;
      if (target instanceof Node && (toggle.contains(target) || nav.contains(target) || quickPanel.contains(target))) return;
      syncMenu(false);
    });

    const onViewportChange = () => {
      const open = isOpen();
      const focusWasInHiddenRegion = mobileMenu.matches && quickPanel.contains(document.activeElement);
      syncMenu(open, { restoreFocus: focusWasInHiddenRegion });
    };
    mobileMenu.addEventListener?.('change', onViewportChange);
  });

  // O mascote/assistente de IA foi retirado do site: limpa preferências antigas dele.
  try { localStorage.removeItem('diario-bnz-widget-visible:v1'); localStorage.removeItem('diario-bnz-widget-pinned:v1'); } catch {}
})();
