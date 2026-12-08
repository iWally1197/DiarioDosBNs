/* Intervalo de 60 s entre pedidos de recuperação de senha (o Supabase Auth impõe o mesmo no servidor). */
window.dbnRecuperacao = (() => {
  const CHAVE = 'diario-bns-recuperar-ate';
  let memoria = 0;
  const ate = () => { try { return Math.max(memoria, Number(localStorage.getItem(CHAVE)) || 0); } catch { return memoria; } };
  const restante = () => Math.min(60, Math.max(0, Math.ceil((ate() - Date.now()) / 1000)));
  const ligados = new WeakMap();
  const vigiar = (botao) => {
    if (!botao) return;
    if (!ligados.has(botao)) ligados.set(botao, { rotulo: botao.textContent, timer: 0 });
    const estado = ligados.get(botao);
    const passo = () => {
      const s = restante();
      botao.disabled = s > 0;
      botao.textContent = s ? `Aguarde ${s} segundo${s > 1 ? 's' : ''}` : estado.rotulo;
      if (!s) { clearInterval(estado.timer); estado.timer = 0; }
    };
    if (!restante()) return;
    if (!estado.timer) estado.timer = setInterval(passo, 250);
    passo();
    setTimeout(passo, 0); // depois do "finally" de quem enviou
  };
  const iniciar = (botao) => {
    memoria = Date.now() + 60000;
    try { localStorage.setItem(CHAVE, String(memoria)); } catch {}
    vigiar(botao);
  };
  // 429 é tratado como pedido aceito, para não revelar se o e-mail tem conta.
  const limitado = (erro) => erro?.status === 429 || /rate.?limit|only request this after/i.test(erro?.message || '');
  const AVISO = 'Se houver uma conta com esse e-mail, o link chegará em instantes. Confira também o spam.';
  // Retoma a contagem depois de atualizar a página.
  vigiar(document.querySelector('#recovery-form button[type="submit"]'));
  return { restante, vigiar, iniciar, limitado, AVISO };
})();

/* Diário dos BNs — interações do sistema visual "Caderno de Campo".
   Tudo aqui é aditivo: nenhum comportamento existente é substituído. */
(() => {
  if (window.__diarioDS) return;
  window.__diarioDS = true;

  const root = document.documentElement;
  root.classList.add('ds-js');
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion = () => motionQuery.matches || document.body?.matches('.a11y-motion-reduced, .a11y-motion-minimal, .a11y-stimulation-minimal');

  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn, { once: true }) : fn());

  /* ---------- Notificações (toasts) ---------- */
  let toastHost;
  const toast = (message, kind = 'info', { timeout = 5200 } = {}) => {
    if (!message) return;
    if (!toastHost) {
      toastHost = document.createElement('div');
      toastHost.className = 'ds-toasts';
      toastHost.setAttribute('aria-hidden', 'true'); // as mensagens originais já são anunciadas por aria-live
      document.body.append(toastHost);
    }
    const last = toastHost.lastElementChild;
    if (last && last.dataset.text === message) return;
    const el = document.createElement('div');
    el.className = 'ds-toast';
    el.dataset.kind = kind;
    el.dataset.text = message;
    const icon = document.createElement('span');
    icon.className = 'ds-toast-icon';
    icon.textContent = kind === 'success' ? '✓' : kind === 'error' ? '!' : 'i';
    const text = document.createElement('div');
    text.textContent = message;
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.tabIndex = -1;
    el.append(icon, text, close);
    const remove = () => {
      if (!el.isConnected || el.classList.contains('is-leaving')) return;
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), reducedMotion() ? 0 : 220);
    };
    close.addEventListener('click', remove);
    toastHost.append(el);
    while (toastHost.children.length > 3) toastHost.firstElementChild.remove();
    setTimeout(remove, kind === 'error' ? timeout + 2500 : timeout);
  };
  window.diarioToast = toast;

  /* ---------- Barra de progresso (rolagem + navegação) ---------- */
  const progress = document.createElement('div');
  progress.className = 'ds-progress';
  progress.setAttribute('aria-hidden', 'true');

  const updateScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const show = max > innerHeight * 1.2;
    progress.style.setProperty('--ds-progress', show ? Math.min(1, Math.max(0, scrollY / max)).toFixed(4) : 0);
  };

  /* ---------- Revelação ao rolar ---------- */
  const revealSelector = [
    '.ds-reveal-auto', '.ds-section-head', '.ds-path', '.ds-steps li', '.ds-intro > *',
    '.section-heading', '.topic-group', '.download-item', '.download-result', '.lab-card',
    '.penrose-story', '.penrose-film', '.classes-promo-cards article', '.feature-strip a',
    '.principles article', '.learning-path li', '.closing', '#animation-access-gate'
  ].join(',');
  let revealObserver;
  const prepareReveal = (scope = document) => {
    if (reducedMotion() || !('IntersectionObserver' in window)) return;
    revealObserver ||= new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    const nodes = [...scope.querySelectorAll(revealSelector)].filter((el) => !el.classList.contains('ds-reveal') && !el.closest('.ds-reveal, .site-header, .a11y-dialog, dialog, [data-lab-root]'));
    const siblingsIndex = new Map();
    nodes.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < innerHeight * 0.92 && rect.bottom > 0) return; // já visível: não esconder
      const parent = el.parentElement;
      const i = siblingsIndex.get(parent) || 0;
      siblingsIndex.set(parent, i + 1);
      el.style.setProperty('--ds-delay', `${Math.min(i, 6) * 70}ms`);
      el.classList.add('ds-reveal');
      revealObserver.observe(el);
    });
  };

  /* ---------- Botão de tema (todas as páginas) ---------- */
  const bindTheme = (header) => {
    let theme = header.querySelector('.theme-toggle');
    if (!theme) {
      theme = document.createElement('button');
      theme.type = 'button';
      theme.className = 'theme-toggle';
      theme.innerHTML = '<span class="theme-icon" aria-hidden="true"></span><span class="theme-label"></span>';
      header.append(theme);
    }
    // script.js liga o botão nas páginas que o carregam; nas demais, a ligação é feita aqui.
    const temScript = [...document.scripts].some((s) => /\/script\.js(\?|$)/.test(s.src));
    const sync = () => {
      const light = root.dataset.theme === 'light';
      theme.setAttribute('aria-label', light ? 'Ativar modo escuro' : 'Ativar modo claro');
      const icon = theme.querySelector('.theme-icon');
      const label = theme.querySelector('.theme-label');
      if (icon) icon.textContent = light ? '☾' : '☼';
      if (label) label.textContent = light ? 'Modo escuro' : 'Modo claro';
    };
    if (!temScript) {
      theme.addEventListener('click', () => {
        const next = root.dataset.theme === 'light' ? 'dark' : 'light';
        root.dataset.theme = next;
        try { localStorage.setItem('diario-bns-theme', next); } catch {}
      });
    }
    sync();
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  };

  /* ---------- Cabeçalho ---------- */
  const enhanceHeader = () => {
    const header = document.querySelector('header.site-header');
    if (!header || header.querySelector('.ds-primary-links')) return;
    bindTheme(header);
    const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 8);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    // cabeçalho novo (navegacao/navegacao.js): menu, busca e conta já vêm prontos — aqui só o efeito de rolagem
    if (header.dataset.nav === '2') return;

    const here = location.pathname.replace(/index\.html$/, '');
    const primary = [
      ['Física', '/#animacoes'],
      ['Laboratório', '/laboratorio/'],
      ['Questões', '/questoes/'],
      ['Downloads', '/downloads/'],
      ['Turmas', '/turmas/']
    ];
    const onCosmos = ['/universo', '/laboratorio-digital', '/laboratorio-antigo'].some((r) => here.startsWith(r));
    const links = document.createElement('nav');
    links.className = 'ds-primary-links';
    links.setAttribute('aria-label', 'Atalhos principais');
    primary.forEach(([label, href]) => {
      const a = document.createElement('a');
      a.href = href;
      a.textContent = label;
      const path = href.split('#')[0];
      if (path !== '/' && here.startsWith(path)) a.setAttribute('aria-current', 'page');
      links.append(a);
    });

    // atalho para o Modo Interativo (a experiência definida em /experiences/registry.js) em todas as páginas do modo clássico
    if (!onCosmos) {
      const space = document.createElement('a');
      space.href = '/?modo=interativo'; space.className = 'ds-space-link'; space.textContent = 'Modo interativo';
      links.append(space);
      const addMenuItem = (container) => {
        if (!container || container.querySelector('a[href="/?modo=interativo"]')) return;
        const a = document.createElement('a'); a.href = '/?modo=interativo'; a.textContent = 'Modo interativo (laboratório 3D)';
        container.prepend(a);
      };
      addMenuItem(header.querySelector('.nav'));
      addMenuItem(header.querySelector('.quick-access-panel'));
    }

    const cta = document.createElement('a');
    cta.className = 'ds-header-cta';
    cta.href = '/login/';
    cta.textContent = 'Entrar';

    const toggle = header.querySelector('.menu-toggle');
    const theme = header.querySelector('.theme-toggle');
    const anchor = toggle || theme;
    if (anchor) { header.insertBefore(links, anchor); header.insertBefore(cta, anchor); }
    else header.append(links, cta);

    // O botão de conta acompanha o estado real da sessão (definido por src-app.js).
    const syncAccount = () => {
      const nav = header.querySelector('.nav');
      const login = nav?.querySelector('[data-area-login]');
      const dashboard = nav?.querySelector('[data-area-dashboard]');
      const profile = nav?.querySelector('[data-area-profile]');
      const signedIn = (login && login.hidden) || document.documentElement.classList.contains('conta-logada');
      if (signedIn) {
        const target = dashboard && !dashboard.hidden && dashboard.getAttribute('href') ? dashboard : profile;
        cta.href = target?.getAttribute('href') || '/perfil/';
        cta.textContent = 'Minha conta';
      } else {
        cta.href = '/login/';
        cta.textContent = 'Entrar';
      }
      if (here.startsWith('/login') || here.startsWith('/cadastro')) cta.hidden = true;
      mirrorAccount(header, nav);
    };
    const nav = header.querySelector('.nav');
    if (nav) new MutationObserver(syncAccount).observe(nav, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'href'] });
    syncAccount();
  };

  // No painel do desktop, espelha "Perfil / Painel / Sair" (que vivem no menu mobile).
  const mirrorAccount = (header, nav) => {
    const panel = header.querySelector('.quick-access-panel');
    if (!panel || !nav) return;
    const logout = nav.querySelector('[data-logout]');
    let group = panel.querySelector('.ds-account-mirror');
    const signedIn = logout && !logout.hidden;
    if (!signedIn) { group?.remove(); return; }
    if (!group) {
      group = document.createElement('div');
      group.className = 'ds-account-mirror';
      group.style.display = 'contents';
      panel.append(group);
    }
    const items = [...nav.querySelectorAll('[data-account-link]')].filter((a) => !a.hidden && a.getAttribute('href'));
    group.replaceChildren(...items.map((a) => { const c = document.createElement('a'); c.href = a.getAttribute('href'); c.textContent = a.textContent; return c; }));
    const out = document.createElement('a');
    out.href = '#';
    out.textContent = 'Sair da conta';
    out.addEventListener('click', (event) => { event.preventDefault(); logout.click(); });
    group.append(out);
  };

  /* ---------- Feedback de navegação ---------- */
  const bindNavigationFeedback = () => {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element && event.target.closest('a[href]');
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      let url;
      try { url = new URL(link.href, location.href); } catch { return; }
      if (url.origin !== location.origin || /\.(blend|mp4|zip|pdf|png|jpe?g)$/i.test(url.pathname)) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // âncora na mesma página
      progress.classList.add('is-loading');
    });
    addEventListener('pageshow', () => progress.classList.remove('is-loading'));
  };

  /* ---------- Mensagens de status → toasts ---------- */
  const watchStatus = () => {
    const seen = new WeakMap();
    const check = (node) => {
      const kind = node.classList.contains('is-error') ? 'error' : node.classList.contains('is-success') ? 'success' : '';
      const text = node.textContent.trim();
      if (!kind || !text || seen.get(node) === kind + text) return;
      seen.set(node, kind + text);
      toast(text, kind);
    };
    new MutationObserver((records) => {
      records.forEach((r) => {
        const target = r.target instanceof Element ? r.target : r.target.parentElement;
        const node = target?.closest('.account-message, .auth-message, [data-status], #form-status');
        if (node) check(node);
      });
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true, characterData: true });
  };

  /* ---------- Figura interativa da página inicial ---------- */
  const heroFigure = () => {
    const canvas = document.getElementById('ds-launch');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const out = {
      angle: document.querySelector('[data-ds-out="angle"]'),
      speed: document.querySelector('[data-ds-out="speed"]'),
      range: document.querySelector('[data-ds-out="range"]'),
      height: document.querySelector('[data-ds-out="height"]')
    };
    const hint = document.querySelector('.ds-figure-hint');
    const launchBtn = document.querySelector('[data-ds-launch]');
    const resetBtn = document.querySelector('[data-ds-clear]');
    const g = 9.8;
    let W = 0, H = 0, dpr = 1, scale = 10, ox = 0, oy = 0;
    let theta = 52 * Math.PI / 180, v0 = 17;
    let shots = []; // trajetórias concluídas (mantém as 3 últimas)
    let flight = null; // { t0, theta, v0 }
    let colors = {};
    let interacted = false, visible = true, raf = 0, demoTimer = 0;

    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      const v = (n) => cs.getPropertyValue(n).trim();
      colors = { text: v('--text'), muted: v('--muted'), line: v('--line-strong'), grid: v('--grid-line'), gold: v('--accent') || v('--gold'), blue: v('--blue'), surface: v('--surface') };
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(2, devicePixelRatio || 1);
      W = rect.width; H = rect.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bottomPad = 34;
      ox = 40; oy = H - bottomPad;
      scale = Math.min((W - ox - 28) / 62, (oy - 44) / 30);
      draw();
    };
    const path = (th, v) => {
      const T = 2 * v * Math.sin(th) / g;
      return { T, R: v * v * Math.sin(2 * th) / g, Hm: (v * Math.sin(th)) ** 2 / (2 * g) };
    };
    const toPx = (x, y) => [ox + x * scale, oy - y * scale];
    const fmt = (n, d = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
    const updateReadout = () => {
      const p = path(theta, v0);
      if (out.angle) out.angle.textContent = `${Math.round(theta * 180 / Math.PI)}°`;
      if (out.speed) out.speed.textContent = `${fmt(v0)} m/s`;
      if (out.range) out.range.textContent = `${fmt(p.R)} m`;
      if (out.height) out.height.textContent = `${fmt(p.Hm)} m`;
      canvas.setAttribute('aria-valuetext', `Ângulo ${Math.round(theta * 180 / Math.PI)} graus, velocidade ${fmt(v0)} metros por segundo, alcance ${fmt(p.R)} metros, altura máxima ${fmt(p.Hm)} metros`);
    };

    const arrow = (x1, y1, x2, y2, color, width = 2) => {
      const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 2) return;
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 8 * Math.cos(a - .42), y2 - 8 * Math.sin(a - .42));
      ctx.lineTo(x2 - 8 * Math.cos(a + .42), y2 - 8 * Math.sin(a + .42));
      ctx.closePath(); ctx.fill();
    };
    const tracePath = (th, v, tEnd, color, dash, width = 1.6, alpha = 1) => {
      const vx = v * Math.cos(th), vy = v * Math.sin(th);
      ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath();
      const steps = 80;
      for (let i = 0; i <= steps; i++) {
        const t = tEnd * i / steps;
        const [px, py] = toPx(vx * t, vy * t - g * t * t / 2);
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke(); ctx.restore();
    };

    const draw = (now = performance.now()) => {
      if (!W) return;
      ctx.clearRect(0, 0, W, H);
      ctx.font = '11px "JetBrains Mono", ui-monospace, monospace';
      // eixos e marcas de régua
      ctx.strokeStyle = colors.line; ctx.lineWidth = 1; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(ox - 12, oy + .5); ctx.lineTo(W - 16, oy + .5); ctx.moveTo(ox + .5, oy + 12); ctx.lineTo(ox + .5, 30); ctx.stroke();
      ctx.fillStyle = colors.muted;
      for (let m = 10; ox + m * scale < W - 24; m += 10) {
        const x = ox + m * scale;
        ctx.beginPath(); ctx.moveTo(x + .5, oy); ctx.lineTo(x + .5, oy + 6); ctx.stroke();
        ctx.fillText(`${m}`, x - 6, oy + 18);
      }
      for (let m = 5; oy - m * scale > 36; m += 5) {
        const y = oy - m * scale;
        ctx.beginPath(); ctx.moveTo(ox - 5, y + .5); ctx.lineTo(ox, y + .5); ctx.stroke();
        ctx.fillText(`${m}`, ox - 24, y + 4);
      }
      ctx.fillText('x (m)', W - 52, oy - 8);
      ctx.fillText('y (m)', ox + 8, 38);

      // trajetórias anteriores (estroboscópicas e esmaecidas)
      shots.forEach((s, i) => tracePath(s.theta, s.v0, path(s.theta, s.v0).T, colors.muted, [2, 4], 1.2, .25 + i * .15));

      const p = path(theta, v0);
      // previsão
      tracePath(theta, v0, p.T, colors.gold, [3, 6], 1.6, flight ? .35 : .9);
      // ápice e alcance
      const [ax, ay] = toPx(p.R / 2, p.Hm);
      ctx.strokeStyle = colors.line; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(ax + .5, ay); ctx.lineTo(ax + .5, oy); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = colors.muted; ctx.fillText(`h = ${fmt(p.Hm)} m`, ax + 8, ay - 8);
      const [rx] = toPx(p.R, 0);
      ctx.fillStyle = colors.gold; ctx.beginPath(); ctx.arc(rx, oy, 3.5, 0, Math.PI * 2); ctx.fill();

      // vetor de lançamento e arco do ângulo
      const vlen = v0 * scale * .55;
      arrow(ox, oy, ox + vlen * Math.cos(theta), oy - vlen * Math.sin(theta), colors.blue, 2);
      ctx.strokeStyle = colors.muted; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(ox, oy, 28, -theta, 0); ctx.stroke();
      ctx.fillStyle = colors.muted; ctx.fillText('θ', ox + 32 * Math.cos(theta / 2) + 2, oy - 32 * Math.sin(theta / 2) + 4);
      ctx.fillStyle = colors.blue; ctx.fillText('v₀', ox + vlen * Math.cos(theta) + 6, oy - vlen * Math.sin(theta) - 4);

      // voo em andamento
      if (flight) {
        const t = Math.min((now - flight.t0) / 1000, path(flight.theta, flight.v0).T);
        const vx = flight.v0 * Math.cos(flight.theta), vy0 = flight.v0 * Math.sin(flight.theta);
        tracePath(flight.theta, flight.v0, t, colors.gold, [], 2.2, 1);
        // marcas estroboscópicas a cada 0,2 s
        ctx.fillStyle = colors.gold;
        for (let k = 0.2; k < t; k += 0.2) {
          const [sx, sy] = toPx(vx * k, vy0 * k - g * k * k / 2);
          ctx.globalAlpha = .45; ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        const [bx, by] = toPx(vx * t, vy0 * t - g * t * t / 2);
        const vy = vy0 - g * t;
        const k = scale * .32;
        arrow(bx, by, bx + vx * k, by, colors.gold, 1.8);
        arrow(bx, by, bx, by - vy * k, colors.blue, 1.8);
        ctx.fillStyle = colors.text; ctx.beginPath(); ctx.arc(bx, by, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = colors.muted; ctx.fillText(`t = ${fmt(t, 2)} s`, bx + 12, by + 18);
        if (t >= path(flight.theta, flight.v0).T) {
          shots.push({ theta: flight.theta, v0: flight.v0 });
          shots = shots.slice(-3);
          flight = null;
          scheduleDemo();
        }
      }
      if (flight) raf = requestAnimationFrame(draw);
    };

    const launch = () => {
      cancelAnimationFrame(raf);
      if (reducedMotion()) { shots.push({ theta, v0 }); shots = shots.slice(-3); draw(); return; }
      flight = { t0: performance.now(), theta, v0 };
      raf = requestAnimationFrame(draw);
    };
    const scheduleDemo = () => {
      clearTimeout(demoTimer);
      if (interacted || reducedMotion() || !visible) return;
      demoTimer = setTimeout(() => {
        if (interacted || !visible || document.hidden) return;
        theta = (30 + Math.random() * 40) * Math.PI / 180;
        v0 = 13 + Math.random() * 9;
        updateReadout(); launch();
      }, 1800);
    };
    const markInteracted = () => {
      if (interacted) return;
      interacted = true; clearTimeout(demoTimer);
      if (hint) hint.style.opacity = '0';
    };
    const aimFrom = (event) => {
      const rect = canvas.getBoundingClientRect();
      const dx = (event.clientX - rect.left - ox) / scale, dy = (oy - (event.clientY - rect.top)) / scale;
      theta = Math.max(10, Math.min(80, Math.atan2(Math.max(dy, .1), Math.max(dx, .1)) * 180 / Math.PI)) * Math.PI / 180;
      v0 = Math.max(6, Math.min(24, Math.hypot(dx, dy) * 0.9));
      updateReadout();
      if (!flight) draw();
    };
    let dragging = false;
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || dragging) { markInteracted(); aimFrom(e); }
    });
    canvas.addEventListener('pointerdown', (e) => { dragging = true; markInteracted(); canvas.setPointerCapture?.(e.pointerId); aimFrom(e); });
    canvas.addEventListener('pointerup', () => { if (dragging) { dragging = false; launch(); } });
    canvas.addEventListener('pointercancel', () => { dragging = false; });
    canvas.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 5 : 1;
      if (e.key === 'ArrowUp') theta = Math.min(80, theta * 180 / Math.PI + step) * Math.PI / 180;
      else if (e.key === 'ArrowDown') theta = Math.max(10, theta * 180 / Math.PI - step) * Math.PI / 180;
      else if (e.key === 'ArrowRight') v0 = Math.min(24, v0 + step * .5);
      else if (e.key === 'ArrowLeft') v0 = Math.max(6, v0 - step * .5);
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); markInteracted(); launch(); return; }
      else return;
      e.preventDefault(); markInteracted(); updateReadout(); if (!flight) draw();
    });
    launchBtn?.addEventListener('click', () => { markInteracted(); launch(); });
    resetBtn?.addEventListener('click', () => { markInteracted(); shots = []; flight = null; cancelAnimationFrame(raf); draw(); });

    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) scheduleDemo(); else clearTimeout(demoTimer); }).observe(canvas);
    new MutationObserver(() => { readColors(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    new MutationObserver(() => { readColors(); draw(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    new ResizeObserver(resize).observe(canvas);
    readColors(); updateReadout(); resize();
    if (!reducedMotion()) setTimeout(launch, 700);
  };

  /* ---------- Cor da barra do navegador acompanha o tema ---------- */
  const syncThemeColor = () => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', root.dataset.theme === 'light' ? '#f4f1ea' : '#0b0f19');
  };
  new MutationObserver(syncThemeColor).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  /* ---------- Contadores animados ---------- */
  const animateCounts = () => {
    document.querySelectorAll('[data-account-count]').forEach((el) => {
      new MutationObserver(() => {
        const target = Number(el.textContent.replace(/\D/g, ''));
        if (!Number.isFinite(target) || el.dataset.dsCounting || el.dataset.dsLast === el.textContent || reducedMotion() || target < 2) return;
        el.dataset.dsCounting = '1';
        const start = performance.now(), dur = 900;
        const fmt = new Intl.NumberFormat('pt-BR');
        const tick = (now) => {
          const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3);
          el.textContent = fmt.format(Math.round(target * e));
          if (k < 1) requestAnimationFrame(tick); else { el.dataset.dsLast = el.textContent; delete el.dataset.dsCounting; }
        };
        requestAnimationFrame(tick);
      }).observe(el, { childList: true, characterData: true, subtree: true });
    });
  };

  /* ---------- Inicialização ---------- */
  /* ---------- Seletor de laboratório (Física | Química) ----------
     O botão "Laboratório" do cabeçalho abre duas opções em vez de ir direto
     para a Física. Sem JavaScript, o link continua levando a /laboratorio/. */
  const LAB_CHOICES = [
    { key: 'fisica', href: '/laboratorio/', title: 'Laboratório de Física', text: 'Simuladores de movimento, ímãs, vetores, óptica e mais.',
      icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="24" rx="18" ry="7" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="24" cy="24" rx="18" ry="7" fill="none" stroke="currentColor" stroke-width="2" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="18" ry="7" fill="none" stroke="currentColor" stroke-width="2" transform="rotate(120 24 24)"/><circle cx="24" cy="24" r="3.2" fill="currentColor"/></svg>' },
    { key: 'quimica', href: '/laboratorio-quimica/', title: 'Laboratório de Química', text: 'Reações, soluções, pH, gases e átomos em bancadas virtuais.',
      icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M19 6h10M21 6v13L9 40a3 3 0 0 0 2.7 4.4h24.6A3 3 0 0 0 39 40L27 19V6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M13.5 32h21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="21" cy="37" r="1.7" fill="currentColor"/><circle cx="28" cy="35" r="1.3" fill="currentColor"/></svg>' }
  ];
  const enhanceLabPicker = () => {
    if (document.querySelector('.ds-lab-picker')) return;
    const picker = document.createElement('div');
    picker.className = 'ds-lab-picker';
    picker.hidden = true;
    picker.innerHTML = '<div class="ds-lab-picker__backdrop" data-close></div>'
      + '<div class="ds-lab-picker__panel" role="dialog" aria-modal="true" aria-labelledby="ds-lab-picker-title">'
      + '<button type="button" class="ds-lab-picker__close" data-close aria-label="Fechar">×</button>'
      + '<p class="ds-lab-picker__kicker">Laboratórios</p>'
      + '<h2 id="ds-lab-picker-title">Qual laboratório você quer abrir?</h2>'
      + '<div class="ds-lab-picker__grid">'
      + LAB_CHOICES.map((c) => `<a class="ds-lab-picker__card" data-lab="${c.key}" href="${c.href}"><span class="ds-lab-picker__icon">${c.icon}</span><strong>${c.title}</strong><span>${c.text}</span><em>Abrir →</em></a>`).join('')
      + '</div></div>';
    document.body.append(picker);
    const panel = picker.querySelector('.ds-lab-picker__panel');
    let opener = null;
    const focusables = () => [...panel.querySelectorAll('a[href], button')];
    const close = () => {
      if (picker.hidden) return;
      picker.hidden = true;
      root.classList.remove('ds-lab-picker-open');
      if (opener && document.contains(opener)) opener.focus();
      opener = null;
    };
    const open = (from) => {
      opener = from || null;
      picker.hidden = false;
      root.classList.add('ds-lab-picker-open');
      picker.querySelector('.ds-lab-picker__card')?.focus();
    };
    picker.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', (e) => {
      if (picker.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      const items = focusables();
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    // Intercepta só os links "Laboratório" do cabeçalho (barra principal e menu), preservando ctrl/⌘/botão do meio.
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      // no cabeçalho novo (data-nav="2") o painel "Laboratórios" já mostra Física e Química lado a lado
      const link = e.target.closest?.('header.site-header:not([data-nav="2"]) a[href="/laboratorio/"]');
      if (!link) return;
      e.preventDefault();
      header_close_menus();
      open(link);
    });
    const header_close_menus = () => {
      document.querySelectorAll('header.site-header .nav.is-open, header.site-header .quick-access-panel.is-open').forEach((el) => el.classList.remove('is-open'));
      document.querySelector('header.site-header .menu-toggle')?.setAttribute('aria-expanded', 'false');
    };
    window.__diarioLabPicker = { open, close, isOpen: () => !picker.hidden };
  };

  ready(() => {
    document.body.append(progress);
    addEventListener('scroll', updateScroll, { passive: true });
    addEventListener('resize', updateScroll, { passive: true });
    updateScroll();
    enhanceHeader();
    enhanceLabPicker();
    bindNavigationFeedback();
    watchStatus();
    heroFigure();
    syncThemeColor();
    animateCounts();
    prepareReveal();
    // conteúdos que chegam depois (catálogos, listas de downloads)
    const main = document.querySelector('main');
    if (main) {
      let pending = 0;
      new MutationObserver(() => { cancelAnimationFrame(pending); pending = requestAnimationFrame(() => prepareReveal(main)); })
        .observe(main, { childList: true, subtree: true });
    }
  });
})();
