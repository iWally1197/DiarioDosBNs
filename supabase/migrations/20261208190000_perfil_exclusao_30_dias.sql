-- Perfil (08/12/2026): exclusão de conta com 30 dias para desistir, uso de laboratórios e sessões.
-- Toda regra fica no servidor: a frase, o prazo, a reautenticação e a suspensão.

-- 1. Pedidos de exclusão. Sem chave estrangeira para auth.users: o registro (só o id) sobrevive
--    à exclusão definitiva e serve de trilha do pedido, do cancelamento e da conclusão.
create table public.account_deletions (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  requested_at timestamptz not null default now(),
  scheduled_for timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','canceled','completed')),
  canceled_at timestamptz,
  completed_at timestamptz,
  attempts integer not null default 0,
  last_error text
);
create unique index account_deletions_um_agendado on public.account_deletions (user_id) where status = 'scheduled';
create index account_deletions_vencidos on public.account_deletions (scheduled_for) where status = 'scheduled';
alter table public.account_deletions enable row level security;
revoke all on table public.account_deletions from public, anon, authenticated;

-- 2. Frase de confirmação: uma por pessoa, vale 10 minutos e aceita 5 tentativas.
create table public.account_deletion_challenges (
  user_id uuid primary key references auth.users (id) on delete cascade,
  phrase text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0
);
alter table public.account_deletion_challenges enable row level security;
revoke all on table public.account_deletion_challenges from public, anon, authenticated;

create trigger auditoria_account_deletions after insert or update or delete on public.account_deletions
  for each row execute function seguranca.registrar_auditoria();

-- 3. A conta da sessão está com exclusão agendada?
create function public.conta_suspensa() returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.account_deletions d
                 where d.user_id = (select auth.uid()) and d.status = 'scheduled');
$$;
revoke all on function public.conta_suspensa() from public, anon;
grant execute on function public.conta_suspensa() to authenticated;

-- 4. A pessoa digitou a senha (ou usou um link do e-mail) nos últimos p_segundos,
--    e passou pelo segundo fator quando a conta tem um.
create function public.reautenticou_ha(p_segundos integer) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (
    select 1 from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) m
    where m ->> 'method' in ('password','otp','recovery','magiclink','totp')
      and (m ->> 'timestamp') ~ '^[0-9]+$'
      and (m ->> 'timestamp')::bigint >= extract(epoch from now())::bigint - p_segundos
  ) and public.mfa_ok();
$$;
revoke all on function public.reautenticou_ha(integer) from public, anon, authenticated;

-- 5. Papéis ativos deixam de valer durante a suspensão (cobre as funções que checam o papel).
create or replace function public.has_active_role(p_role public.account_role) returns boolean
language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null
     and not public.conta_suspensa()
     and exists (select 1 from public.user_roles r
                 where r.user_id = (select auth.uid()) and r.role = p_role and r.status = 'active');
$$;

-- 6. Bloqueio de dados durante a suspensão: uma política restritiva em cada tabela do public.
--    (Tabela nova criada depois precisa receber a mesma política.)
do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
      and c.relname not in ('account_deletions','account_deletion_challenges')
  loop
    execute format(
      'create policy conta_suspensa_bloqueio on public.%I as restrictive for all to authenticated
         using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()))', t.relname);
  end loop;
end $$;
create policy conta_suspensa_bloqueio on storage.objects as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));

-- 7. Gera a frase aleatória mostrada na tela.
create function public.exclusao_gerar_frase() returns text
language plpgsql volatile security definer set search_path to '' as $$
declare
  palavras text[] := array['planeta','cometa','violino','girassol','montanha','oceano','foguete','castelo',
    'floresta','tartaruga','biblioteca','pirata','laranja','janela','orvalho','farol','cristal','vulcao',
    'baleia','trovao','caderno','bussola','eclipse','galaxia'];
  b bytea := uuid_send(gen_random_uuid());
  frase text;
begin
  if auth.uid() is null then raise exception 'Entre na conta para continuar.'; end if;
  if public.conta_suspensa() then raise exception 'A exclusão desta conta já está agendada.'; end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin') then
    raise exception 'Contas de administrador não podem ser excluídas por aqui.';
  end if;
  frase := palavras[1 + get_byte(b, 0) % 24] || ' ' || palavras[1 + get_byte(b, 1) % 24] || ' '
        || palavras[1 + get_byte(b, 2) % 24] || ' ' || (1000 + ((get_byte(b, 3) * 256 + get_byte(b, 4)) % 9000))::text;
  insert into public.account_deletion_challenges (user_id, phrase, expires_at)
  values (auth.uid(), frase, now() + interval '10 minutes')
  on conflict (user_id) do update set phrase = excluded.phrase, expires_at = excluded.expires_at, attempts = 0;
  return frase;
end $$;
revoke all on function public.exclusao_gerar_frase() from public, anon;
grant execute on function public.exclusao_gerar_frase() to authenticated;

-- 8. Agenda a exclusão: frase exata + senha digitada há até 5 minutos. Encerra todas as sessões.
create function public.exclusao_agendar(p_frase text) returns timestamptz
language plpgsql volatile security definer set search_path to '' as $$
declare
  v_uid uuid := auth.uid();
  c public.account_deletion_challenges;
  v_data timestamptz := now() + interval '30 days';
begin
  if v_uid is null then raise exception 'Entre na conta para continuar.'; end if;
  if public.conta_suspensa() then raise exception 'A exclusão desta conta já está agendada.'; end if;
  if exists (select 1 from public.user_roles where user_id = v_uid and role = 'admin') then
    raise exception 'Contas de administrador não podem ser excluídas por aqui.';
  end if;
  if not public.reautenticou_ha(300) then raise exception 'Confirme sua senha de novo para continuar.'; end if;
  select * into c from public.account_deletion_challenges where user_id = v_uid for update;
  if not found or c.expires_at < now() or c.attempts >= 5 then
    raise exception 'A frase expirou. Gere uma frase nova.';
  end if;
  if p_frase is distinct from c.phrase then
    update public.account_deletion_challenges set attempts = attempts + 1 where user_id = v_uid;
    return null; -- frase errada: nada muda (o retorno nulo avisa a tela)
  end if;
  delete from public.account_deletion_challenges where user_id = v_uid;
  insert into public.account_deletions (user_id, scheduled_for) values (v_uid, v_data);
  delete from auth.sessions where user_id = v_uid; -- sessões antigas deixam de renovar
  return v_data;
end $$;
revoke all on function public.exclusao_agendar(text) from public, anon;
grant execute on function public.exclusao_agendar(text) to authenticated;

-- 9. Situação calculada pelo relógio do servidor.
create function public.exclusao_situacao()
returns table (agendada boolean, solicitada_em timestamptz, excluir_em timestamptz, dias_restantes integer, agora timestamptz)
language sql stable security definer set search_path to '' as $$
  select true, d.requested_at, d.scheduled_for,
         greatest(0, ceil(extract(epoch from (d.scheduled_for - now())) / 86400))::integer, now()
  from public.account_deletions d
  where d.user_id = (select auth.uid()) and d.status = 'scheduled';
$$;
revoke all on function public.exclusao_situacao() from public, anon;
grant execute on function public.exclusao_situacao() to authenticated;

-- 10. Desiste da exclusão (senha digitada há até 5 minutos, dentro do prazo). Os dados nunca saíram do lugar.
create function public.exclusao_cancelar() returns boolean
language plpgsql volatile security definer set search_path to '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Entre na conta para continuar.'; end if;
  if not public.reautenticou_ha(300) then raise exception 'Confirme sua senha de novo para continuar.'; end if;
  update public.account_deletions set status = 'canceled', canceled_at = now()
  where user_id = v_uid and status = 'scheduled' and scheduled_for > now();
  if not found then raise exception 'Não há exclusão agendada que ainda possa ser cancelada.'; end if;
  return true;
end $$;
revoke all on function public.exclusao_cancelar() from public, anon;
grant execute on function public.exclusao_cancelar() to authenticated;

-- 11. Exclusão definitiva das contas vencidas. Roda de hora em hora (pg_cron); cada conta numa
--     subtransação, então uma falha não trava as outras e a conta volta na próxima rodada.
create function public.exclusao_executar_vencidas() returns integer
language plpgsql volatile security definer set search_path to '' as $$
declare r record; n integer := 0; v_tent integer;
begin
  for r in select id, user_id from public.account_deletions
           where status = 'scheduled' and scheduled_for <= now()
           order by scheduled_for limit 100 for update skip locked
  loop
    begin
      if exists (select 1 from public.user_roles where user_id = r.user_id and role = 'admin') then
        raise exception 'conta de administrador';
      end if;
      delete from auth.users where id = r.user_id; -- perfil, papéis, turmas, envios e favoritos vão junto (on delete cascade)
      update public.account_deletions set status = 'completed', completed_at = now(), last_error = null where id = r.id;
      n := n + 1;
    exception when others then
      update public.account_deletions set attempts = attempts + 1, last_error = left(sqlerrm, 500)
      where id = r.id returning attempts into v_tent;
      if v_tent = 3 then
        insert into public.notifications (recipient_id, kind, title, body, href)
        select u.user_id, 'security_alert', 'Exclusão de conta com falha',
               'Uma exclusão agendada falhou 3 vezes. Consulte a tabela account_deletions.', 'admin.html'
        from public.user_roles u where u.role = 'admin' and u.status = 'active';
      end if;
    end;
  end loop;
  return n;
end $$;
revoke all on function public.exclusao_executar_vencidas() from public, anon, authenticated;

-- 12. Uso real dos laboratórios (registrado pela navegação quando a pessoa está logada).
create table public.lab_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  lab text not null,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  visits integer not null default 1 check (visits >= 1),
  primary key (user_id, lab)
);
alter table public.lab_usage enable row level security;
revoke all on table public.lab_usage from public, anon, authenticated;
grant select on table public.lab_usage to authenticated;
create policy lab_usage_ler_proprio on public.lab_usage for select to authenticated using (user_id = (select auth.uid()));
create policy conta_suspensa_bloqueio on public.lab_usage as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));

create function public.registrar_uso_laboratorio(p_lab text) returns void
language plpgsql volatile security definer set search_path to '' as $$
begin
  if auth.uid() is null or public.conta_suspensa() then return; end if;
  if p_lab is null or p_lab not in ('mru','mruv','queda-livre','espelhos','magnetismo','magnetismo-completo','faraday',
      'vetores','vetores-avancado','experimento','tabela-periodica','modelos-atomicos','experimentos-atomicos',
      'construcao-molecular','lab-antigo','lab-digital','laboratorio-fisica') then return; end if;
  insert into public.lab_usage (user_id, lab) values (auth.uid(), p_lab)
  on conflict (user_id, lab) do update
    set visits = public.lab_usage.visits + case when public.lab_usage.last_at < now() - interval '10 minutes' then 1 else 0 end,
        last_at = now();
end $$;
revoke all on function public.registrar_uso_laboratorio(text) from public, anon;
grant execute on function public.registrar_uso_laboratorio(text) to authenticated;

-- 13. Sessões da própria conta (aparelhos conectados) e encerramento de uma delas.
create function public.minhas_sessoes()
returns table (id uuid, criada_em timestamptz, ultimo_uso timestamptz, navegador text, ip text, atual boolean)
language sql stable security definer set search_path to '' as $$
  select s.id, s.created_at, coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at),
         left(coalesce(s.user_agent, ''), 300), host(s.ip),
         s.id::text = coalesce((select auth.jwt()) ->> 'session_id', '')
  from auth.sessions s
  where s.user_id = (select auth.uid()) and (s.not_after is null or s.not_after > now())
  order by 3 desc nulls last limit 30;
$$;
revoke all on function public.minhas_sessoes() from public, anon;
grant execute on function public.minhas_sessoes() to authenticated;

create function public.encerrar_minha_sessao(p_id uuid) returns boolean
language plpgsql volatile security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'Entre na conta para continuar.'; end if;
  delete from auth.sessions where id = p_id and user_id = auth.uid();
  return found;
end $$;
revoke all on function public.encerrar_minha_sessao(uuid) from public, anon;
grant execute on function public.encerrar_minha_sessao(uuid) to authenticated;

-- 14. Últimas ações administrativas da própria conta de administrador (trilha seguranca.auditoria).
create function public.admin_minhas_acoes()
returns table (ocorrido_em timestamptz, tabela text, operacao text)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return query select a.ocorrido_em, a.tabela, a.operacao from seguranca.auditoria a
    where a.ator = auth.uid() order by a.id desc limit 15;
end $$;
revoke all on function public.admin_minhas_acoes() from public, anon;
grant execute on function public.admin_minhas_acoes() to authenticated;

-- 15. Execução automática de hora em hora.
create extension if not exists pg_cron;
select cron.schedule('exclusoes-agendadas', '17 * * * *', 'select public.exclusao_executar_vencidas()');
