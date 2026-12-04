-- Etapa 25 — Base de segurança: esquema privado, ponto de restauração das definições,
-- trilha de auditoria somente de inclusão, alertas para administradores e registro de
-- tentativas de código de turma. Não altera nem apaga dados existentes.

create schema if not exists seguranca;
comment on schema seguranca is 'Controles de segurança do Diário dos BNs. Não é exposto pela API (só public é).';
revoke all on schema seguranca from public, anon, authenticated;

-- 1. Ponto de restauração: cópia das definições de segurança antes da blindagem
create table if not exists seguranca.snapshot_definicoes (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  rotulo text not null,
  tipo text not null,
  nome text not null,
  definicao text not null
);
alter table seguranca.snapshot_definicoes enable row level security;
revoke all on seguranca.snapshot_definicoes from public, anon, authenticated;

insert into seguranca.snapshot_definicoes(rotulo, tipo, nome, definicao)
select 'antes-blindagem-2026-12-03', 'funcao', n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', pg_get_functiondef(p.oid)
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prokind = 'f';

insert into seguranca.snapshot_definicoes(rotulo, tipo, nome, definicao)
select 'antes-blindagem-2026-12-03', 'politica', schemaname || '.' || tablename || ' / ' || policyname,
  format('create policy %I on %I.%I as %s for %s to %s%s%s;', policyname, schemaname, tablename, permissive, cmd,
    array_to_string(roles, ', '),
    case when qual is not null then ' using (' || qual || ')' else '' end,
    case when with_check is not null then ' with check (' || with_check || ')' else '' end)
from pg_policies where schemaname in ('public', 'storage');

insert into seguranca.snapshot_definicoes(rotulo, tipo, nome, definicao)
select 'antes-blindagem-2026-12-03', 'gatilho', c.relname || ' / ' || t.tgname, pg_get_triggerdef(t.oid)
from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and not t.tgisinternal;

insert into seguranca.snapshot_definicoes(rotulo, tipo, nome, definicao)
select 'antes-blindagem-2026-12-03', 'bucket', id, row_to_json(b)::text from storage.buckets b;

insert into seguranca.snapshot_definicoes(rotulo, tipo, nome, definicao)
select 'antes-blindagem-2026-12-03', 'privilegio-funcao', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', coalesce(p.proacl::text, 'padrão')
from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public';

insert into seguranca.snapshot_definicoes(rotulo, tipo, nome, definicao)
select 'antes-blindagem-2026-12-03', 'privilegio-tabela', c.relname, coalesce(c.relacl::text, 'padrão')
from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r';

-- 2. Trilha de auditoria (somente inclusão; sem acesso pela API)
create table if not exists seguranca.auditoria (
  id bigint generated always as identity primary key,
  ocorrido_em timestamptz not null default now(),
  ator uuid,
  papel text,
  aal text,
  tabela text not null,
  operacao text not null,
  chave jsonb,
  colunas text[] not null default '{}',
  antes jsonb,
  depois jsonb
);
create index if not exists auditoria_ocorrido_em_idx on seguranca.auditoria (ocorrido_em desc);
create index if not exists auditoria_ator_idx on seguranca.auditoria (ator, ocorrido_em desc);
alter table seguranca.auditoria enable row level security;
revoke all on seguranca.auditoria from public, anon, authenticated;
comment on table seguranca.auditoria is 'Trilha de auditoria somente de inclusão. Valores longos guardam só tamanho e SHA-256.';

-- valores longos (imagens em base64, textos grandes) viram tamanho + hash
create or replace function seguranca.resumir_valor(p jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case
    when p is null then null
    when jsonb_typeof(p) = 'string' and char_length(p #>> '{}') > 200
      then jsonb_build_object('tamanho', char_length(p #>> '{}'), 'sha256', encode(extensions.digest(p #>> '{}', 'sha256'), 'hex'))
    when jsonb_typeof(p) in ('object', 'array') and char_length(p::text) > 400
      then jsonb_build_object('tamanho', char_length(p::text), 'sha256', encode(extensions.digest(p::text, 'sha256'), 'hex'))
    else p end;
$$;

-- alerta dentro do site para os administradores ativos (um por chave de deduplicação)
create or replace function seguranca.alertar_admins(p_titulo text, p_corpo text, p_chave text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications(recipient_id, kind, title, body, href, dedupe_key)
  select r.user_id, 'security_alert', left(p_titulo, 160), left(p_corpo, 1000), 'admin.html', left(p_chave, 200)
  from public.user_roles r where r.role = 'admin' and r.status = 'active'
  on conflict (recipient_id, dedupe_key) where dedupe_key is not null do nothing;
$$;

create or replace function seguranca.registrar_auditoria()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_cols text[];
  v_antes jsonb := '{}'::jsonb;
  v_depois jsonb := '{}'::jsonb;
  v_chave jsonb;
  v_claims jsonb;
  v_ator uuid;
  k text;
begin
  begin
    v_claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  exception when others then v_claims := null;
  end;
  begin
    v_ator := nullif(v_claims ->> 'sub', '')::uuid;
  exception when others then v_ator := null;
  end;

  if tg_op = 'UPDATE' then
    select coalesce(array_agg(e.key order by e.key), '{}') into v_cols
    from jsonb_each(v_new) e
    where e.value is distinct from v_old -> e.key and e.key not in ('updated_at');
    if cardinality(v_cols) = 0 then return new; end if;
  else
    select coalesce(array_agg(e.key order by e.key), '{}') into v_cols from jsonb_object_keys(coalesce(v_new, v_old)) e(key);
  end if;

  foreach k in array v_cols loop
    if tg_op <> 'INSERT' then v_antes := v_antes || jsonb_build_object(k, seguranca.resumir_valor(v_old -> k)); end if;
    if tg_op <> 'DELETE' then v_depois := v_depois || jsonb_build_object(k, seguranca.resumir_valor(v_new -> k)); end if;
  end loop;

  select jsonb_object_agg(a.attname, coalesce(v_new, v_old) -> a.attname) into v_chave
  from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
  where i.indrelid = tg_relid and i.indisprimary;

  insert into seguranca.auditoria(ator, papel, aal, tabela, operacao, chave, colunas, antes, depois)
  values (v_ator, coalesce(v_claims ->> 'role', current_user::text), v_claims ->> 'aal', tg_table_schema || '.' || tg_table_name, tg_op, v_chave, v_cols,
          case when tg_op = 'INSERT' then null else v_antes end,
          case when tg_op = 'DELETE' then null else v_depois end);

  -- alertas: qualquer mudança que crie, altere ou suspenda um administrador
  if tg_table_name = 'user_roles' then
    if (v_new ->> 'role' = 'admin' or v_old ->> 'role' = 'admin')
       and (tg_op <> 'UPDATE' or (v_new ->> 'role') is distinct from (v_old ->> 'role') or (v_new ->> 'status') is distinct from (v_old ->> 'status')) then
      perform seguranca.alertar_admins(
        'Alerta de segurança: conta de administrador alterada',
        'Um papel de administrador foi criado, alterado ou suspenso. Confira a auditoria no Supabase (seguranca.auditoria) e, se não reconhecer, siga o plano de resposta a incidentes.',
        'admin-role:' || coalesce(v_new ->> 'user_id', v_old ->> 'user_id') || ':' || to_char(now(), 'YYYYMMDDHH24MI'));
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

-- somente inclusão: nada de UPDATE, DELETE ou TRUNCATE (exceto a limpeza de retenção abaixo)
create or replace function seguranca.bloquear_alteracao()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if current_setting('seguranca.limpeza_autorizada', true) = 'sim' and old.ocorrido_em < now() - interval '365 days' then
      return old;
    end if;
  end if;
  raise exception 'A trilha de auditoria é somente de inclusão.' using errcode = '42501';
end;
$$;

drop trigger if exists auditoria_somente_inclusao on seguranca.auditoria;
create trigger auditoria_somente_inclusao before update or delete on seguranca.auditoria
  for each row execute function seguranca.bloquear_alteracao();
drop trigger if exists auditoria_sem_truncate on seguranca.auditoria;
create trigger auditoria_sem_truncate before truncate on seguranca.auditoria
  for each statement execute function seguranca.bloquear_alteracao();

-- retenção: apaga só o que tem mais de p_dias (mínimo 365)
create or replace function seguranca.limpar_auditoria(p_dias integer default 400)
returns bigint language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  if p_dias < 365 then raise exception 'Guarde a auditoria por pelo menos 365 dias.'; end if;
  perform set_config('seguranca.limpeza_autorizada', 'sim', true);
  delete from seguranca.auditoria where ocorrido_em < now() - make_interval(days => p_dias);
  get diagnostics n = row_count;
  return n;
end;
$$;

-- 3. Tentativas de entrar em turma por código (limite contra força bruta)
create table if not exists seguranca.tentativas_codigo_turma (
  id bigint generated always as identity primary key,
  usuario uuid not null,
  criado_em timestamptz not null default now(),
  sucesso boolean not null
);
create index if not exists tentativas_codigo_turma_usuario_idx on seguranca.tentativas_codigo_turma (usuario, criado_em desc);
alter table seguranca.tentativas_codigo_turma enable row level security;
revoke all on seguranca.tentativas_codigo_turma from public, anon, authenticated;

-- 4. Gatilhos de auditoria nas tabelas que mudam permissões, publicação ou matrícula
do $$
declare t text;
begin
  foreach t in array array['user_roles','teacher_verifications','class_permissions','classrooms','teacher_classrooms','student_classrooms','site_settings','animations','physics_questions','downloads','activities'] loop
    execute format('drop trigger if exists auditoria_%s on public.%I', t, t);
    execute format('create trigger auditoria_%s after insert or update or delete on public.%I for each row execute function seguranca.registrar_auditoria()', t, t);
  end loop;
end $$;

-- funções do esquema: ninguém da API executa
revoke all on all functions in schema seguranca from public, anon, authenticated;
revoke all on all tables in schema seguranca from public, anon, authenticated;
revoke all on all sequences in schema seguranca from public, anon, authenticated;
