-- Gerenciamento de turmas (08/12/2026): período letivo, arquivamento, validade do código,
-- professor responsável/auxiliar e operações administrativas completas, todas validadas no banco.

-- 1. Turmas: campos novos e situação "arquivada".
alter table public.classrooms
  add column academic_period text not null default '' check (char_length(academic_period) <= 40),
  add column join_code_expires_at timestamptz,
  add column archived_at timestamptz;
do $$
declare c text;
begin
  select conname into c from pg_constraint where conrelid = 'public.classrooms'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%status = ANY%';
  execute format('alter table public.classrooms drop constraint %I', c);
end $$;
alter table public.classrooms
  add constraint classrooms_status_check check (status in ('active','closed','completed','archived')),
  add constraint classrooms_datas_ordem check (starts_on is null or ends_on is null or ends_on >= starts_on);

-- 2. Professores: responsável (um por turma) e auxiliares; só professores aprovados.
alter table public.teacher_classrooms add column papel text not null default 'auxiliar' check (papel in ('responsavel','auxiliar'));
update public.teacher_classrooms t set papel = 'responsavel'
where (t.classroom_id, t.created_at) in (select classroom_id, min(created_at) from public.teacher_classrooms group by classroom_id);
create unique index teacher_classrooms_um_responsavel on public.teacher_classrooms (classroom_id) where papel = 'responsavel';
drop policy teacher_classrooms_admin_insert on public.teacher_classrooms;
create policy teacher_classrooms_admin_insert on public.teacher_classrooms for insert to authenticated
  with check (public.is_admin() and exists (
    select 1 from public.user_roles r join public.teacher_verifications v using (user_id)
    where r.user_id = teacher_classrooms.user_id and r.role = 'professor' and r.status = 'active' and v.status = 'verified'));
grant update (papel) on public.teacher_classrooms to authenticated;
create policy teacher_classrooms_admin_update on public.teacher_classrooms for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create function public.professor_aprovado(p_user uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.user_roles r join public.teacher_verifications v using (user_id)
                 where r.user_id = p_user and r.role = 'professor' and r.status = 'active' and v.status = 'verified');
$$;
revoke all on function public.professor_aprovado(uuid) from public, anon, authenticated;

-- 3. Entrada por código: respeita a validade do código.
create or replace function public.join_class_by_code(p_code text)
 returns uuid language plpgsql security definer set search_path to '' as $function$
declare
  v_user uuid := (select auth.uid());
  v_code text;
  v_falhas integer;
  v_class public.classrooms%rowtype;
begin
  if not public.has_active_role('aluno'::public.account_role) then
    raise exception 'Somente alunos ativos podem entrar em uma turma.';
  end if;
  v_code := left(upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')), 20);
  delete from seguranca.tentativas_codigo_turma where usuario = v_user and criado_em < now() - interval '1 day';
  select count(*) into v_falhas from seguranca.tentativas_codigo_turma
    where usuario = v_user and not sucesso and criado_em > now() - interval '15 minutes';
  if v_falhas >= 8 then
    raise exception 'Muitas tentativas com código inválido. Aguarde 15 minutos e tente de novo.' using errcode = '54000';
  end if;
  select c.* into v_class from public.classrooms c where upper(trim(c.join_code)) = v_code limit 1;
  if v_class.id is null then
    insert into seguranca.tentativas_codigo_turma(usuario, sucesso) values (v_user, false);
    if v_falhas + 1 = 8 then
      perform seguranca.alertar_admins('Alerta de segurança: muitos códigos de turma errados',
        'Uma conta de aluno errou o código de turma 8 vezes em 15 minutos e foi bloqueada por 15 minutos. Pode ser tentativa de adivinhar códigos.',
        'join-limite:' || v_user::text || ':' || to_char(date_trunc('hour', now()), 'YYYYMMDDHH24'));
    end if;
    return null;
  end if;
  if not v_class.is_open or not v_class.join_code_enabled or v_class.status <> 'active'
     or (v_class.join_code_expires_at is not null and v_class.join_code_expires_at < now())
     or (v_class.starts_on is not null and v_class.starts_on > current_date)
     or (v_class.ends_on is not null and v_class.ends_on < current_date) then
    raise exception 'Esta turma não está mais aceitando novos alunos.';
  end if;
  insert into public.student_classrooms(classroom_id, user_id) values (v_class.id, v_user) on conflict do nothing;
  insert into seguranca.tentativas_codigo_turma(usuario, sucesso) values (v_user, true);
  return v_class.id;
end;
$function$;

-- 4. Lista de turmas com números reais.
create function public.admin_turmas()
returns table (id uuid, nome text, descricao text, disciplina text, serie text, etapa text, periodo text, inicio date, fim date,
  situacao text, aberta boolean, codigo text, codigo_ativo boolean, codigo_validade timestamptz, criada_em timestamptz, arquivada_em timestamptz,
  alunos bigint, professores jsonb, atividades bigint, materiais bigint)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return query
  select c.id, c.name, c.description, c.discipline, c.grade_level, c.education_level, c.academic_period, c.starts_on, c.ends_on,
         c.status, c.is_open, c.join_code, c.join_code_enabled, c.join_code_expires_at, c.created_at, c.archived_at,
         (select count(*) from public.student_classrooms s where s.classroom_id = c.id),
         (select coalesce(jsonb_agg(jsonb_build_object('id', t.user_id, 'nome', coalesce(p.display_name, 'Professor'), 'papel', t.papel) order by t.papel desc, p.display_name), '[]'::jsonb)
            from public.teacher_classrooms t left join public.profiles p on p.id = t.user_id where t.classroom_id = c.id),
         (select count(*) from public.classroom_activities a where a.classroom_id = c.id),
         (select count(*) from public.class_resources r where r.classroom_id = c.id) + (select count(*) from public.class_lessons l where l.classroom_id = c.id)
  from public.classrooms c order by (c.status = 'archived'), c.created_at desc;
end $$;

-- 5. Criar ou editar turma, com professores, numa operação só.
create function public.admin_turma_salvar(p_turma uuid, p_dados jsonb, p_responsavel uuid, p_auxiliares uuid[] default '{}')
returns uuid language plpgsql volatile security definer set search_path to '' as $$
declare
  v_id uuid := p_turma;
  v_nome text := btrim(coalesce(p_dados ->> 'nome', ''));
  v_periodo text := btrim(coalesce(p_dados ->> 'periodo', ''));
  v_disc text := btrim(coalesce(p_dados ->> 'disciplina', ''));
  v_status text := coalesce(nullif(p_dados ->> 'situacao', ''), 'active');
  v_inicio date := nullif(p_dados ->> 'inicio', '')::date;
  v_fim date := nullif(p_dados ->> 'fim', '')::date;
  v_aux uuid[] := array(select distinct x from unnest(coalesce(p_auxiliares, '{}')) x where x is not null and x is distinct from p_responsavel);
  v_prof uuid;
  v_todos uuid[];
begin
  if not public.is_admin() then raise exception 'Apenas o administrador pode gerenciar turmas.'; end if;
  v_todos := array_remove(array[p_responsavel], null) || v_aux;
  if char_length(v_nome) not between 2 and 100 then raise exception 'O nome da turma precisa ter de 2 a 100 caracteres.'; end if;
  if v_status not in ('active','closed','completed','archived') then raise exception 'Situação inválida.'; end if;
  if v_inicio is not null and v_fim is not null and v_fim < v_inicio then raise exception 'O encerramento não pode ser antes do início.'; end if;
  if exists (select 1 from public.classrooms c where c.id is distinct from v_id and c.status <> 'archived'
             and lower(c.name) = lower(v_nome) and lower(c.academic_period) = lower(v_periodo) and lower(c.discipline) = lower(v_disc)) then
    raise exception 'Já existe uma turma com esse nome, disciplina e período. Mude o nome ou o período.';
  end if;
  foreach v_prof in array v_todos loop
    if not public.professor_aprovado(v_prof) then raise exception 'Só professores aprovados podem ser vinculados à turma.'; end if;
  end loop;
  if v_id is null then
    insert into public.classrooms (name, description, discipline, grade_level, education_level, academic_period, starts_on, ends_on, status, created_by, archived_at)
    values (v_nome, left(coalesce(p_dados ->> 'descricao', ''), 1000), left(v_disc, 100), left(coalesce(p_dados ->> 'serie', ''), 100),
            coalesce(nullif(p_dados ->> 'etapa', ''), 'Ensino Médio'), left(v_periodo, 40), v_inicio, v_fim, v_status, auth.uid(),
            case when v_status = 'archived' then now() end)
    returning id into v_id;
  else
    update public.classrooms set name = v_nome, description = left(coalesce(p_dados ->> 'descricao', ''), 1000), discipline = left(v_disc, 100),
      grade_level = left(coalesce(p_dados ->> 'serie', ''), 100), education_level = coalesce(nullif(p_dados ->> 'etapa', ''), education_level),
      academic_period = left(v_periodo, 40), starts_on = v_inicio, ends_on = v_fim, status = v_status,
      archived_at = case when v_status = 'archived' then coalesce(archived_at, now()) else null end
    where id = v_id;
    if not found then raise exception 'Turma não encontrada.'; end if;
  end if;
  delete from public.teacher_classrooms t where t.classroom_id = v_id and not (t.user_id = any (v_todos));
  update public.teacher_classrooms set papel = 'auxiliar' where classroom_id = v_id and papel = 'responsavel' and user_id is distinct from p_responsavel;
  if p_responsavel is not null then
    insert into public.teacher_classrooms (classroom_id, user_id, papel) values (v_id, p_responsavel, 'responsavel')
    on conflict (classroom_id, user_id) do update set papel = 'responsavel';
  end if;
  insert into public.teacher_classrooms (classroom_id, user_id, papel) select v_id, x, 'auxiliar' from unnest(v_aux) x
  on conflict (classroom_id, user_id) do update set papel = 'auxiliar';
  return v_id;
end $$;

-- 6. Situação (arquivar, reativar, inativar) sem mexer no resto.
create function public.admin_turma_situacao(p_turma uuid, p_situacao text) returns void
language plpgsql volatile security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  if p_situacao not in ('active','closed','completed','archived') then raise exception 'Situação inválida.'; end if;
  update public.classrooms set status = p_situacao, archived_at = case when p_situacao = 'archived' then now() else null end where id = p_turma;
  if not found then raise exception 'Turma não encontrada.'; end if;
end $$;

-- 7. Estudantes: lista completa e inclusão em lote (só alunos ativos; repetidos são ignorados).
create function public.admin_turma_alunos(p_turma uuid)
returns table (user_id uuid, nome text, email text, entrou_em timestamptz, situacao text, ultimo_acesso timestamptz, exclusao_agendada boolean)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return query select s.user_id, coalesce(p.display_name, 'Sem nome'), u.email::text, s.joined_at, r.status::text, u.last_sign_in_at,
    exists (select 1 from public.account_deletions d where d.user_id = s.user_id and d.status = 'scheduled')
  from public.student_classrooms s left join public.profiles p on p.id = s.user_id left join auth.users u on u.id = s.user_id
  left join public.user_roles r on r.user_id = s.user_id
  where s.classroom_id = p_turma order by 2;
end $$;

create function public.admin_turma_alunos_adicionar(p_turma uuid, p_alunos uuid[]) returns integer
language plpgsql volatile security definer set search_path to '' as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  if cardinality(coalesce(p_alunos, '{}')) > 500 then raise exception 'Adicione no máximo 500 estudantes por vez.'; end if;
  if exists (select 1 from public.classrooms where id = p_turma and status = 'archived') then raise exception 'Reative a turma antes de adicionar estudantes.'; end if;
  if not exists (select 1 from public.classrooms where id = p_turma) then raise exception 'Turma não encontrada.'; end if;
  insert into public.student_classrooms (classroom_id, user_id)
  select p_turma, r.user_id from public.user_roles r where r.user_id = any (p_alunos) and r.role = 'aluno' and r.status = 'active'
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- 8. Código de convite: ativar/desativar, validade opcional e renovação.
create function public.admin_turma_codigo(p_turma uuid, p_ativo boolean, p_validade timestamptz default null, p_renovar boolean default false)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare v_code text; v_res jsonb;
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  if p_validade is not null and p_validade <= now() then raise exception 'A validade precisa ser uma data futura.'; end if;
  if p_renovar then
    loop v_code := public.generate_class_join_code(); exit when not exists (select 1 from public.classrooms where join_code = v_code); end loop;
  end if;
  update public.classrooms set join_code_enabled = coalesce(p_ativo, join_code_enabled), join_code_expires_at = p_validade,
    join_code = coalesce(v_code, join_code) where id = p_turma
  returning jsonb_build_object('codigo', join_code, 'ativo', join_code_enabled, 'validade', join_code_expires_at) into v_res;
  if v_res is null then raise exception 'Turma não encontrada.'; end if;
  return v_res;
end $$;

-- 9. Duplicar: copia dados e permissões; professores e estudantes só se pedido. Código novo.
create function public.admin_turma_duplicar(p_turma uuid, p_nome text, p_professores boolean default true, p_alunos boolean default false)
returns uuid language plpgsql volatile security definer set search_path to '' as $$
declare o public.classrooms; v_id uuid;
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  select * into o from public.classrooms where id = p_turma;
  if not found then raise exception 'Turma não encontrada.'; end if;
  v_id := public.admin_turma_salvar(null, jsonb_build_object('nome', p_nome, 'descricao', o.description, 'disciplina', o.discipline, 'serie', o.grade_level,
    'etapa', o.education_level, 'periodo', o.academic_period, 'inicio', o.starts_on, 'fim', o.ends_on, 'situacao', 'active'), null, '{}');
  update public.class_permissions n set can_create_activities = p.can_create_activities, can_edit_activities = p.can_edit_activities,
    can_publish_activities = p.can_publish_activities, require_activity_approval = p.require_activity_approval, can_create_lessons = p.can_create_lessons,
    can_edit_lessons = p.can_edit_lessons, can_send_materials = p.can_send_materials, can_view_progress = p.can_view_progress, updated_by = auth.uid(), updated_at = now()
  from public.class_permissions p where p.classroom_id = p_turma and n.classroom_id = v_id;
  if p_professores then
    insert into public.teacher_classrooms (classroom_id, user_id, papel)
    select v_id, t.user_id, t.papel from public.teacher_classrooms t where t.classroom_id = p_turma and public.professor_aprovado(t.user_id);
  end if;
  if p_alunos then
    insert into public.student_classrooms (classroom_id, user_id)
    select v_id, s.user_id from public.student_classrooms s join public.user_roles r using (user_id) where s.classroom_id = p_turma and r.status = 'active';
  end if;
  return v_id;
end $$;

-- 10. Histórico de alterações da turma (trilha de auditoria).
create function public.admin_turma_historico(p_turma uuid)
returns table (ocorrido_em timestamptz, ator text, tabela text, operacao text, pessoa text, mudancas jsonb)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return query
  select a.ocorrido_em, coalesce(p.display_name, case when a.ator is null then 'Sistema' else 'Conta removida' end), replace(a.tabela, 'public.', ''), a.operacao,
         (select pp.display_name from public.profiles pp where pp.id::text = coalesce(a.depois ->> 'user_id', a.antes ->> 'user_id')),
         (select coalesce(jsonb_object_agg(k, jsonb_build_object('antes', a.antes -> k, 'depois', a.depois -> k)), '{}'::jsonb)
            from unnest(array['name','status','discipline','grade_level','academic_period','starts_on','ends_on','is_open','join_code_enabled','papel',
                              'can_create_activities','can_publish_activities','can_send_materials','can_view_progress','require_activity_approval']) k
            where a.operacao = 'UPDATE' and (a.antes -> k) is distinct from (a.depois -> k))
  from seguranca.auditoria a left join public.profiles p on p.id = a.ator
  where a.tabela in ('public.classrooms','public.teacher_classrooms','public.student_classrooms','public.class_permissions')
    and p_turma::text in (coalesce(a.depois ->> 'id', ''), coalesce(a.antes ->> 'id', ''), coalesce(a.depois ->> 'classroom_id', ''), coalesce(a.antes ->> 'classroom_id', ''))
  order by a.id desc limit 100;
end $$;

do $$
declare f text;
begin
  foreach f in array array['admin_turmas()','admin_turma_salvar(uuid,jsonb,uuid,uuid[])','admin_turma_situacao(uuid,text)','admin_turma_alunos(uuid)',
    'admin_turma_alunos_adicionar(uuid,uuid[])','admin_turma_codigo(uuid,boolean,timestamptz,boolean)','admin_turma_duplicar(uuid,text,boolean,boolean)','admin_turma_historico(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
