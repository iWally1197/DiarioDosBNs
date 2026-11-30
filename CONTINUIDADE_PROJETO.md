# Continuidade do projeto — Diário dos BNs

> **Leia este arquivo primeiro em toda nova sessão.** Depois analise o código atual e continue de onde parou. Não recomece do zero e preserve todas as funcionalidades existentes.

Última atualização: 30/11/2026 · Etapa mais recente: **5b — Remoção do assistente de IA (BNzinho)**

---

## 1. Visão geral

- **Site:** https://diariodosbns.com.br, publicado pelo GitHub Pages a partir da raiz da branch `main`.
- **Repositório:** `iWally1197/DiarioDosBNs`.
- **Backend:** Supabase, projeto `glzerebxnlkdtsbrwbhh`. Contas, turmas, atividades, questões e publicação de animações. (O assistente de IA foi retirado do site; ver Etapa 5b.)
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


### Etapa 5 — Modo Interativo: viagem 3D pelo universo (commits `c7e7ae5` e `c06a4a5`)
(A Etapa 4, validação com conta real, segue pendente: ver seção 5.)
- **Tecnologia:** motor próprio em **WebGL2** (`cosmos/engine.js`). Three.js e GSAP não puderam ser instalados no ambiente de desenvolvimento, que não tem rede para pacotes. Não há dependência externa nem CDN.
- **Tela de escolha** na página inicial (`cosmos/chooser.js` e `cosmos/chooser.css`): aparece só na primeira visita, com fundo 3D de estrelas em túnel e os botões Modo interativo, Modo clássico e "Decidir depois" (Esc). A escolha fica salva em `localStorage['diario-bns-experiencia']` (`interativo` ou `classico`).
  - Um script no `<head>` de `index.html`, `site.html` e `site/index.html` (bloco `<!-- xp:start -->…<!-- xp:end -->`) redireciona para `/universo/` quando a preferência é `interativo`, exceto em links com âncora (`/#animacoes`).
  - `/?modo=classico` e `/?modo=interativo` trocam a preferência.
- **Página `/universo/`** (`universo/index.html` e a cópia `universo.html`), com 6 capítulos:
  - origem;
  - estrela gigante com plasma, protuberâncias e ondas de calor;
  - sistema planetário com 4 planetas (rochoso, oceânico com nuvens e lua, gigante gasoso, planeta com anéis e sombra), luas e cinturão de asteroides instanciado;
  - nebulosa volumétrica e galáxia espiral em partículas com rotação diferencial;
  - buraco negro com **traçado de raios** (lente gravitacional, disco de acreção com gradiente térmico e Doppler), ergosfera, grade de curvatura e partículas em espiral;
  - teia cósmica com galáxias distantes e o portal para todas as áreas do site.
- **Arquivos:** `cosmos/shaders.js` (shaders GLSL), `cosmos/world.js` (capítulos construídos sob demanda e liberados quando ficam longe), `cosmos/app.js` (rolagem → câmera, interação, interface), `cosmos/cosmos.css`.
- **Interação:**
  - seleção por raio (clique ou toque) com painel de informações e "Explorar de perto" (órbita com arrastar, roda, pinça e teclado);
  - botões acessíveis por capítulo;
  - trilha de capítulos, barra de progresso, paralaxe e partículas que reagem ao cursor.
- **Controles:** pausar movimento, som ambiente (WebAudio, desligado por padrão), intensidade do movimento, efeitos intensos, qualidade (automática, alta, equilibrada ou leve, com redução automática de resolução, brilho e passos do buraco negro), navegação capítulo por capítulo sem rolagem e troca para o modo clássico. Configurações salvas em `localStorage['diario-bns-cosmos-settings:v1']`.
- **Acessibilidade:** respeita `prefers-reduced-motion` e os modos da Central de Acessibilidade, sem flashes. O conteúdo é texto real em HTML. Se não houver WebGL2, aparece um aviso com o texto e o link para o modo clássico.
- **Integração:** o cabeçalho, o menu, a Acessibilidade e o mascote do site continuam no universo. `ds.js` adiciona o atalho **Universo 3D** em todas as páginas do modo clássico. `clean-links.js` ganhou a rota `universo.html` → `/universo/`. O código 3D não importa nada de autenticação nem de banco.

### Etapa 5b — Remoção completa do assistente de IA "BNzinho" (pedido do proprietário)
- **Removidos:** a página do chat (`ia.html` e `ia/index.html` viraram só um redirecionamento para `/`, com `noindex`, para não quebrar links antigos), o script `physics-ai.js`, a imagem `assets/mascote-ia-fisica.png` e o código da função `supabase/functions/physics-assistant` com a entrada em `supabase/config.toml`.
- **Mascote flutuante:** o widget e seus estilos saíram de `quick-menu.js`, que também apaga as preferências antigas dele no navegador.
- **Links e textos:** saíram o item "Assistente de Física" dos menus (todas as páginas e `quick-menu.js`), a nota do mascote e o cartão da IA na home (substituído por "Biblioteca de Física"), o link e o item do portal no `/universo/`, a rota em `clean-links.js`, `src-app.js` e `account-system.js` (incluindo o desvio `?next=ia` após o login), o `/ia/` do `sitemap.xml` e a menção no `llms.txt`.
- **CSS:** o bloco "Assistente de Física e mascote oficial" saiu de `styles.css`, e as regras do mascote saíram de `ds.css`, `cosmos.css`, `chooser.css`, `questoes.css` e `vetores.css`.
- **Banco de dados (com aprovação do proprietário em 30/11/2026):** a migração `20261130212715_remove_physics_ai_assistant` apagou as tabelas `physics_ai_conversations`, `physics_ai_messages` e `physics_ai_request_limits` (2 conversas e 25 mensagens) e a função `consume_physics_ai_request()`. O arquivo do repositório é idêntico ao aplicado (mesmo hash). Contas, turmas, questões e animações foram conferidas e continuam intactas (14 usuários, 2 turmas, 1 176 questões, 92 animações).
- **Mantidas de propósito:** as migrações antigas `20261013090000_physics_ai_chat.sql` e `20261014235219_index_foreign_keys.sql`, porque são o histórico exigido pela verificação Supabase Preview.
- **Função `physics-assistant`:** continua listada no Supabase, mas já estava inerte (responde 410 "desativado" e não usa chave de API). As ferramentas disponíveis não apagam Edge Functions: **o proprietário deve apagá-la no painel** (Edge Functions → physics-assistant → Delete).
- **Versões de cache:** `sem-ia-20261130-1` (`quick-menu.js`, `styles.css`, `account-system.js`, `src-app.js`, `clean-links.js`, `questoes.css`, `vetores.css`), `caderno-20261130-4` e `cosmos-20261130-3`.

## 3. Arquivos modificados

| Etapa | Arquivos |
|---|---|
| Redesign | `ds.css`, `ds.js`, `DESIGN-SYSTEM.md` (novos); `index.html`, `site.html`, `site/index.html` (home reescrita); as outras 75 páginas `.html` só receberam o bloco `ds:start…ds:end` |
| Fontes | `ds.css` e o bloco `ds:` das 78 páginas `.html` |
| Supabase | `src-supabase.js`, `account-system.js`, `animation-access.js`; importação unificada em `features.js`, `laboratorio-catalogo-ui.js`, `laboratorio-espelhos-publicacao.js`, `live-video.js`, `physics-ai.js`, `public-catalog.js`, `questoes/questoes.js`, `quick-menu.js`, `src-app.js`, `admin/questoes/admin-questoes.js`; 28 `.html` com a nova versão de `animation-access.js` e `account-system.js`; 3 migrações em `supabase/migrations/` |
| Continuidade | `CONTINUIDADE_PROJETO.md` (este arquivo) |
| Modo Interativo | novos: `cosmos/engine.js`, `cosmos/shaders.js`, `cosmos/world.js`, `cosmos/app.js`, `cosmos/cosmos.css`, `cosmos/chooser.js`, `cosmos/chooser.css`, `universo/index.html`, `universo.html`; alterados: `index.html`, `site.html`, `site/index.html` (bloco `xp:`), `ds.js` e `ds.css` (atalho Universo 3D), `clean-links.js` (rota), versão `caderno-20261130-3` no bloco `ds:` das 80 páginas |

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
6. **Modo Interativo — desempenho:** medido no site publicado numa **Intel UHD Graphics** integrada (janela de 1024×768, `__cosmos.bench`): Leve de 8,8 a 10,3 ms por quadro, Equilibrada de 13 a 16,3 ms, Alta de 9 a 19,9 ms. A qualidade automática começa em Leve nessa GPU, sobe para Equilibrada quando há folga e reduz a resolução se passar de ~29 ms por quadro. Falta medir em tela cheia 1920×1080 e num celular real.
7. **Modo Interativo — conta no cabeçalho:** a página `/universo/` não carrega `src-app.js`, então o botão do cabeçalho mostra "Entrar" mesmo com sessão ativa. O menu e as demais páginas funcionam normalmente.
8. **Função `physics-assistant` no Supabase:** é a única sobra do assistente de IA. Está inerte, mas precisa ser apagada pelo painel do Supabase (Edge Functions → physics-assistant → Delete).
9. Mensagem técnica exposta ao usuário: quando o serviço falha, `admin` mostra "Failed to fetch dynamically imported module…". Vem de `src-app.js` e pode ganhar um texto mais amigável.

## 5. Próxima etapa (exatamente)

**Etapa 6 — Validar o Modo Interativo em aparelhos reais e afinar.**

1. (Medição na Intel UHD já feita, ver seção 4, item 6.) Abrir https://diariodosbns.com.br com **Ctrl+F5**, conferir a tela de escolha, entrar no Modo interativo e percorrer os 6 capítulos para baixo e para cima, no notebook e no celular.
2. Se travar, abrir as Configurações da viagem e ver a nota de resolução. Se cair abaixo de 60%, reduzir as contagens de partículas em `QUALITY` (`cosmos/app.js`) ou os passos do buraco negro (`bhSteps`).
3. Confirmar no notebook com login feito que home, Downloads e Tópico não recarregam sozinhos (Etapa 4 anterior, ainda pendente), e revisar visualmente admin, minha área, turmas e perfil.
4. Opcionais: mostrar a conta logada no cabeçalho do universo sem carregar `src-app.js`; otimizar o laboratório de magnetismo; preparar a migração de segurança do Supabase (**só aplicar com aprovação**).

## 6. Regras para continuar com segurança

- Não apagar dados, tabelas ou usuários do Supabase. Nunca reexecutar migrações antigas.
- Não expor credenciais. `supabase-config.js` contém só a chave publicável.
- No GitHub, apenas commits normais e avanço direto da `main`; nada de push forçado ou reescrita de histórico.
- Ao mudar um `.js` ou `.css`, troque o `?v=` nas páginas que o carregam, por causa do cache do GitHub Pages.
- No Modo Interativo, ao mudar arquivos de `cosmos/`, troque a versão atual (`cosmos-20261130-3`) nas páginas `universo/index.html`, `universo.html` e no bloco `xp:` das três páginas iniciais.
- Para a camada visual, troque a versão `caderno-…` dentro do bloco `ds:start…ds:end` de cada HTML.
- Antes de publicar, rode os testes e compare as falhas com a lista da seção 4: não pode surgir falha nova.
