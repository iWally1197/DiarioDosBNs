# Sistema visual "Caderno de Campo"

Camada visual aplicada a todas as páginas por dois arquivos carregados no fim do `<head>`:

- `ds.css` — tokens (cores, tipografia, raios, movimento), componentes (cabeçalho, botões, formulários, cards, tabelas, rodapé, toasts) e o layout da página inicial e das telas de acesso.
- `ds.js` — barra de progresso de leitura/navegação, revelação suave ao rolar, atalhos do cabeçalho no desktop, botão de conta que acompanha a sessão, toasts para mensagens de sucesso/erro, contadores animados, alternância de tema nas páginas de conta e a figura interativa de lançamento oblíquo da home.

## Identidade
- **Conceito:** o caderno de laboratório — papel quadriculado, anotações em fonte mono, figuras numeradas ("fig. 01").
- **Tipografia:** Fraunces (títulos), DM Sans (texto), JetBrains Mono (rótulos e dados).
- **Cores:** tema claro em papel (`#f4f1ea`) com tinta azul-marinho; tema escuro "noite de laboratório" (`#0b0f19`). Dourado/latão do logotipo como destaque e azul-cobalto para foco e vetores.
- **Ações:** botões de navegação usam a cor primária (tinta); botões de salvar/recusar dos painéis mantêm o verde e o vermelho padronizados.

## Acessibilidade
Animações respeitam `prefers-reduced-motion` e os modos da Central de Acessibilidade (movimento reduzido/mínimo, estímulos mínimos, alto contraste). A figura interativa funciona por teclado (setas ajustam ângulo e velocidade; Enter lança).

## Manutenção
Para atualizar a versão em cache, troque `caderno-20261130-1` nas tags `<!-- ds:start -->…<!-- ds:end -->` de cada HTML. As páginas em pastas (`/login/index.html` etc.) são cópias das páginas da raiz: altere as duas.
