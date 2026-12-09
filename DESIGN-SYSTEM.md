# Sistema de design "Caderno de Campo" — versão 2

O Diário dos BNs é um caderno de laboratório: papel, tinta, figuras numeradas e medidas com unidade. Este documento fixa as regras visuais do site. A referência visual, com o contraste calculado ao vivo, está em **/sistema-de-design/** (página fora do menu e não indexada).

**Situação (09/12/2026):** a versão 2 foi definida na Etapa 2 do redesign e ainda **não** está aplicada às páginas. As páginas continuam com a versão 1 (`ds.css`, ver "Versão 1" no fim). A Etapa 3 liga cabeçalho, menu, rodapé e componentes de todas as páginas a estes tokens.

## Arquivos

| Arquivo | O que tem |
| --- | --- |
| `design/tokens.css` | Todas as variáveis `--bn-*`: cores dos temas escuro, claro e alto contraste; tipografia; espaço; raios; sombras; movimento; layout |
| `design/componentes.css` | Componentes base `.bn-*`, escritos só com tokens |
| `design/design.test.mjs` | Teste automático (`npm run test:design`): contraste de todos os pares, escalas e uso só de tokens |
| `sistema-de-design/` | Página de referência (`index.html`, `referencia.css`, `referencia.js`) |

## Contrato do produto

- **Quem usa:** estudantes do ensino médio (incluindo estudantes com TEA), professores e a administração.
- **Tarefa principal:** entender um fenômeno de Física ou Química experimentando com ele.
- **O padrão da categoria** é o site escolar colorido, com ilustrações, gradientes e emoji. **O oposto previsível** é o "editorial escuro" com serifa em itálico dourado e sobretítulos em fonte mono — e era nisso que o site tinha caído.
- **O que é só do Diário:** a figura numerada com papel quadriculado, a leitura de grandezas com unidade e a nota do modelo dizendo o que a simulação simplifica. Essa é a assinatura; o resto da interface fica quieto para ela aparecer.

## Princípios

1. **Itálico é grandeza física.** Títulos não têm palavra em itálico decorativo. O itálico aparece nos símbolos de grandezas (`<var>v</var>`, `<var>t</var>`, `<var>h</var>₀`), sempre com o elemento `<var>`.
2. **Fonte mono é medida.** JetBrains Mono só para números com unidade, coordenadas, leituras, eixos e código. Nunca para sobretítulos de seção.
3. **Uma cor de destaque.** O latão do logotipo marca seleção, foco e sublinhado de links. Física e Química têm cor própria só como marcador pequeno (ponto, ícone, etiqueta), sempre com o nome ao lado. As outras seções (Aprender, Biblioteca, Turmas, Experiências 3D, Sobre, Conta) não têm cor.
4. **Superfícies planas.** Sem gradiente, brilho ou desfoque na interface. Cartões têm borda, não sombra. Sombra só no que flutua: menus, avisos e diálogos. Exceções registradas: o papel quadriculado das figuras e o esmaecimento das abas que rolam.
5. **Toda simulação é uma figura.** Palco em papel quadriculado, barra de ferramentas acima, legenda numerada abaixo ("Fig. 1 — título") e a nota do modelo junto.
6. **Uma ação principal por tela.** Um botão de tinta; o resto é secundário ou discreto. Cada intenção tem um único rótulo em todo o site ("Abrir laboratório" é sempre "Abrir laboratório").
7. **Estados completos.** Toda área com dados tem carregando, vazio, erro e sucesso desenhados.
8. **Movimento só para explicar ou responder.** Até 280 ms, desacelerando no fim. Nada se repete sem fim fora de uma simulação (o indicador de espera do botão é a única exceção), e tudo para com movimento reduzido.

## Cores

Dois pigmentos por tema — papel e tinta — e uma cor de destaque. O contraste mínimo é **4,5:1** para qualquer texto e **3:1** para contorno de campo e anel de foco, conferido pelo teste em todos os fundos (`fundo`, `fundo-2`, `superficie`, `superficie-2`) e sobre os fundos de estado.

| Token | Escuro | Claro | Uso |
| --- | --- | --- | --- |
| `--bn-fundo` | `#0b0f19` | `#f4f1ea` | Fundo da página |
| `--bn-fundo-2` | `#0f1422` | `#ece8de` | Faixas e palco das figuras |
| `--bn-superficie` | `#131a2a` | `#fffdf8` | Cartões e painéis |
| `--bn-superficie-2` | `#1a2236` | `#f8f5ee` | Passar o mouse, notas |
| `--bn-texto` | `#ece8df` | `#15192a` | Texto principal |
| `--bn-texto-2` | `#b0b5c2` | `#4b5265` | Texto secundário |
| `--bn-texto-3` | `#9198a8` | `#5a6173` | Rótulos e apoio |
| `--bn-borda` / `-forte` | texto a 12% / 24% | tinta a 12% / 24% | Divisórias |
| `--bn-borda-campo` | texto a 42% | tinta a 55% | Contorno de campo (3:1) |
| `--bn-destaque` | `#e3b65e` | `#825108` | Seleção, foco, sublinhado de link |
| `--bn-primario` | `#ece8df` | `#15192a` | Botão principal (texto em `--bn-sobre-primario`) |
| `--bn-fisica` | `#7fb0ff` | `#2351c5` | Marcador de Física |
| `--bn-quimica` | `#4fd1ae` | `#086850` | Marcador de Química |
| `--bn-sucesso` | `#5cc58d` | `#196740` | Estado: sucesso |
| `--bn-aviso` | `#f0955a` | `#9a410c` | Estado: aviso |
| `--bn-erro` | `#ff8a8a` | `#ac241d` | Estado: erro e ação destrutiva |

Cada cor de área e de estado tem um fundo suave (`--bn-*-fundo`). Estados aparecem sempre com ícone e texto, nunca só pela cor.

**Alto contraste** (Central de Acessibilidade, classe `a11y-high-contrast`): o mesmo esquema nos dois temas — fundo preto, texto branco, destaque e botão principal amarelos (`#ffed31`), contornos brancos.

**Por que só duas cores de área:** o azul de Física e o lilás antigo das Experiências 3D ficam indistinguíveis para quem tem deuteranopia (diferença 1,0 no validador de paleta) e próximos até com visão normal (10,3). Física azul e Química verde-água passam com folga.

### Gráficos

Cinco séries em ordem fixa (`--bn-serie-1` a `--bn-serie-5`: azul, laranja, verde-água, amarelo, magenta), validadas para daltonismo. A ordem nunca é reciclada: uma sexta série vira "Outros" ou gráficos separados. No tema escuro todas passam 3:1 sobre a superfície; no claro, as séries 2 a 5 ficam abaixo de 3:1, então **todo gráfico no tema claro tem rótulo direto ou "Ver tabela"**. Cores de estado não são usadas como série.

## Tipografia

| Família | Token | Papel |
| --- | --- | --- |
| Fraunces | `--bn-fonte-titulo` | Títulos de página e seção; grandezas em itálico |
| DM Sans | `--bn-fonte-texto` | Toda a interface e o texto corrido |
| JetBrains Mono | `--bn-fonte-dados` | Medidas, coordenadas, eixos e código |

| Token | Tamanho | Uso |
| --- | --- | --- |
| `--bn-fs-display` | 44–64 px | Só o título da página inicial |
| `--bn-fs-t1` | 36–48 px | Título de página (`h1`, um por página) |
| `--bn-fs-t2` | 28–36 px | Seção (`h2`) |
| `--bn-fs-t3` | 24 px | Subseção, diálogo |
| `--bn-fs-t4` | 20 px | Título de cartão ou painel (DM Sans) |
| `--bn-fs-destaque` | 18 px | Lide, valores lidos |
| `--bn-fs-corpo` | 16 px | Texto, campos, botões |
| `--bn-fs-pequeno` | 14 px | Ajuda, legenda, etiqueta |
| `--bn-fs-rotulo` | 12 px | Rótulo de dado de uma palavra ou um número |

Nenhuma frase abaixo de 14 px. Títulos com `--bn-tracking-titulo` (−0,01 em), nunca mais apertado. Com "Fonte sem serifa" ligada na Central de Acessibilidade, títulos e texto passam para a fonte do sistema.

## Espaço, formas, elevação e layout

- **Espaço:** `--bn-esp-1` a `--bn-esp-9` = 4, 8, 12, 16, 24, 32, 48, 64 e 96 px.
- **Raios:** `--bn-raio-1` 4 px (etiquetas, teclas, células) · `--bn-raio-2` 8 px (campos, botões de ferramenta, menus) · `--bn-raio-3` 12 px (cartões, painéis, figuras, diálogos) · `--bn-raio-pilula` (botões de ação, escolhas). Nenhum outro raio.
- **Elevação:** borda para cartões; `--bn-sombra-1` para menus e avisos; `--bn-sombra-2` para diálogos.
- **Layout:** conteúdo até `--bn-largura` (1200 px), margem `--bn-margem` (16–32 px), texto corrido até 68 caracteres, cabeçalho de 64 px. Pontos de quebra: **600, 900 e 1200 px**.
- **Toque:** área mínima de 44 px (`--bn-alvo`); 32 px (`--bn-alvo-compacto`) só com mouse.
- **Camadas:** cabeçalho 100, menu 200, botão flutuante 250, diálogo 300, aviso 400.

## Movimento

`--bn-dur-rapida` 120 ms (passar o mouse, pressionar) · `--bn-dur-media` 200 ms (abrir menu, trocar aba) · `--bn-dur-lenta` 280 ms (painel, diálogo), com `--bn-curva`. Com `prefers-reduced-motion` ou movimento reduzido/mínimo na Central, as três durações valem 0 ms e deslocamentos de botão e seta são desligados.

## Ícones

Traço de 1,7 em grade de 24, pontas arredondadas, `currentColor`; tamanhos 16, 20 e 24 px. A família é a de `navegacao/mapa-do-site.js` (`ICONES`). Sem emoji e sem caracteres de texto como ícone (☼, ☾, ✂, ▶, ◉, ✦). Pendente: `pesquisa` e `busca` são o mesmo desenho e precisam ser diferentes.

## Componentes base (`design/componentes.css`)

| Classe | Quando usar |
| --- | --- |
| `.bn-botao` + `--primario` / `--secundario` / `--discreto` / `--perigo` / `--pequeno` | Ações. `aria-busy="true"` mostra a espera; `disabled` para indisponível |
| `.bn-botao-icone` | Ferramenta só com ícone; sempre com `aria-label`; `aria-pressed` para liga/desliga |
| `.bn-campo` (+ `.bn-campo-ajuda`, `.bn-campo-erro`, `.bn-selecao`) | Campos de formulário; erro com `aria-invalid` e ícone |
| `.bn-marcar` | Caixa de seleção ou opção com texto de apoio |
| `.bn-segmentado` | Escolha entre 2 a 4 opções (Iniciante/Avançado, Vista 2D/3D) |
| `.bn-abas` | Abas com `role="tab"`, setas do teclado, rolagem com esmaecimento |
| `.bn-area` (+ `--fisica` / `--quimica`) | Marca a área no topo da página; substitui os sobretítulos mono |
| `.bn-etiqueta` (+ área, estado, `--destaque`) | Etiquetas curtas |
| `.bn-cartao` / `.bn-caminho` | Cartão neutro / cartão que leva a uma página |
| `.bn-figura` (+ `-barra`, `-palco`, `-legenda`) | Toda simulação ou diagrama |
| `.bn-leitura` | Grandezas medidas: nome, valor em mono, unidade |
| `.bn-nota` (+ estado), `.bn-avisos` | Nota do modelo, alertas e avisos temporários (sem faixa lateral) |
| `.bn-vazio`, `.bn-esqueleto` | Estado vazio e carregando |
| `.bn-dialogo` | Diálogo (`<dialog>`) com ações no fim |
| `.bn-trilha` | Caminho de navegação, um por página |
| `.bn-display`, `.bn-t1`…`.bn-t4`, `.bn-lide`, `.bn-corpo`, `.bn-pequeno`, `.bn-rotulo`, `.bn-dado`, `.bn-formula`, `.bn-link` | Texto |

## Migração da versão 1 (Etapa 3)

| Versão 1 (`ds.css`) | Versão 2 |
| --- | --- |
| `--bg`, `--bg-soft` | `--bn-fundo`, `--bn-fundo-2` |
| `--surface`/`--panel`, `--surface-2` | `--bn-superficie`, `--bn-superficie-2` |
| `--text`, `--muted`, `--subtle` | `--bn-texto`, `--bn-texto-2`, `--bn-texto-3` |
| `--line`, `--line-strong` | `--bn-borda`, `--bn-borda-forte` (campos: `--bn-borda-campo`) |
| `--gold`/`--accent`, `--gold-bright` | `--bn-destaque`, `--bn-destaque-forte` |
| `--blue` (foco e vetores) | foco: `--bn-foco` (latão); vetores: `--bn-serie-1` |
| `--ds-primary`, `--ds-primary-ink`, `--ds-primary-hover` | `--bn-primario`, `--bn-sobre-primario`, `--bn-primario-forte` |
| `--ds-success`, `--ds-warning`, `--ds-danger` | `--bn-sucesso`, `--bn-aviso`, `--bn-erro` |
| `--action-save-*` (verde), `--action-refuse-*` | `.bn-botao--primario`, `.bn-botao--perigo` |
| `--font`, `--display`/`--heading-font`, `--mono` | `--bn-fonte-texto`, `--bn-fonte-titulo`, `--bn-fonte-dados` |
| `--r-sm`, `--r-md`/`--radius`, `--r-lg` | `--bn-raio-1`, `--bn-raio-2`, `--bn-raio-3` |
| `--t-fast`, `--t-med` (260 ms), `--ease`/`--ease-out` | `--bn-dur-rapida`, `--bn-dur-media` (200 ms), `--bn-curva` |
| `--max`, `--header-h` (68 px), `--grid-line` | `--bn-largura`, `--bn-cabecalho` (64 px), `--bn-grade` |
| Cores de seção em `navegacao/mapa-do-site.js` (`AREAS`) | Só Física e Química; as demais neutras |

Padrões que saem: palavra do título em itálico dourado; sobretítulo "— § 01 ·"; cartão com faixa colorida à esquerda e ícone em quadrado; bordas laterais coloridas em notas; botões verdes; título com gradiente; breadcrumb duplicado; ícones de caractere.

## Manutenção

1. Mude o token em `design/tokens.css` (nos três temas, quando for cor).
2. Rode `npm run test:design`. Um par abaixo do contraste mínimo falha o teste com o valor medido.
3. Abra `/sistema-de-design/` nos temas escuro, claro e alto contraste e confira as amostras.
4. Troque a versão `ds2-AAAAMMDD-N` nos `?v=` da referência (e, depois da Etapa 3, no bloco comum das páginas).

## Versão 1 (em uso até a Etapa 3)

Camada aplicada a todas as páginas por `ds.css` (tokens e componentes) e `ds.js` (barra de progresso, revelação ao rolar, atalhos do cabeçalho, botão de conta, avisos, contadores e a figura de lançamento oblíquo da página inicial), carregados no bloco `<!-- ds:start -->…<!-- ds:end -->` de cada HTML. Para atualizar o cache, troque `caderno-20261204-1` nesse bloco (o `node ferramentas/navegacao.mjs` faz isso nas páginas registradas). As páginas em pastas (`/login/index.html` etc.) são cópias das da raiz: altere as duas.
