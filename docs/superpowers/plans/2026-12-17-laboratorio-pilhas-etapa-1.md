# Laboratório de Pilhas — Etapa 1 (bancada e Daniell) — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** página `/laboratorio-quimica-pilhas/` com a pilha de Daniell em 3D sobre uma mesa, peças clicáveis, troca de eletrodos, soluções, concentrações, ponte salina e temperatura, e voltímetro calculado por Nernst.

**Architecture:** química pura em `laboratorio-quimica-pilhas/quimica/*.js` (testada no Node); cena em `render/` (subclasse da `Cena` dos Modelos atômicos + `Malha`/`Peca`/`MAT` dos Experimentos atômicos, importados); interface em `laboratorio.js` (3 regiões recolhíveis).

**Tech Stack:** ES modules sem build, WebGL2 do site, `node --test`, Playwright só no ambiente de testes.

**Spec:** `docs/superpowers/specs/2026-12-17-laboratorio-pilhas-design.md`

## Global Constraints
- Versão `pilhas-20261217-1` em todo `?v=` interno, nas duas cópias da página, na constante `VERSAO` de `laboratorio.js` e em `pagina.test.mjs`.
- Importações externas com as versões atuais: `cena.js`/`gl.js` `?v=modelos-20261203-1`; `malha.js` `?v=atomicos-20261203-1`; `elementos.js` `?v=tabela-20261211-1`; `cosmos/engine.js` sem `?v`. Nenhum arquivo desses laboratórios muda.
- E° (V, 25 °C): Mg −2.372, Al −1.662, Zn −0.7618, Fe −0.447, Ni −0.257, Pb −0.1262, Cu +0.3419, Ag +0.7996. R = 8.314462618, F = 96485.33212.
- Ksp: AgCl 1.8e-10, PbCl₂ 1.7e-5, PbSO₄ 2.5e-8, Ag₂SO₄ 1.2e-5; ponte a 1,0 mol/L.
- Concentração 0,001–1,0 mol/L; temperatura 0–80 °C.
- Texto da interface: "valor calculado pelo modelo ideal" em toda leitura do voltímetro.
- HTML com dados só por `textContent`/`esc()`; sem `on…=`; navegação e CSP pelo gerador (`node ferramentas/navegacao.mjs`).

## Review Focus
1. Concentrações extremas que invertem a ordem de E (Pb 0,001 / Ni 1,0) → cátodo pelo E de Nernst, aviso de inversão. (Task 1)
2. Mesmos metais com concentrações iguais → E = 0, "sem diferença de potencial", sem ânodo/cátodo e sem fluxo; diferentes → pilha de concentração. (Task 1)
3. Troca de metal para Ag ou Pb com ânion sulfato/cloreto selecionado → ânion volta a nitrato com aviso, nunca solução impossível. (Task 1/4)
4. Ponte KCl com Ag⁺ ou Na₂SO₄ com Pb²⁺ → incompatível com a equação do precipitado; a leitura continua, marcada como não confiável. (Task 1/4)
5. Celular 390 px: sem rolagem lateral, painéis recolhíveis, palco visível. (Task 5)

---

### Task 1: Modelo eletroquímico
**Files:** Create `laboratorio-quimica-pilhas/quimica/dados.js`, `quimica/pilha.js`, `quimica/quimica.test.mjs`; Modify `package.json` (`test:pilhas`).
**Produces:**
- `METAIS[sim] → { sim, nome, z, massa, carga, E0, cor3d:[r,g,b], brilho, solucao:{ anions:['sulfato'|'nitrato'|'cloreto'], padrao }, cor:{ cation:[r,g,b], intensidade } , propriedades:[texto], observacao? }` (ordem `ORDEM_METAIS`).
- `ANIONS[id] → { id, formula, nome, carga }`; `PONTES[id] → { id, formula, nome, ions:[{formula, carga, n}] }`.
- `sal(metal, anion) → { formula, formulaUnicode, nome, ions:[{formula,carga,coef}] }`.
- `potencialMeia(sim, c, T) → number`; `analisarPilha({ e1:{metal,anion,c}, e2:{…}, ponte, T }) → { E0, E, n, anodo:1|2|null, catodo, polos, semi:{oxidacao, reducao}, global, Q, dG, dG0, K, espontanea, concentracao:boolean, invertida:boolean, leituraV, avisos:[{nivel,titulo,texto,equacao?}] }`.
- `compatibilidade(ponte, e) → { ok, problemas:[{precipitado, equacao, Q, Ksp, texto}] }`.
- [ ] Testes: Zn/Cu 1 mol/L 25 °C → E0 1.1037±1e-4, ânodo 1 (Zn), n 2, leituraV +1.1037; Ag(1)/Cu(2) → leituraV ≈ −0.4577; Mg/Ag n=2 e global "Mg + 2 Ag⁺ → Mg²⁺ + 2 Ag"; Al/Cu n=6 global "2 Al + 3 Cu²⁺ → 2 Al³⁺ + 3 Cu"; todos os 64 pares com massa e carga conservadas (contagem por código); Nernst duas formas iguais (1e-9) com c 0,01/0,5 e T 50 °C; Zn/Zn 0,01 e 1 → concentração true, E ≈ 0.0592 (25 °C), ânodo = lado diluído; Zn/Zn iguais → E 0, anodo null; Pb 0,001/Ni 1,0 → invertida true; KCl + Ag⁺ incompatível (AgCl); Na₂SO₄ + Pb²⁺ incompatível; KNO₃ com tudo ok; sal('Ag','sulfato') lança erro.
- [ ] Rodar falhando, implementar, rodar passando, commit.

### Task 2: Cena 3D da bancada
**Files:** Create `render/bancada.js` (subclasse `Cena`: sem autorrotação, alvo, limites, vistas), `render/pilha3d.js` (`create(cena, estado)` no contrato da `Cena`: `radius, alvo, view, limites, minDist, update, draw, labels, pick, atualizar(estado), stats, dispose`), `render/liquido.js` (programa do líquido translúcido).
**Consumes:** `analisarPilha`, `METAIS`.
**Produces:** `pick → { parte: 'eletrodo1'|'eletrodo2'|'solucao1'|'solucao2'|'ponte'|'fio1'|'fio2'|'voltimetro'|'mesa' }`; `labels` com ids `metal1, metal2, sol1, sol2, ponte, volt, polo1, polo2`; `atualizar(estado)` reconstrói só as malhas que mudaram; `fluxo` (bool) anima elétrons no fio (ânodo → voltímetro → cátodo) e íons na ponte (cátions → cátodo, ânions → ânodo) só quando E ≠ 0.
- [ ] Escala 1 un = 1 cm; mesa (sem sala) com tampo escuro; béquer 600 mL (r 4,3; h 12) com graduação, bico; líquido até 8,5; chapas 3 × 13 × 0,2; ponte em U (tubo r 0,55, pernas 6 cm dentro do líquido, tampões); garras jacaré; fios da garra ao multímetro no centro da frente; visor do multímetro como rótulo HTML.
- [ ] Verificar no navegador (captura): Daniell visível, ocupa a maior parte do palco; clicar em cada peça devolve a parte certa.
- [ ] Commit.

### Task 3: Página, interface e informações
**Files:** Create `laboratorio-quimica-pilhas/index.html`, `laboratorio-quimica-pilhas.html` (cópia), `pilhas.css`, `laboratorio.js`, `quimica/textos.js` (textos de cada peça a partir dos dados), `render/graficos.js` (canvas 2D: E × log c e E × T, curvas calculadas, ponto atual).
- [ ] Esquerda (Componentes, recolhível): Eletrodo 1/2 (8 botões cada, com cor do metal), Solução 1/2 (ânion + concentração log), Ponte (5), Temperatura, Inverter cabos, Mostrar sentido do fluxo, Legendas. Direita (Informações, recolhível): resumo da pilha; ficha da peça clicada; voltímetro com o cálculo passo a passo; Nernst com os dois gráficos; avisos. Barra: frente, topo, perspectiva, −, +, recentrar, tela cheia. `?e1=Zn&e2=Cu&c1=1&c2=1&ponte=KNO3&T=25`.
- [ ] Commit.

### Task 4: Integração no site
**Files:** Modify `laboratorio-quimica-lista.js` (área `ele` "Eletroquímica", cartão `pilhas` disponível, ART), `laboratorio-quimica.html` + cópia (`quimica-…`), `navegacao/mapa-do-site.js` (página `pilhas`, grupo Química, mapa, novidade 2026-12-17), `sitemap.xml`, `llms.txt`, `tutoriais/labs/pilhas.js` + `tutoriais/tutoriais.test.mjs`; Create `laboratorio-quimica-pilhas/pagina.test.mjs`.
- [ ] Rodar `node ferramentas/navegacao.mjs`; `--verificar` sem desatualizados.
- [ ] Commit.

### Task 5: Verificação e publicação
- [ ] `npm run test:pilhas`; suíte completa (sem falha nova); `npm run seguranca`.
- [ ] Navegador (Playwright, `laboratorio-quimica-pilhas/navegador.mjs`): carrega sem erro; Zn/Cu mostra +1,10 V; trocar para Mg/Ag atualiza leitura, polos e semirreações; Ag + KCl mostra aviso; clique em cada peça abre a ficha; 1440 e 390 px sem rolagem lateral; capturas olhadas.
- [ ] Atualizar `CONTINUIDADE_PROJETO.md` (repo) e o resumo no projeto; commit e push na `main`.
