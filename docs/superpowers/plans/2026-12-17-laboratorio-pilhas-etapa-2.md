# Laboratório de Pilhas — Etapa 2 (simulação no tempo, microscópico e análise) — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a pilha passa a funcionar no tempo: carga resistiva com interruptor, corrente, consumo dos reagentes (Faraday), queda da tensão (Nernst), chapas que se gastam e recebem depósito, visão microscópica sincronizada e gráficos feitos com os dados da simulação.

**Architecture:** `quimica/simulacao.js` (puro, testado) integra o estado; `laboratorio.js` avança a simulação num laço próprio e repassa a cada quadro o resultado (`analisarPilha` com as concentrações atuais) para a bancada, a visão microscópica e os gráficos.

**Tech Stack:** o mesmo da etapa 1.

**Spec:** `docs/superpowers/specs/2026-12-17-laboratorio-pilhas-design.md` (Etapa 2)

## Global Constraints
- Versão `pilhas-20261217-2` em todos os `?v=` internos, nas duas páginas, em `VERSAO` e em `pagina.test.mjs`.
- Resistência interna declarada: ponte de ≈ 40 cm × 0,61 cm² com κ(KCl 1 mol/L, 25 °C) = 0,1113 S/cm → r ≈ 590 Ω (a mesma para as 5 pontes; declarado como aproximação).
- Densidades (g/cm³, CRC): Zn 7,14; Cu 8,96; Fe 7,87; Mg 1,74; Al 2,70; Ag 10,50; Pb 11,34; Ni 8,91. Parte mergulhada da chapa: 3 × 5,8 × 0,22 cm.
- Carga R de 1 Ω a 10 kΩ (escala log); interruptor aberto = voltímetro ideal, I = 0.
- Velocidades: 1 s na tela = 1 min, 1 h, 1 dia, 1 semana, 30 dias.
- Tudo que muda no tempo sai do modelo; o desenho só lê. Partículas microscópicas: cada esfera = quantidade fixa de matéria; eventos em proporção estequiométrica (z elétrons por átomo).

## Review Focus
1. Reagente do cátodo esgotando (c → 0): passo adaptativo, sem concentração negativa, parada explicada. (Task 1)
2. Pilha de concentração: tende ao equilíbrio (c₁ = c₂), sem oscilar nem passar do ponto. (Task 1)
3. Trocar metal/concentração com a simulação rodando: reinicia em t = 0 sem resto do estado antigo. (Task 4)
4. Interruptor aberto: nada muda com o tempo, mesmo com a simulação "rodando". (Task 1)
5. Visão micro com Al/Cu (z diferentes): 2 Al → 6 e⁻ → 3 Cu, nunca elétron sobrando ou faltando no balanço. (Task 3)

---

### Task 1: Modelo no tempo
**Files:** Create `quimica/simulacao.js`, `quimica/simulacao.test.mjs`; Modify `quimica/dados.js` (densidade, `R_INTERNA`, `CHAPA_MERGULHADA_CM3`), `package.json`.
**Produces:** `criarSimulacao(cfg, { R, ligado }) → sim` com `sim.avancar(dtSim)`, `sim.config()` (cfg com as concentrações atuais), `sim.estado() → { t, c1, c2, n1, n2 (mol de metal mergulhado), xi (mol de reação), carga (C), E, U, I, ligado, R, fim: null|{motivo, texto} }`, `sim.historico` (amostras `{t, E, U, I, c1, c2}`), `sim.reiniciar()`.
- [ ] Testes: interruptor aberto não muda nada; Daniell 1/1 mol/L com R = 10 Ω: I = E/(R + r); após Δt pequeno, Δm(Cu) = I·Δt·M/(2F) (1 %); conservação: (íons + metal) de cada elemento constante; carga = nF·ξ; E cai monotonamente; Cu²⁺ 0,01 mol/L esgota → fim "cátodo sem íons", c ≥ 0; Zn/Zn 0,01/1 → c₁ e c₂ convergem para 0,505 sem passar; Al/Cu: Δn(Al)/Δn(Cu) = 2/3.

### Task 2: Bancada com carga e transformações
**Files:** Modify `render/pilha3d.js`.
- [ ] Caixa de resistência e interruptor ligados aos bornes do multímetro (em paralelo); parte `carga` clicável; elétrons com velocidade ~ log I quando há corrente; chapa do ânodo corroída e a do cátodo com depósito (intensidade pela fração de massa); rótulos com as concentrações atuais.

### Task 3: Visão microscópica
**Files:** Create `render/micro3d.js`; Modify `render/bancada.js` (`modo('macro'|'micro')`), `quimica/textos.js` (+ fichas `processo-*`, `carga`) e `textos.test.mjs`.
- [ ] Rede metálica nos dois eletrodos, íons hidratados nas soluções, ânions espectadores, elétrons no fio, íons da ponte; eventos pela taxa de reação da simulação (esferas por mol fixas); ânodo libera z elétrons por átomo; cátodo só reduz com z elétrons; ponte compensa as cargas; clique no processo → ficha com a equação.

### Task 4: Controles, gráficos e publicação
**Files:** Modify `index.html` (+ cópia), `laboratorio.js`, `pilhas.css`, `render/graficos.js`, `pagina.test.mjs`, `navegador.mjs`, `tutoriais/labs/pilhas.js`, `CONTINUIDADE_PROJETO.md`.
- [ ] Interruptor, R, Iniciar/Pausar/Reiniciar, velocidade, relógio da simulação, Macro|Micro; gráficos E e U × t, I × t, c × t (dados da simulação), comparação de pares (E° calculado), × c e × T (da etapa 1).
- [ ] Navegador: rodar a simulação muda leitura e concentrações; Faraday conferido pela interface; micro desenha e reage; celular; sem erros. Suíte, segurança, push.
