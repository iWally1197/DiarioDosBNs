# Laboratório de Reações Químicas 3D — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** página `/laboratorio-quimica-reacoes-quimicas/` em que o aluno monta reagentes, escolhe a reação, vê produtos determinados por regras, modelos 3D interativos e balanceia (manual e automático).

**Architecture:** química pura em `laboratorio-quimica-reacoes-quimicas/quimica/*.js` (testada no Node, importa dados e VSEPR da Construção molecular sem modificá-los); desenho em `render/vistas.js` (um canvas, recortes por substância, motor `cosmos/engine.js`); interface em `laboratorio.js`.

**Tech Stack:** JavaScript ES modules sem build, WebGL2 do site, `node --test`, Playwright só no ambiente de testes.

**Spec:** `docs/superpowers/specs/2026-12-16-laboratorio-reacoes-quimicas-design.md`

## Global Constraints
- Sem Three.js, sem CDN, sem dependências npm no site.
- Versão `reacoes-20261216-1` em todo `?v=` interno, nas duas cópias da página e em `pagina.test.mjs`.
- Importações da Construção molecular com `?v=construcao-20261215-7` (a versão atual); nenhum arquivo dela muda.
- Fórmulas na interface com subscritos Unicode; internamente `Map` símbolo → quantidade.
- Nunca balancear automaticamente; coeficientes iniciais = 1; índices nunca mudam.
- HTML com dados → `esc()`/`textContent`; sem `onclick=`; scripts inline só via gerador.
- Testes: `npm run test:reacoes`; suíte completa sem falha nova; `npm run seguranca`.

## Review Focus
1. Fórmula com minúscula ambígua ("co2", "nacl") → erro claro com sugestão, nunca interpretação silenciosa. (Task 1)
2. Reagente válido mas fora da base (C₈H₁₈ numa síntese) → "não reconhecida", sem produto inventado; na combustão, CₓHᵧ genérico funciona sem modelo 3D. (Tasks 2–3)
3. Coeficiente 0, negativo, decimal ou vazio no balanceamento manual → mensagem, sem quebrar a contagem. (Tasks 4, 7)
4. Metal menos reativo (Cu + HCl, Ag + CuSO₄) → "não ocorre" com o motivo. (Task 3)
5. Equação com várias soluções independentes ou nenhuma → recusa explicada. (Task 4)

---

### Task 1: Leitor de fórmulas
**Files:** Create `laboratorio-quimica-reacoes-quimicas/quimica/formula.js`, `.../quimica/quimica.test.mjs`; Modify `package.json` (script `test:reacoes`).
**Produces:** `lerFormula(texto) → { ok, contagem: Map, carga, normal (ASCII), bonita (Unicode), erro?, posicao?, sugestao? }`; `massaMolar(contagem) → number`; `formatar(contagem|string) → string Unicode`; `somar(mapa, contagem, k)`.
- [ ] Testes: H2O→{H2,O1}; H₂O igual; Ca(OH)2 → Ca1 O2 H2; Al2(SO4)3 → S3 O12; CuSO4·5H2O → H10 O9; Xx2 erro "elemento inexistente"; co2 erro com sugestão "CO₂"; "H2O)" erro parênteses; "" erro; massa H₂O ≈ 18,015.
- [ ] Implementar descida recursiva; massas de `laboratorio-quimica-tabela-periodica/elementos.js` via `dados.js` da Construção molecular.
- [ ] Rodar, commitar.

### Task 2: Base de substâncias e estrutura 3D
**Files:** Create `quimica/ions.js`, `quimica/substancias.js`, `quimica/estrutura.js`; tests em `quimica.test.mjs`.
**Produces:** `substancia(chaveHill) → { chave, formula, nome, tipo: 'molecular'|'ionica'|'metal'|'atomica', classe, estado, spec?, cation?, anion?, nc?, na? } | null`; `reconhecer(texto) → { ok, sub?, contagem, erro? }`; `ION[id] → { id, formula, nome, carga, spec, cargas:{idx:q} }`; `solubilidade(cationId, anionId) → 'soluvel'|'insoluvel'|'pouco'`; `estrutura(sub) → { atomos:[{z,p,carga,ion?}], ligacoes:[{a,b,ordem,tipo}], pares:[{a,u}], centros:[{i, geometria, angulos}], polar, raio }` (cache).
- [ ] Testes: H₂O angular ~104,5° ±1,5; CO₂ linear 180 ±1; CH₄ tetraédrica 109,5 ±1; NH₃ piramidal ~107 ±1,5; CO₃²⁻ trigonal plana 120 ±2; NaCl iônica com 2 íons; CaCO₃ 5 átomos; contagem do modelo = contagem da fórmula para todas as substâncias da base.
- [ ] Implementar (Bancada + Geometria importadas; iônicas: íons dispostos em linha com afastamento).
- [ ] Rodar, commitar.

### Task 3: Motor de reações
**Files:** Create `quimica/reacoes.js`; tests.
**Produces:** `CATEGORIAS` (6, ids A–F, 20 tipos `{id,nome,descricao}`); `reagir(tipoId, reagentes:[sub|contagem]) → { status:'conhecida'|'condicional'|'nao-ocorre'|'indeterminada'|'incompativel', produtos:[chave], condicoes?, motivo, regra }`.
- [ ] Testes: H₂+O₂ síntese→H₂O; N₂+H₂→NH₃ (condicional Haber); C+O₂→CO₂; HCl+NaOH neutralização→NaCl+H₂O; CaCO₃ térmica→CaO+CO₂; H₂O eletrolítica→H₂+O₂; AgCl fotólise→Ag+Cl₂; Zn+HCl desl. H→ZnCl₂+H₂; Cu+HCl→nao-ocorre; Zn+CuSO₄→ZnSO₄+Cu; Cl₂+KBr→KCl+Br₂; AgNO₃+NaCl precipitação→AgCl+NaNO₃; NaCl+KNO₃→nao-ocorre; Na₂CO₃+HCl gases→NaCl+H₂O+CO₂; CH₄+O₂ completa→CO₂+H₂O; incompleta→CO+H₂O; C₈H₁₈+O₂ completa ok; H₂O+NaCl em combustão→incompativel.
- [ ] Implementar tabelas e regras.
- [ ] Rodar, commitar.

### Task 4: Balanceamento
**Files:** Create `quimica/balanceamento.js`; tests.
**Produces:** `balancear(reag:[contagem], prod:[contagem]) → { ok, coefs:[int], motivo?, passos:[string] }`; `contarLados(reag, prod, coefs) → [{el, r, p, ok}]`; `verificar(reag, prod, coefs, nomes) → { ok, linhas, dicas:[string], erro? }`.
- [ ] Testes: H₂+O₂→H₂O = 2,1,2; C₃H₈+O₂ = 1,5,3,4; Fe₂O₃+CO = 1,3,2,3; Al+O₂→Al₂O₃ = 4,3,2; KMnO₄+HCl→KCl+MnCl₂+Cl₂+H₂O = 2,16,2,2,5,8; H₂→O₂ recusa; H₂+O₂→H₂O+H₂O₂ (2 graus) recusa; verificar 2,1,2 ok; verificar 1,1,1 dica sobre oxigênio sem revelar números; coef 0 → erro.
- [ ] Frações BigInt, RREF, núcleo.
- [ ] Rodar, commitar.

### Task 5: Explicação
**Files:** Create `quimica/explicacao.js`; tests.
**Produces:** `explicar(resultado, reagentesSubs, produtosSubs, coefsBalanceados|null) → { titulo, classificacao, secoes:[{titulo, texto}] }`.
- [ ] Teste: síntese da água cita ligações H–H e O=O quebradas e O–H formadas; menciona Lavoisier.
- [ ] Implementar, commitar.

### Task 6: Vistas 3D
**Files:** Create `render/vistas.js`.
**Produces:** `new Vistas(canvas)`; `registrar(el, modelo, {copias}) → vista`; `remover(vista)`; `vista.selecionar(sel)`; eventos `onEscolher(vista, {tipo:'atomo'|'ligacao'|'molecula', i})`; `pedirQuadro()`.
- [ ] Canvas fixo, scissor por retângulo visível, câmera orbital por vista (arrastar gira, roda/pinça zoom, duplo clique centraliza), raio contra esferas e cilindros; desenho sob demanda.
- [ ] Verificado na Task 8 (navegador).

### Task 7: Página e interface
**Files:** Create `index.html`, `laboratorio.js`, `reacoes.css`, root copy `laboratorio-quimica-reacoes-quimicas.html`, `pagina.test.mjs`, `tutoriais/labs/reacoes-quimicas.js`; Modify `navegacao/mapa-do-site.js`, `laboratorio-quimica-lista.js` (cartões), páginas do catálogo `quimica-…`, `sitemap.xml`, `clean-links.js` se necessário.
- [ ] `pagina.test.mjs`: duas cópias iguais, versões batem, ids de controles exigidos existem (`#rq-formula`, `#rq-add`, `#rq-lista`, `#rq-categoria`, `#rq-tipo`, `#rq-iniciar`, `#rq-equacao`, `#rq-verificar`, `#rq-balancear`, `#rq-atomos`, `#rq-info`, `#rq-explicacao`).
- [ ] Implementar; rodar `node ferramentas/navegacao.mjs`; commitar.

### Task 8: Verificação completa e publicação
- [ ] Roteiro Playwright (`laboratorio-quimica-reacoes-quimicas/navegador.mjs`) cobrindo os 23 testes obrigatórios da especificação, 1440 px e 390 px, capturas.
- [ ] Suíte completa, `npm run seguranca`; atualizar `CONTINUIDADE_PROJETO.md`; push na `main`.
