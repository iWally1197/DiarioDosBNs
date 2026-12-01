# Continuidade do projeto — Diário dos BNs

> **Leia este arquivo primeiro em toda nova sessão.** Depois analise o código atual e continue de onde parou. Não recomece do zero e preserve todas as funcionalidades existentes.

Última atualização: 01/12/2026 · Etapa mais recente: **9 — Revisão de clareza do laboratório antigo (telas maiores, lançamento nítido, textos legíveis)**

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
- **Integração:** o cabeçalho, o menu e a Acessibilidade do site continuam no universo. `ds.js` adiciona o atalho **Universo 3D** em todas as páginas do modo clássico. `clean-links.js` ganhou a rota `universo.html` → `/universo/`. O código 3D não importa nada de autenticação nem de banco.

### Etapa 5b — Remoção completa do assistente de IA "BNzinho" (pedido do proprietário)
- **Removidos:** a página do chat (`ia.html` e `ia/index.html` viraram só um redirecionamento para `/`, com `noindex`, para não quebrar links antigos), o script `physics-ai.js`, a imagem `assets/mascote-ia-fisica.png` e o código da função `supabase/functions/physics-assistant` com a entrada em `supabase/config.toml`.
- **Mascote flutuante:** o widget e seus estilos saíram de `quick-menu.js`, que também apaga as preferências antigas dele no navegador.
- **Links e textos:** saíram o item "Assistente de Física" dos menus (todas as páginas e `quick-menu.js`), a nota do mascote e o cartão da IA na home (substituído por "Biblioteca de Física"), o link e o item do portal no `/universo/`, a rota em `clean-links.js`, `src-app.js` e `account-system.js` (incluindo o desvio `?next=ia` após o login), o `/ia/` do `sitemap.xml` e a menção no `llms.txt`.
- **CSS:** o bloco "Assistente de Física e mascote oficial" saiu de `styles.css`, e as regras do mascote saíram de `ds.css`, `cosmos.css`, `chooser.css`, `questoes.css` e `vetores.css`.
- **Banco de dados (com aprovação do proprietário em 30/11/2026):** a migração `20261130212715_remove_physics_ai_assistant` apagou as tabelas `physics_ai_conversations`, `physics_ai_messages` e `physics_ai_request_limits` (2 conversas e 25 mensagens) e a função `consume_physics_ai_request()`. O arquivo do repositório é idêntico ao aplicado (mesmo hash). Contas, turmas, questões e animações foram conferidas e continuam intactas (14 usuários, 2 turmas, 1 176 questões, 92 animações).
- **Mantidas de propósito:** as migrações antigas `20261013090000_physics_ai_chat.sql` e `20261014235219_index_foreign_keys.sql`, porque são o histórico exigido pela verificação Supabase Preview.
- **Função `physics-assistant`:** continua listada no Supabase, mas já estava inerte (responde 410 "desativado" e não usa chave de API). As ferramentas disponíveis não apagam Edge Functions: **o proprietário deve apagá-la no painel** (Edge Functions → physics-assistant → Delete).
- **Versões de cache:** `sem-ia-20261130-1` (`quick-menu.js`, `styles.css`, `account-system.js`, `src-app.js`, `clean-links.js`, `questoes.css`, `vetores.css`), `caderno-20261130-4` e `cosmos-20261130-3`.

### Etapa 6 — Registro de experiências e Laboratório Digital 3D (commit `695bb40`, trabalho pausado a pedido do proprietário)
- **Registro central** `experiences/registry.js`: lista única das experiências (id, tipo, ordem, rótulo, descrição, rota, ícone, `chooser`). A tela de escolha (`cosmos/chooser.js`) desenha um cartão para cada item com `chooser: true`; o `boot()` no `<head>` da home trata `?modo=escolher`, `?modo=<id>` e a preferência salva em `localStorage['diario-bns-experiencia']`.
- **Como adicionar uma experiência nova** (sem mexer no resto): criar a pasta da página, acrescentar um objeto na lista `EXPERIENCES` (há um exemplo comentado) e chamar `DiarioExperiences.remember('id')` na página nova. Testado: um terceiro item no registro vira um terceiro cartão e abre a rota dele.
- **Laboratório Digital 3D** (`lab3d/*`, `/laboratorio-digital/`): bancadas de Física e Química com hologramas, moléculas, indicador de pH, bobina de Tesla, prisma e ondas. Hoje fica **fora da escolha** (`chooser: false`) e abre direto na bancada de Química com `/laboratorio-digital/#quimica` (ou de Física com `#fisica`). O proprietário disse que vai continuar este projeto depois.

### Etapa 7 — Experiência interativa: laboratório científico antigo (commit `4798cdb`)
- **Rota:** `/laboratorio-antigo/` (`laboratorio-antigo/index.html` e a cópia `laboratorio-antigo.html`). O cartão **Modo interativo** da tela de escolha abre esta página (`route` no registro). O **Modo clássico** continua igual.
- **Tecnologia:** o mesmo motor WebGL2 próprio (`cosmos/engine.js`). Na Etapa 7, Three.js, GSAP, React Three Fiber e Rapier não foram usados porque o ambiente não tinha como baixá-los; na Etapa 8 o GSAP entrou (veja abaixo). O site não usa React. A rolagem controla uma linha do tempo reversível (equivalente ao ScrollTrigger com *scrub*) e a física das letras é uma simulação de corpos rígidos calculada uma vez no carregamento e gravada quadro a quadro (estados determinísticos), por isso a reconstrução ao voltar a rolagem é exata.
- **Arquivos** (pasta `lab-antigo/`): `app.js` (carregamento por etapas, câmera, capítulos, interações, painel de ajustes, som, dados, alternativa sem WebGL, gancho de testes `window.__ol`), `world.js` (materiais, lotes estáticos por zona, luzes, halos, sombras de contato, partículas, letras, telas), `shaders.js` (madeira, assoalho, latão com pátina, lambri, quadro de giz, sol pelas janelas com caixilhos e sombras de móveis, poeira volumétrica, letras por campo de distância, tubo de raios catódicos, Nixie, pós-processamento), `geometry.js`, `chalk.js` (alfabeto cursivo próprio e textura de giz), `letters.js` (campos de distância dos glifos, fragmentos de Voronoi e física), `textures.js` e `screens.js` (desenhos em canvas), `scene-a.js` (sala do quadro, salão das letras, bancada das telas, auditório), `scene-b.js` (ala B e painel de escolha), `scene-b2.js` (galeria, biblioteca, simulações, cúpula, diário e acessibilidade), `data.js`, `lab.css`.
- **Capítulos:** 0 quadro de giz com "visualizando o invisível..." escrito à mão por um giz que flutua (sem fonte digital; textura com falhas, pó e marcas apagadas) · 1 letras de bronze "DIÁRIO DOS BNs" que caem, se partem e se reconstroem (duas linhas em telas retrato) · 2 telas vintage: monitor de tubo com o lançamento oblíquo (ângulo e velocidade por botões giratórios 3D ou controles HTML; vetores, componentes, altura máxima e alcance) e painel Nixie com alunos, professores e escolas · 3 auditório em degraus com a tela gigante AO VIVO, lâmpada "no ar" e letras douradas "AO VIVO" que se montam na entrada · 4 bancada experimental: o painel ESCOLHA SEU LABORATÓRIO sobe de um alçapão, recolhe as persianas e avança; os compartimentos de Física e Química reagem ao cursor (avançam, acendem, aceleram o diorama) e ao clique · 5 galeria (pêndulo de Newton, radiômetro de Crookes, prisma, tubo de raios catódicos) · 6 biblioteca (estantes, escada, mesa com livro que vira a página) · 7 simulações sob redomas (pêndulo, plano inclinado, massa-mola com controles) · 8 cúpula de descobertas (planetário mecânico e modelo de buraco negro) · 9 diário científico (mural com os tópicos reais de `topics.json`, jornal e prelo) · 10 mesa de acessibilidade e saída.
- **Dados reais (somente leitura, sem alterar o banco):** `public_account_counts` (totais) e `site_settings.live_video` (transmissão), pela API REST com a chave publicável de `supabase-config.js`. Se a leitura falhar, a página diz que os dados não estão disponíveis (nada é inventado). Quando há transmissão, o vídeo do YouTube é encaixado sobre a tela 3D do auditório.
- **Destinos dos botões** (constante `LINKS` no topo de `lab-antigo/app.js`): Física → `/laboratorio/`; Química → `/laboratorio-digital/#quimica`; Ao vivo → `/#ao-vivo`.
- **Acessibilidade:** painel "Ajustes" (intensidade das animações, reduzir movimentos, pausar, evitar sobrecarga, contraste alto, tamanho do texto, nomes dos objetos, modo de leitura sem 3D, leitura em voz alta, som e volume, navegação por partes, qualidade). Respeita `prefers-reduced-motion` e a Central de Acessibilidade do site. Todo o conteúdo existe como texto HTML, com teclado. Sem WebGL, aparece o quadro com a frase desenhada em 2D e todo o texto. Preferências em `localStorage['diario-bns-antigo:v1']`.
- **Integração:** `experiences/registry.js` (rota e descrição), `cosmos/chooser.js` (ao fechar a escolha tira o `?modo=` do endereço), `ds.js` (sem o atalho "Modo interativo" dentro das experiências), `lab3d/app.js` (âncoras `#fisica` e `#quimica`), `clean-links.js`, `sitemap.xml`, `llms.txt`.
- **Versões de cache:** `antigo-20261201-1` (página, `registry.js`, `chooser.*`, `clean-links.js`) e `caderno-20261201-1` no bloco `ds:` das 84 páginas.
- **Verificado no ar (30/11/2026):** a escolha mostra o novo cartão e abre `/laboratorio-antigo/`; totais reais (11 alunos, 2 professores, 0 escolas); a transmissão ativa "Motivação para os estudos" aparece encaixada na tela 3D do auditório; painel de escolha e site clássico funcionando.
- **Testes feitos (Chrome com SwiftShader):** 23 testes da tela de escolha e dos redirecionamentos e 24 da experiência (escrita do giz, letras indo e voltando, "AO VIVO", controles e botões 3D, totais, vídeo encaixado, botões de Física e Química, ao vivo, painel de ajustes, trilho, teclado, liberação da GPU, sem erros no console); celular 390×844 sem rolagem lateral; alternativa sem WebGL; testes do repositório iguais à linha de base.

### Etapa 8 — GSAP ScrollTrigger, giz realista e salas finais de perto (commit `08b644c`, escolha do proprietário: "Polir + GSAP")
- **Decisão do proprietário (01/12/2026):** manter o motor 3D próprio, passar a rolagem para GSAP ScrollTrigger e usar o tempo para melhorar o visual. A migração completa para Three.js foi oferecida e **não** foi escolhida. O ambiente agora consegue ler repositórios públicos do GitHub, então Three.js pode ser trazido do mesmo jeito se um dia for pedido.
- **GSAP 3.15.1** copiado sem alteração de `github.com/greensock/GSAP` (`dist/`) para `vendor/gsap/gsap.min.js` e `vendor/gsap/ScrollTrigger.min.js` (licença GSAP Standard, gratuita; ver `vendor/gsap/README.md`). As duas páginas do laboratório carregam os arquivos antes de `app.js`.
- **Linha do tempo** (`buildTimeline` em `lab-antigo/app.js`): `gsap.timeline` com `scrollTrigger { start: 0, end: 'max', scrub: 0.9 }` move `scrollState.p` (0..1) e a barra de progresso; a câmera, as letras, as luzes e os mecanismos leem esse valor, nos dois sentidos. Rótulos `parte-1`…`parte-11` marcam o início de cada parte. "Reduzir movimentos" refaz a linha com `scrub: true`; a navegação por partes desliga o ScrollTrigger e anda com `gsap.to`. Sem GSAP (arquivo bloqueado), vale a suavização própria antiga.
- **Texto e câmera sincronizados:** os inícios das partes são recalculados a cada `ScrollTrigger.refresh()` e quando a altura do conteúdo muda (`ResizeObserver` em `#conteudo`: totais, tópicos, fontes, tamanho do texto). Antes, nas partes finais, o cartão de uma parte aparecia com a câmera já na seguinte.
- **Giz** (`lab-antigo/chalk.js` e o padrão 8 de `shaders.js`): traço ~25% mais fino, grão em escalas visíveis (poros de ~1 cm, falhas de giz seco de ~3 cm, pressão de ~9 cm), subidas mais falhadas que descidas, pó que escorre para baixo dos traços, cor branco-acinzentada fosca e o quadro limitado abaixo do limiar do bloom (sem aparência de neon).
- **Letras "DIÁRIO DOS BNs"** (`buildA1` em `scene-a.js`): luz de destaque frontal atrás da câmera e bronze menos espelhado (`metal 0.86`, `rough 0.34`); antes ficavam escuras, em contraluz das janelas.
- **Salas finais** (chaves `KEYS` das partes 6 a 11 em `app.js`): a câmera percorre cada sala e enquadra de perto: vitrines duas a duas; mesa da biblioteca com o livro e a luminária, depois a escada e as estantes; cada redoma (pêndulo, rampa, mola); o céu estrelado da cúpula, o planetário e o buraco negro; o mural com os tópicos reais, o jornal na tribuna e o prelo; a porta de saída.
- **Cache dos módulos:** um `<script type="importmap">` nas duas páginas versiona todos os módulos importados (`lab-antigo/*.js`, `cosmos/engine.js`, `cosmos/shaders.js`, `supabase-config.js`) com `antigo-20261201-2`. Resolve o antigo problema 11 (módulos sem versão).
- **Testes (Chrome com SwiftShader):** 20 de GSAP e sincronia (versão dos 14 módulos, rótulos, as 11 partes com texto e câmera juntos, roda do mouse com scrub, letras indo e voltando, reduzir movimentos, modo por partes), os 24 de interação, os 23 da tela de escolha, sem WebGL e celular 390×844; testes do repositório iguais à linha de base.
- **Publicação:** push na `main` (`08b644c`). Conferido depois no navegador do proprietário (Intel UHD Graphics): versão `antigo-20261201-2` e GSAP 3.15.1 ativos no site publicado.

### Etapa 9 — Revisão de clareza do laboratório antigo (commit `2930749`, pedido do proprietário: "menos decoração, mais clareza")
- **Diagnóstico no computador do proprietário** (navegador do app, GPU Intel UHD, qualidade Leve a 68% da resolução): o vídeo do ao vivo aparecia por cima das letras e do monitor; o monitor do lançamento ocupava ~¼ da tela, verde sobre preto e borrado; cartões largos com rolagem interna e letras pequenas; textos dentro da cena 3D ilegíveis; nomes do trilho por cima dos painéis; vinheta, aberração cromática e granulação fortes.
- **Vídeo do ao vivo** (`positionOverlays` em `lab-antigo/app.js`): só aparece com a câmera dentro do auditório (zona `AU`) e na parte 4 (Ao vivo). Como é HTML por cima da cena, não é escondido por paredes.
- **Lançamento oblíquo** (`LaunchSim` em `lab-antigo/screens.js`): desenho novo em 720×508 com cores por grandeza (trajetória âmbar `#ffb13d`, v `#ff5a3f`, vₓ `#5fc4ff`, vᵧ `#7fe38d`), legenda, valores de vₓ (constante) e vᵧ (mudando), altura máxima junto ao eixo y, alcance com cota, θ no arco; sem vetores depois do pouso. A tela 3D ficou maior (0,98 × 0,69 m), sem tingimento verde e com varredura discreta (`uP.z` no modo 0 do shader `screen`). **Versão nítida:** um `<canvas id="ol-crt-frame">` desenhado na resolução do aparelho é preso à tela 3D por homografia CSS (`positionCrt` → `positionQuad`), aparece só na parte 3 (bancada) perto do monitor e some com a distância; enquanto ele cobre a tela, a textura 3D não é redesenhada (`assets.crtCovered`).
- **Enquadramento** (`measureLayout` e `keyCam`): a câmera usa o espaço livre medido na página (direita do cartão no paisagem; entre o cabeçalho e o cartão no retrato/cartão largo). Na vertical a câmera **inclina** em vez de descer (no celular ela atravessava o chão nas letras). Chaves mais próximas para monitor, Nixie, tela do auditório (com as letras AO VIVO inteiras), painel de escolha, letras (agora ao lado do cartão), cúpula e mesa final.
- **Cartões** (`lab-antigo/lab.css`): 22,5rem de largura, fundo 90% opaco, texto base 1rem, títulos sem itálico decorativo, rótulos em DM Sans; leituras do lançamento em três caixas; na bancada o cartão mostra só o bloco do aparelho em foco (`.ol-block.is-muted`, que continua legível para leitores de tela e reaparece com o foco do teclado); diário com 5 assuntos em uma linha e "Ver todos os assuntos"; frases de apoio (`.ol-hint`) escondidas só no celular; cartão final rola com a página no celular. Sem rolagem interna em 1024×768, 1366×657, 1280×720, 1920×969, 768×1024, 390×844 e 360×740.
- **Textos 3D:** painel de escolha com título grande e uma linha curta; botões em duas linhas; programação do auditório e aviso "sem transmissão" maiores; notas do mural só com área, título grande e total; cartões de papel sem itálico.
- **Menos efeitos e mais nitidez:** vinheta 0,34 (era 0,62), aberração cromática 0, granulação 0,014; nomes do trilho só ao passar o cursor; qualidade Leve começa em 80% e Equilibrada em 90%, e a resolução sobe até 100% quando a placa de vídeo tem folga (`trackFrame`).
- **Testes (Chrome com SwiftShader):** 29 de interação (5 novos: vídeo escondido nas letras e na bancada, monitor nítido grande, troca de bloco no cartão, vídeo de volta no auditório), 20 de GSAP e sincronia, 23 da tela de escolha, cartões sem rolagem interna em 7 tamanhos, sem WebGL; testes do repositório iguais à linha de base.
- **Versão de cache:** `antigo-20261201-3`.
- **Conferido no ar (01/12/2026, navegador do proprietário, Intel UHD, 1024×768):** versão `-3` carregada; parte 2 sem o vídeo por cima das letras; parte 3 com o monitor nítido grande e o cartão só com o lançamento; parte 4 com o vídeo da transmissão ativa encaixado na tela do auditório.

## 3. Arquivos modificados

| Etapa | Arquivos |
|---|---|
| Redesign | `ds.css`, `ds.js`, `DESIGN-SYSTEM.md` (novos); `index.html`, `site.html`, `site/index.html` (home reescrita); as outras 75 páginas `.html` só receberam o bloco `ds:start…ds:end` |
| Fontes | `ds.css` e o bloco `ds:` das 78 páginas `.html` |
| Supabase | `src-supabase.js`, `account-system.js`, `animation-access.js`; importação unificada em `features.js`, `laboratorio-catalogo-ui.js`, `laboratorio-espelhos-publicacao.js`, `live-video.js`, `physics-ai.js`, `public-catalog.js`, `questoes/questoes.js`, `quick-menu.js`, `src-app.js`, `admin/questoes/admin-questoes.js`; 28 `.html` com a nova versão de `animation-access.js` e `account-system.js`; 3 migrações em `supabase/migrations/` |
| Continuidade | `CONTINUIDADE_PROJETO.md` (este arquivo) |
| Experiências e Laboratório Digital | novos: `experiences/registry.js`, `lab3d/*`, `laboratorio-digital/index.html`, `laboratorio-digital.html`; alterados: `cosmos/chooser.js`, `cosmos/chooser.css`, `index.html`, `site.html`, `site/index.html`, `ds.js` |
| Laboratório antigo | novos: `lab-antigo/*` (14 arquivos), `laboratorio-antigo/index.html`, `laboratorio-antigo.html`; alterados: `experiences/registry.js`, `cosmos/chooser.js`, `ds.js`, `lab3d/app.js`, `clean-links.js`, `sitemap.xml`, `llms.txt` e as versões de cache das páginas `.html` |
| Revisão de clareza do laboratório antigo | `lab-antigo/app.js`, `lab-antigo/lab.css`, `lab-antigo/scene-a.js`, `lab-antigo/screens.js`, `lab-antigo/shaders.js`, `lab-antigo/textures.js`, `laboratorio-antigo/index.html`, `laboratorio-antigo.html` |
| GSAP e polimento do laboratório antigo | novos: `vendor/gsap/gsap.min.js`, `vendor/gsap/ScrollTrigger.min.js`, `vendor/gsap/README.md`; alterados: `lab-antigo/app.js`, `lab-antigo/chalk.js`, `lab-antigo/scene-a.js`, `lab-antigo/shaders.js`, `laboratorio-antigo/index.html`, `laboratorio-antigo.html` |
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
9. **Laboratório antigo — desempenho:** medido no site publicado numa **Intel UHD Graphics** integrada (painel de 1024×768, `__ol.bench`): Leve de 7,9 a 8,9 ms por quadro e Equilibrada de 15 a 20 ms (a mais pesada é o auditório). A qualidade automática começa em Leve em celulares e GPUs integradas e reduz a resolução quando passa de ~30 ms por quadro. Falta medir em tela cheia 1920×1080 e num celular real.
10. **Botão "Entrar no ao vivo":** leva a `/#ao-vivo`, a seção da home clássica, que só aparece quando `live_video.enabled` é `true`. Sem transmissão, a pessoa chega ao topo da home.
11. ~~Módulos do laboratório antigo sem versão própria~~ — resolvido na Etapa 8 com o mapa de importação.
12. Mensagem técnica exposta ao usuário: quando o serviço falha, `admin` mostra "Failed to fetch dynamically imported module…". Vem de `src-app.js` e pode ganhar um texto mais amigável.

## 5. Próxima etapa (exatamente)

**Etapa 10 — Ouvir o proprietário sobre a revisão e retomar o Laboratório Digital.**

1. Pedir ao proprietário que abra https://diariodosbns.com.br/laboratorio-antigo/ com **Ctrl+F5** no notebook e no celular e diga se as telas, o lançamento e os textos ficaram claros. Ajustes finos ficam nas chaves `KEYS` (enquadramento), em `LaunchSim` (desenho do lançamento) e em `lab-antigo/lab.css` (cartões).
2. Medir com `__ol.bench()` no console. Com a resolução subindo até 100%, conferir se a placa Intel UHD fica abaixo de ~30 ms por quadro em tela cheia; se não, reduzir o teto em `trackFrame`.
3. Retomar o **Laboratório Digital 3D** (`lab3d/`), que o proprietário pediu para continuar depois. Para oferecê-lo na tela de escolha, basta trocar `chooser: false` por `true` no registro.
4. Pendências antigas: apagar a Edge Function `physics-assistant` no painel do Supabase; validar com login real as telas de conta (Etapa 4); preparar (sem aplicar) a migração de segurança do Supabase.

## 6. Regras para continuar com segurança

- Não apagar dados, tabelas ou usuários do Supabase. Nunca reexecutar migrações antigas.
- Não expor credenciais. `supabase-config.js` contém só a chave publicável.
- No GitHub, apenas commits normais e avanço direto da `main`; nada de push forçado ou reescrita de histórico.
- Ao mudar um `.js` ou `.css`, troque o `?v=` nas páginas que o carregam, por causa do cache do GitHub Pages.
- No Modo Interativo, ao mudar arquivos de `cosmos/`, troque a versão atual (`cosmos-20261130-3`) nas páginas `universo/index.html`, `universo.html` e no bloco `xp:` das três páginas iniciais.
- Para a camada visual, troque a versão `caderno-…` dentro do bloco `ds:start…ds:end` de cada HTML.
- No laboratório antigo, ao mudar arquivos de `lab-antigo/`, troque a versão atual (`antigo-20261201-3`) em **todas** as ocorrências de `laboratorio-antigo/index.html` e `laboratorio-antigo.html` (o `?v=` do `app.js`, do `lab.css` e cada linha do `<script type="importmap">`) e na constante `VERSION` de `lab-antigo/app.js`. Um único "substituir tudo" nesses três arquivos basta. Os destinos dos botões ficam só na constante `LINKS`.
- GSAP: os arquivos ficam em `vendor/gsap/` (versão no `?v=3.15.1` das páginas). A rolagem do laboratório depende da função `buildTimeline`; não crie outro listener de rolagem para a câmera.
- Para incluir ou tirar uma experiência da tela de escolha, mexa apenas em `experiences/registry.js`.
- Laboratório antigo: tudo o que for HTML por cima da cena (vídeo do ao vivo, monitor nítido) precisa de uma condição de visibilidade por parte/zona, porque não é escondido por objetos 3D.
- Antes de publicar, rode os testes e compare as falhas com a lista da seção 4: não pode surgir falha nova.
