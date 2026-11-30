# Continuidade do projeto — Diário dos BNs

> **Leia este arquivo primeiro em toda nova sessão.** Depois analise o código atual e continue de onde parou. Não recomece do zero e preserve todas as funcionalidades existentes.

Última atualização: 30/11/2026 · Último commit na `main`: `bd09a47` (o commit que adiciona este arquivo vem logo depois)

---

## 1. Visão geral

- **Site:** https://diariodosbns.com.br, publicado pelo GitHub Pages a partir da raiz da branch `main`.
- **Repositório:** `iWally1197/DiarioDosBNs`.
- **Backend:** Supabase, projeto `glzerebxnlkdtsbrwbhh`. Contas, turmas, atividades, questões, publicação de animações e assistente de IA.
- **Tipo:** site estático em HTML, CSS e JS puros, sem build. Cada página existe duas vezes: na raiz (`login.html`) e numa pasta de rota limpa (`login/index.html`, com `<base href="/">`). **Altere sempre as duas.**
- **Testes:** `node --test *.test.js` e `npm run test:questions`.

## 2. O que já foi implementado

### Etapa 1 — Redesign "Caderno de Campo" (commit `b7341ea`)
- `ds.css`: camada visual carregada por último em todas as páginas. Inclui tokens de cor nos temas claro e escuro, fontes (Fraunces, DM Sans, JetBrains Mono), botões, formulários, cards, tabelas, rodapé, menu, toasts e o layout da home e das telas de login e cadastro.
- `ds.js`: barra de progresso, elementos que aparecem ao rolar, atalhos do cabeçalho no desktop, botão de conta que acompanha a sessão, toasts para mensagens de sucesso e erro, contadores animados, botão de tema nas páginas de conta e a figura interativa de lançamento oblíquo da home (mouse, toque e teclado).
- Home reescrita (`index.html`, `site.html`, `site/index.html`), preservando os IDs e seções usados pelo JavaScript.
- As 78 páginas HTML recebem o bloco `<!-- ds:start -->…<!-- ds:end -->` no `<head>`.
- A documentação do design está em `DESIGN-SYSTEM.md`.

### Etapa 2 — Fontes sem bloquear a página (commit `4981143`)
- O Google Fonts passou a carregar em segundo plano (`preload` + `onload`). Antes, se o Google Fonts demorasse, a página não aparecia.
- As transições entre páginas (`@view-transition`) foram removidas.

### Etapa 3 — Recarregamento infinito e Supabase (commit `bd09a47`)
- **Recarregamento infinito:** em `animation-access.js`, o ouvinte `onAuthStateChange` recarregava a página ao receber o `SIGNED_IN` que o supabase-js emite quando restaura a sessão salva. Agora o ouvinte só reage depois da verificação inicial e apenas a mudanças reais, com trava anti-ciclo de 10 s (`sessionStorage`).
- **Tempo limite na sessão:** a verificação de sessão tem limite de 4 s. Depois disso aparece o aviso de login sem apagar o conteúdo, e se a sessão confirmar mais tarde o conteúdo volta sozinho.
- **Um cliente Supabase por página:** `src-supabase.js` e `account-system.js` compartilham o cliente em `window.__diarioSupabaseShared`. `account-system.js` marca `detectSessionInUrl = true`, necessário para o retorno do login por e-mail. O supabase-js está fixado em `2.120.0` (`esm.sh`), e todas as importações usam `src-supabase.js?v=single-client-20261130-1`.
- **Verificação Supabase Preview no GitHub:** os arquivos de migração foram renomeados e divididos para as versões já aplicadas no banco (`20261031005254`, `20261103202044`, `20261103202320`), com conteúdo idêntico ao do banco. **O banco não foi alterado.** A verificação passou no commit `bd09a47`.

## 3. Arquivos modificados

| Etapa | Arquivos |
|---|---|
| Redesign | `ds.css`, `ds.js`, `DESIGN-SYSTEM.md` (novos); `index.html`, `site.html`, `site/index.html` (home reescrita); as outras 75 páginas `.html` só receberam o bloco `ds:start…ds:end` |
| Fontes | `ds.css` e o bloco `ds:` das 78 páginas `.html` |
| Supabase | `src-supabase.js`, `account-system.js`, `animation-access.js`; importação unificada em `features.js`, `laboratorio-catalogo-ui.js`, `laboratorio-espelhos-publicacao.js`, `live-video.js`, `physics-ai.js`, `public-catalog.js`, `questoes/questoes.js`, `quick-menu.js`, `src-app.js`, `admin/questoes/admin-questoes.js`; 28 `.html` com a nova versão de `animation-access.js` e `account-system.js`; 3 migrações em `supabase/migrations/` |
| Continuidade | `CONTINUIDADE_PROJETO.md` (este arquivo) |

## 4. Erros e problemas pendentes

1. **Testes que já falhavam antes do redesign** (continuam iguais: 111 passam e 8 falham em `*.test.js`; 5 passam e 1 falha em `test:questions`):
   - `painel possui rota estática protegida para administradores`
   - `rampa ideal conserva energia mecânica no início e no final`
   - `todos os experimentos catalogados têm pergunta e metadados de modelo`
   - `gráficos saem do estado atual de cada modelo e contêm pontos finitos`
   - `a vista magnética usa a mesma câmera para desenho e posição de arraste`
   - `queda livre preserva a pegada no ponto segurado e o contato geométrico com o chão`
   - `todos os seletores por ID do controlador existem na página`
   - `todos os seletores estáticos de ID do controlador existem na página`
   - em questões: `registra tentativas corretas e erradas sem apagar o histórico`
2. **Laboratório "Ímãs e eletroímãs" lento:** cai para cerca de 6 quadros por segundo com a simulação rodando num processador 6 vezes mais lento. O gargalo é `laboratorio-magnetismo-core.js`, que recalcula as linhas de campo a cada quadro. Já existia antes do redesign.
3. **Avisos de segurança do Supabase** (nada aplicado, porque altera o banco e precisa de aprovação):
   - Proteção contra senhas vazadas desligada (Authentication → Password security).
   - Funções `SECURITY DEFINER` executáveis por visitantes sem login: `is_admin()`, `has_active_role()` e `can_access_download()`. Outras 31 funções são executáveis por usuários logados.
   - 15 conjuntos de políticas RLS permissivas duplicadas (aviso de desempenho).
4. **Telas com login feito não foram vistas visualmente** (admin, minha área, turmas, perfil), porque o Supabase não é acessível do ambiente de testes. Os fluxos foram testados com uma biblioteca do Supabase simulada.
5. `supabase/migrations/linked-project.json` contém SQL, apesar do nome. É ignorado pela CLI e foi mantido como estava.
6. Mensagem técnica exposta ao usuário: quando o serviço falha, `admin` mostra "Failed to fetch dynamically imported module…". Vem de `src-app.js` e pode ganhar um texto mais amigável.

## 5. Próxima etapa (exatamente)

**Etapa 4 — Validar com uma conta real e revisar as telas logadas.**

1. Pedir ao usuário que abra o site no notebook com **Ctrl+F5**, entre na conta e confirme que home, Downloads e Tópico carregam sem recarregar sozinhos.
2. Conferir nos logs do Supabase (`query_logs`, `edge_logs`, caminho `/rest/v1/animations`) que não há mais picos de dezenas de requisições por minuto vindas de um único IP.
3. Com o usuário logado, revisar visualmente admin, minha área, turmas e perfil no tema claro e no escuro, e ajustar `ds.css` onde a camada nova conflitar com os estilos antigos.
4. Depois disso, conforme o usuário escolher: (a) otimizar o laboratório de magnetismo (item 2 da seção 4), ou (b) preparar uma migração com os ajustes de segurança do Supabase (item 3), **só aplicando após aprovação explícita**.

## 6. Regras para continuar com segurança

- Não apagar dados, tabelas ou usuários do Supabase. Nunca reexecutar migrações antigas.
- Não expor credenciais. `supabase-config.js` contém só a chave publicável.
- No GitHub, apenas commits normais e avanço direto da `main`; nada de push forçado ou reescrita de histórico.
- Ao mudar um `.js` ou `.css`, troque o `?v=` nas páginas que o carregam, por causa do cache do GitHub Pages.
- Para a camada visual, troque a versão `caderno-…` dentro do bloco `ds:start…ds:end` de cada HTML.
- Antes de publicar, rode os testes e compare as falhas com a lista da seção 4: não pode surgir falha nova.
