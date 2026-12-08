-- Perfil como central pessoal (08/12/2026): identidade ampliada, visibilidade, notificações,
-- laboratórios favoritos, tempo de uso e pessoas das turmas. Regras e validação no banco.

-- 1. Campos novos do perfil (todos opcionais; validados aqui).
alter table public.profiles
  add column username text,
  add column institution text,
  add column teacher_subjects text[] not null default '{}',
  add column interest_subjects text[] not null default '{}',
  add column privacy jsonb not null default '{"colegas": false, "foto": true, "bio": true, "instituicao": true, "interesses": true, "conquistas": false, "laboratorios": false}'::jsonb,
  add column notification_prefs jsonb not null default '{"turmas": true, "atividades": true, "prazos": true}'::jsonb;
alter table public.profiles
  add constraint profiles_username_formato check (username is null or username ~ '^[a-z0-9_.]{3,30}$'),
  add constraint profiles_institution_tamanho check (institution is null or char_length(institution) <= 160),
  add constraint profiles_teacher_subjects_limite check (cardinality(teacher_subjects) <= 12 and coalesce(array_to_string(teacher_subjects, '') !~ '[<>]', true)),
  add constraint profiles_interest_subjects_limite check (cardinality(interest_subjects) <= 12),
  add constraint profiles_privacy_formato check (jsonb_typeof(privacy) = 'object' and pg_column_size(privacy) < 1024),
  add constraint profiles_notification_prefs_formato check (jsonb_typeof(notification_prefs) = 'object' and pg_column_size(notification_prefs) < 512);
create unique index profiles_username_unico on public.profiles (username) where username is not null;

create function public.perfil_validar_listas() returns trigger language plpgsql set search_path to '' as $$
begin
  if exists (select 1 from unnest(new.teacher_subjects || new.interest_subjects) s where char_length(s) not between 2 and 60) then
    raise exception 'Cada disciplina precisa ter entre 2 e 60 caracteres.';
  end if;
  return new;
end $$;
create trigger perfil_validar_listas before insert or update of teacher_subjects, interest_subjects on public.profiles
  for each row execute function public.perfil_validar_listas();

-- Nome de usuário livre? (não revela nada além de disponível/indisponível)
create function public.nome_usuario_livre(p_username text) returns boolean
language sql stable security definer set search_path to '' as $$
  select lower(coalesce(p_username, '')) ~ '^[a-z0-9_.]{3,30}$'
     and not exists (select 1 from public.profiles where username = lower(p_username) and id <> (select auth.uid()));
$$;
revoke all on function public.nome_usuario_livre(text) from public, anon;
grant execute on function public.nome_usuario_livre(text) to authenticated;

-- 2. Notificações: a preferência da pessoa vale no banco. Avisos de segurança e de conta sempre chegam.
create function public.notificacao_respeitar_preferencia() returns trigger language plpgsql security definer set search_path to '' as $$
declare v_cat text; v_pref jsonb;
begin
  v_cat := case
    when new.kind in ('new_activity','new_notice','new_student','new_lesson','new_material') then 'turmas'
    when new.kind in ('activity_review','submission_feedback') then 'atividades'
    when new.kind ilike '%deadline%' then 'prazos'
    else null end;
  if v_cat is null then return new; end if;
  select notification_prefs into v_pref from public.profiles where id = new.recipient_id;
  if coalesce(v_pref ->> v_cat, 'true') = 'false' then return null; end if;
  return new;
end $$;
create trigger notificacao_preferencia before insert on public.notifications
  for each row execute function public.notificacao_respeitar_preferencia();

-- 3. Laboratórios favoritos.
create table public.lab_favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  lab text not null check (lab ~ '^[a-z0-9-]{2,40}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, lab)
);
alter table public.lab_favorites enable row level security;
revoke all on table public.lab_favorites from public, anon, authenticated;
grant select, insert, delete on table public.lab_favorites to authenticated;
create policy lab_favorites_proprios on public.lab_favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy conta_suspensa_bloqueio on public.lab_favorites as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));
create function public.lab_favorites_limite() returns trigger language plpgsql set search_path to '' as $$
begin
  if (select count(*) from public.lab_favorites where user_id = new.user_id) >= 30 then raise exception 'Limite de 30 laboratórios favoritos.'; end if;
  return new;
end $$;
create trigger lab_favorites_limite before insert on public.lab_favorites for each row execute function public.lab_favorites_limite();

-- 4. Tempo de uso: um minuto por chamada, no máximo uma a cada 50 s, só com a página aberta.
create table public.usage_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  minutes integer not null default 0 check (minutes between 0 and 1440),
  last_ping timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.usage_days enable row level security;
revoke all on table public.usage_days from public, anon, authenticated;
grant select on table public.usage_days to authenticated;
create policy usage_days_ler_proprio on public.usage_days for select to authenticated using (user_id = (select auth.uid()));
create policy conta_suspensa_bloqueio on public.usage_days as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));
create function public.registrar_presenca() returns void
language plpgsql volatile security definer set search_path to '' as $$
declare v_dia date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null or public.conta_suspensa() then return; end if;
  insert into public.usage_days (user_id, day, minutes, last_ping) values (auth.uid(), v_dia, 1, now())
  on conflict (user_id, day) do update
    set minutes = least(1440, public.usage_days.minutes + case when public.usage_days.last_ping < now() - interval '50 seconds' then 1 else 0 end),
        last_ping = case when public.usage_days.last_ping < now() - interval '50 seconds' then now() else public.usage_days.last_ping end;
end $$;
revoke all on function public.registrar_presenca() from public, anon;
grant execute on function public.registrar_presenca() to authenticated;

-- 5. Quem pode ver o perfil de quem:
--    professor ↔ seus alunos (mesma turma); colegas de turma só se a pessoa permitir; administrador vê tudo.
create function public.relacao_com(p_user uuid) returns text
language sql stable security definer set search_path to '' as $$
  select case
    when p_user = (select auth.uid()) then 'eu'
    when public.is_admin() then 'admin'
    when exists (select 1 from public.teacher_classrooms t join public.student_classrooms s using (classroom_id)
                 where t.user_id = (select auth.uid()) and s.user_id = p_user) then 'professor'
    when exists (select 1 from public.teacher_classrooms t join public.student_classrooms s using (classroom_id)
                 where t.user_id = p_user and s.user_id = (select auth.uid())) then 'aluno'
    when exists (select 1 from public.student_classrooms a join public.student_classrooms b using (classroom_id)
                 where a.user_id = (select auth.uid()) and b.user_id = p_user) then 'colega'
    else null end;
$$;
revoke all on function public.relacao_com(uuid) from public, anon, authenticated;

-- Perfil visto por outra pessoa, só com o que o dono liberou. p_como_outros = prévia do próprio perfil.
create function public.perfil_visivel(p_user uuid, p_como_outros boolean default false) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare
  v_rel text := public.relacao_com(p_user);
  p public.profiles;
  v_papel text;
  v_tudo boolean;
  pv jsonb;
begin
  if auth.uid() is null then raise exception 'Entre na conta para continuar.'; end if;
  if public.conta_suspensa() then raise exception 'Conta suspensa.'; end if;
  select * into p from public.profiles where id = p_user;
  if not found or v_rel is null then raise exception 'Perfil indisponível.'; end if;
  pv := p.privacy;
  if v_rel = 'colega' and coalesce(pv ->> 'colegas', 'false') <> 'true' then raise exception 'Perfil indisponível.'; end if;
  if exists (select 1 from public.account_deletions d where d.user_id = p_user and d.status = 'scheduled') and v_rel not in ('eu','admin') then
    raise exception 'Perfil indisponível.';
  end if;
  select role::text into v_papel from public.user_roles where user_id = p_user;
  v_tudo := v_rel = 'admin' or (v_rel = 'eu' and not p_como_outros);
  return jsonb_build_object(
    'id', p.id, 'relacao', v_rel, 'nome', p.display_name, 'usuario', p.username, 'papel', v_papel,
    'membro_desde', date_trunc('month', p.created_at),
    'foto', case when v_tudo or coalesce(pv ->> 'foto', 'true') = 'true' then p.avatar_path end,
    'bio', case when v_tudo or coalesce(pv ->> 'bio', 'true') = 'true' then p.bio end,
    'instituicao', case when v_tudo or coalesce(pv ->> 'instituicao', 'true') = 'true'
                     then coalesce(nullif(p.institution, ''), nullif(p.teacher_institution, '')) end,
    'etapa', case when v_tudo or coalesce(pv ->> 'instituicao', 'true') = 'true'
                     then nullif(concat_ws(' · ', nullif(p.education_level, ''), nullif(p.education_detail, '')), '') end,
    'disciplinas', case when v_papel = 'professor' then to_jsonb(p.teacher_subjects) end,
    'interesses', case when v_tudo or coalesce(pv ->> 'interesses', 'true') = 'true' then to_jsonb(p.interest_subjects) end,
    'conquistas', case when v_tudo or coalesce(pv ->> 'conquistas', 'false') = 'true' then jsonb_build_object(
        'laboratorios', (select count(*) from public.lab_usage where user_id = p.id),
        'aulas', (select count(*) from public.lesson_progress where user_id = p.id and completed_at is not null),
        'envios', (select count(*) from public.activity_submissions where student_id = p.id),
        'favoritos', (select count(*) from public.favorites where user_id = p.id)) end,
    'laboratorios', case when v_tudo or coalesce(pv ->> 'laboratorios', 'false') = 'true' then
        (select coalesce(jsonb_agg(lab order by visits desc), '[]'::jsonb) from (select lab, visits from public.lab_usage where user_id = p.id order by visits desc limit 6) x) end
  );
end $$;
revoke all on function public.perfil_visivel(uuid, boolean) from public, anon;
grant execute on function public.perfil_visivel(uuid, boolean) to authenticated;

-- Pessoas das minhas turmas (professores e alunos), respeitando quem aceitou aparecer para colegas.
create function public.turma_pessoas()
returns table (turma_id uuid, turma text, pessoa_id uuid, nome text, papel text, tem_foto boolean)
language sql stable security definer set search_path to '' as $$
  with minhas as (
    select classroom_id, 'aluno' como from public.student_classrooms where user_id = (select auth.uid())
    union select classroom_id, 'professor' from public.teacher_classrooms where user_id = (select auth.uid())
  ), pessoas as (
    select m.classroom_id, t.user_id, 'professor' papel from minhas m join public.teacher_classrooms t using (classroom_id)
    union
    select m.classroom_id, s.user_id, 'aluno' from minhas m join public.student_classrooms s using (classroom_id)
     where m.como = 'professor'
        or exists (select 1 from public.profiles pp where pp.id = s.user_id and coalesce(pp.privacy ->> 'colegas', 'false') = 'true')
  )
  select c.id, c.name, p.id, coalesce(p.display_name, 'Sem nome'), x.papel,
         coalesce(p.privacy ->> 'foto', 'true') = 'true' and p.avatar_path is not null
  from pessoas x join public.classrooms c on c.id = x.classroom_id join public.profiles p on p.id = x.user_id
  where x.user_id <> (select auth.uid()) and not public.conta_suspensa()
    and not exists (select 1 from public.account_deletions d where d.user_id = x.user_id and d.status = 'scheduled')
  order by c.name, x.papel desc, 4;
$$;
revoke all on function public.turma_pessoas() from public, anon;
grant execute on function public.turma_pessoas() to authenticated;


-- 6. Permissões por coluna (a tabela só libera colunas listadas desde a etapa de segurança).
grant select (username, institution, teacher_subjects, interest_subjects) on public.profiles to authenticated;
grant update (username, institution, teacher_subjects, interest_subjects, privacy, notification_prefs) on public.profiles to authenticated;

-- O próprio perfil completo (inclui termos aceitos, privacidade e preferências, que não são legíveis por outros).
create function public.meu_perfil() returns jsonb
language sql stable security definer set search_path to '' as $$
  select to_jsonb(p) from public.profiles p where p.id = (select auth.uid());
$$;
revoke all on function public.meu_perfil() from public, anon;
grant execute on function public.meu_perfil() to authenticated;
