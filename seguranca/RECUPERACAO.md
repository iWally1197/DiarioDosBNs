# Recuperação e resposta a incidentes — guia rápido

Guia de bolso do proprietário. O plano completo está no relatório de segurança (claude.ai, projeto “diario dos bns”).

## 1. Desfazer uma publicação do site
- Ver o histórico: `git log --oneline -20`.
- Desfazer um commit sem reescrever o histórico: `git revert <commit>` e `git push`.
- Ponto de restauração antes da blindagem de 03/12/2026: commit `0700582`
  (`git diff 0700582 --stat` mostra o que mudou). Para marcar esse ponto com uma tag no GitHub
  (o ambiente do Claude não tem permissão para enviar tags):
  `git tag -a antes-blindagem-2026-12-03 0700582 -m "Antes da blindagem" && git push origin antes-blindagem-2026-12-03`.

## 2. Desfazer as mudanças de segurança do banco
- `seguranca/rollback/2026-12-03-antes-da-blindagem.sql` restaura as funções e políticas anteriores (não apaga dados).
- Cópia de todas as definições anteriores dentro do banco:
  `select tipo, nome, definicao from seguranca.snapshot_definicoes where rotulo = 'antes-blindagem-2026-12-03';`

## 3. Restaurar um backup criptografado (workflow “Backup do banco”)
1. Baixe o artefato `backup-banco` da execução desejada (GitHub → Actions) e confira o hash:
   `sha256sum -c backup-AAAAMMDDTHHMMSSZ.sql.gz.age.sha256`.
2. Decifre com a chave privada age (guardada só com o proprietário, fora do computador do dia a dia; chaves `age1pq1…` exigem age 1.3 ou mais novo):
   `age -d -i chave-backup.txt backup-….sql.gz.age | gunzip > backup.sql`.
3. Teste primeiro num projeto Supabase novo e vazio (nunca direto em produção):
   `psql "<string de conexão do projeto de teste>" -f backup.sql`.
4. Confira contagens (`select count(*) from public.user_roles;` etc.) antes de qualquer decisão.
- Teste de restauração recomendado: a cada 3 meses, num projeto de teste.

## 4. Suspeita de invasão ou vazamento (resumo)
1. **Conter**: troque a senha da conta de administrador, ative a verificação em duas etapas no perfil e,
   no Supabase, encerre as sessões (Authentication → Users → usuário → “Sign out”); se uma chave secreta vazou,
   gere outra em Project Settings → API Keys e revogue a antiga.
2. **Preservar evidências**: não apague nada. Exporte `seguranca.auditoria`, os logs de Auth e de API do
   Supabase (Logs Explorer) e o histórico do GitHub (Settings → Security log).
3. **Investigar**: `select * from seguranca.auditoria order by ocorrido_em desc limit 200;`.
4. **Corrigir e comunicar**: corrija a causa, rode `npm run seguranca` e, se houver dado pessoal exposto,
   avalie a comunicação à ANPD e aos titulares (LGPD, art. 48).

## 5. Perdi o aplicativo autenticador (verificação em duas etapas)
Sem o código de 6 dígitos, a senha sozinha não libera a administração: o site pede o código e o banco não
reconhece os poderes de administrador numa sessão sem o segundo fator. Para recuperar:
1. Se você guardou a chave secreta mostrada na ativação, cadastre-a de novo num aplicativo autenticador e pronto.
2. Se não guardou: no painel do Supabase, abra o SQL Editor e apague só o fator da sua conta
   (troque o e-mail; não mexa em outras linhas):
   `delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'SEU-EMAIL');`
3. Entre de novo com a senha, troque a senha e ative a verificação em duas etapas outra vez em `/perfil/`.
4. Confira em `seguranca.auditoria` e nas notificações de segurança se houve algo estranho no período.

