# Auditoria científica — Laboratório de Relatividade Geral, etapa 3

Data: 11/12/2026 · Base auditada: `2cd3081` + alterações da etapa 3 (mesmo commit desta auditoria) · Skill: `scientific-validator`.

## 1. Inventário

| Parte | Arquivos |
|---|---|
| Modelo (novo na etapa 3) | `fisica/newton.js`, acréscimos em `fisica/orbitas.js`, `schwarzschild.js`, `relogios.js`, `ondas.js`, `campo.js`, `lente.js`, `mundo.js` |
| Núcleo | `nucleo/registro.js` (séries medidas), `nucleo/simulacao.js` (roteiros, eventos, `lancarOrbita`) |
| Experimentos | `experimentos/catalogo.js` e `exp-espaco-tempo.js` (1, 2, 3, 11, 14, 15), `exp-compactos.js` (4–7, 12, 13), `exp-luz-tempo.js` (8–10), auxiliares `inspiral.js`, `relogios.js`, `lente.js`, `desvio.js`, `comparacao.js` |
| Interface de dados | `ui/grafico.js`, `ui/dados.js` (CSV/tabela), `ui/dock.js` (instrumentos), `ui/experimentos.js` (Aprenda Investigando) |
| Testes | `fisica/experimentos.test.mjs` (12), `nucleo/registro.test.mjs` (5), `experimentos/experimentos.test.mjs` (10), **novo** `experimentos/etapa3.validacao.test.mjs` (7, desta auditoria), `pagina.test.mjs` (7) |

## 2. Equações conferidas

| Grandeza | Fórmula no código/texto | Referência | Dimensões |
|---|---|---|---|
| Ritmo de relógio parado | dτ/dt = √(1 − 2GM/(c²r)) | Carroll (1997) cap. 7; MTW §25 | adimensional: [m³s⁻²]/([m²s⁻²][m]) |
| Relógio em órbita circular | dτ/dt = √(1 − 3GM/(c²r)) | Schwarzschild, órbita circular | adimensional |
| Forma numérica estável | 1 − √(1 − x) = x/(1 + √(1 − x)) | identidade algébrica | — |
| Desvio da luz (campo fraco) | α = 4GM/(c²b); Newton 2GM/(c²b) | Will (2014) §3.4 | rad |
| Raio de Einstein | θ_E = √(4GM D_LS/(c² D_L D_S)) | Paczyński (1986) | rad |
| Ampliação | A = (u² + 2)/(u√(u² + 4)) | Paczyński (1986) | adimensional |
| Inspiral | da/dt = −(64/5)G³m₁m₂M/(c⁵a³); τ = 5c⁵a⁴/(256G³m₁m₂M) | Peters e Mathews (1963) | [m/s]; [s] |
| Fim do modelo | a = 6GM/c²; f_GW = c³/(6^{3/2}πGM) | ISCO de Schwarzschild | [m]; [Hz] |
| Ṗ de binária excêntrica | Peters (1964) com f(e) | Weisberg e Huang (2016) | adimensional |
| Limite de Roche | d = k R_sat ∛(M/m), k = 2,44 (fluido) / 1,26 (rígido) | Roche (1849) | [m] |
| Precessão | Δφ = 6πGM/(c²a(1 − e²)) (campo fraco); integral elíptica exata | Will (2014) | rad |
| Queda radial | cicloide τ(η) (MTW 31.10) | MTW (1973) | [s] |

Nenhuma inconsistência dimensional ou de sinal encontrada.

## 3. Testes independentes desta auditoria (`experimentos/etapa3.validacao.test.mjs`)

Constantes próprias (IAU 2015 / CODATA 2018), valores calculados à mão:

- GPS: chão 60,08 μs/dia, órbita 21,64 μs/dia, diferença 38,44 μs/dia (Ashby 2003 dá ≈ 38,6 μs/dia com geoide e rotação, efeitos fora do modelo) — **passa**.
- Estrela de nêutrons 1,4 M☉ / 12 km: ritmo 0,80960 (48,6 min por hora, a resposta da previsão do experimento 10) — **passa**.
- θ_E (1 M☉, 4 e 8 kpc) = 1,00895 mas; A(1) = 3/√5; A(0,1) = 10,0375; equação da lente para as duas imagens — **passa**.
- Roche Terra–Lua (fluido) ≈ 18 370 km — **passa**.
- f_GW no fim do modelo para 36 + 29 M☉ = 67,65 Hz; τ(30 + 30 M☉, 1000 km) = 0,3747 s — **passa**.
- Ṗ de PSR B1913+16 = −2,40263 · 10⁻¹² (valor previsto em Weisberg e Huang 2016) — **passa**.
- Números citados nos textos batem com as fontes (lista na seção 4) — **passa**.

Os testes pegam erros reintroduzidos: trocar o fator 1,5 da órbita por 1 em `relogios.js` e o 4 por 2 no raio de Einstein em `lente.js` fez a suíte falhar; os arquivos foram restaurados.

## 4. Dados históricos e observacionais (conferidos na fonte)

| Afirmação no texto | Fonte | Situação |
|---|---|---|
| Sobral 1,98″ ± 0,12″, Príncipe 1,61″ ± 0,30″ | Dyson, Eddington e Davidson (1920); os ± são **erros prováveis** | correto; texto passou a dizer "erros prováveis" |
| Eclipse de 29/05/1919 em Sobral e Príncipe | idem | correto |
| Sirius B: 80,65 ± 0,77 km/s (HST) | Joyce et al. (2018), MNRAS 481, 2361 | correto |
| PSR J0740+6620: 2,08 ± 0,07 M☉ | Fonseca et al. (2021), ApJL 915, L12 | correto |
| Anel de Sgr A*: 51,8 ± 2,3 μas | EHT (2022), ApJL 930, L12/L15 | correto |
| PSR B1913+16: 1,438 e 1,390 M☉; razão observado/previsto 0,9983 ± 0,0016 | Weisberg e Huang (2016) | correto |
| WD 1856+534: objeto do tamanho de Júpiter a cada 1,4 dia | Vanderburg et al. (2020), Nature 585, 363 | publicado como **candidato** a planeta; texto corrigido |
| GW150914 (36 e 29 M☉, ~1,3 bilhão de anos-luz), GW170817 | LIGO/Virgo (2016, 2017) | correto |
| Pound e Rebka (1960): 22,5 m, 2,5 · 10⁻¹⁵ | PRL 4, 337 | correto |
| Chou et al. (2010): relógios a 33 cm de altura | Science 329, 1630 | correto |
| Kerr (1963), Hulse e Taylor (1974; Nobel 1993) | — | correto |

## 5. Coerência entre modelo, tela, gráficos e textos (navegador, Playwright)

Verificado em Chrome (1366 × 768 e 390 × 844), 19 verificações, todas passaram:

- relógios do painel = `leituraRelogios` do modelo; diferença acumulada coerente com 38,5 μs/dia;
- a ampliação medida pelos pixels do céu da lente bate com Paczyński (teste do experimento 9); arrastar a fonte muda `u`;
- a binária chega ao fim do modelo em 6GM/c² (576 km para 65 M☉), pausa e avisa que a fusão não é simulada; o seletor "Gravitação" mostra "Modelo do experimento (inspiral)" enquanto o roteiro governa o movimento;
- CSV: BOM, notas do modelo, cabeçalho com unidade, `;` e vírgula decimal; tabela com `caption` e `th scope` com os mesmos dados do gráfico;
- desafio dos relógios resolvido pelos controles da interface (ritmo 0,8998 em r = 21,72 km);
- a velocidade da animação está sempre anunciada na barra ("1 s = …").

## 6. Achados

| Nível | Onde | Achado | Situação |
|---|---|---|---|
| Baixo | `experimentos/exp-luz-tempo.js` (nível avançado do experimento 8) | os ± de 1919 são erros prováveis, não desvios-padrão (≈ 1,48× maiores) | corrigido (texto explica) |
| Baixo | `experimentos/exp-espaco-tempo.js` (experimento 3) | WD 1856+534 b é um candidato a planeta | corrigido |
| Médio | relógios de GPS | o modelo ignora o geoide e a rotação da Terra (38,4 contra 38,6 μs/dia publicados) | declarado no texto e nos tópicos da biblioteca |
| Médio | experimentos 12 e 13 | animação em órbita circular; Hulse–Taylor é excêntrico (só o Ṗ usa e) | declarado em "Para o professor" |

Nenhum achado crítico ou alto.

## 7. O que não foi verificado

- Leitor de tela real (NVDA/VoiceOver): só a estrutura (rótulos, papéis, foco) foi testada automaticamente.
- GPU real e celulares físicos: o desempenho foi medido em Chrome com SwiftShader (custo de JS por quadro ≈ 0,3 ms).
- A aplicação da migração `20261211120000_relatividade_geral_uso.sql` (aguarda aprovação do proprietário).

## 8. Veredito

Testes rodados: `npm run -s test:relatividade` (todos passam), suíte completa (só as 7 falhas antigas, nenhuma ligada a este laboratório), `npm run -s seguranca` (14/14), Playwright 19/19.

**Pode ser marcado como Validado** do ponto de vista científico depois da validação visual do proprietário; até lá, os 14 tópicos ficam em "Implementado, aguardando validação".
