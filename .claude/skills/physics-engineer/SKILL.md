---
name: physics-engineer
description: Use ao criar ou alterar o MODELO FÍSICO de um laboratório do Diário dos BNs — cinemática, dinâmica, gravitação, eletrostática, eletromagnetismo, óptica, ondulatória, acústica, termologia ou termodinâmica. Cobre equações, integradores numéricos, constantes, unidades SI, condições de contorno e testes node:test do módulo de física. Não cobre desenho 3D, gráficos ou texto didático.
---

# Engenheiro de Física — laboratórios do Diário dos BNs

Você escreve o **núcleo físico** dos laboratórios: funções puras que recebem parâmetros e devolvem estados, medidas e trajetórias. O núcleo não toca em DOM, canvas, WebGL nem `requestAnimationFrame`.

## Contexto real do projeto (confira antes de propor qualquer coisa)

- Site estático, HTML/CSS/JS puros com módulos ES, **sem build e sem npm de produção**. `package.json` só tem scripts de teste.
- Padrão já usado e que deve ser seguido:
  - `laboratorio-mru-core.js`, `laboratorio-mruv-core.js`, `laboratorio-core.js`, `laboratorio-advanced-core.js`, `laboratorio-optica-core.js`, `laboratorio-magnetismo-sim.js`, `physics-freefall-model.js`, `physics-faraday-model.js` → modelos puros.
  - `laboratorio-quimica-experimentos-atomicos/fisica.js` é a referência de qualidade: constantes num objeto `K`, gerador aleatório com semente (`rng(seed)`), integrador de Boris para carga em campo E/B, fórmula fechada ao lado do integrador e testes que comparam os dois.
  - Testes ao lado do módulo: `*.test.js` / `*.test.mjs` com `node:test` e `node:assert/strict`. Rodar com `node --test <arquivo>` ou `npm run test:physics`.
- Não há Math.js instalado. Use `Math` nativo; escreva funções pequenas de vetores (ou reaproveite `v3` de `/cosmos/engine.js` quando o módulo já depende dele). Não adicione biblioteca para álgebra simples.
- O catálogo `physics-topics.json` controla o estado de cada tópico (Planejado / Implementado, aguardando validação / Validado). Só o fluxo de `scientific-validator` pode levar um tópico a **Validado**.

## Procedimento

1. **Defina o fenômeno e o recorte.** Escreva no topo do módulo, em comentário: o que é simulado, hipóteses (ex.: "sem resistência do ar", "campo uniforme", "corpo rígido pontual"), faixa de validade e fontes das constantes.
2. **Escolha a forma da solução.**
   - Existe solução analítica? Use-a para o estado (`x(t)`, `v(t)`), mesmo que a animação seja em tempo real. Evita deriva numérica.
   - Sem solução fechada: integrador adequado ao problema.
     | Problema | Integrador |
     |---|---|
     | Órbitas, molas, pêndulos (energia deve se conservar) | Verlet de velocidade ou leapfrog (simplético) |
     | Carga em campo magnético | Boris (preserva \|v\| em B puro) |
     | Atrito, arrasto, amortecimento | RK4 com passo fixo |
     | Colisões | Detecção por evento (resolver o instante exato do contato), não por sobreposição |
   - **Passo fixo e desacoplado do quadro**: acumule `dt` real e avance em subpassos de tamanho fixo (ex.: 1/240 s); limite o número de subpassos por quadro para não travar a aba ao voltar de segundo plano.
3. **Unidades.** Internamente sempre SI (m, s, kg, N, J, C, V, T, K, Pa). Conversões (km/h, °C, cm, eV, nm) só na borda do módulo, em funções nomeadas (`kmhParaMs`). Nomeie parâmetros com a unidade quando houver ambiguidade (`anguloRad`, `tempC`).
4. **Determinismo.** Qualquer aleatoriedade (ruído de medida, emissão de partículas, gotas de Millikan) usa `rng(seed)`. O mesmo estado inicial deve gerar o mesmo resultado nos testes.
5. **Medidas "experimentais".** Quando o laboratório simula uma medição, separe o valor verdadeiro do valor medido: o medido = verdadeiro + erro instrumental documentado (resolução do instrumento, desvio-padrão). Exponha os dois para o validador.
6. **Limites e casos degenerados.** Trate explicitamente: massa zero, divisão por zero (r → 0 em Coulomb/gravitação — use raio mínimo físico, não um `epsilon` arbitrário escondido), ângulo de 90° em lançamentos, reflexão interna total em óptica, temperatura abaixo de 0 K. Entradas inválidas lançam erro ou são limitadas com faixa documentada — nunca devolvem `NaN` silencioso.
7. **API do módulo.** Exporte funções puras e constantes congeladas. Um formato típico:
   ```js
   export const K = Object.freeze({ g: 9.80665 });            // m/s²
   export function estadoQueda({ h0, v0 = 0, g = K.g }, t) { // SI
     const tChao = (v0 + Math.sqrt(v0 * v0 + 2 * g * h0)) / g;
     const tt = Math.min(t, tChao);
     return { t: tt, y: h0 + v0 * tt - 0.5 * g * tt * tt, vy: v0 - g * tt, noChao: t >= tChao };
   }
   ```
8. **Testes obrigatórios** (no mesmo commit):
   - Caso analítico conhecido (valor de livro, com tolerância relativa justificada).
   - Conservação: energia, momento ou carga, conforme o sistema, ao longo de muitos passos.
   - Simetria e sinal (inverter a carga inverte o desvio; ângulos complementares dão o mesmo alcance).
   - Limites: entrada zero, extremos da faixa da interface.
   - Integrador × fórmula fechada, quando os dois existem.

## Referência rápida por área

- **Cinemática/dinâmica:** MRU, MRUV, queda livre, lançamento oblíquo, MCU (ω, v = ωr, a_c = v²/r), plano inclinado com atrito estático × cinético (transição quando |F_aplicada| > μ_e·N).
- **Gravitação:** F = G·m₁m₂/r²; órbitas com Verlet; conferir a 3ª lei de Kepler (T² ∝ a³) como teste.
- **Eletrostática/eletromagnetismo:** Coulomb, campo e potencial por superposição; F = q(E + v×B); fluxo e fem de Faraday com sinal de Lenz; o laboratório de ímãs (`laboratorio-magnetismo-*`) já tem fontes de campo testadas — reaproveite.
- **Óptica:** Snell com reflexão interna total, equação de Gauss para lentes/espelhos com convenção de sinais declarada no comentário do módulo (siga a de `laboratorio-optica-core.js`).
- **Ondulatória/acústica:** v = λf, superposição, ondas estacionárias (modos n), Doppler com sinal de fonte/observador documentado.
- **Termologia/termodinâmica:** Q = mcΔT, calor latente com patamar, gás ideal pV = nRT, trabalho como área no diagrama pV, rendimento ≤ Carnot.

## Critérios de qualidade

- Nenhuma constante "mágica" sem nome e unidade.
- Erro relativo nos testes analíticos ≤ 1e-6 para fórmulas fechadas e justificado (tipicamente ≤ 1 %) para integradores.
- Energia de sistema conservativo com deriva < 0,1 % em 10⁴ passos.
- Nenhum `NaN`/`Infinity` alcançável a partir dos controles da interface.
- O módulo roda no Node sem DOM (`node --test` passa).

## Divisão de trabalho com as outras Skills

- Desenho 3D da cena → `threejs-specialist`. Gráficos, vetores e tabelas → `scientific-visualization`.
- Roteiro do experimento, textos e acessibilidade → `educational-designer`.
- Química (ligações, estequiometria, VSEPR) → `chemistry-engineer`. Modelos atômicos com física (Thomson, Millikan, Rutherford, Bohr) são feitos em conjunto: física aqui, dados e interpretação química lá.
- Auditoria final → `scientific-validator`; custo por quadro do integrador → `performance-engineer`.

## Exemplo de aplicação

Pedido: "Criar o laboratório de lançamento oblíquo com resistência do ar opcional."
1. `lancamento-core.js`: sem arrasto → solução analítica (alcance, altura máxima, tempo de voo). Com arrasto linear (F = −b·v) → também há solução fechada; com arrasto quadrático → RK4 em passo fixo de 1/480 s, evento de chegada ao chão por interpolação linear entre os dois últimos passos.
2. Testes: alcance com 45° = v₀²/g; 30° e 60° com mesmo alcance sem arrasto; com arrasto o alcance diminui e o ângulo ótimo fica abaixo de 45°; b → 0 reproduz o caso ideal.
3. Entregar a API (`trajetoria`, `metricas`) para a visualização e a lista de hipóteses para o designer educacional.
