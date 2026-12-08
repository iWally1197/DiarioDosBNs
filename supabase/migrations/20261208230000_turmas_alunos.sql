-- Turmas do estudante (08/12/2026): mural, atividades com questões objetivas e arquivos,
-- rascunhos, laboratórios recomendados, novidades e avisos. Regras no banco.

-- 1. Avisos importantes e capa da turma.
alter table public.class_announcements add column is_important boolean not null default false;
alter table public.classrooms add column cover text not null default '' check (cover in ('', 'ondas', 'orbitas', 'moleculas', 'grade', 'celulas', 'estrelas', 'circuito'));

-- 2. Questões objetivas (alternativas) e gabarito separado, que estudantes não leem.
alter table public.activity_questions
  add column kind text not null default 'discursiva' check (kind in ('discursiva','objetiva')),
  add column choices jsonb not null default '[]' check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) <= 10),
  add column points numeric check (points is null or points >= 0);
create table public.activity_question_keys (
  question_id uuid primary key references public.activity_questions (id) on delete cascade,
  correct_index integer not null check (correct_index between 0 and 9)
);
alter table public.activity_question_keys enable row level security;
revoke all on table public.activity_question_keys from public, anon, authenticated;
grant select, insert, update, delete on table public.activity_question_keys to authenticated;
create policy question_keys_admin_ou_autor on public.activity_question_keys for all to authenticated
  using (public.is_admin() or exists (select 1 from public.activity_questions q join public.activities a on a.id = q.activity_id
         where q.id = activity_question_keys.question_id and a.created_by = (select auth.uid())))
  with check (public.is_admin() or exists (select 1 from public.activity_questions q join public.activities a on a.id = q.activity_id
         where q.id = activity_question_keys.question_id and a.created_by = (select auth.uid())));
create policy conta_suspensa_bloqueio on public.activity_question_keys as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));

-- 3. Atividade que aceita arquivos; entregas estruturadas; nota na devolutiva.
alter table public.activities add column allow_files boolean not null default false;
grant update (allow_files) on public.activities to authenticated;
alter table public.activity_submissions
  add column answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 65536),
  add column files text[] not null default '{}' check (cardinality(files) <= 5);
alter table public.submission_feedback add column score numeric check (score is null or score >= 0);

-- 4. Rascunho da resposta: só a própria pessoa vê; não aparece para professores.
create table public.submission_drafts (
  student_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity_id uuid not null references public.activities (id) on delete cascade,
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 65536),
  updated_at timestamptz not null default now(),
  primary key (student_id, activity_id, classroom_id)
);
alter table public.submission_drafts enable row level security;
revoke all on table public.submission_drafts from public, anon, authenticated;
grant select, insert, update, delete on table public.submission_drafts to authenticated;
create policy submission_drafts_proprios on public.submission_drafts for all to authenticated
  using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()) and public.student_has_activity(activity_id, classroom_id));
create policy conta_suspensa_bloqueio on public.submission_drafts as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));

-- 5. Laboratórios recomendados na turma (os laboratórios do site, com orientação do professor).
create table public.class_labs (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  lab text not null check (lab ~ '^[a-z0-9-]{2,40}$'),
  instructions text not null default '' check (char_length(instructions) <= 2000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (classroom_id, lab)
);
alter table public.class_labs enable row level security;
revoke all on table public.class_labs from public, anon, authenticated;
grant select, insert, update, delete on table public.class_labs to authenticated;
create policy class_labs_ler on public.class_labs for select to authenticated
  using (public.is_admin() or public.is_teacher_of_class(classroom_id) or public.is_student_of_class(classroom_id));
create policy class_labs_gerir on public.class_labs for all to authenticated
  using (public.is_admin() or public.teacher_class_can(classroom_id, 'send_materials'))
  with check (public.is_admin() or (public.teacher_class_can(classroom_id, 'send_materials') and created_by = (select auth.uid())));
create policy conta_suspensa_bloqueio on public.class_labs as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));
create trigger auditoria_class_labs after insert or update or delete on public.class_labs for each row execute function seguranca.registrar_auditoria();

-- 6. Última visita à turma (para o indicador de novidades).
create table public.class_visits (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  last_seen timestamptz not null default now(),
  primary key (user_id, classroom_id)
);
alter table public.class_visits enable row level security;
revoke all on table public.class_visits from public, anon, authenticated;
grant select, insert, update on table public.class_visits to authenticated;
create policy class_visits_proprias on public.class_visits for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (public.is_student_of_class(classroom_id) or public.is_teacher_of_class(classroom_id)));
create policy conta_suspensa_bloqueio on public.class_visits as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));

-- 7. Arquivos de entrega: entregas/<turma>/<atividade>/<estudante>/<uuid>_<nome>
create policy "DBN entregas envio do estudante" on storage.objects for insert to authenticated
  with check (bucket_id = 'class-materials' and case when name ~ '^entregas/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}_[A-Za-z0-9._-]{1,120}$'
    then split_part(name, '/', 4) = (select auth.uid())::text
     and public.student_has_activity(split_part(name, '/', 3)::uuid, split_part(name, '/', 2)::uuid)
     and exists (select 1 from public.activities a where a.id = split_part(name, '/', 3)::uuid and a.allow_files)
    else false end);
create policy "DBN entregas leitura" on storage.objects for select to authenticated
  using (bucket_id = 'class-materials' and case when name ~ '^entregas/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/'
    then split_part(name, '/', 4) = (select auth.uid())::text or public.is_admin() or public.teacher_class_can(split_part(name, '/', 2)::uuid, 'view_progress')
    else false end);
create policy "DBN entregas exclusao do estudante" on storage.objects for delete to authenticated
  using (bucket_id = 'class-materials' and case when name ~ '^entregas/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/'
    then split_part(name, '/', 4) = (select auth.uid())::text
     and public.student_has_activity(split_part(name, '/', 3)::uuid, split_part(name, '/', 2)::uuid)
    else false end);

-- 8. Minhas turmas (estudante): números reais, professor responsável e novidades desde a última visita.
create function public.aluno_turmas()
returns table (id uuid, nome text, disciplina text, serie text, periodo text, etapa text, capa text, situacao text,
  professor text, atividades bigint, materiais bigint, pendentes bigint, novidades bigint, ultima_publicacao timestamptz)
language sql stable security definer set search_path to '' as $$
  with minhas as (
    select s.classroom_id, coalesce(v.last_seen, s.joined_at) desde
    from public.student_classrooms s left join public.class_visits v on v.classroom_id = s.classroom_id and v.user_id = s.user_id
    where s.user_id = (select auth.uid()) and not public.conta_suspensa()
  ), itens as (
    select a.classroom_id, a.created_at quando from public.class_announcements a join minhas m on m.classroom_id = a.classroom_id
    union all select l.classroom_id, l.created_at from public.class_lessons l join minhas m on m.classroom_id = l.classroom_id where l.is_published
    union all select r.classroom_id, r.created_at from public.class_resources r join minhas m on m.classroom_id = r.classroom_id
    union all select b.classroom_id, b.created_at from public.class_labs b join minhas m on m.classroom_id = b.classroom_id
    union all select ca.classroom_id, ca.created_at from public.classroom_activities ca join minhas m on m.classroom_id = ca.classroom_id
      join public.activities x on x.id = ca.activity_id where x.is_published and x.approval_status = 'approved'
  )
  select c.id, c.name, c.discipline, c.grade_level, c.academic_period, c.education_level, c.cover, c.status,
    (select coalesce(p.display_name, 'Professor') from public.teacher_classrooms t left join public.profiles p on p.id = t.user_id
      where t.classroom_id = c.id order by (t.papel = 'responsavel') desc, t.created_at limit 1),
    (select count(*) from public.classroom_activities ca join public.activities x on x.id = ca.activity_id
      where ca.classroom_id = c.id and x.is_published and x.approval_status = 'approved'),
    (select count(*) from public.class_resources r where r.classroom_id = c.id) + (select count(*) from public.class_lessons l where l.classroom_id = c.id and l.is_published),
    (select count(*) from public.classroom_activities ca join public.activities x on x.id = ca.activity_id
      where ca.classroom_id = c.id and x.is_published and x.approval_status = 'approved' and (ca.due_at is null or ca.due_at >= now())
        and not exists (select 1 from public.activity_submissions s where s.activity_id = ca.activity_id and s.classroom_id = c.id and s.student_id = (select auth.uid()))),
    (select count(*) from itens i where i.classroom_id = c.id and i.quando > m.desde),
    (select max(i.quando) from itens i where i.classroom_id = c.id)
  from minhas m join public.classrooms c on c.id = m.classroom_id
  order by (c.status = 'active') desc, 14 desc nulls last, c.name;
$$;

-- 9. Mural da turma: avisos, aulas, materiais, atividades e laboratórios, com autor.
create function public.turma_mural(p_turma uuid)
returns table (tipo text, id uuid, titulo text, corpo text, url text, autor_id uuid, autor_nome text, criado_em timestamptz, importante boolean, prazo timestamptz)
language plpgsql stable security definer set search_path to '' as $$
begin
  if public.conta_suspensa() or not (public.is_admin() or public.is_teacher_of_class(p_turma) or public.is_student_of_class(p_turma)) then
    raise exception 'Você não participa desta turma.';
  end if;
  return query
  select x.tipo, x.id, x.titulo, x.corpo, x.url, x.autor, coalesce(p.display_name, 'Equipe do Diário dos BNs'), x.quando, x.importante, x.prazo
  from (
    select 'aviso'::text tipo, a.id, a.title titulo, a.body corpo, null::text url, a.created_by autor, a.created_at quando, a.is_important importante, null::timestamptz prazo
      from public.class_announcements a where a.classroom_id = p_turma
    union all select 'aula', l.id, l.title, l.body, null, l.created_by, l.created_at, false, null
      from public.class_lessons l where l.classroom_id = p_turma and (l.is_published or not public.is_student_of_class(p_turma))
    union all select 'material', r.id, r.title, r.description, r.resource_url, r.created_by, r.created_at, false, null
      from public.class_resources r where r.classroom_id = p_turma
    union all select 'laboratorio', b.id, b.lab, b.instructions, null, b.created_by, b.created_at, false, null
      from public.class_labs b where b.classroom_id = p_turma
    union all select 'atividade', x.id, x.title, x.description, null, ca.assigned_by, ca.created_at, false, ca.due_at
      from public.classroom_activities ca join public.activities x on x.id = ca.activity_id
      where ca.classroom_id = p_turma and x.is_published and x.approval_status = 'approved'
  ) x left join public.profiles p on p.id = x.autor
  order by x.quando desc limit 200;
end $$;

-- 10. Atividades do estudante com a situação calculada no banco.
create function public.aluno_atividades(p_turma uuid default null)
returns table (activity_id uuid, turma_id uuid, turma text, titulo text, descricao text, disciplina text, pontos numeric, publicada_em timestamptz,
  prazo timestamptz, professor text, situacao text, entregue_em timestamptz, nota numeric, aceita_arquivos boolean, questoes bigint)
language sql stable security definer set search_path to '' as $$
  select x.id, c.id, c.name, x.title, x.description, coalesce(nullif(x.subject, ''), c.discipline), x.points, coalesce(x.published_at, ca.created_at),
    ca.due_at, coalesce(p.display_name, 'Professor'),
    case when f.submission_id is not null then 'corrigida'
         when s.id is not null then 'entregue'
         when ca.due_at is not null and ca.due_at < now() then 'atrasada'
         when d.student_id is not null then 'em_andamento'
         else 'pendente' end,
    s.submitted_at, f.score, x.allow_files, (select count(*) from public.activity_questions q where q.activity_id = x.id)
  from public.student_classrooms sc
  join public.classrooms c on c.id = sc.classroom_id
  join public.classroom_activities ca on ca.classroom_id = c.id
  join public.activities x on x.id = ca.activity_id and x.is_published and x.approval_status = 'approved'
  left join public.profiles p on p.id = ca.assigned_by
  left join public.activity_submissions s on s.activity_id = x.id and s.classroom_id = c.id and s.student_id = sc.user_id
  left join public.submission_feedback f on f.submission_id = s.id
  left join public.submission_drafts d on d.activity_id = x.id and d.classroom_id = c.id and d.student_id = sc.user_id
  where sc.user_id = (select auth.uid()) and not public.conta_suspensa() and (p_turma is null or c.id = p_turma)
  order by (ca.due_at is null), ca.due_at, ca.created_at desc;
$$;

-- 11. Entrega: valida tudo no banco (turma, prazo, questões, alternativas, arquivos) e grava.
create function public.aluno_entregar(p_atividade uuid, p_turma uuid, p_respostas jsonb, p_arquivos text[] default '{}')
returns timestamptz language plpgsql volatile security definer set search_path to '' as $$
declare
  v_uid uuid := auth.uid();
  a public.activities;
  q record;
  v_val jsonb;
  v_txt text := '';
  v_tem boolean := false;
  v_arq text;
  v_quando timestamptz;
  v_resp jsonb := coalesce(p_respostas, '{}'::jsonb);
begin
  if v_uid is null or not public.student_has_activity(p_atividade, p_turma) then
    raise exception 'Esta atividade não está aberta para entrega (fora do prazo ou fora da turma).';
  end if;
  if jsonb_typeof(v_resp) <> 'object' or pg_column_size(v_resp) > 60000 then raise exception 'Resposta inválida.'; end if;
  select * into a from public.activities where id = p_atividade;
  if exists (select 1 from public.activity_submissions s join public.submission_feedback f on f.submission_id = s.id
             where s.activity_id = p_atividade and s.classroom_id = p_turma and s.student_id = v_uid) then
    raise exception 'Esta atividade já foi corrigida e não aceita nova entrega.';
  end if;
  -- só chaves de questões desta atividade (ou "geral" quando não há questões)
  if exists (select 1 from jsonb_object_keys(v_resp) k where k <> 'geral'
             and not exists (select 1 from public.activity_questions qq where qq.activity_id = p_atividade and qq.id::text = k)) then
    raise exception 'A resposta tem questões que não pertencem a esta atividade.';
  end if;
  for q in select * from public.activity_questions where activity_id = p_atividade order by position, created_at loop
    v_val := v_resp -> q.id::text;
    if q.kind = 'objetiva' then
      if v_val is not null and (jsonb_typeof(v_val) <> 'number' or (v_val #>> '{}')::int not between 0 and jsonb_array_length(q.choices) - 1) then
        raise exception 'Alternativa inválida.';
      end if;
      v_txt := v_txt || q.position || '. ' || left(q.prompt, 200) || E'\n' || coalesce('Alternativa ' || chr(65 + (v_val #>> '{}')::int) || ') ' || (q.choices ->> (v_val #>> '{}')::int), '(sem resposta)') || E'\n\n';
    else
      if v_val is not null and (jsonb_typeof(v_val) <> 'string' or char_length(v_val #>> '{}') > 4000) then raise exception 'Cada resposta pode ter até 4.000 caracteres.'; end if;
      v_txt := v_txt || q.position || '. ' || left(q.prompt, 200) || E'\n' || coalesce(nullif(btrim(v_val #>> '{}'), ''), '(sem resposta)') || E'\n\n';
    end if;
    if v_val is not null and btrim(v_val #>> '{}') <> '' then v_tem := true; end if;
  end loop;
  if v_resp ? 'geral' then
    if jsonb_typeof(v_resp -> 'geral') <> 'string' or char_length(v_resp ->> 'geral') > 4000 then raise exception 'A resposta pode ter até 4.000 caracteres.'; end if;
    if btrim(v_resp ->> 'geral') <> '' then v_tem := true; v_txt := v_txt || btrim(v_resp ->> 'geral'); end if;
  end if;
  if cardinality(coalesce(p_arquivos, '{}')) > 5 then raise exception 'Envie no máximo 5 arquivos.'; end if;
  foreach v_arq in array coalesce(p_arquivos, '{}') loop
    if not a.allow_files then raise exception 'Esta atividade não aceita arquivos.'; end if;
    if v_arq !~ ('^entregas/' || p_turma || '/' || p_atividade || '/' || v_uid || '/[0-9a-f-]{36}_[A-Za-z0-9._-]{1,120}$')
       or not exists (select 1 from storage.objects o where o.bucket_id = 'class-materials' and o.name = v_arq) then
      raise exception 'Arquivo inválido.';
    end if;
    v_tem := true;
  end loop;
  if not v_tem then raise exception 'Responda ao menos uma questão ou envie um arquivo.'; end if;
  insert into public.activity_submissions (activity_id, classroom_id, student_id, response, answers, files, submitted_at)
  values (p_atividade, p_turma, v_uid, left(btrim(v_txt), 5000), v_resp, coalesce(p_arquivos, '{}'), now())
  on conflict (activity_id, classroom_id, student_id) do update
    set response = excluded.response, answers = excluded.answers, files = excluded.files, submitted_at = now()
  returning submitted_at into v_quando;
  delete from public.submission_drafts where student_id = v_uid and activity_id = p_atividade and classroom_id = p_turma;
  return v_quando;
end $$;

do $$
declare f text;
begin
  foreach f in array array['aluno_turmas()','turma_mural(uuid)','aluno_atividades(uuid)','aluno_entregar(uuid,uuid,jsonb,text[])'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- 12. Avisos automáticos que faltavam: material novo, laboratório recomendado e prazo alterado.
create function public.notify_class_material() returns trigger language plpgsql security definer set search_path to '' as $$
declare v_titulo text; v_corpo text;
begin
  if tg_table_name = 'class_labs' then
    v_titulo := 'Laboratório recomendado na turma';
    v_corpo := coalesce(nullif(new.instructions, ''), 'Seu professor recomendou um laboratório.');
  else
    v_titulo := 'Novo material: ' || new.title;
    v_corpo := coalesce(new.description, '');
  end if;
  insert into public.notifications (recipient_id, kind, title, body, href)
  select sc.user_id, 'new_material', left(v_titulo, 160), left(v_corpo, 500), 'turma.html?id=' || new.classroom_id::text
  from public.student_classrooms sc where sc.classroom_id = new.classroom_id;
  return new;
end $$;
create trigger class_resource_notify_students after insert on public.class_resources for each row execute function public.notify_class_material();
create trigger class_lab_notify_students after insert on public.class_labs for each row execute function public.notify_class_material();

create function public.notify_due_changed() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.due_at is not distinct from old.due_at then return new; end if;
  insert into public.notifications (recipient_id, kind, title, body, href)
  select sc.user_id, 'deadline_changed', left('Prazo alterado: ' || a.title, 160),
    case when new.due_at is null then 'A atividade não tem mais prazo de entrega.' else 'Novo prazo: ' || to_char(new.due_at at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') end,
    'turma.html?id=' || new.classroom_id::text
  from public.student_classrooms sc join public.activities a on a.id = new.activity_id
  where sc.classroom_id = new.classroom_id and a.is_published and a.approval_status = 'approved';
  return new;
end $$;
create trigger classroom_activity_due_changed after update of due_at on public.classroom_activities for each row execute function public.notify_due_changed();
