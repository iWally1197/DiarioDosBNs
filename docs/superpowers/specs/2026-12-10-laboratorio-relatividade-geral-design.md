# Laboratório de Relatividade Geral — desenho

Aprovado pelo proprietário em 10/12/2026 ("sim"). Pedidos de origem: "Missão: construir o Laboratório Interativo de Relatividade Geral" (20 seções) e "Sistema avançado de construção do universo por arrastar e soltar" (13 seções). Pedido de forma: **3 etapas, para garantir que a física esteja correta.**

## 1. Intenção

Um laboratório em `/laboratorio-relatividade-geral/` ("Laboratório de Relatividade Geral — Construa seu próprio universo") em que o estudante monta sistemas astronômicos em 3D, vê uma representação honesta da geometria gravitacional e investiga geodésicas, buracos negros, relógios, lentes e ondas gravitacionais com números calculados por modelos testados. A experiência de construção imita a da construção molecular: pegar no catálogo, arrastar até o espaço e soltar. **Arrastar significa posicionar; soltar significa inserir no universo.**

## 2. Objetivos, não objetivos e anti-objetivos

**Objetivos.** Física correta e testada antes de qualquer desenho; tudo o que aparece como resultado vem de um modelo identificado (solução exata, aproximação, analogia visual ou ilustração); aprendizagem por investigação (Compreender → Experimentar → Interpretar, em 3 níveis); 15 experimentos prontos; funcionar em computador e celular, com acessibilidade.

**Não objetivos.** Resolver as equações de Einstein para vários corpos; simular a fusão de buracos negros ou estrelas de nêutrons; cosmologia (expansão do universo) nas lentes; física de colisões; acoplamento spin–órbita.

**Anti-objetivos (fracasso mesmo que "funcione").** Malha que afunda como membrana material sem aviso; números inventados em gráficos ou tensores; efeito visual no lugar de cálculo; corpo em posicionamento influenciando a física, nem que seja por um quadro; fusão animada apresentada como solução numérica.

## 3. Restrições do site

- Site estático, sem build; módulos ES; CSP rígida (scripts só de `'self'` e `https://esm.sh`); cada página existe duas vezes (raiz e pasta); navegação só pelo gerador (`node ferramentas/navegacao.mjs`); `?v=` novo a cada mudança.
- 3D no motor WebGL2 próprio (`/cosmos/engine.js`) e nos recursos de `laboratorio-quimica-modelos-atomicos/gl.js`. **Sem Three.js** (exigiria biblioteca servida pelo site, SBOM e aprovação; nada aqui precisa dele). Qualidade Alto/Médio/Baixo com `laboratorio-3d/qualidade.js` e `ciclo.js`.
- Física em módulos puros com testes `node:test` ao lado (regras da Skill `physics-engineer`).
- Registro de uso dos laboratórios tem lista fixa no banco: entrar no menu exige uma migração pequena, aprovada pelo proprietário no Supabase (Etapa 3).
- Publicação: commits normais na `main`; o laboratório só aparece no menu, no catálogo e na busca quando o proprietário o publicar no painel.

## 4. Abordagens consideradas para as 3 etapas

| Abordagem | Como fica | Troca |
|---|---|---|
| **Em camadas (escolhida)** | 1: física validada, sem tela · 2: laboratório 3D e construtor · 3: experimentos, aprendizagem, integração e auditoria | Nada visível na Etapa 1; em troca, a física é conferida antes de qualquer desenho depender dela |
| Em fatias | Cada etapa entrega um grupo de fenômenos completo (física + 3D + texto) | Mostra algo antes, mas um erro de física achado depois obriga a refazer cena e textos |

O proprietário pediu as 3 etapas justamente para garantir a física; a ordem em camadas atende isso diretamente.

## 5. Decisões de física

### 5.1 Unidades e constantes
- SI na borda de todos os módulos. Dentro do integrador de geodésicas, unidades geométricas (G = c = 1; comprimento em M = GM/c², tempo em GM/c³), convertidas por funções nomeadas.
- G = 6,67430·10⁻¹¹ m³ kg⁻¹ s⁻² (CODATA 2018); c = 299 792 458 m/s (exata); valores nominais IAU 2015 para Sol e Terra (GM☉ = 1,3271244·10²⁰ m³/s², R☉ = 6,957·10⁸ m, L☉ = 3,828·10²⁶ W, T☉ = 5772 K, GM⊕ = 3,986004·10¹⁴ m³/s², R⊕ = 6,3781·10⁶ m); UA = 149 597 870 700 m (exata); ano juliano; σ (CODATA, exata desde 2019).

### 5.2 Modelos por parte

| Parte | Modelo | Natureza |
|---|---|---|
| Construtor (vários corpos) | Gravitação de Newton (Verlet de velocidade) **ou** Newton + correção pós-newtoniana de 1ª ordem (equações de Einstein–Infeld–Hoffmann, Dormand–Prince 5(4) adaptativo) | Aproximação de campo fraco, identificada na tela |
| Partículas e fótons perto de um buraco negro ou corpo compacto | Métricas exatas de Schwarzschild e Kerr em coordenadas cartesianas de Kerr–Schild (regulares nos polos e no horizonte); equação geodésica com símbolos de Christoffel obtidos por diferenciação automática da métrica; Dormand–Prince 5(4) | Solução exata da métrica, integrada numericamente; conferida por E, L_z, constante de Carter e normalização |
| Fótons no construtor, longe de corpos compactos | Campo fraco: aceleração transversal −2∇⊥Φ (desvio 4GM/(c²b)) | Aproximação |
| Malha, "superfície espacial embutida" | Paraboloide de Flamm (exato para um corpo; interior de densidade uniforme); com vários corpos, soma de perfis | Exata para um corpo / analogia visual para vários |
| Malha, "curvatura gravitacional" e "intensidade do campo" | Φ/c² e \|∇Φ\| (parte temporal da métrica em campo fraco) | Aproximação |
| Tensores no Centro de Controle | Métrica, Christoffel, Riemann, Ricci, escalar de Ricci e Kretschmann calculados numericamente para Schwarzschild e Kerr; no construtor, só o tensor de maré de campo fraco | Exato (numérico) / aproximação |
| Lente gravitacional | Lente pontual delgada (campo fraco), distâncias em espaço plano | Aproximação |
| Sombra e anel de fótons | Traçado de raios nulos; silhueta de Kerr pela curva crítica de Bardeen | Exata |
| Disco de acreção | Ilustração (gradiente de temperatura, Doppler e desvio para o vermelho aproximados) | Ilustração, avisada |
| Binárias e ondas gravitacionais | Peters–Mathews (quadrupolo): encolhimento da órbita, frequência e amplitude; Ṗ de órbitas excêntricas só como número | Aproximação; a fusão não é simulada |
| Relógios | √(1 − r_s/r) (estático), √(1 − 3GM/(c²r)) (órbita circular); no construtor, 1 + Φ/c² − v²/(2c²) | Exata / aproximação |
| Estrelas e corpos compactos | L = 4πR²σT⁴; densidade média; cor de corpo negro (CIE 1931); anã branca pela relação massa–raio de Nauenberg (1972), limite de Chandrasekhar; estrela de nêutrons com raio 10–14 km e massa máxima dependente da equação de estado (avisado) | Relações exatas + ajustes empíricos declarados |
| Colisões no construtor | Fusão perfeitamente inelástica (conserva massa e momento), instante de contato resolvido | Simplificação declarada |
| Nebulosas, aglomerados, galáxias | Cenário, fora da dinâmica | Ilustração, avisada |

### 5.3 Escala
Distâncias na proporção real. Raios dos corpos e profundidade da malha ampliados por fatores mostrados na tela (o raio de Schwarzschild da Terra é ≈ 9 mm). A ampliação visual nunca altera números.

### 5.4 Contrato "posicionar não é inserir"
O mundo físico (`MundoFisico`) só contém corpos ativos. O objeto em arraste vive na camada de interface e nunca entra no mundo. Mover um corpo inserido: retirar do mundo (com cópia do estado), posicionar, devolver uma única vez; cancelar devolve o estado anterior intacto. A simulação pausa durante a edição. Testes provam que o mundo evolui de forma idêntica, bit a bit, com ou sem um objeto em posicionamento.

### 5.5 Validação (Etapa 1)
Testes independentes contra resultados conhecidos: r_s do Sol (2,953 km); esfera de fótons 3GM/c²; órbita circular estável mais interna 6GM/c²; parâmetro de impacto crítico 3√3 GM/c²; Christoffel de Schwarzschild igual aos do livro; Ricci nulo e Kretschmann igual à forma fechada (Schwarzschild e Kerr); horizontes, ergosfera, órbitas de fótons e ISCO de Kerr (Bardeen–Press–Teukolsky); periélio de Mercúrio (42,98″/século) e precessão numérica = integral elíptica exata; desvio da luz no Sol (1,75″) e desvio numérico = quadratura exata; relógios do GPS (Ashby 2003: 4,4647·10⁻¹⁰); Ṗ do pulsar de Hulse–Taylor (−2,40·10⁻¹²); Einstein–Infeld–Hoffmann = aceleração relativa de dois corpos de Blanchet (2014) e precessão 6πGM/(c²a(1−e²)) para várias razões de massa; conservação da energia de 1PN com erro que cai como c⁻⁴; limite newtoniano; raio de Einstein; contrato de posicionamento.

## 6. Arquitetura

```
laboratorio-relatividade-geral/
  fisica/          módulos puros + testes (Etapa 1)
  cena/            desenho WebGL2: universo, malha, corpos, buracos negros, fantasma de posicionamento (Etapa 2)
  ui/              construtor, Meu Universo, propriedades, Centro de Controle, arrastar e soltar (Etapa 2)
  experimentos/    15 experimentos, Aprenda Investigando, gráficos e CSV (Etapa 3)
  index.html + laboratorio-relatividade-geral.html (raiz)
```
Controladores de interação (nomes do pedido adaptados): `ArrasteControlador`, `Posicionamento`, `FabricaCorpos`, `RegistroCorpos`/`MundoFisico`, `Camera`, `Interacao`. O desenho só lê o estado; a física roda em passo fixo desacoplado do quadro (com limite de subpassos) e, se pesar, num Web Worker.

## 7. Etapas e critérios de saída

1. **Física validada (sem tela).** Todos os módulos de `fisica/` e seus testes passando; relatório com valores calculados × referências; `npm run test:relatividade`.
2. **Laboratório 3D.** Página, universo, malha nos 6 modos, Construtor do Universo com arrastar e soltar (todo o segundo pedido), Meu Universo, propriedades, Schwarzschild e Kerr, lançamento de partículas e fótons, Centro de Controle Científico, qualidade e recuperação sem WebGL2. Saída: a tela mostra o que o modelo calcula (posições, raios, horizontes) e os 10 testes do pedido de arrastar e soltar passam no navegador.
3. **Experimentos e aprendizagem.** 15 experimentos, Aprenda Investigando (3 níveis), relógios, lentes, binárias com gráficos, Newton × Einstein, gráficos com zoom, leitura e CSV, acessibilidade, menu/catálogo/tópicos/migração, auditoria científica independente (Skill `scientific-validator`).

Ao fim de cada etapa: relatório e espera do "continue" do proprietário.

## 8. Decisões deixadas a quem implementa
Tolerâncias numéricas (justificadas nos testes), formato interno dos estados, nomes de funções, organização interna dos arquivos, valores típicos dos modelos do catálogo (com fonte), detalhes visuais dentro do sistema de design.
