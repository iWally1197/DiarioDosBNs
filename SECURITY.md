# Política de segurança do Diário dos BNs

## Como relatar uma vulnerabilidade

Encontrou uma falha de segurança no site (https://diariodosbns.com.br), no banco de dados ou neste repositório?
Relate em particular, **sem abrir uma issue pública**:

1. Pelo GitHub: aba **Security → Report a vulnerability** deste repositório
   (https://github.com/iWally1197/DiarioDosBNs/security/advisories/new); ou
2. Pelo e-mail de contato publicado no rodapé do site.

Inclua o endereço afetado, os passos para reproduzir e o impacto esperado. Respondemos em até 7 dias e
combinamos a divulgação depois da correção.

## O que pode ser testado

- Testes não destrutivos com a sua própria conta de aluno, professor ou escola.
- **Não** faça: negação de serviço, força bruta, engenharia social, acesso a dados de outras pessoas,
  envio de malware ou qualquer teste que altere ou apague dados de terceiros.
- Dados pessoais encontrados por acaso devem ser apagados e relatados, nunca copiados ou divulgados.

## Como o site é protegido (resumo)

- Site estático no GitHub Pages; dados, login e arquivos no Supabase com Row Level Security em todas as tabelas.
- Política de segurança de conteúdo (CSP) em todas as páginas, com hash de cada script inline; páginas de conta
  protegidas contra clickjacking.
- Verificação em duas etapas (TOTP) disponível para todas as contas; para o administrador, as ações administrativas
  exigem o segundo fator quando ele estiver ativo.
- Trilha de auditoria somente de inclusão para mudanças de papéis, permissões, matrículas e publicação.
- Varredura de segredos, auditoria estática, SBOM e testes de segurança em cada publicação
  (`node ferramentas/seguranca/segredos.mjs --historico`, `node ferramentas/seguranca/auditar.mjs`, `node --test`).

## Versões suportadas

Só a versão publicada no ramo `main` (o que está no ar) recebe correções.
