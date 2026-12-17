# Laboratório de Pilhas — Etapa 3 (comparação e montagem livre) — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** dois modos novos ao lado da Bancada: **Comparação** (2 a 4 pilhas lado a lado na mesma mesa, tabela e gráficos comparativos que se atualizam sozinhos) e **Montagem livre** (o aluno monta a pilha peça por peça; o laboratório diagnostica o que está errado, orienta a correção e explica as montagens não convencionais e suas limitações).

**Architecture:** `quimica/comparacao.js` e `quimica/montagem.js` (puros, testados); cenas `render/comparacao3d.js` e `render/livre3d.js` reaproveitam as peças exportadas de `render/pilha3d.js`; `Bancada.montar(estado, modo)` ganha os modos `comparar` e `livre`; a interface troca as seções dos painéis pelo atributo `data-modo-lab`.

**Spec:** `docs/superpowers/specs/2026-12-17-laboratorio-pilhas-design.md` (Etapa 3).

## Global Constraints
- Versão `pilhas-20261217-3`.
- Comparação: ponte e temperatura comuns; cada montagem com metal e [cátion] de cada eletrodo; mínimo 2, máximo 4; letras A–D.
- Montagem livre: 2 béqueres (A, B), cada um vazio, com água destilada ou com uma solução de qualquer sal solúvel dos 8 metais; 2 eletrodos (metal e local: fora, A ou B); ponte (nenhuma ou uma das 5); voltímetro (sim/não); fio de cada eletrodo ao voltímetro (ligado/solto); "Levar para a bancada" quando a montagem é uma pilha válida.
- Nenhuma leitura é inventada: quando a montagem não permite prever o potencial (reação direta, eletrodo sem o próprio íon, água destilada, mesmo béquer), a leitura é "não calculável" com o motivo.

## Review Focus
1. Montagem "quase certa" com dois erros ao mesmo tempo → todos os problemas listados, em ordem de correção. (Task 1)
2. Zn em CuSO₄ (reação direta) × Cu em ZnSO₄ (sem o próprio íon) → mensagens diferentes, nenhuma leitura. (Task 1)
3. Remover montagens até 2 / adicionar até 4 → botões desabilitados nos limites. (Task 3)
4. Trocar de modo e voltar → a bancada volta como estava (simulação incluída). (Task 3)
5. Pilha válida na montagem livre → "Levar para a bancada" carrega exatamente a mesma configuração. (Task 3)

### Task 1: lógica
`compararPilhas(celulas, { ponte, T }) → { linhas: [{ letra, pilha }], maior, menor, diferencas: [texto] }`; `diagnosticar(montagem) → { estado: 'pilha'|'incompleta'|'nao-convencional'|'aberta', problemas: [{ codigo, nivel: 'erro'|'limitacao'|'atencao', titulo, texto, correcao }], pilha|null, leitura|null }`. Testes em `comparacao.test.mjs` e `montagem.test.mjs`.

### Task 2: cenas
Exportar de `pilha3d.js` as peças (`mesa`, `bequer`, `chapa`, `garraJacare`, `multimetro`, `layout`, `PecaBancada`, `catmull`, `pontoNa`); mesa com largura; `comparacao3d.js` (células a cada 40 cm, rótulos A–D, seleção por célula); `livre3d.js` (só as peças presentes; vagas tracejadas para béquer, eletrodo, ponte e voltímetro; clique numa vaga coloca o componente escolhido).

### Task 3: interface, gráficos e publicação
Abas de modo no topo; painéis por modo; gráficos: barras E° e E por montagem, curvas E × [cátodo] sobrepostas; navegador (comparação com 4 montagens, remover/adicionar, diagnóstico de 5 erros, montagem certa → bancada); suíte, segurança, push.
