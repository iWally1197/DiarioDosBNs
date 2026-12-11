# Relatividade geral — Etapa 1 (física validada) — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Módulos de física puros e testados para o Laboratório de Relatividade Geral, sem nenhuma tela.

**Architecture:** Funções puras em `laboratorio-relatividade-geral/fisica/`, SI na borda e unidades geométricas (G = c = 1) dentro das geodésicas. Métrica → Christoffel por diferenciação automática → equação geodésica integrada por Dormand–Prince 5(4). Construtor com Newton (Verlet) ou 1PN (Einstein–Infeld–Hoffmann, DP5). Mundo físico com contrato "posicionar não é inserir".

**Tech Stack:** JavaScript ES modules, `node:test`, `node:assert/strict`. Sem dependências.

**Spec:** `docs/superpowers/specs/2026-12-10-laboratorio-relatividade-geral-design.md`

## Global Constraints
- Nenhum DOM, canvas ou WebGL em `fisica/`; tudo roda com `node --test`.
- Constantes com nome e unidade em `constantes.js` (CODATA 2018, IAU 2015); nenhuma constante mágica.
- Nenhum `NaN`/`Infinity` alcançável por entrada válida; entradas fora da faixa lançam `RangeError` com mensagem em português.
- Testes de validação comparam com valores de referência citados no próprio teste (fonte + valor).
- Script: `npm run test:relatividade` roda todos os `fisica/*.test.mjs`.
- Commit: "Relatividade geral — etapa 1: física validada" (+ linhas de atribuição).

## Review Focus
1. Partícula lançada dentro do horizonte ou da ergosfera com "observador estático" → erro claro, não NaN.
2. Corpos coincidentes no construtor (r = 0) → contato/fusão, nunca divisão por zero.
3. Spin |χ| ≥ 1 ou massa ≤ 0 → `RangeError`.
4. Fóton com parâmetro de impacto abaixo do crítico → "capturado", não laço infinito (limite de passos).
5. Edição cancelada ou concluída duas vezes → no máximo uma inserção; nenhum corpo duplicado.

---

### Task 1: Constantes, vetores e diferenciação automática
**Files:** Create `fisica/constantes.js`, `fisica/dual.js`, `fisica/integradores.js`, testes `constantes.test.mjs`, `dual.test.mjs`, `integradores.test.mjs`; Modify `package.json` (script `test:relatividade`).
**Produces:** `K` (G, c, GM_sol, M_sol, R_sol, L_sol, T_sol, GM_terra, M_terra, R_terra, UA, ano, dia, sigma); `comprimentoGeometrico(M)`, `tempoGeometrico(M)`, `radParaArcsec(x)`; duais `[v, d1..dn]` com `D.var/const/add/sub/mul/div/sqrt/sin/cos/neg/scale`; `passoDP5(f, y, h)` → `{y, erro}`; `integrarAdaptativo(f, y0, {h0, tol, parar, maxPassos})`.
- [ ] Testes: r_s(Sol) = 2953,25 m ± 0,01; derivadas duais = diferenças finitas (1e-7); DP5 em oscilador harmônico com erro < 1e-9 em 10 períodos e ordem de convergência ≈ 5.
- [ ] Implementar, rodar, ver passar.

### Task 2: Métricas, Christoffel e curvatura
**Files:** `fisica/metricas.js` + `metricas.test.mjs`.
**Produces:** `schwarzschildEsferica(M=1)`, `kerrBL(a)`, `kerrSchild(a)` (objetos `{nome, componentes(xDual)}`); `metricaEDerivadas(m, x)`, `inversa4(g)`, `christoffel(m, x)`, `riemann(m, x)`, `ricci(m, x)`, `escalarRicci(m, x)`, `kretschmann(m, x)`; `raioKS(a, x, y, z)`, `gradRaioKS`.
- [ ] Testes: Γ de Schwarzschild = Γ do livro (Γ^r_tt = M(r−2M)/r³ etc.); Ricci ≈ 0 e Kretschmann = 48M²/r⁶ (Schwarzschild) e forma fechada de Kerr, em BL e em Kerr–Schild; métrica KS com a = 0 = Eddington–Finkelstein.

### Task 3: Quantidades exatas de Schwarzschild e Kerr
**Files:** `fisica/schwarzschild.js`, `fisica/kerr.js` + testes.
**Produces:** SI: `raioSchwarzschild`, `raioEsferaFotons`, `raioISCO`, `parametroImpactoCritico`, `taxaRelogioEstatico`, `taxaRelogioCircular`, `desvioVermelho`, `kretschmannSchwarzschild`, `mareRadial/mareTransversal`, `raioAngularSombra(M, rObs)`, `profundidadeFlamm(M, R, r)`. Geométricas (M = 1): `horizontes(chi)`, `raioErgosfera(chi, theta)`, `raioFotonEquatorial(chi, sentido)`, `raioISCOKerr(chi, sentido)`, `omegaArrasto(chi, r, theta)`, `kretschmannKerr(chi, r, theta)`, `silhuetaSombra(chi, incl, n)`.
- [ ] Testes: valores de referência (ISCO 6M; Kerr χ→1: ISCO 1M/9M, fótons 1M/4M; ergosfera nos polos = horizonte; Bardeen: χ = 1, i = 90° → borda em α = 7M; χ → 0 → círculo 3√3 M); continuidade de Flamm em r = R.

### Task 4: Geodésicas
**Files:** `fisica/geodesicas.js`, `fisica/orbitas.js` + testes.
**Produces:** `estadoInicialEstatico(metrica, x, vLocal, tipo)`, `integrarGeodesica(metrica, estado, opcoes)` → `{pontos, fim, eventos}`, `constantesKerr(a, x, u)` → `{E, Lz, Q, N}`, `tempoBL(a, tKS, r)`; `precessaoCampoFraco(M, a, e)`, `precessaoExata(M, rp, ra)`, `orbitaLigada(rp, ra)` → `{E, L}`, `desvioLuzCampoFraco(M, b)`, `desvioLuzExato(M, b)`, `elipticaK(k)`.
- [ ] Testes: órbita circular em r = 8M fica circular; precessão numérica = exata (1e-6) e → 6πM/p; desvio numérico = quadratura (1e-6) e → 4M/b; captura para b < 3√3 M e escape acima; queda radial: tempo próprio = cicloide; Kerr: órbitas circulares prógradas/retrógradas e conservação de E, Lz, Q, N (1e-8); partícula de L = 0 gira com ω do arrasto; Mercúrio 42,98″/século.

### Task 5: Relógios, lentes e ondas
**Files:** `fisica/relogios.js`, `fisica/lente.js`, `fisica/ondas.js` + testes.
- [ ] Testes: GPS (Ashby 2003) 4,4647·10⁻¹⁰; raio de Einstein = 0,902 mas·√(M/M☉)·√(10 kpc/D_L)·√(1−D_L/D_S); imagens satisfazem a equação da lente; ampliação = 1/|det J|; Hulse–Taylor Ṗ = −2,4026·10⁻¹² (±0,2 %); a(t) integrado numericamente = fórmula fechada; f(τ) e fase coerentes.

### Task 6: Gravitação de vários corpos (Newton e 1PN), campo e luz em campo fraco
**Files:** `fisica/gravitacao.js`, `fisica/campo.js` + testes.
- [ ] Testes: 3ª lei de Kepler; Verlet com deriva de energia < 0,1 % em 10⁴ passos; EIH de 2 corpos = Blanchet (2014, eq. 203 a 1PN) (1e-12 relativo); precessão 1PN = 6πGM/(c²a(1−e²)) para razões de massa 1, 0,1 e 10⁻³ (2 %); energia e momento de 1PN com erro ∝ c⁻⁴; c → ∞ dá Newton; potencial de esfera uniforme contínuo em R; fóton em campo fraco desvia 4GM/(c²b).

### Task 7: Corpos do catálogo, cor e mundo físico
**Files:** `fisica/corpos.js`, `fisica/cor.js`, `fisica/mundo.js` + testes.
- [ ] Testes: L☉ de R☉ e T☉ (0,1 %); anã branca de Nauenberg (R → 0 em M_ch, Sirius B ≈ 0,008 R☉); cor de 1500 K avermelhada, 30 000 K azulada; mundo: inserir só vale no passo seguinte; edição retira, cancela e conclui sem duplicar; evolução bit a bit igual com ou sem fantasma; colisão funde conservando massa e momento.

### Task 8: Relatório de validação e commit
**Files:** `docs/relatividade-geral-validacao.md` (gerado por `fisica/relatorio.mjs`), `CONTINUIDADE_PROJETO.md`.
- [ ] Rodar `npm run test:relatividade` e a suíte completa (linha de base: mesmas falhas antigas); gerar relatório; commit e push na `main`.
