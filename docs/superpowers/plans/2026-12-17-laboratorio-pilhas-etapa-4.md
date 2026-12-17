# Laboratório de Pilhas — Etapa 4 (evolução das pilhas, tutorial e desafios) — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** aba **Evolução das pilhas — da primeira célula às baterias modernas** com 10 modelos 3D (um por vez sobre a mesa, girar, aproximar, ver o interior: transparente ou explodido; peça clicável), ficha histórica e química de cada um com fontes; **guia de conceitos** (9 lições com exemplo tirado da pilha montada) e **desafios** verificados pelo estado do laboratório.

**Spec:** `docs/superpowers/specs/2026-12-17-laboratorio-pilhas-design.md` (Etapa 4) e seções 9 e 14 do pedido.

## Global Constraints
- Versão `pilhas-20261217-4`.
- Ordem por data: Volta (1800), Daniell (1836), Grove (1839), Planté (1859), Leclanché (1866), níquel-cádmio (1899), NiMH (1967 → 1989), alcalina (1957 → 1959), íon-lítio (1970–1985 → 1991), tecnologias atuais (fosfato de ferro-lítio 1997, fluxo de vanádio 1984–1986, sódio-íon 2021, estado sólido em pesquisa). **Correção à lista do pedido:** chumbo-ácido (1859) vem antes de Leclanché (1866); NiCd (1899) antes da alcalina (1959); NiMH (1989) depois da alcalina. A linha do tempo segue as datas.
- Cada ficha: ano, cientistas, contexto, funcionamento, reações (balanceadas, conferidas por teste de átomos e carga quando são equações completas), materiais, aplicações, importância, tensão típica (sempre "nominal/típica", nunca leitura do laboratório) e fontes com links.
- Nenhum cenário histórico: só o modelo na mesa.

## Tasks
1. `quimica/historia.js` (+ `historia.test.mjs`): 10 entradas, ordem cronológica, campos obrigatórios, equações globais com átomos e carga conservados, fontes https.
2. `quimica/conceitos.js` (9 lições, exemplo da pilha atual) e `quimica/desafios.js` (8 desafios: `verificar(estadoLab) → { feito, dica }`) com testes.
3. `render/historia3d.js`: 10 modelos com peças nomeadas; modos `inteiro`, `transparente`, `explodido`; seleção de peça.
4. Interface: aba Evolução (linha do tempo à esquerda, modelo no centro, ficha à direita, botões de interior), botão "Aprender" com diálogo Conceitos | Desafios (progresso salvo no navegador com try/catch), tutorial do site, navegador, suíte, segurança, publicação, relatório final.
