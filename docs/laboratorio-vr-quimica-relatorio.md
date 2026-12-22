# Laboratório de Química VR — relatório técnico final

Diário dos BNs · Construção e análise molecular 3D · 15/12/2026 · versão `construcao-20261215-8` (inclui a otimização de nitidez, seção 10, e a correção da piscada do chão, seção 11)

## 1. Resumo

O laboratório de Construção molecular (`/laboratorio-quimica-construcao-molecular/`) pode ser aberto em realidade virtual com um celular num VR Box e um controle Bluetooth, ou com um óculos que tenha WebXR (Quest, Chrome Android com Cardboard). O VR **não é outro laboratório**: é o mesmo laboratório do computador, com a mesma bancada, química, desenho dos átomos, painéis e botões, em volta do aluno e em escala gigante. Ao sair, a bancada continua como estava.

O trabalho foi feito em cinco etapas e uma correção de arquitetura pedida pelo proprietário. Cada etapa terminou com relatório e "continue":

| Etapa | Conteúdo | Commit |
|---|---|---|
| 1 | Escolha Padrão × VR, sessão estéreo (WebXR e estéreo do site), cabeça, ponto branco | `0dbad08` |
| 2 | BNS VR Controller, calibração, andar e teleporte | `59f9be6` |
| 3 | Tabela periódica, transporte com A, ligações (água) | `1fe8667` |
| Correção | Sem sala física: o VR é o laboratório digital em escala gigante, com a interface espelhada | `8395ce9` |
| 4 | Menu D (9 opções), configurações, calibração e tutorial no óculos, qualidade adaptativa | `724eda6` |
| 5 | Bateria completa de testes, correção de vazamento de memória de vídeo, acessibilidade, este relatório | (este commit) |

## 2. Arquitetura

```
laboratorio.js ── monta `api` (bancada, estado, palco, funções do laboratório) ──► vr/escolha.js
                                                                                     │ (carrega sob demanda)
                                                                                     ▼
                                                     vr/vr.js — preparação, laço do VR, ações do controle, saída
            ┌──────────────┬──────────────┬──────────────┼──────────────┬──────────────┬──────────────┐
      sessao.js      cabeca.js      entrada.js     plataforma.js   interacao.js   conforto.js
   WebXR / estéreo   sensores /     Gamepad API,   painéis em      pegar, levar,  qualidade e
   do site, lentes   arrastar       teclado, toque volta do aluno  soltar, mover  configurações
                                    (BNS VR Ctrl)        │
                         ┌──────────────┬────────────────┼──────────────┬──────────────┐
                    espelho.js      tabela.js        menu.js       tutorial.js     rotulos.js
                  painéis do DOM    painel           menu D,       passo a passo   rótulos do
                  desenhados em 3D  Elementos        subpainéis                    laboratório
```

Princípios:

- **Uma só fonte da verdade.** Toda mudança na bancada passa pela `api` de `laboratorio.js`: `colocarAtomo`, `clicar` (o mesmo clique do ponteiro), `iniciarArraste`, `moverArrastePara`, `fimArraste`, `desfazer` e as demais. O VR não tem química nem estado próprios.
- **Interface espelhada, não refeita.** `espelho.js` lê os elementos reais da página (painéis, menus, janela de ligação `#cm-pop`, avisos, vista 2D) e os desenha em Canvas 2D numa textura. Cada região aponta para o elemento original, e o A chama `.click()` nele. A barra, a doca e as ferramentas (`plataforma.js`) seguem o mesmo desenho e também clicam nos botões originais.
- **O mesmo palco.** `render/palco.js` ganhou `preparar`/`pintar` (o modo padrão chama os dois, como antes), `quadroExterno`/`pintarOlho`/`pintarPiso` para desenhar com a câmera da cabeça e `escolherRaio` para a mira. Durante o VR, `palco.externo` assume o laço.
- **Espaço.** O fundo escuro do palco envolve o aluno, a grade da bancada é o chão e as moléculas ficam à frente, a 0,4 m por Å (ajustável de 0,15 a 0,8). Não há sala, mesa nem móveis. Os painéis ficam presos ao corpo do aluno, não à cabeça.
- **Motor.** É o WebGL2 do próprio site (`cosmos/engine.js`). Sem Three.js, React Three Fiber, Drei ou Rapier, e sem nenhuma origem externa nova na CSP. O texto no óculos é desenhado em Canvas 2D e enviado como textura.
- **Carregamento.** A pasta `vr/` só é baixada quando o aluno escolhe o VR. O modo padrão não carrega nada dela além de `escolha.js` e `vr.css`.

## 3. Arquivos

**Modificados no laboratório existente**

| Arquivo | Mudança |
|---|---|
| `laboratorio.js` | objeto `api` no fim (também em `window.__cm.api`), `moverArrastePara`, `clicar`, `popover`; importa `vr/escolha.js` |
| `render/palco.js` | `preparar`/`pintar`, `quadroExterno`, `pintarOlho`, `pintarPiso`, `escolherRaio`, `pararLaco`, `externo` |
| `index.html` e `laboratorio-quimica-construcao-molecular.html` (idênticos) | link para `vr/vr.css`; versão |
| `pagina.test.mjs` | teste da modalidade; pasta `vr` na conferência de versão |
| `package.json` | scripts `test:vr` e `test:vr-navegador` |

**Novos em `vr/`**

| Arquivo | Papel |
|---|---|
| `escolha.js` | tela Padrão × VR ao abrir (vale para a visita, `sessionStorage`), `?modalidade=vr\|padrao`, botão "Laboratório VR" nas migalhas |
| `vr.js` | preparação (checagem do aparelho, ajustes, calibração), laço do VR, ações do controle, saída e limpeza |
| `sessao.js` | WebXR `immersive-vr` (`local-floor` ou `local`) e estéreo do site (IPD, campo de visão, correção de lente), resolução do WebXR trocada durante a sessão |
| `cabeca.js` | `RelativeOrientationSensor` → `deviceorientation` → arrastar; recentrar; permissão pedida no toque |
| `matematica.js` | quatérnios, orientação do aparelho, matriz Å→m, raios, olhos estéreo |
| `entrada.js` | BNS VR Controller: Gamepad API, controles WebXR, teclado, toque e `select`; mapa por modelo de controle |
| `calibracao.js` | calibração na preparação e `CalibracaoVR` dentro do óculos |
| `locomocao.js` | andar contínuo (aceleração 0,25 s, freada 0,1 s), teleporte e parado, num círculo em volta das moléculas |
| `cena.js` | fundo, anel do teleporte, véu de conforto, ponto branco |
| `painel.js` | texto em textura, avisos, `PainelProprio`, recursos de GPU do VR (programas compartilhados e liberação ao sair) |
| `espelho.js` | painéis do laboratório desenhados a partir do DOM |
| `plataforma.js` | barra, doca, painel da categoria, ferramentas, menus, janela de ligação, menu D e tutorial em volta do aluno |
| `tabela.js` | painel Elementos: "Mais usados" e tabela completa, ficha do elemento |
| `interacao.js` | transporte da tabela à bancada, arraste, clique em átomos e ligações |
| `rotulos.js` | os rótulos do laboratório (símbolos, cargas, ângulos, δ±) sobre os átomos |
| `menu.js` | menu D e subpainéis |
| `conforto.js` | `QualidadeVR` e configurações |
| `tutorial.js` | tutorial de 9 passos |
| `vr.css` | escolha, preparação, calibração, camada do VR |
| `vr.test.mjs` | testes sem navegador (`npm run test:vr`) |
| `navegador/` | 5 roteiros Playwright e `rodar.mjs` (`npm run test:vr-navegador`) |

## 4. Funcionalidades

**Entrada.** Ao abrir a Construção molecular, o aluno escolhe "Digital padrão" ou "Laboratório VR". A escolha vale para a visita e, depois, o botão "Laboratório VR" nas migalhas abre o VR. A preparação confere WebXR, sensores, controle e orientação da tela, e oferece ajustes de lente, posição, andar e tamanho.

**Visão.** O WebXR é usado quando o navegador o oferece. Sem ele, o site faz a imagem dos dois olhos: metade da tela por olho, distância entre lentes, campo de visão e correção da curvatura da lente. A cabeça vem dos sensores; sem sensores, o aluno olha em volta arrastando o dedo ou o mouse. R recentra a visão.

**Mira.** Um ponto branco com contorno escuro fica no centro da visão, nos dois olhos, na distância do que está na mira, e ganha um anel quando há algo selecionável. Ordem da mira: painéis, depois átomos e ligações, depois a grade (teleporte). As casas da tabela têm área de seleção ampliada (a fresta entre casas conta).

**BNS VR Controller.** O botão Power nunca é usado.

| Ação | Controle (padrão) | Teclado | Função |
|---|---|---|---|
| A | botão 0 | Enter, Espaço | segurar: pegar e levar; apertar: escolher, clicar |
| B | botão 1 | Backspace, B | voltar, fechar, cancelar o transporte |
| C | botão 2 | C, T | abrir e fechar o painel Elementos |
| D | botão 3 | M | abrir e fechar o menu do laboratório |
| L1 | botão 4 | Q | trocar a ferramenta (Mover, Ajustar átomo, Girar) |
| R1 | botão 5 | E | confirmar a ligação mais adequada; clicar no átomo |
| @ | botão 8 | N | modo de andar: contínuo, teleporte, parado |
| joystick | eixos 0–3, cruz | setas, WASD | andar; rolar painel; aproximar o átomo levado |
| toque na tela | botão do VR Box | — | A |

A calibração funciona na preparação e dentro do óculos, e o mapa fica salvo por modelo de controle.

**Construção.** Segurando A numa casa da tabela, o átomo vai junto. Ao soltar sobre a grade, ele entra na bancada; ao soltar sobre outro átomo, abre-se a mesma janela de ligação do laboratório (R1 escolhe a mais adequada). A rápido num átomo é o mesmo clique do computador. Segurar A e mover arrasta com a ferramenta ativa: Mover, Ajustar átomo ou Girar com a cabeça. Ligações, geometria, polaridade, forças, exemplos, experimentos, fórmulas 2D e ressonância são os do laboratório, espelhados. Colisões e posições seguem as mesmas regras do computador (`posicaoLivre`, `posicaoJunto`, valências).

**Menu D (9 opções).** Tabela periódica · Elementos disponíveis (23 mais usados em casas grandes) · Moléculas construídas · Ferramentas químicas (botões originais) · Propriedades dos elementos (ficha do átomo ou elemento na mira, com configuração eletrônica) · Configurações · Calibração do controle · Tutorial · Sair do VR. Há também um botão "Menu" na barra de cima, para controles sem D.

**Conforto.**
- Aceleração suave e freada rápida.
- Escurecimento das bordas ao andar e teleporte com escurecimento curto.
- Opção "reduzir estímulos" (também segue `prefers-reduced-motion`).
- Em pé ou sentado; brilho do fundo.
- Painéis presos ao corpo e avisos que seguem a cabeça com calma.
- Aviso para girar o celular na horizontal; tela cheia, paisagem e tela sempre acesa quando o navegador deixa.

**Qualidade.** O VR usa a mesma escolha "Qualidade gráfica" do laboratório, mostrada no óculos como Econômico · Equilibrado · Alto. No modo Automático, baixa o nível acima de ~24 ms por quadro e só sobe abaixo de ~14 ms, depois de um tempo. Os níveis **cortam efeitos antes de resolução** (seção 10): MSAA da lente, supersampling do texto, filtragem anisotrópica, detalhe das esferas distantes e número de rótulos. A imagem fica sempre perto da resolução real da tela. No VR não há limite de 30 quadros por segundo. A química nunca depende do nível.

## 5. Verificação

| Verificação | Resultado |
|---|---|
| `npm run test:vr` + testes do laboratório | 45/45 |
| `npm run test:vr-navegador` (5 roteiros, Chrome sem tela) | **228/228** |
| Suíte do site (`node --test`) | 458 testes; as mesmas 7 falhas que já existiam antes do VR, em outros laboratórios |
| `npm run seguranca` | 14/14; HTML sem escape: 0 acima da linha de base |
| Modo padrão antes × depois do VR (água + benzeno, mesma câmera) | captura idêntica pixel a pixel numa rodada; na outra, diferença igual à de duas capturas da mesma versão |

O que os roteiros de navegador cobrem:

1. **Entrada:** escolha, memória da visita, preparação, estéreo com sensores simulados, mira, recentrar, retrato, tela cheia, saída, olhar arrastando, WebXR simulado.
2. **Controle:** Gamepad API, teclado e toque; calibração; andar, teleporte e parado; L1; avisos.
3. **Laboratório:**
   - sem sala; painéis espelhados;
   - água montada pela tabela e pela janela de ligação (H₂O, 104,5°);
   - Molécula, dipolos, modos, Exibir, câmera, Exemplos, Desfazer, ferramentas;
   - C, D, B; teleporte; saída com a água no computador.
4. **Menu:**
   - as 9 opções e o botão Menu;
   - Elementos disponíveis, Propriedades, Ferramentas;
   - Configurações aplicadas e guardadas; qualidade ligada ao seletor do laboratório;
   - calibração com troca do A e restauração; tutorial.
5. **Completo:**
   - celular Android simulado (paisagem, sensores, toque = A, nível Baixo);
   - só teclado; atalhos do laboratório de volta ao sair;
   - entrar e sair 4 vezes sem sobras nem crescimento de memória;
   - texturas liberadas;
   - WebXR com menu e troca de resolução;
   - acessibilidade da escolha e da preparação (diálogo, título, foco preso, Esc, rótulos).

**Medidas no Chrome sem tela.** Água + benzeno, 15 átomos, nível Baixo, GPU por software (SwiftShader). Os tempos de GPU **não** representam um celular real; os de CPU, sim, em ordem de grandeza.

| Medida | Valor |
|---|---|
| Atualização por quadro (mira, painéis, controle; CPU) | mediana 0,6 ms; p95 2,0–2,8 ms |
| Envio dos comandos de desenho por olho (CPU) | mediana 0,3 ms |
| Texturas na GPU com os painéis abertos | ~47 MB |
| Texturas que sobram depois de sair (4 idas) | 0 MB |
| Reenvio de texturas com a cena parada (2 s) | nenhum |
| Memória JavaScript após 4 idas ao VR | 7,1 → 7,7 MB |

**Correções feitas nesta etapa:**
- Cada ida ao VR deixava as texturas dos painéis na placa de vídeo (320 MB depois de 5 idas). Agora tudo o que o VR cria na GPU é apagado ao sair.
- Os programas de shader passaram a ser compilados uma vez por motor e compartilhados (antes, um por painel), o que acelera a entrada no VR.
- A preparação não prendia o Tab no diálogo, e o Esc parava de funcionar depois disso. Agora segue o mesmo padrão da tela de escolha.

## 6. Dispositivos testados

| Ambiente | Situação |
|---|---|
| Chromium 158 sem tela (Linux, SwiftShader), janela de computador | testado (todas as verificações acima) |
| Celular Android simulado no mesmo Chromium (915 × 412, paisagem, toque, identificação de Chrome Android, sensores por `deviceorientation`) | testado em simulação |
| WebXR simulado (sessão, espaços `local` e `local-floor`, camadas, quadros) | testado em simulação |
| Celular Android real + VR Box + controle Bluetooth | **não testado**: não havia aparelho no ambiente |
| Meta Quest (navegador do Quest) | **não testado** |
| iPhone (Safari) | **não testado**. Sem WebXR, o site usa o estéreo próprio com os sensores, depois da permissão pedida no toque em "Entrar" |

## 7. Limitações

- **Nenhum aparelho real foi testado.** Sensores, controle e WebXR foram simulados. Detalhes que só aparecem no aparelho podem precisar de ajuste: deriva dos sensores, códigos de botões de cada controle, curvatura das lentes de cada VR Box e desempenho de GPUs fracas.
- **O texto dos painéis tem resolução limitada** pela textura (1 a 3,4 mil pixels de largura). Em celulares de tela pequena, letras menores podem ficar pouco nítidas, e a correção usual é aproximar-se do painel. O tamanho das moléculas pode ser ajustado.
- **Campos de texto e seleção do laboratório não aparecem no óculos** (busca e filtro da tabela, seletores): o espelho pula `input` e `select`. As funções essenciais têm alternativa por botões, e a qualidade gráfica está nas Configurações do VR.
- **A "suavização" da cabeça, citada no plano, ficou de fora.** A cabeça já vem filtrada pelo sensor e o transporte dos átomos já é suavizado.
- **Sem controle e sem sensores** (computador), o VR serve só para teste: olha-se arrastando o mouse.
- **O botão Power** nunca é usado, porque não chega ao navegador.

## 8. Pendências

1. **Teste num aparelho real** (o mais importante). Roteiro sugerido:
   - Chrome Android, site publicado, celular na horizontal no VR Box, controle no modo jogo.
   - Entrar no VR, recentrar, mirar o O, montar a água e conferir o ângulo.
   - Abrir o menu D e o tutorial; calibrar se algum botão não responder.
   - Andar 1 minuto e anotar enjoo, nitidez e travamentos.
2. Se possível, repetir no Quest (WebXR com controles rastreados).
3. Ajustar, com o resultado:
   - os padrões das lentes (`k1`, `k2`, IPD);
   - o tamanho da fonte dos painéis;
   - os limites da qualidade automática.
4. Opcional: levar o modo VR a outros laboratórios 3D do site, com a mesma pasta `vr/` como base. Isso exigiria uma `api` equivalente em cada laboratório.

## 9. Como rodar os testes

```
npm run test:vr              # sem navegador
npm run test:vr-navegador    # navegador; precisa do Playwright (fora das dependências do site):
                             # npm i --no-save playwright && npx playwright install chromium
npm run seguranca
```

## 10. Otimização de nitidez (15/12/2026, versão `construcao-20261215-7`)

**Auditoria (antes).** Celular simulado com tela real (915 × 412 px CSS, densidade 2,625, 1.201 px por olho = 14,1 px/grau):

| Causa | O que acontecia |
|---|---|
| Resolução por olho | No nível Baixo, o canvas tinha 1 px por px CSS: **457 px por olho (5,4 px/grau)**, ampliados 2,6× pelo navegador. Era a principal causa do borrão. O palco ainda limitava a densidade a 2× em qualquer nível |
| Correção da lente | Desligada no Baixo (imagem deformada no VR Box). Quando ligada, a imagem intermediária tinha o tamanho do olho, mas a correção amplia o centro ~13%: borrão no centro da visão |
| Antisserrilhado | O canvas tem MSAA, mas o caminho com lente desenhava numa textura sem antisserrilhado: ligações e bordas serrilhadas |
| Texto dos painéis | Textura com ~2× mais texels que a tela; o mipmap trilinear misturava níveis e amolecia as letras. Sem filtragem anisotrópica (o aparelho oferece 16×). Alfa não pré-multiplicado: franjas escuras nas bordas dos mipmaps |
| Tamanho do texto | Corpo dos painéis com ~0,8° de altura (abaixo do confortável, ~1°) |
| WebXR | Resolução 0,7× (Baixo) e 0,85× (Médio) da recomendada pelo navegador |
| Linha mista | "O · Angular · sp³" aparecia colado ("OAngularsp³") no painel Molécula |
| Esferas e ligações | Facetação abaixo de 1 px (não era causa); instanciadas desde o início. Faltava LOD por distância |
| Iluminação | O mesmo shader do computador; sem regiões pretas puras; o "estouro" medido nos painéis é o papel claro (#fbf8f2), não luz estourada. Mantida sem mudança, para preservar a identidade visual |

**Correções.**

- **Resolução:** densidade do canvas até a real da tela: Econômico 2×, Equilibrado 2,5×, Alto 3× (no celular de teste, 10,8 / 13,5 / 14,1 px/grau). O WebXR nunca fica abaixo de 1× (Alto até 1,2×, sem passar da resolução nativa). Como último recurso, se nem o Econômico segurar a fluidez, a densidade desce para 1,6× e volta quando houver folga (antes eram 1×).
- **Lente:** a correção fica ligada em todos os níveis. A imagem do olho é feita maior que a área da tela, na mesma proporção em que a lente amplia o centro, então no centro da visão 1 pixel da imagem = 1 pixel da tela.
- **MSAA na lente:** 4× no Alto e 2× no Equilibrado, com profundidade de 16 bits. Um único buffer serve aos dois olhos e é resolvido por `blitFramebuffer`.
- **Texto:**
  - textura com alfa pré-multiplicado;
  - filtragem anisotrópica (8× / 4× / 2×);
  - supersampling 2×2 em grade girada no shader (Alto e Equilibrado), cada amostra um nível de mipmap mais fino: nitidez de textura no tamanho certo, sem cintilar ao mover a cabeça;
  - letra mínima de 25 px nos painéis espelhados e painel da categoria um pouco mais perto (1,85 m): corpo do texto com ~1° de altura;
  - linhas mistas desenhadas lado a lado.
- **Rótulos dos átomos:** a mesma amostragem nítida e o alfa pré-multiplicado.
- **LOD das esferas (só no VR):** pelo tamanho no campo de visão, perto 40×26 segmentos, médio 24×16, longe 14×9. O nível de qualidade antecipa a troca.
- **WebXR no Econômico:** foveação fixa (só no Quest), que reduz pixels na periferia da lente em vez de reduzir a resolução.
- **O que não se aplica:**
  - compressão de texturas: os painéis são desenhados em tempo real a partir da página, e comprimi-los a cada mudança custaria mais do que economiza;
  - sombras: já são manchas instanciadas, a forma mais barata;
  - carregamento progressivo: a pasta `vr/` só é baixada ao escolher o VR, e cada textura só é enviada à GPU quando o painel aparece.
- **Defeito antigo corrigido (também no computador):** trocar de exemplo ou limpar a bancada antes da animação dos pares iônicos (NaCl, MgCl₂, Na₂O) gerava um erro, porque a transferência de elétrons agendada procurava átomos que já não existiam.
- **Teste:** o runner `rodar.mjs` espera o servidor por conexão TCP. O `fetch` local era tomado pelo auditor de segurança como origem externa.

**Resultado (depois), mesmo celular simulado e mesmas poses.** A nitidez abaixo é a energia média do gradiente num recorte de 520 × 420 px do centro de cada olho; maior = mais nítido.

| Pose | Antes | Econômico | Alto |
|---|---|---|---|
| Tabela periódica | 75 | 115 (+53%) | 107 |
| Molécula (água) | 47 | 67 (+42%) | 84 (+78%) |
| Barra de cima | 57 | 77 (+35%) | 94 (+65%) |

Na tabela, o Alto mede um pouco menos que o Econômico. A explicação provável é que o MSAA e o supersampling do Alto suavizam o serrilhado das bordas, que a medida também conta como "detalhe". Nas capturas, as letras do Alto são as mais limpas.

- **Movimento da cabeça:** entre poses a 0,25° de distância, a nitidez varia 1,5%, ou seja, sem cintilação.
- **Dois olhos:** diferença de 1,7%.
- **Modo do computador:** idêntico ao site de antes do VR, pixel a pixel.

**Custo, memória e limites:**

| Nível | Canvas | Imagem da lente por olho | MSAA | Memória de vídeo estimada* |
|---|---|---|---|---|
| Econômico | 1830 × 824 | 1039 × 935 | — | ~100 MB |
| Equilibrado | 2288 × 1030 | 1298 × 1169 | 2× | ~147 MB |
| Alto | 2402 × 1082 | 1363 × 1228 | 4× | ~176 MB |

\* Teto: conta o MSAA 4× do próprio canvas (~46–79 MB), que o Chrome do Android costuma resolver no chip, sem alocar memória. As texturas dos painéis ocupam ~47 MB, e tudo sai da GPU ao fechar o VR.

- **Custo de desenho:** sobe com os pixels. No Chrome sem placa de vídeo (SwiftShader, só comparativo), o quadro passou de ~19 ms (imagem pequena e borrada) para ~47–60 ms no Econômico.
- **Num celular real**, desenhar na resolução da tela é o custo normal de qualquer app de VR. A qualidade automática começa no Econômico no celular e só sobe com folga.
- **Ainda não testado em celular real nem no Quest.** Os valores de lente (`k1`, `k2`) e de foveação podem precisar de ajuste no aparelho.

## 11. Correção: chão piscando num olho (16/12/2026, versão `construcao-20261215-8`)

No estéreo do site com correção de lente, o segundo olho desenhado limpava a sua imagem com a escrita de profundidade ainda desligada pelo último desenho do primeiro olho. O `clear` do WebGL respeita essa máscara, então a profundidade não era limpa e o chão desse olho disputava o teste de profundidade com o chão do outro olho. Com a vibração natural dos sensores do celular, a área perdida mudava a cada quadro: piscada só num olho.

| Teste (mesmo quadro, olho a olho) | Primeiro olho | Segundo olho |
|---|---|---|
| Antes (Equilibrado / Econômico) | 0% | 10,7% / 6,7% de pixels errados no chão |
| Chão com cor lisa, sem iluminação | 0% | continua (não é o shader) |
| Sem lente e MSAA | 0% | 0% (o defeito está no caminho da lente) |
| Sem sombras nem anel sobre o chão | 0% | continua (não é z-fighting) |
| Plano próximo 0,03 → 0,05 | 0% | continua |
| **Depois da correção** (3 níveis) | 0% | **0%** |

A correção é `gl.depthMask(true)` antes do `clear` de cada olho (uma linha em `vr/sessao.js`). O WebXR e o estéreo sem lente já limpavam corretamente. Pela ordem do código, o olho afetado era o desenhado em segundo, a metade direita da tela. Vale confirmar no aparelho que a piscada sumiu também no olho em que foi vista.

## 12. Controle VR Box: A pega o átomo, 360° anda, testar o controle (18/12/2026, versão `construcao-20261218-1`)

Pedido do proprietário: compatibilidade completa com o controle Bluetooth do VR Box, com o ponto branco como mira e o A como "pegar e soltar". O proprietário escolheu manter o mapeamento publicado (B cancela, C tabela, D menu, @ modo de andar, L1/R1 = Pular/Shoot), corrigir o A, fazer o 360° andar sempre e mover só o átomo segurado.

| Comportamento | Como ficou |
|---|---|
| Segurar A num átomo | Pega na hora (ferramenta Ajustar átomo no VR). O átomo fica preso ao ponto branco, na distância em que foi pego ou na fixa (Configurações), com suavização de 70 ms e sem salto ao pegar |
| Mexer a cabeça / andar | O átomo acompanha a direção da cabeça; o 360° anda e leva o átomo junto. Não atravessa átomos não ligados; não sai da área de 24 Å; não desce abaixo da grade |
| Átomo ligado | Só ele se move; com um vizinho, gira em volta dele mantendo o comprimento da ligação |
| Soltar A | Fica exatamente onde foi solto (verificado 1,5 s depois); as regras de geometria do laboratório continuam valendo |
| Toque rápido em A | Clique do laboratório (seleciona; dois átomos seguidos abrem a janela de ligação) |
| B durante o movimento | Tudo volta à posição anterior; nenhum passo no Desfazer; ligações intactas |
| A sem alvo | Nada acontece |
| 360° | Anda nos modos Contínuo e Teleporte; Parado avisa "pressione @" |
| Eixos parados em ±1 | Ignorados até passarem pelo centro (não seguram mais uma direção) |
| Conexão | "Controle VR Box conectado" / "Controle desconectado" dentro do óculos |
| Dicas | Faixa discreta abaixo da visão, conforme o que está na mira; desligável |
| Testar o controle | Desenho do controle com os botões acendendo, modelo, botões e eixos, botões inexistentes, teste do A (pressionado/segurando/soltou, contagem 1:1), calibrar e restaurar |

Verificação: `npm run test:vr` 28/28 e `npm run test:vr-navegador` 287/287, com o novo roteiro `navegador/6-botao-a.mjs` (54 verificações, incluindo o teste principal do pedido com carbono, oxigênio e hidrogênio). Não feito: os "4 modos de interação" (o papel dos botões ficou o publicado). Pendente: teste no celular com o VR Box real — em especial, conferir na tela "Testar o controle" quais eixos o 360° usa e se algum eixo aparece como "parado, ignorado".

**Atualização (18/12/2026): trava do "voltar".** No celular, o B do controle em modo jogo chegava como "voltar página" e o aluno saía do site. Da preparação até sair do VR, o voltar fica no site e vale como B (`vr/trava-voltar.js`); fechar a aba pede confirmação. A página não consegue bloquear volume, liga/desliga nem a troca de modo do controle. A calibração passou a reconhecer na hora um botão apertado logo que a tela abre.

## 13. Esquema de dois botões (18/12/2026, versão `construcao-20261218-3`)

Para controles em que só dois botões chegam ao navegador (A e Pular), o laboratório VR passou a usar por padrão um esquema de **dois botões** mais uma **barra de comandos virtual**, tudo acionado com a mira (o ponto branco do centro da visão). O "Controle completo" continua disponível em Configurações → Botões do controle.

| Entrada | Função |
|---|---|
| A | Abre e fecha menus: nenhum menu → abre o principal; submenu → volta ao principal; principal → fecha. Nunca pega, solta nem cancela átomos. |
| Pular (ou toque do VR Box / select do WebXR) | Clique universal: botão de painel na mira; senão pega/solta (alternando) o átomo ou o elemento da tabela; senão, o chão (teleporte). |
| Barra de comandos | Aproximar, Afastar, Girar ◀▶, Centralizar, Reiniciar vista; Adicionar/Remover elemento, Criar/Remover ligação, Tipo da ligação, Desfazer, Refazer, Cancelar; Tabela, Ferramentas, Informações, Geometria, Polaridade, Menu, Esconder barra. |

Um aperto vale uma ação (detecção de borda com intervalo mínimo de 180 ms). Levando um átomo, apontar para um botão da barra e usar Pular aciona o botão sem soltar o átomo (assim o Cancelar funciona). Verificação: `test:vr` 36/36 e `test:vr-navegador` 338/338, com o roteiro `navegador/7-dois-botoes.mjs` cobrindo os 18 cenários do pedido (inclusive construir uma ligação C–H só com A e Pular).

## 13. Otimização do modo VR Box (21/12/2026, versão `construcao-20261221-4`)

**Escopo.** Só a Construção molecular tem modo VR no site; nenhum outro laboratório tem. O site não usa React nem Three.js, então os itens do pedido sobre eles não se aplicam.

**Como foi medido.** Chrome sem tela, celular simulado (915 × 412, densidade 2,625, CPU 4× mais lenta), nível Econômico, mesmas cenas nas duas versões. O tempo de imagem vem de GPU emulada por software: serve só para comparar versões, não é o de um celular.

### Problemas encontrados e correções

| Problema | Causa | Correção |
|---|---|---|
| A qualidade automática nunca subia em telas de 60 Hz | Exigia quadros abaixo de 14 ms; a 60 Hz eles duram 16,7 ms | `Ritmo` (conforto.js): folga = manter o ritmo da tela. Subir é tentativa; se piorar, volta e espera o dobro. Usa o tempo da GPU quando o navegador informa |
| Tranco ao passar o olhar pelos menus | Cada botão mirado redesenhava o painel e reenviava a textura (até 5 MB) | Realce desenhado por cima, na GPU; no máximo uma textura enviada por quadro |
| Cristais e forças pesados | Cada traço das linhas tracejadas era montado na CPU a cada quadro | `vr/tracos.js`: uma instância por linha; a GPU recorta os traços |
| Um desenho por rótulo e por olho | Rótulos sem instanciamento | Todos os rótulos em até 2 desenhos por olho; rótulo novo envia 0,1 MB em vez do atlas de 16 MB |
| Geometria enviada duas vezes por quadro e com a capacidade inteira | O segundo olho repetia o envio | Um envio por quadro, só das instâncias em uso |
| Trocas de imagem entre os olhos | A tela era reaberta entre um olho e outro | Duas imagens e uma única passada na tela; profundidade descartada (`invalidateFramebuffer`) |
| ~15 buscas na página por quadro | Estado dos botões lido do documento | Observador: lê só quando a página muda |
| Tela apagava depois de trocar de app | A trava da tela não era pedida de novo | Pedida de novo ao voltar |
| MSAA inválido depois de perder a placa de vídeo | Recurso antigo reaproveitado | Recriado; se a placa não voltar em 8 s, sai com aviso e a bancada intacta |
| Saltos de perspectiva e de escala | Girar, centralizar e mudar o tamanho eram instantâneos | Escurecimento curto e tamanho em ~¼ s (instantâneos em "Calmo") |

### Interface e controle
- **Visão limpa** (padrão): começa só com o experimento. O A abre o menu onde o aluno olha e fecha o que estiver aberto; levando um átomo, o A não faz nada, os painéis saem da frente e aparece só o CANCELAR. Ajustes → Painéis: Sim traz os painéis fixos.
- Menu com 12 opções; Ajustes em duas páginas com botões maiores. Calibrar o controle foi para dentro de Ajustes.
- **Níveis:** Econômico, Equilibrado e Qualidade, automáticos ou escolhidos na preparação e em Ajustes. O nível que o aparelho sustentou fica guardado. No Econômico, o alívio gradual reduz só a imagem dos olhos (100%, 88%, 76%).

### Resultado

| Medida (Econômico) | Antes | Depois |
|---|---|---|
| Cristal de NaCl, JavaScript por quadro (mediana / p95) | 12,2 / 17,0 ms | 4,1 / 6,3 ms |
| Olhar varrendo os painéis, JavaScript p95 | 28,5 ms | 10,1 ms |
| Cristal, dados enviados à GPU por quadro | 834 KB | 21 KB |
| Benzeno na abertura padrão, chamadas à GPU por quadro | 1246 | 430 |
| Abertura padrão, tempo de imagem (GPU emulada) | 79–92 ms | 57–68 ms |
| Nitidez da tabela no Econômico (energia do gradiente) | 306 | 381 (+25%) |
| Texturas ao entrar / em uso | 34 / 73 MB | 13 / 50 MB |
| Abrir a preparação em 4G lento | 1,99 s | 1,84 s |

- **Uso prolongado** (18 mil quadros, 5 min a 60 por segundo): memória 6,5 → 6,6 MB, tempo por quadro igual no começo e no fim. Seis entradas e saídas: 0 MB de textura restante.
- **Ganho pequeno:** o carregamento, limitado pelo tamanho dos arquivos. O tempo de imagem com todos os painéis à vista ficou parecido com o de antes.
- **Química:** nenhum cálculo mudou. A geometria já parava de calcular ao chegar ao equilíbrio.
- **Não medido:** FPS, temperatura, bateria e conforto num celular com VR Box.
- Verificação: `test:vr` 43/43; `test:vr-navegador` com o novo roteiro `8-visao-limpa.mjs`; laboratórios 60/60; segurança 14/14.
