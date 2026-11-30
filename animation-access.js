import { supabasePromise } from "/src-supabase.js?v=single-client-20261130-1";

(() => {
  "use strict";

  const pageMode = document.body.dataset.animationAccessPage || "";
  const path = location.pathname.replace(/index\.html$/i, "").replace(/\.html$/i, "/").replace(/\/{2,}/g, "/");
  const protectedPaths = ["/topico/", "/animacao/", "/downloads/"];
  const isProtectedPage = pageMode === "protected" || protectedPaths.includes(path);
  const isHome = pageMode === "home";
  if (!isProtectedPage && !isHome) return;

  const main = document.querySelector("main#conteudo");
  const homeGate = document.getElementById("animation-access-gate");
  const returnTo = location.pathname + location.search + location.hash;
  let wasAuthenticated = false;

  function applyReturnLinks(root) {
    if (!root) return;
    const query = "?next=" + encodeURIComponent(returnTo);
    root.querySelector("[data-animation-login]")?.setAttribute("href", "/login/" + query);
    root.querySelector("[data-animation-signup]")?.setAttribute("href", "/cadastro/" + query);
  }

  function showHomeGate(message) {
    applyReturnLinks(homeGate);
    const notice = homeGate?.querySelector("[data-animation-access-message]");
    if (notice) {
      notice.textContent = message || "Entre ou crie uma conta para explorar as animações 2D e 3D.";
      notice.hidden = false;
    }
    document.documentElement.dataset.animationAccessState = "guest";
  }

  function showProtectedGate(message) {
    if (!main) return;
    const query = "?next=" + encodeURIComponent(returnTo);
    main.innerHTML =
      '<section class="animation-access-wall section-wrap" role="region" aria-labelledby="animation-access-title">' +
        '<div class="section-kicker">ÁREA DE ANIMAÇÕES</div>' +
        '<h1 id="animation-access-title">Entre para acessar as animações 2D e 3D</h1>' +
        '<p>' + (message || "Faça login ou crie sua conta para abrir os tópicos, as animações e os arquivos relacionados.") + '</p>' +
        '<div class="animation-access-actions">' +
          '<a class="button button-primary" href="/login/' + query + '">Fazer login</a>' +
          '<a class="button button-outline" href="/cadastro/' + query + '">Criar conta</a>' +
        '</div>' +
        '<p class="animation-access-public-note"><strong>Laboratórios digitais:</strong> continuam abertos ao público, sem login.</p>' +
        '<a class="text-link" href="/laboratorio/">Acessar os laboratórios digitais →</a>' +
      '</section>';
    document.documentElement.dataset.animationAccessState = "guest";
    main.removeAttribute("aria-busy");
  }

  // A página nunca fica escondida esperando o serviço de login: se a sessão não for
  // confirmada em poucos segundos (CDN lenta, renovação de token demorada), mostramos o
  // aviso de acesso e continuamos esperando em segundo plano. O conteúdo original não é
  // apagado nesse caso, para reaparecer assim que a sessão for confirmada.
  const SESSION_CHECK_LIMIT_MS = 4000;
  let provisionalWall = null;
  let hiddenChildren = [];

  async function readSession() {
    const client = await supabasePromise;
    if (!client) return { client: null, user: null };
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return { client, user: data?.session?.user || null };
  }

  function grantAccess() {
    wasAuthenticated = true;
    if (provisionalWall) {
      provisionalWall.remove();
      provisionalWall = null;
      hiddenChildren.forEach(([node, wasHidden]) => { node.hidden = wasHidden; });
      hiddenChildren = [];
    }
    document.documentElement.dataset.animationAccessState = "member";
    if (main) main.removeAttribute("aria-busy");
  }

  function showProvisionalProtectedGate(message) {
    if (!main) return;
    hiddenChildren = [...main.children].map((node) => [node, node.hidden]);
    hiddenChildren.forEach(([node]) => { node.hidden = true; });
    const holder = document.createElement("div");
    const query = "?next=" + encodeURIComponent(returnTo);
    holder.innerHTML =
      '<section class="animation-access-wall section-wrap" role="region" aria-labelledby="animation-access-title">' +
        '<div class="section-kicker">ÁREA DE ANIMAÇÕES</div>' +
        '<h1 id="animation-access-title">Entre para acessar as animações 2D e 3D</h1>' +
        '<p></p>' +
        '<div class="animation-access-actions">' +
          '<a class="button button-primary" href="/login/' + query + '">Fazer login</a>' +
          '<a class="button button-outline" href="/cadastro/' + query + '">Criar conta</a>' +
        '</div>' +
        '<p class="animation-access-public-note"><strong>Laboratórios digitais:</strong> continuam abertos ao público, sem login.</p>' +
        '<a class="text-link" href="/laboratorio/">Acessar os laboratórios digitais →</a>' +
      '</section>';
    provisionalWall = holder.firstElementChild;
    provisionalWall.querySelector("p").textContent = message;
    main.prepend(provisionalWall);
    document.documentElement.dataset.animationAccessState = "guest";
    main.removeAttribute("aria-busy");
  }

  async function initialize() {
    document.documentElement.dataset.animationAccessState = "checking";
    if (main && isProtectedPage) main.setAttribute("aria-busy", "true");
    const check = readSession();
    let timedOut = false;
    const timer = new Promise((resolve) => setTimeout(() => { timedOut = true; resolve("timeout"); }, SESSION_CHECK_LIMIT_MS));
    try {
      const result = await Promise.race([check, timer]);
      if (result === "timeout") {
        const message = "Ainda estamos confirmando sua sessão. Se você já entrou na conta, o conteúdo aparece em instantes.";
        showHomeGate(message);
        if (isProtectedPage) showProvisionalProtectedGate(message);
        check.then(({ user }) => {
          if (user) { grantAccess(); return; }
          // Confirmado: não há sessão. Mantém o aviso com o texto padrão.
          showHomeGate();
          if (isProtectedPage) { if (provisionalWall) provisionalWall.remove(); provisionalWall = null; showProtectedGate(); }
        }).catch(() => {});
        return;
      }
      if (result.user) { grantAccess(); return; }
      showHomeGate();
      if (isProtectedPage) showProtectedGate();
    } catch {
      if (timedOut) return;
      const message = "Não foi possível confirmar sua sessão agora. Tente novamente ou entre na sua conta.";
      showHomeGate(message);
      if (isProtectedPage) showProtectedGate(message);
    }
  }

  // Só reage a mudanças de login depois que a verificação inicial terminou. O supabase-js
  // emite SIGNED_IN ao restaurar a sessão salva em cada carregamento; antes desta proteção,
  // esse aviso chegava enquanto wasAuthenticated ainda era false e a página recarregava
  // sem parar para quem já estava logado.
  let initialCheckDone = false;
  const reloadGuardKey = "diario-animation-access-reload-at";

  function reloadOnce() {
    let last = 0;
    try { last = Number(sessionStorage.getItem(reloadGuardKey)) || 0; } catch {}
    if (Date.now() - last < 10000) return; // evita qualquer ciclo de recarregamento
    try { sessionStorage.setItem(reloadGuardKey, String(Date.now())); } catch {}
    location.reload();
  }

  initialize().finally(() => { initialCheckDone = true; });
  supabasePromise.then((client) => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT") return;
      const isAuthenticated = Boolean(session?.user);
      if (!initialCheckDone) return; // a verificação inicial já trata a sessão restaurada
      if (isAuthenticated === wasAuthenticated) return;
      if (isAuthenticated && !isProtectedPage) { grantAccess(); return; } // home: libera sem recarregar
      reloadOnce();
    });
    window.addEventListener("pagehide", () => data?.subscription?.unsubscribe(), { once: true });
  }).catch(() => {});
})();
