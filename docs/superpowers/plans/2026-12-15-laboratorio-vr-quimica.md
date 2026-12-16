# Laboratório de Química VR — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Modalidade VR (VR Box + controle Bluetooth; WebXR quando houver) do laboratório "Construção e análise molecular 3D", sobre a mesma bancada, química e desenho.

**Architecture:** O palco existente passa a montar a cena uma vez e pintar por olho; o controlador expõe uma `api`; um módulo `vr/` (carregado só na escolha VR) cuida de sessão, cabeça, mira, painéis em textura, controle e transporte, chamando só a `api`.

**Tech Stack:** JS puro (módulos ES), WebGL2 com o motor `/cosmos/engine.js`, WebXR Device API, Gamepad API, Generic Sensor API / DeviceOrientation, Canvas 2D para texto; testes `node --test` e Playwright (Chrome sem tela).

**Spec:** `docs/superpowers/specs/2026-12-15-laboratorio-vr-quimica-design.md`

## Global Constraints

- Nenhuma origem externa nova; nada de Three.js/R3F/Drei/Rapier no site.
- Versão `construcao-20261215-1` (Etapa 1; incrementa o sufixo a cada etapa) em todas as importações da pasta, nas duas cópias da página e em `VERSION` de `pagina.test.mjs`. As duas cópias da página continuam idênticas.
- Modo padrão sem mudança de comportamento: `npm run test:*` existentes e os testes do laboratório passam; suíte completa só com as 7 falhas antigas; `npm run seguranca` 14/14.
- Textos para o aluno em português, sem jargão; HTML com dados passa por `esc()`.
- Escolha de modalidade vale para a visita (`sessionStorage`, chave `diario-bns-construcao-modalidade`), nunca `localStorage`.
- Unidades: química em Å; mundo VR em metros; escala padrão 0,07 m/Å; tampo a 0,90 m (em pé) / 0,72 m (sentado); mesa 1,6 × 0,9 m centrada em (0, h, −0,75).
- Commits normais direto na `main`, sem push forçado; registrar cada etapa em `CONTINUIDADE_PROJETO.md`.

## Review Focus

1. Navegador sem WebXR e sem sensores (computador): o VR precisa abrir em estéreo com olhar por arrastar, não travar na preparação. → teste Playwright da Tarefa 4.
2. Celular girado para retrato / bloqueio de orientação recusado: avisar "gire o celular" e continuar desenhando. → teste da Tarefa 4 (viewport retrato).
3. Sair do VR (botão, Esc, fim da sessão WebXR) com átomos na bancada: modo padrão volta com a mesma bancada e o laço do palco religado. → teste da Tarefa 4.
4. Perda do contexto WebGL durante o VR: o palco já se recupera; o VR precisa recriar seus programas. → `CenaVR.recriar()` chamado no `onRestored` (Tarefa 4).
5. `?modalidade=vr` aberto direto num link: a escolha não aparece e a preparação abre. → teste da Tarefa 2.

---

## Estrutura de arquivos

Pasta `laboratorio-quimica-construcao-molecular/`:
- Modificar `render/palco.js` — `preparar`/`pintar`, `escolherRaio`, dono externo do laço, `quadroExterno`, `pintarOlho`.
- Modificar `laboratorio.js` — objeto `api`, ligação com a escolha, `moverArrastePara(q)`.
- Modificar `index.html` e `../laboratorio-quimica-construcao-molecular.html` — botão "Modalidade", `vr/vr.css`, versão.
- Criar `vr/escolha.js` — tela Digital padrão × VR.
- Criar `vr/vr.css` — estilos da escolha, preparação e camada VR.
- Criar `vr/matematica.js` — funções puras (quatérnios, orientação do aparelho, matriz da bancada, raios).
- Criar `vr/cabeca.js` — rastreamento da cabeça sem WebXR.
- Criar `vr/sessao.js` — WebXR ou estéreo próprio; olhos e correção de lente.
- Criar `vr/cena.js` — sala, mesa, mira, vinheta (programas próprios no mesmo `Engine`).
- Criar `vr/vr.js` — entrada `iniciarVR(api)`, preparação, laço, saída.
- Criar `vr/vr.test.mjs` — testes puros; script `test:vr` no `package.json`.
- Etapas 2–4 acrescentam `vr/entrada.js`, `vr/calibracao.js`, `vr/painel.js`, `vr/tabela.js`, `vr/interacao.js`, `vr/menu.js`, `vr/conforto.js`.

---

## Etapa 1 — entrada, sessão VR e cabeça

### Tarefa 1: Palco pronto para estéreo

**Files:** Modify `render/palco.js`; Test: verificação Playwright `ferramentas/vr/verificar-palco.mjs` (fora do site; não publicado na navegação).

**Interfaces — Produces:**
- `palco.preparar(st, dt) → boolean animando` (monta instâncias; usa `this.cam.position`, `this.right/up/fwd`, `this.L1/L2`).
- `palco.pintar() → void` (desenha o que `preparar` montou com `this.r`).
- `palco.escolherRaio(ray, tol = 0.06) → {tipo:'atomo'|'ligacao', id, t} | null`; `escolher(x, y, toque)` usa ele.
- `palco.externo: { kick(): void } | null` — se definido, `kick()` delega e o laço próprio não roda.
- `palco.quadroExterno(st, dt, { pos, fwd, up, larguraLinha }) → boolean` — câmera da cabeça em coordenadas químicas; chama `estado`, `orb.passo` não roda; chama `preparar`.
- `palco.pintarOlho(viewProjChem: Float32Array, camPosChem: number[]) → void` — pinta sem limpar a tela nem desenhar fundo/piso.

- [ ] Gravar referência do modo padrão: Playwright abre a página, insere o exemplo "água" e "benzeno" pela `api` de teste, chama `palco.sonda()` e salva captura do canvas (antes da mudança).
- [ ] Separar `montar` em `preparar` + `pintar` (guardar `this._esf` e `this.r`); `desenhar` chama os dois; `circulo` usa `this.larguraLinha ?? this.orb.dist * 0.00095`.
- [ ] Implementar `escolherRaio`, `externo`, `quadroExterno`, `pintarOlho`.
- [ ] Repetir a verificação: `sonda().claro` igual (diferença < 0,002) e capturas iguais; `node --test laboratorio-quimica-construcao-molecular/*.test.mjs` passa.

### Tarefa 2: API do controlador e escolha de modalidade

**Files:** Modify `laboratorio.js`, as duas páginas; Create `vr/escolha.js`, `vr/vr.css`; Test `vr/vr.test.mjs`, `pagina.test.mjs`.

**Interfaces — Produces:**
- `api` (objeto em `laboratorio.js`, também em `globalThis.diarioConstrucao` para os testes): `{ b, S, palco, cv, labEl, qualidade, analisar, colocarAtomo, posicaoJunto, posicaoLivre, opcoesLigacao: (ia, ib) => opcoesLigacao(b, ia, ib, analisar()), aplicarOpcao, iniciarArraste, moverArrastePara, fimArraste, excluir, desfazer, refazer, limpar, duplicar, separar, inserirExemplo, definirModo, cancelarPegar, toast, raioDe, Y0 }`.
- `moverArrastePara(q: number[3])` — corpo atual de `moverArraste` a partir de `q`; `moverArraste(x, y, dx, dy)` calcula `q` e chama (girar continua por `dx, dy`).
- `vr/escolha.js`: `modalidadePedida(url: URL) → 'padrao'|'vr'|null`; `modalidadeDaVisita() → 'padrao'|'vr'|null`; `lembrar(m)`; `mostrarEscolha() → Promise<'padrao'|'vr'>`; `ligarEscolha(api)` — decide no carregamento, liga o botão `#cm-modalidade` e, para VR, faz `import('./vr.js')` e chama `iniciarVR(api, { aoSair })`.

- [ ] Teste `modalidadePedida`: `?modalidade=vr` → `'vr'`, `?modalidade=padrao` → `'padrao'`, `?modalidade=xyz` → `null`, sem parâmetro → `null`.
- [ ] Implementar; tela de escolha como `role="dialog"` com dois cartões (título, 4 linhas do pedido, botão), foco no primeiro, Tab preso, sem fechar sem escolher; no VR aviso "funciona melhor no Chrome do Android com VR Box e controle Bluetooth".
- [ ] Botão `#cm-modalidade` ("Laboratório VR") criado por `escolha.js` na linha das migalhas (`main .nav2-migalhas`, antes de "Ver tutorial"); teste em `pagina.test.mjs` confere `vr/vr.css` nas duas cópias e o carregamento sob demanda.
- [ ] Trocar versão para `construcao-20261215-1` em tudo; `node --test laboratorio-quimica-construcao-molecular/*.test.mjs` passa.

### Tarefa 3: Matemática do VR

**Files:** Create `vr/matematica.js`; Test `vr/vr.test.mjs`.

**Interfaces — Produces:** `q.mul(a,b)`, `q.deEixo(eixo, ang)`, `q.girar(q, v)`, `q.paraMat4(q, pos)`, `q.yaw(q)`, `q.slerp(a,b,t)`; `orientacaoAparelho(alpha, beta, gamma, anguloTela) → quat` (padrão W3C: Z·X'·Y'' e correção da tela, mundo y para cima); `matrizBancada(escala, centro) → {M, Minv}`; `paraQuimica(Minv, p)`, `raioParaQuimica(Minv, escala, ray)`; `intersecaoPlanoY(ray, y)`; `olhos({ cabecaMat, ipd }) → [{ pos, view }]`.

- [ ] Testes: aparelho deitado de tela para cima (β=0) com tela em paisagem olhando para −z quando de pé (β=90, γ=0, α=0) → frente ≈ [0,0,−1]; yaw de `deEixo([0,1,0], 0.7)` = 0.7; `matrizBancada(0.07,[0,0.9,-0.55])` leva [0,0,0] a [0,0.9,−0.55] e [1,0,0] a [0.07,0.9,−0.55], e `Minv` volta; olhos separados por `ipd` no eixo direito da cabeça.
- [ ] Implementar; `npm run test:vr` passa.

### Tarefa 4: Sessão, cabeça, sala, mesa, mira e saída

**Files:** Create `vr/cabeca.js`, `vr/sessao.js`, `vr/cena.js`, `vr/vr.js`; Modify `vr/vr.css`; Test `ferramentas/vr/verificar-vr.mjs` (Playwright).

**Interfaces — Produces:**
- `Cabeca`: `iniciar() → Promise<'sensor'|'orientacao'|'arrastar'>`, `quat()`, `recentrar()`, `suavizacao` (0–0,9), `parar()`. Ordem: `RelativeOrientationSensor` (60 Hz) → `deviceorientation` (aguarda 1 s por um evento com valores) → arrastar (ponteiro, 0,25°/px).
- `SessaoVR`: `static async suportaWebXR() → boolean`; `iniciar({ preferirWebXR, sentado, ipd, lente:{ligada,k1,k2}, escalaResolucao }) → Promise<'webxr'|'estereo'>`; `onQuadro(cb(quadro))` com `quadro = { t, dt, cabeca:{pos, quat, fwd, up, right}, olhos:[{ viewProj, proj, view, pos, viewport:[x,y,w,h] }], fb }`; `finalizar()`; `aoTerminar(cb)`. Estéreo: metade da tela por olho, FOV vertical 90°, IPD padrão 0,064 m (0,055–0,075), lente por render target + passe de distorção radial (k1 0,22, k2 0,10 padrão) desligada no nível Baixo. WebXR: `immersive-vr`, `local-floor` (cai para `local` + altura dos olhos 1,6 m / 1,2 m sentado), `makeXRCompatible`, `XRWebGLLayer` com `framebufferScaleFactor` 1 / 0,85 / 0,7 por nível; evento `select`/`selectstart`/`selectend` guardados para a Etapa 2.
- `CenaVR(E)`: `desenharOlho(olho, { luz })` — fundo, piso com grade suave, paredes neutras, mesa (tampo, borda, pés) e área de trabalho marcada; `desenharMira(olho, { ponto, normal, estado:'livre'|'alvo'|'segurando' })` — disco branco com contorno escuro de 0,35° (anel 0,9° com alvo), sem teste de profundidade; `recriar()`.
- `iniciarVR(api, { aoSair }) → Promise<void>`: mostra preparação (WebXR? sensores? tela cheia? orientação; botões "Entrar no VR", "Entrar sem óculos (teste)", "Voltar ao laboratório padrão"); ao entrar: classe `cm-vr-ativo` no `<html>`, `palco.externo = { kick }`, tela cheia + `screen.orientation.lock('landscape')` + Wake Lock (falhas silenciosas), laço da sessão: `palco.quadroExterno` com a cabeça em coordenadas químicas e `pintarOlho(P·V·M, M⁻¹·olho)` por olho, mira com `escolherRaio` (destaca o átomo com o `S.hover` existente) e com a mesa; Esc/botão "Sair" (canto, só fora do WebXR) → `finalizar`, tira a classe, `palco.externo = null`, `palco.ajustar(); palco.kick()`, `aoSair()`.

- [ ] Script Playwright (Chrome sem tela, 915×412 paisagem, toque): abre `?modalidade=vr` com o exemplo água na bancada, entra sem WebXR, injeta `deviceorientation` (α=0, β=90, γ=0) → captura com duas metades e mira branca no centro; gira (α=20) → a imagem muda; mira apontada para o O da água → `S.hover.id` é o O; recentrar → yaw volta a 0; retrato → aviso visível; sair → `cm-vr-ativo` some, bancada com 3 átomos, palco desenha de novo (`sonda().claro > 0`).
- [ ] Implementar os 4 módulos e o CSS; rodar o script até 0 falhas e nenhum erro no console.

### Tarefa 5: Publicação da Etapa 1

- [ ] `npm run test:vr`, testes do laboratório, suíte completa (comparar com as 7 falhas antigas), `npm run seguranca`.
- [ ] Atualizar `CONTINUIDADE_PROJETO.md` (entrada da etapa + regra de versão do VR) e o documento do projeto `claude/LABORATORIO_VR_PLANO.md`.
- [ ] Commit por caminho e `push` na `main`.

---

## Etapa 2 — BNS VR Controller e deslocamento

### Tarefa 6: `vr/entrada.js`
**Interfaces — Produces:**
- Entradas físicas como texto: `gp:b<i>` (botão), `gp:e<i>+`/`gp:e<i>-` (eixo além de 0,5 ao registrar; zona morta 0,25 no uso), `tk:<KeyboardEvent.code>`, `toque` (tela, só quando a cabeça não é pelo arrastar), `xr:select`, `xr:squeeze`.
- `ACOES = ['A','B','C','D','L1','R1','@']`, `DIRECOES = ['frente','tras','esquerda','direita']`.
- `MAPA_PADRAO`: A `gp:b0 tk:Enter tk:Space toque xr:select`; B `gp:b1 tk:Backspace tk:KeyB xr:squeeze`; C `gp:b2 tk:KeyC tk:KeyT`; D `gp:b3 tk:KeyM`; L1 `gp:b4 tk:KeyQ`; R1 `gp:b5 tk:KeyE`; @ `gp:b8 tk:KeyN`; frente `gp:e1- gp:e3- gp:b12 tk:ArrowUp tk:KeyW`; trás `gp:e1+ gp:e3+ gp:b13 tk:ArrowDown tk:KeyS`; esquerda `gp:e0- gp:e2- gp:b14 tk:ArrowLeft tk:KeyA`; direita `gp:e0+ gp:e2+ gp:b15 tk:ArrowRight tk:KeyD`.
- `lerFisico(gamepads, teclas:Set, extras:Set, zona=0.25) → Map<id, valor 0..1>`; `class Mapeador { constructor(mapa); valor(acao, fisico) ; aplicar(acao, ids) }`; `class Entrada { ligar(alvoToque); atualizar(gamepadsExtras) → { desceu:Set, subiu:Set, segurando:Set, mover:[x,y] } ; capturar() → Promise<id> ; mapa ; salvar() ; restaurar() }`. Remapeamento em `localStorage` `diario-bns-vr-controle` por `gamepad.id` (`'*'` para teclado/sem controle). Power nunca é registrado (não chega ao navegador).
- Teste: botão 0 vira A; eixo 1 em −0,8 vira frente 0,8 e em −0,1 não move; borda (desceu/subiu) uma vez só; remapear A para `gp:b7` e recarregar o mapa salvo; `capturar` ignora o que já estava pressionado.

### Tarefa 7: `vr/calibracao.js`
- `calibrar(entrada) → Promise<boolean>` — diálogo HTML aberto pela preparação: passos A, B, C, D, L1, R1, @ e joystick (frente, trás, esquerda, direita); cada passo mostra "Reconhecido: …", com Pular, Refazer, Voltar; ao fim, resumo e Salvar / Restaurar padrão. Sem C/D/joystick o resumo diz qual alternativa vale (botões de olhar e teleporte).
- Teste Playwright: controle simulado, botão 7 para A → `entrada.mapa.A` inclui `gp:b7` e persiste.

### Tarefa 8: `vr/locomocao.js`, `vr/painel.js`, vinheta
- `Locomocao`: modos `continuo | teleporte | parado` (@ alterna); velocidade 0,5–2 m/s (padrão 1,0), aceleração suavizada (τ 0,25 s); direção do olhar no plano; limites da sala (±2,9 m em x, −3,1 a 2,1 m em z); a mesa empurra para fora com folga de 0,25 m; `teleportar(p)` com escurecimento de 0,25 s; pontos fixos (frente, lados da mesa) virando o corpo para a mesa; olhar para o piso + A teleporta (em qualquer modo; A sobre átomo continua reservado à Etapa 3).
- `PainelTexto`: Canvas 2D → textura num quadrilátero; aviso que segue a cabeça com atraso (avisos de @, teleporte, calibração).
- Vinheta: escurece as bordas durante o deslocamento (desligável).
- Teste Playwright: joystick para frente aproxima da mesa e para no limite dela; @ troca o modo e mostra o aviso; olhar para um ponto fixo + A teleporta.

## Etapa 3 — tabela na mesa, transporte e ligação

- Tarefa 9: `vr/painel.js` — painel com Canvas 2D → textura, quadrilátero no mundo, `acertar(rayMundo) → {regiao, uv}`.
- Tarefa 10: `vr/tabela.js` — 118 casas (posições da tabela tradicional, lantanídeos e actinídeos em linhas separadas), cores por categoria, símbolo e número; área de acerto ampliada 25%; cartão do elemento; C abre/fecha.
- Tarefa 11: `vr/interacao.js` — estados disponível/transporte/na bancada/em molécula; A segurado na casa → transporte amortecido com fantasma existente; soltar → `colocarAtomo`; sobre átomo → painel de ligação (opções de `api.opcoesLigacao`, R1 = recomendada); A segurado em átomo → `iniciarArraste`/`moverArrastePara`/`fimArraste`; L1 ferramentas; rótulos de símbolo nos átomos por atlas. Teste Playwright do caso da água (O, H, H → "água", ângulo ≈ 104,5°).

## Etapa 4 — menu, ferramentas e conforto

- Tarefa 12: `vr/menu.js` — D abre as 9 opções; Ferramentas químicas (modos, desfazer, refazer, excluir, duplicar, separar, limpar, exemplos); Moléculas construídas (análise existente); Propriedades; Tutorial (passos guiados); Sair.
- Tarefa 13: `vr/conforto.js` — configurações persistidas: velocidade, suavização, IPD, lente, escala, luz, reduzir estímulos, sentado; qualidade adaptativa no laço VR.

## Etapa 5 — verificação e relatório

- Tarefa 14: roteiro Playwright completo (os 15 itens do pedido), WebXR com sessão simulada, medição de quadros por segundo, auditoria; relatório técnico (arquivos, arquitetura, aparelhos testados, limites, pendências).

## Correção de arquitetura (15/12/2026, versão `construcao-20261215-4`)

Feita após a Etapa 3, a pedido do proprietário (ver a revisão no fim do design). Tarefas executadas:

- [x] `vr/cena.js`: remover sala, mesa, área e pontos fixos; manter céu, anel, véu e mira.
- [x] `render/palco.js`: `pintarPiso` (a grade do palco no VR).
- [x] `vr/espelho.js`: renderizador do DOM em Canvas 2D com regiões clicáveis.
- [x] `vr/plataforma.js`: barra, doca, painel da categoria, ferramentas, menus, `#cm-pop`, aviso de geometria, vista 2D, resultado.
- [x] `vr/tabela.js`, `vr/interacao.js`, `vr/rotulos.js`, `vr/locomocao.js` reescritos sobre a `api` do laboratório (`clicar`, `popover`).
- [x] Verificação no navegador (50/50), comparação visual computador × VR, suíte e segurança.

As Etapas 4 e 5 seguem sobre esta base (não sobre a mesa).

## Etapa 4 executada (15/12/2026, versão `construcao-20261215-5`)

Sobre a base da correção de arquitetura (sem mesa):

- [x] `vr/menu.js`: menu D com as 9 opções; subpainéis Elementos disponíveis, Ferramentas químicas (botões originais), Propriedades, Configurações, Calibração; botão Menu na barra.
- [x] `vr/conforto.js`: `QualidadeVR` (mesma escolha do laboratório, metas de VR) e configurações no óculos (inclui reduzir estímulos e brilho do fundo). O "suavização" do plano ficou de fora: a cabeça já é filtrada pelo sensor e o transporte já é suavizado.
- [x] `CalibracaoVR` em `vr/calibracao.js`; `vr/tutorial.js` com 9 passos que avançam por ação.
- [x] Testes unitários (45/45 com o laboratório) e Playwright 76/76; etapas anteriores sem regressão.

## Etapa 5 executada (15/12/2026, versão `construcao-20261215-6`)

- [x] Bateria de navegador no repositório (`vr/navegador/`, `npm run test:vr-navegador`): 228/228.
- [x] Celular simulado, só teclado, entrar/sair repetido, memória, WebXR com troca de resolução, acessibilidade.
- [x] Correções: liberação dos recursos de GPU do VR, programas compartilhados, foco preso na preparação.
- [x] Modo padrão comparado com o site anterior ao VR.
- [x] Relatório final: `docs/laboratorio-vr-quimica-relatorio.md`.
