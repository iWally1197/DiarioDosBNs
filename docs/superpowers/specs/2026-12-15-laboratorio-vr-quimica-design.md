# Laboratório de Química VR — design

Pedido do proprietário em 15/12/2026: "PROJETO: LABORATÓRIO DE QUÍMICA VR — DIÁRIO DOS BNS" (14 seções). Aprovado em 15/12/2026: **opção A** (escolha Padrão × VR ao abrir o laboratório de Construção molecular) e a estratégia apresentada.

## Intenção

O aluno coloca o celular num VR Box, segura um controle Bluetooth, entra no laboratório de Química, olha a tabela periódica sobre a mesa, mira o oxigênio com o ponto branco, segura A, leva o átomo até a área de construção e solta. Repete com o hidrogênio e monta a água em 3D. O uso típico é em sala, com celulares Android comuns e VR Box baratos: desempenho e "funcionar sem configurar" valem mais que efeitos.

## Objetivos

- Uma segunda modalidade (VR) do laboratório "Construção e análise molecular 3D", na mesma página e sobre a mesma infraestrutura: mesma bancada (`quimica/bancada.js`), mesmas regras de ligação (`quimica/regras.js`), mesma geometria (`quimica/geometria.js`), mesmo desenho dos átomos (`render/palco.js`), mesmos dados dos 118 elementos (`elementos.js`).
- Estéreo: WebXR `immersive-vr` quando existir (Chrome Android com runtime Cardboard, navegador do Quest); senão, estéreo próprio com os sensores do celular.
- Ponto branco central com raycasting e destaque; tabela periódica como painel 3D sobre a mesa; transporte com A segurado; painel de ligação em 3D; menu (D); tabela (C); BNS VR Controller com calibração e remapeamento; conforto; qualidade adaptativa.

## Não-objetivos

- Não reconstruir nem duplicar o laboratório; não substituir a tabela lateral, a bancada, os modelos ou as ferramentas.
- Não mexer nos outros laboratórios (Tabela periódica, Modelos atômicos, Experimentos atômicos e todos os de Física).
- Não adotar Three.js, React Three Fiber, Drei ou Rapier (exigiriam redesenhar todos os objetos; a cópia baixada fica fora do repositório).

## Antiobjetivos (seria um fracasso mesmo "funcionando")

- Interface que só aparece, sem estar ligada à bancada real (`b`, `S`, `colocarAtomo`, `aplicarOpcao`).
- Modo padrão com qualquer mudança de comportamento.
- Átomo grudado na cabeça, aceleração brusca, texto ilegível nas lentes.

## Restrições

- Site estático, sem build; CSP com scripts só de `'self'` e `https://esm.sh` (nenhuma origem nova).
- Duas cópias de cada página; versão `construcao-…` trocada em todas as importações, nas duas páginas e em `pagina.test.mjs`.
- HTML não aparece dentro do headset: todo texto do modo VR é desenhado em textura (Canvas 2D → WebGL). Exceção consciente à regra "rótulos em HTML" do especialista 3D.
- Sem celular nem VR Box no ambiente de desenvolvimento: testes no Chrome sem tela com controle, sensores e sessão simulados; o teste no aparelho é do proprietário.

## Abordagens consideradas

1. **Camada VR sobre o palco existente, no motor do site (escolhida).** O palco passa a montar a cena uma vez e desenhar por olho; o controlador expõe suas funções a um módulo `vr/` carregado só quando o aluno escolhe VR. Reaproveita tudo; mudança pequena no código atual.
2. **Three.js com VRButton.** Pronto para WebXR, mas o laboratório desenha com o motor próprio: seria preciso refazer esferas, ligações, pares isolados, polaridade, ressonância e cristais no Three.js. Contraria a regra "não reconstruir".
3. **Página VR separada importando a química.** Duplicaria o controlador (desfazer, ligações, metais, cristais, exemplos) — contraria "não duplicar".

## Arquitetura

- **Entrada:** `laboratorio.js` importa `vr/escolha.js`, que mostra a escolha Digital padrão × VR ao abrir a página sem `?modalidade=`. A escolha vale para a visita (`sessionStorage`), como a escolha de experiência do site; `?modalidade=padrao` e `?modalidade=vr` abrem direto. Um botão "Laboratório VR" fica na linha das migalhas, ao lado de "Ver tutorial" (não tira altura da bancada). `?modo=` continua sendo o modo de análise (Geometria/Polaridade/Forças).
- **API do controlador:** `laboratorio.js` monta um objeto `api` com o estado e as funções que já existem (bancada, estado `S`, palco, `colocarAtomo`, `posicaoJunto`, `opcoesLigacao`, `aplicarOpcao`, `iniciarArraste`/`moverArraste`/`fimArraste`, `excluir`, `desfazer`, `refazer`, `limpar`, `duplicar`, `separar`, `inserirExemplo`, `definirModo`, `analisar`, `qualidade`). O VR só chama essa API; a química não sabe que existe VR.
- **Palco:** `montar` vira `preparar` (preenche os conjuntos instanciados) + `pintar` (chamadas de desenho); `desenhar` chama os dois (modo padrão idêntico). `escolher(x, y)` passa a chamar `escolherRaio(raio, tol)`. Um "dono externo" (`palco.externo`) assume o laço quando o VR está ativo.
- **Mundo VR:** metros, y para cima, piso em y = 0, aluno olhando para −z. Mesa 1,6 × 0,9 m com tampo a 0,90 m (em pé) ou 0,72 m (sentado). A bancada química (Å) vai para o tampo pela matriz `M = translação · escala` (padrão 0,07 m/Å, ajustável): o desenho existente recebe `uViewProj = P · V · M` e a câmera em coordenadas químicas (`M⁻¹ · olho`). A restrição "átomo não desce abaixo da bancada" já existente passa a valer no tampo.
- **Sessão:** `vr/sessao.js` escolhe WebXR (`immersive-vr`, espaço `local-floor` ou `local` com altura dos olhos) ou o estéreo próprio (tela cheia, paisagem, Wake Lock, metade da tela por olho, IPD ajustável, correção de lente opcional por render target + distorção radial k1/k2). Cabeça no estéreo próprio: `RelativeOrientationSensor` → `deviceorientation` → arrastar com dedo/mouse (sem sensores). Recentrar zera o giro horizontal.
- **Mira:** raio do centro da cabeça (ou do controle do Quest, quando houver). Ponto branco com contorno escuro, desenhado no mundo na distância do alvo com tamanho angular constante, nos dois olhos; anel cresce com algo na mira. Alvos: átomos (raio + tolerância), casas da tabela (área ampliada), botões dos painéis, mesa.
- **Painéis 3D:** `vr/painel.js` desenha conteúdo com Canvas 2D numa textura, mostra num quadrilátero no mundo e devolve regiões clicáveis (raio → plano → uv → região). Redesenha só quando muda.
- **Tabela na mesa:** painel inclinado que sai da borda de trás da mesa, 18 colunas + lantanídeos/actinídeos, cores por categoria (dados de `elementos.js`), símbolo e número em cada casa; cartão com nome, número, massa e categoria ao mirar. Abre e fecha com C; não acompanha a cabeça.
- **Transporte:** A segurado sobre uma casa → `S.pegando`; o átomo segue o ponto da mira com amortecimento (≈ 0,12 s), preso ao plano de colocação sobre o tampo quando a mira está na mesa e a uma profundidade ajustável quando não está; o fantasma e a linha de queda existentes mostram onde cai; sobre um átomo existente, o alvo vira ligação (`posicaoJunto`). Soltar A → `colocarAtomo`. Com alvo, abre o painel de ligação com as opções de `opcoesLigacao`; R1 confirma a "mais adequada", A confirma a mirada, B fecha.
- **Manipulação:** A segurado sobre átomo da bancada → `iniciarArraste` com a ferramenta atual (L1 alterna Mover estrutura / Ajustar átomo / Girar); o ponto vem do raio contra o plano voltado para a cabeça, como no mouse. Excluir pelo menu de ferramentas ou B segurado sobre o átomo.
- **BNS VR Controller:** `vr/entrada.js` normaliza gamepad (Gamepad API, inclusive `inputSource.gamepad` do WebXR), teclado (controles em modo teclado) e toque na tela em ações: mover (eixos), A, B, C, D, L1, R1, @. Mapa padrão + remapeamento gravado por modelo de controle (`localStorage`). Calibração: "pressione o botão para A…", mostra o que foi reconhecido, permite pular. Sem C/D/joystick: botões de olhar na borda da mesa (Tabela, Menu, Desfazer) e teleporte para pontos fixos. Power nunca é usado.
- **Menu (D):** painel 3D com Tabela periódica, Elementos disponíveis, Moléculas construídas, Ferramentas químicas, Propriedades dos elementos, Configurações, Calibração do controle, Tutorial, Sair do VR.
- **Conforto:** velocidade e suavização ajustáveis, vinheta durante o deslocamento, recentrar, teleporte, modo sentado, luz do ambiente, reduzir estímulos (sem pulsos/animações contínuas).
- **Desempenho:** reaproveita `ControleQualidade` (Alto/Médio/Baixo): resolução do canvas ou `framebufferScaleFactor`, 30 FPS no Baixo do estéreo próprio, correção de lente desligada no Baixo; painéis redesenhados só ao mudar; mira com teste analítico (sem leitura de pixels).

## Etapas (relatório e "continue" do proprietário ao fim de cada uma)

1. Entrada, sessão VR e cabeça: escolha Padrão × VR, preparação, WebXR + estéreo próprio, sensores, recentrar, IPD, lente, sala e mesa com a bancada existente, ponto branco com destaque nos átomos, saída.
2. BNS VR Controller e calibração; deslocamento por joystick e teleporte; conforto básico.
3. Tabela na mesa, cartão do elemento, transporte com A, colocação, painel de ligação (caso da água), manipulação na bancada.
4. Menu D com as 9 opções, ferramentas químicas, configurações, tutorial, qualidade adaptativa.
5. Testes completos, medição, auditoria, relatório técnico final.

## Deixado para quem implementa

Tamanhos finos (textos, casas, mira), cores do ambiente (sistema de design "Caderno de Campo"), valores padrão de distorção, ordem exata dos itens dos painéis.

## Revisão de 15/12/2026 — arquitetura visual (substitui sala, mesa e tabela sobre a mesa)

O proprietário rejeitou a sala física (bancada, paredes, teto, piso). Tudo o que acima fala de "mesa", "tampo", "sala" ou "tabela sobre a mesa" deixa de valer. A regra agora:

- **O VR é o laboratório digital do computador em escala gigante.** Fundo escuro do palco, grade do palco como chão, moléculas à frente em 0,4 m por Å (ajustável 0,15–0,8). Nenhum móvel de laboratório convencional.
- **A interface é a do computador, espelhada do DOM** (`vr/espelho.js`, `vr/plataforma.js`): barra superior, doca à esquerda, painel da categoria, ferramentas à direita, menus de Exemplos/Experimentos e a janela de ligação `#cm-pop`. Cada região desenhada aponta para o elemento real; A chama `.click()` nele. Não se escreve lógica de interface nova no VR.
- **Tabela periódica** = o painel Elementos (Mais usados + tabela completa), no tema claro do laboratório; C abre/fecha.
- **Transporte**: A segurado numa casa leva o átomo; soltar chama `colocarAtomo`; a escolha de ligação é a mesma janela `#cm-pop` do computador (R1 = mais adequada).
- **Clique num átomo** = `api.clicar` (o mesmo clique do ponteiro); segurar = arraste com a ferramenta ativa.
- **Deslocamento**: joystick num círculo ao redor das moléculas; teleporte em qualquer ponto da grade.
- **Painéis presos ao corpo** do aluno (não à cabeça); D oculta/mostra.

### Etapa 4 sobre a nova arquitetura (15/12/2026)

- **D** abre o menu do laboratório (9 opções). Com os painéis ocultos pela doca, D primeiro os mostra. Botão **Menu** na barra para controles sem D.
- Tabela periódica e Moléculas construídas abrem os painéis do próprio laboratório; Ferramentas químicas lista os botões originais; Propriedades usa os mesmos dados da tabela lateral (e `eletrosfera.js` para a configuração eletrônica).
- Configurações, calibração e tutorial existem só no VR e ficam no menu.
- Qualidade: a mesma escolha do laboratório, com metas de VR e sem limite de 30 quadros.
