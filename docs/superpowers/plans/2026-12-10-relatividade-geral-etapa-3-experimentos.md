# Relatividade Geral — Etapa 3: experimentos, aprendizagem, integração e auditoria

> Execução nativa (o proprietário pediu "continue a etapa 3 completa"). Passos com caixas de seleção.

**Objetivo:** transformar o laboratório da Etapa 2 num laboratório que ensina: 15 experimentos prontos com o modo Aprenda Investigando, instrumentos (gráficos com CSV, relógios, lente, binárias, precessão, desvio da luz, Newton × Einstein), acessibilidade, entrada no catálogo/menu/tópicos e auditoria científica.

**Arquitetura:** física nova só em `fisica/` (pura, com testes); estados e roteiros de experimento em `experimentos/` (sem DOM, testáveis no Node); desenho de gráficos e painéis em `ui/`; `app.js` só liga as peças. A cena 3D continua só lendo o estado.

**Tecnologia:** módulos ES sem build, motor WebGL2 do site, `<canvas>` 2D próprio para gráficos e para a bancada de lentes, `node:test`, Playwright com o Chrome do sistema.

**Desenho:** `docs/superpowers/specs/2026-12-10-laboratorio-relatividade-geral-design.md` (§7, etapa 3) e o pedido "Missão" (§6.3, 7–14, 17, 19, 20).

## Regras globais
- Nada de número inventado: todo resultado sai de uma função de `fisica/` ou da simulação; cada resultado leva o selo do modelo (exata, aproximação, analogia, ilustração).
- A fusão de binárias não é simulada: o modelo de Peters–Mathews para em max(6GM/c², R₁ + R₂) com aviso.
- Malha com vários corpos continua "analogia visual".
- CSV com `;` e vírgula decimal; gráficos com grandeza em itálico e unidade; tabela equivalente e resumo textual.
- HTML montado com dados passa por `esc()`; a contagem de interpolações sem escape não pode subir (o teste de segurança já falhava desde a Etapa 2 e precisa voltar a passar).
- Versão nova `rg-20261210-3` em todas as referências (`?v=`) do laboratório; páginas da raiz e da pasta idênticas.
- Migração do banco: só o arquivo; aplicar depende da aprovação do proprietário.

## Foco de revisão (entradas que nenhum teste "feliz" cobre)
1. Abrir um experimento com a simulação rodando, com um corpo sendo arrastado ou com o Centro de Controle aberto: tudo precisa ser cancelado/limpo sem deixar fantasma nem rastros antigos.
2. Parâmetros nos extremos dos controles (spin 0,998, periastro perto de 6M, massa da anã branca perto de Chandrasekhar, fonte exatamente atrás da lente): mensagem clara, nunca NaN.
3. Celular 390 px: painel de experimento, dock de instrumentos e diálogo da biblioteca sem rolagem horizontal; tudo operável por teclado.
4. Movimento reduzido / baixo estímulo: nada de animação automática; a binária e os relógios avançam só com ▶.
5. Trocar de experimento várias vezes: sem acumular ouvintes, quadros ou memória (dock e gráficos destruídos ao sair).

## Tarefas

### 1. Física nova (fisica/) + testes
- [ ] `orbitas.js`: `velocidadeLocalPeriastro(rp, ra)` (v/c medida por observador estático), `conicaNewtoniana(rp, ra, n)`, `azimuteAcumulado(pontos)`, `precessaoPorVolta(angulosPeriastro)`, `desvioAcumulado(pontos)`.
- [ ] `newton.js` (novo): `trajetoriaNewtoniana({ x0, v0, tMax, rMin, rMax, tol })` (G = M = c = 1, DP5), `tempoQuedaNewton(r0, r)`.
- [ ] `schwarzschild.js`: `tempoProprioQuedaRadial(r0, r)` (cicloide) e `tempoCoordenadoQuedaRadial(r0, r)` (diverge no horizonte).
- [ ] `relogios.js`: `taxaRelogioSituacao({ tipo, M, r })`, `atrasoPorDia(taxa)`.
- [ ] `ondas.js`: `estadoInspiral(m1, m2, a0, t, { D, iota })`, `tempoAteSeparacao`, `separacaoFinalModelo(m1, m2, R1, R2)`, `ciclosOnda`.
- [ ] `campo.js`: `limiteRoche(primario, satelite, tipo)`.
- [ ] `lente.js`: `geometriaLente({ M, DL, DS, beta })` (θ_E, imagens, ampliações, R_E), `raioFocalMinimo(M, R)`.
- Testes: precessão medida no integrador = integral elíptica (1e-6); desvio medido = quadratura (1e-8); queda radial: τ numérico = cicloide e τ de Newton = mesma fórmula; Kepler fechado sem precessão; identidade f(a) = f(τ) e dΦ/dt = 2πf; Roche Terra–Lua; Sirius B (desvio gravitacional para o vermelho); θ_E de microlente e da lente solar (≈ 547 UA).

### 2. Núcleo: dinâmica externa, registro e sondas com eventos
- [ ] `MundoFisico.definirEstado(id, { x, v })` (modelo analítico externo; não muda `versao`).
- [ ] `Simulacao`: `limpar()`, `definirDinamica(d)` (o roteiro avança o mundo e pode fixar a escala de tempo), `lancar(..., { voltas, eventos })` guardando `eventos` e pontos em M.
- [ ] `nucleo/registro.js`: `Registrador` com buffers circulares por corpo, séries derivadas (posição, velocidade, energia, distância radial, trajetória, ângulo do periastro, atraso de relógio de campo fraco) e CSV.
- Testes: inspiral move os corpos pela fórmula fechada e para no fim do modelo; registrador mede o período da Terra (Kepler, 1e-4).

### 3. Gráficos (ui/grafico.js) — padrão de `experimentos-atomicos/grafico.js` estendido
- [ ] Eixos lineares/log, notação científica pt-BR, zoom (roda, pinça, botões, teclado), deslocar, ver tudo, leitura do ponto mais próximo com `aria-live`, faixa automática com histerese.
- [ ] `ui/dados.js`: CSV (`;`, vírgula decimal, unidade no cabeçalho), baixar por Blob, tabela HTML equivalente.

### 4. Experimentos (experimentos/)
- [ ] `catalogo.js`: 15 experimentos com objetivo, fundamentação (3 níveis), parâmetros iniciais, montagem declarativa, controles, previsão (POE), tarefas por nível, resultados vivos com selo, perguntas com pista e explicação (3 níveis), desafio com meta e conferência, notas ao professor.
- [ ] `montagem.js`: monta a cena a partir da descrição (região, modelo, malha, corpos, velocidades, vista).
- [ ] Instrumentos: `relogios.js`, `lente.js` (bancada 2D: raios + céu por traçado inverso), `inspiral.js` (roteiro de Peters–Mathews com câmera lenta adaptativa), `precessao.js`, `desvio.js`, `comparacao.js`.
- Testes: os 15 montam sem erro e cada resultado bate com a função de referência; textos sem campos vazios.

### 5. Interface
- [ ] Topo: "Experimentos" (diálogo da biblioteca) e "Aprenda investigando" (aba no painel esquerdo).
- [ ] Painel esquerdo com abas Experimento | Construtor; Aprenda Investigando com etapas A/B/C e níveis.
- [ ] Dock inferior de instrumentos (exclusivo com o Centro de Controle): Gráficos + instrumento do experimento.
- [ ] Centro de Controle: componentes do tensor de Riemann; equação de campo explicada.
- [ ] Acessibilidade: reduzir movimentos, brilho dos corpos, baixo estímulo ampliado, descrição textual dos gráficos e da lente, `?experimento=` e `?nivel=`.

### 6. Integração ao site
- [ ] `mapa-do-site.js` (`labFisica`), `laboratorio-catalogo.js`, `laboratorio-publicacao.js`, `laboratorio-lista.js` (endereço e ícone), `navegacao.js` (registro de uso, ícone, nome curto), `admin/painel/turmas.js`, `sitemap.xml`, `physics-topics.json` (FIS-364, 366–377, 429) + `physics-topic-catalog.js`, testes de catálogo/painel/páginas, versões `?v=`, `node ferramentas/navegacao.mjs`.
- [ ] `supabase/migrations/20261210200000_relatividade_geral_uso.sql` + bloco em `seguranca/testes-banco.sql` (não aplicar sem aprovação).

### 7. Verificação e auditoria
- [ ] Navegador: 15 experimentos abrem por clique e por endereço, sem erro de console; gráficos, CSV, relógios, lente, binária até o fim do modelo, precessão medida, Newton × Einstein; teclado; 390 px; desempenho.
- [ ] Auditoria (Skill `scientific-validator`) com fatos conferidos em fontes; relatório `docs/relatividade-geral-auditoria.md`; relatório de validação regenerado.
- [ ] Suíte completa: só as falhas antigas; `npm run seguranca` passando; commit "Relatividade geral — etapa 3: …" e push na `main`; CONTINUIDADE e documento do projeto.
