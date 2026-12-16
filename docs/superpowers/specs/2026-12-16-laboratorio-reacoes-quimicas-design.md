# Laboratório de Reações Químicas 3D — design (16/12/2026)

Pedido do proprietário: "PROJETO: LABORATÓRIO DIGITAL 3D DE REAÇÕES QUÍMICAS — DIÁRIO DOS BNS". Design aprovado ("faça de acordo com sua decisão").

## Intenção
O aluno do Ensino Médio digita reagentes, escolhe categoria → tipo de reação e o laboratório determina os produtos **só por regras e dados verificáveis**, mostra a equação com um modelo 3D interativo por substância, compara átomos e ensina a balancear (manual com dicas e automático por álgebra linear).

## Objetivos / não objetivos / anti-objetivos
- Objetivos: digitação e validação de fórmulas; modelos 3D com geometria VSEPR; 6 categorias e 20 tipos de reação; equação sem balanceamento por padrão; comparação de átomos ao vivo; dois modos de balanceamento independentes; informações de átomo/molécula/ligação; explicação para o EM; celular.
- Não objetivos: sala, bancada, vidraria; animação automática; reações orgânicas além de combustão; mecanismos e cinética.
- Anti-objetivos: inventar produto ou estrutura; balancear sozinho; mudar índices; quebrar outros laboratórios.

## Restrições do projeto
Site estático sem build; sem Three.js nem CDN (motor `cosmos/engine.js` + `laboratorio-quimica-modelos-atomicos/gl.js`); química em módulos puros testados no Node; duas cópias da página; navegação e CSP pelo gerador; `?v=` por versão; nada de modificar os módulos da Construção molecular — só importar.

## Abordagens consideradas
1. **Motor do site + química importada da Construção molecular (escolhida).** Mesmas cores, iluminação e VSEPR já validado (H₂O 104,3°, NH₃ 106,6°, CH₄ 109,5°, CO₂ 180° calculados sem tela). Um único canvas com recortes (scissor) por substância.
2. Three.js vendorizado: proibido pelas regras do repositório e duplicaria o VSEPR.
3. Um canvas WebGL por substância: estoura o limite de contextos (≈16) com coeficientes e telas cheias.

## Arquitetura (pasta `laboratorio-quimica-reacoes-quimicas/`)
- `quimica/formula.js` — leitor de fórmulas (índices, parênteses, colchetes, hidratos `·`, subscritos Unicode), erros com posição e motivo, sugestões de maiúscula (co2 → CO₂), contagem, massa molar (massas de `elementos.js`).
- `quimica/substancias.js` — base: moleculares (reusa `MOLECULAS` da Construção molecular por id + specs novas: CH₃OH… ), iônicos como cátion+ânion (íons com spec e cargas por átomo), metais e elementos; nome, classe (ácido, base, sal, óxido, hidrocarboneto…), estado a 25 °C, solubilidade por regras.
- `quimica/reacoes.js` — motor por tipo. Resultado: `conhecida` | `condicional` (com condições) | `nao-ocorre` (com motivo) | `indeterminada` | `incompativel`. Regras: síntese por tabela de reações conhecidas + binários metal/ametal por cargas; decomposição térmica/eletrolítica/fotólise por tabela com condição; deslocamento por série de reatividade (metais, H, halogênios); dupla troca por troca de íons + solubilidade + gases (H₂CO₃ → CO₂ + H₂O, NH₄OH → NH₃ + H₂O, H₂S); neutralização ácido+base; redox: transferência de elétrons a partir de Nox; combustão completa/incompleta de CₓHᵧ(O_z).
- `quimica/balanceamento.js` — matriz elementos(+carga) × espécies, eliminação de Gauss com frações BigInt, núcleo de dimensão 1 → menores inteiros positivos; dimensão 0/negativo/>1 → recusa com motivo; `verificar(coefs)` → por elemento, dicas sem revelar a resposta.
- `quimica/estrutura.js` — modelo 3D: monta uma `Bancada` (importada) com a spec e relaxa com a `Geometria` VSEPR; devolve átomos, ligações (ordem), pares isolados, geometria por átomo central, ângulos, polaridade. Cache por substância. Compostos iônicos: "unidade de fórmula" — íons separados com geometria própria, linhas tracejadas de atração, aviso de que no sólido formam retículo.
- `quimica/explicacao.js` — textos (nome, classificação, o que aconteceu, ligações quebradas/formadas por tipo de par, conservação da massa).
- `render/vistas.js` — um canvas fixo atrás da página; cada cartão de substância é uma janela (scissor) com câmera orbital própria; esferas CPK, ligações em cilindros (dupla/tripla paralelas), seleção destacada, cópias conforme o coeficiente (até 6, depois "×n"). Desenha só quando algo muda.
- `laboratorio.js` + `reacoes.css` + `index.html` (+ `laboratorio-quimica-reacoes-quimicas.html`).

## Interface
Coluna de entrada (fórmula, +, lista editável/removível, categoria → tipo, Iniciar reação) · centro: equação com cartões 3D e coeficientes editáveis, faixa Antes | Equação | Depois · abas: Informações · Átomos · Balanceamento (Verificar meu balanceamento / Balancear equação, separados) · Explicação. Celular: coluna única. Tutorial `tutoriais/labs/reacoes-quimicas.js`.

## Catálogo
Cartão `reacoes-quimicas` → este laboratório, nível Ensino médio, descrição nova; cartão `balanceamento` → mesmo laboratório com `?aba=balanceamento`.

## Testes
`npm run test:reacoes` (fórmulas, base, regras, balanceamento, estruturas, página) + roteiro Playwright fora das dependências; suíte inteira sem falha nova; `npm run seguranca`.

## Decisões do construtor
Lista de substâncias e de reações tabeladas, textos, cores da interface (sistema de design do site), limites de cópias 3D.
