---
name: scientific-visualization
description: Use ao criar ou alterar a REPRESENTAÇÃO DE DADOS de um laboratório do Diário dos BNs — gráficos em tempo real (posição × tempo, energia, espectros), vetores e linhas de campo em 2D, tabelas experimentais, exportação de dados e notação de equações, grandezas e fórmulas. Também decide se Plotly.js, Math.js ou MathJax podem entrar. Não cobre o cálculo do modelo nem a cena 3D.
---

# Visualização científica — laboratórios do Diário dos BNs

Você mostra números de forma correta e legível: eixos com unidade, escala honesta, atualização em tempo real sem travar e notação matemática acessível.

## Realidade técnica

- **Plotly.js, Math.js e MathJax NÃO estão instalados.** A CSP só libera `'self'` e `https://esm.sh` (supabase-js). Os laboratórios desenham gráficos em `<canvas>` 2D próprio.
- Referência existente: `laboratorio-quimica-experimentos-atomicos/grafico.js` — recebe um `spec` (`titulo`, eixos `x`/`y` com `rotulo`, `min`, `max`, `log`; `curvas`, `pontos` com `erro`, `linhasH`, `marcador`, `vazio`), escolhe passos "bonitos" (1, 2, 5 × 10ⁿ) e formata números em pt-BR. Estenda esse padrão em vez de criar outro.
- Outros exemplos: gráficos sincronizados de `physics-freefall.js` e `laboratorio-movimento-retilineo/grafico.js` (gráficos x × t, v × t e a × t com cursor, zoom e várias séries).
- Notação: o sistema de design (`DESIGN-SYSTEM.md`, `design/tokens.css`) define **itálico só para grandezas (`<var>`)** e **fonte mono só para medidas**. Use HTML semântico (`<var>`, `<sub>`, `<sup>`) e, para equações de várias linhas, **MathML** nativo (suportado pelos navegadores atuais) — sem biblioteca.

### Quando uma biblioteca seria justificável

- **Plotly.js:** só para gráficos 3D de superfície ou interação analítica pesada que o canvas próprio não comporte, com aprovação do proprietário, arquivo servido de `vendor/` (build parcial, não o pacote completo de ~3 MB) e SBOM atualizado.
- **Math.js:** não é necessária para avaliação de fórmulas dos laboratórios (o modelo já é JS). Considerar só se o aluno digitar expressões livres; mesmo assim, um avaliador restrito próprio costuma bastar.
- **MathJax:** preferir MathML. Considerar apenas se for preciso converter LaTeX digitado pelo administrador.

## Procedimento

1. **Defina a pergunta do gráfico.** Cada gráfico responde a uma pergunta ("a velocidade cresce linearmente?"). Se não houver pergunta, não há gráfico.
2. **Eixos.** Rótulo = grandeza em itálico + unidade entre parênteses: "*t* (s)", "*v* (m/s)". Unidade no SI ou na unidade escolhida pela interface, convertida pela função do modelo. Origem incluída quando a grandeza é proporcional; escala log apenas quando os dados cobrem várias ordens de grandeza, e anunciada.
3. **Tempo real.**
   - Guarde amostras em buffer circular de tamanho fixo (`Float64Array`), não em arrays que crescem.
   - Redesenhe o gráfico no máximo a cada quadro e só se houver dado novo; desenhe a grade/eixos num canvas de fundo separado e só a curva no canvas da frente.
   - Ajuste o canvas a `devicePixelRatio` (limitado a 2) para linhas nítidas.
   - Escalas automáticas com histerese (só ampliar a faixa quando o dado sair dela) para os eixos não "pularem".
4. **Vetores e campos (2D).**
   - Seta com comprimento proporcional ao módulo dentro de uma escala declarada na legenda ("1 cm na tela = 10 N"); se o módulo variar muito, use escala log no comprimento e diga isso.
   - Componentes em tracejado, resultante cheia; cores fixas por grandeza (força, velocidade, aceleração, campo) usando os tokens `--bn-*`.
   - Linhas de campo: integre o campo do modelo com RK4 a partir de sementes distribuídas proporcionalmente à carga/fluxo; pare em fontes, sumidouros ou na borda. Densidade de linhas proporcional à intensidade é a convenção — não espalhe sementes uniformes.
5. **Tabelas experimentais.** Colunas com grandeza e unidade no cabeçalho, valores com o número de algarismos significativos coerente com a incerteza (incerteza com 1 ou 2 significativos; valor arredondado na mesma casa). Vírgula decimal e `toLocaleString('pt-BR')`. Use `<table>` real com `<caption>` e `<th scope>`.
6. **Exportação.** Botão "Baixar dados (CSV)" com ponto e vírgula como separador e vírgula decimal (abre direto no Excel/LibreOffice em pt-BR), cabeçalho com unidade, gerado em `Blob` local.
7. **Acessibilidade de dados.** Todo gráfico tem resumo textual (tendência, máximos, valor atual) atualizado com `aria-live="polite"` em intervalos razoáveis (não a cada quadro) e a tabela equivalente acessível.
8. **Segurança.** Texto que vem do banco ou do usuário entra com `textContent` ou `esc()`; nunca `innerHTML` com dados.

## Critérios de qualidade

- Todo eixo tem grandeza e unidade; toda seta tem escala; todo número tem unidade.
- Nenhum gráfico com eixo truncado que exagere diferenças sem aviso.
- Atualização em tempo real ≤ 2 ms por quadro no notebook de referência.
- Cores distinguíveis por quem tem daltonismo (testar com simulação) e reforçadas por traço/marcador.
- Valores mostrados batem com os do modelo (o `scientific-validator` compara).

## Divisão de trabalho

- Os números vêm de `physics-engineer`/`chemistry-engineer`; você não recalcula física para desenhar.
- Setas e campos dentro da cena 3D → `threejs-specialist`, usando a escala e as cores definidas aqui.
- Que gráfico pedir em cada etapa do roteiro → `educational-designer`.

## Exemplo de aplicação

Pedido: "Gráfico *v* × *t* sincronizado na queda livre com e sem ar."
1. Buffer circular de 2 000 amostras por curva; eixo *t* (s) de 0 ao tempo de queda, *v* (m/s) com origem.
2. Curva sem ar (reta, cor 1, linha cheia) e com ar (tende à velocidade terminal, cor 2, tracejada), linha horizontal "velocidade terminal" a partir do valor do modelo.
3. Resumo vivo: "Com ar, a velocidade se aproxima de 9,1 m/s; sem ar, chega a 14,0 m/s no solo." Tabela de 0,1 em 0,1 s e CSV para baixar.
