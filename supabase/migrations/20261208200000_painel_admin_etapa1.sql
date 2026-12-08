-- Painel administrativo, etapa 1 (08/12/2026): consultas só de leitura para o painel novo.
-- Todas exigem public.is_admin() (papel admin ativo + segundo fator quando a conta tem um).
-- Nenhuma tabela nova; nenhuma regra de acesso alterada.

-- Visão geral: números e séries semanais, tudo calculado no banco.
create function public.admin_painel_resumo(p_semanas integer default 12)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  v_semanas integer := least(greatest(coalesce(p_semanas, 12), 4), 52);
  v_inicio timestamptz := date_trunc('week', now()) - make_interval(weeks => v_semanas - 1);
  r jsonb;
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  with contas as (
    select r.user_id, r.role::text papel, r.status::text situacao, u.created_at, u.last_sign_in_at,
           u.email_confirmed_at is not null confirmado, v.status verificacao
    from public.user_roles r join auth.users u on u.id = r.user_id
    left join public.teacher_verifications v on v.user_id = r.user_id
  ), semanas as (
    select generate_series(v_inicio, date_trunc('week', now()), interval '1 week') inicio
  )
  select jsonb_build_object(
    'gerado_em', now(),
    'contas', (select jsonb_build_object(
        'alunos', count(*) filter (where papel = 'aluno' and situacao = 'active' and confirmado),
        'alunos_total', count(*) filter (where papel = 'aluno'),
        'professores_aprovados', count(*) filter (where papel = 'professor' and situacao = 'active' and verificacao = 'verified'),
        'professores_pendentes', count(*) filter (where papel = 'professor' and situacao = 'pending' and coalesce(verificacao, 'pending') in ('pending','review')),
        'escolas', count(*) filter (where papel = 'escola' and situacao = 'active'),
        'escolas_pendentes', count(*) filter (where papel = 'escola' and situacao = 'pending'),
        'administradores', count(*) filter (where papel = 'admin'),
        'bloqueadas', count(*) filter (where situacao = 'blocked'),
        'ativos_30d', count(*) filter (where last_sign_in_at > now() - interval '30 days'),
        'ativos_7d', count(*) filter (where last_sign_in_at > now() - interval '7 days'),
        'novos_7d', count(*) filter (where created_at > now() - interval '7 days'),
        'novos_30d', count(*) filter (where created_at > now() - interval '30 days'),
        'sem_confirmar', count(*) filter (where not confirmado),
        'total', count(*)) from contas),
    'conteudo', jsonb_build_object(
        'questoes', (select count(*) from public.physics_questions),
        'questoes_publicadas', (select count(*) from public.physics_questions where status = 'published'),
        'cursos', (select count(*) from public.courses),
        'aulas', (select count(*) from public.lessons),
        'turmas', (select count(*) from public.classrooms),
        'turmas_abertas', (select count(*) from public.classrooms where is_open),
        'animacoes_publicadas', (select count(*) from public.animations where is_published),
        'downloads', (select count(*) from public.downloads),
        'atividades', (select count(*) from public.activities),
        'envios', (select count(*) from public.activity_submissions),
        'aulas_concluidas', (select count(*) from public.lesson_progress where completed_at is not null),
        'laboratorios_usados', (select count(distinct lab) from public.lab_usage),
        'visitas_laboratorios', (select coalesce(sum(visits), 0) from public.lab_usage)),
    'pendencias', jsonb_build_object(
        'professores', (select count(*) from contas where papel = 'professor' and situacao = 'pending' and coalesce(verificacao, 'pending') in ('pending','review')),
        'escolas', (select count(*) from contas where papel = 'escola' and situacao = 'pending'),
        'atividades', (select count(*) from public.activities where approval_status = 'pending'),
        'exclusoes', (select count(*) from public.account_deletions where status = 'scheduled'),
        'exclusoes_com_falha', (select count(*) from public.account_deletions where status = 'scheduled' and attempts > 0)),
    'semanas', (select jsonb_agg(jsonb_build_object(
        'inicio', s.inicio,
        'alunos', (select count(*) from contas c where c.papel = 'aluno' and c.created_at >= s.inicio and c.created_at < s.inicio + interval '1 week'),
        'professores', (select count(*) from contas c where c.papel = 'professor' and c.created_at >= s.inicio and c.created_at < s.inicio + interval '1 week'),
        'outros', (select count(*) from contas c where c.papel not in ('aluno','professor') and c.created_at >= s.inicio and c.created_at < s.inicio + interval '1 week'),
        'acumulado', (select count(*) from contas c where c.created_at < s.inicio + interval '1 week'),
        'envios', (select count(*) from public.activity_submissions a where a.submitted_at >= s.inicio and a.submitted_at < s.inicio + interval '1 week'),
        'aulas', (select count(*) from public.lesson_progress l where l.completed_at >= s.inicio and l.completed_at < s.inicio + interval '1 week'),
        'laboratorios_novos', (select count(*) from public.lab_usage l where l.first_at >= s.inicio and l.first_at < s.inicio + interval '1 week'))
        order by s.inicio) from semanas s),
    'laboratorios', (select coalesce(jsonb_agg(jsonb_build_object('lab', lab, 'pessoas', pessoas, 'visitas', visitas, 'ultima', ultima) order by visitas desc), '[]'::jsonb)
        from (select lab, count(*) pessoas, sum(visits) visitas, max(last_at) ultima from public.lab_usage group by lab) x)
  ) into r;
  return r;
end $$;

-- Lista de contas com busca por nome ou e-mail, filtros e paginação.
create function public.admin_listar_usuarios(p_busca text default '', p_papel text default '', p_situacao text default '',
  p_limite integer default 25, p_deslocamento integer default 0)
returns table (id uuid, nome text, email text, papel text, situacao text, verificacao text, criado_em timestamptz,
  ultimo_acesso timestamptz, email_confirmado boolean, exclusao_em timestamptz, total bigint)
language plpgsql stable security definer set search_path to '' as $$
declare v_busca text := nullif(trim(coalesce(p_busca, '')), '');
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return query
  with base as (
    select p.id, coalesce(p.display_name, '') nome, u.email::text email, r.role::text papel, r.status::text situacao,
           v.status verificacao, u.created_at criado_em, u.last_sign_in_at ultimo_acesso,
           u.email_confirmed_at is not null email_confirmado, d.scheduled_for exclusao_em
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.user_roles r on r.user_id = p.id
    left join public.teacher_verifications v on v.user_id = p.id
    left join public.account_deletions d on d.user_id = p.id and d.status = 'scheduled'
    where (v_busca is null or p.display_name ilike '%' || v_busca || '%' or u.email ilike '%' || v_busca || '%')
      and (coalesce(p_papel, '') = '' or r.role::text = p_papel)
      and (coalesce(p_situacao, '') = ''
           or (p_situacao = 'exclusao' and d.scheduled_for is not null)
           or (p_situacao = 'sem_confirmar' and u.email_confirmed_at is null)
           or r.status::text = p_situacao)
  )
  select b.*, count(*) over () from base b
  order by b.criado_em desc
  limit least(greatest(coalesce(p_limite, 25), 1), 5000) offset greatest(coalesce(p_deslocamento, 0), 0);
end $$;

-- Ficha de uma conta: dados de acesso, verificação docente, escola e atividade real.
create function public.admin_usuario_detalhe(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return (select jsonb_build_object(
    'id', u.id, 'email', u.email, 'criado_em', u.created_at, 'ultimo_acesso', u.last_sign_in_at,
    'email_confirmado_em', u.email_confirmed_at, 'segundo_fator', exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'),
    'perfil', (select to_jsonb(p) - 'avatar_path' from public.profiles p where p.id = u.id),
    'papel', (select jsonb_build_object('papel', r.role, 'situacao', r.status) from public.user_roles r where r.user_id = u.id),
    'verificacao', (select jsonb_build_object('situacao', v.status, 'pedido_em', v.requested_at, 'revisado_em', v.reviewed_at, 'nota', v.admin_note) from public.teacher_verifications v where v.user_id = u.id),
    'escola', (select to_jsonb(s) - 'user_id' from public.school_profiles s where s.user_id = u.id),
    'exclusao', (select jsonb_build_object('pedido_em', d.requested_at, 'excluir_em', d.scheduled_for, 'tentativas', d.attempts) from public.account_deletions d where d.user_id = u.id and d.status = 'scheduled'),
    'atividade', jsonb_build_object(
      'turmas_aluno', (select count(*) from public.student_classrooms where user_id = u.id),
      'turmas_professor', (select count(*) from public.teacher_classrooms where user_id = u.id),
      'envios', (select count(*) from public.activity_submissions where student_id = u.id),
      'ultimo_envio', (select max(submitted_at) from public.activity_submissions where student_id = u.id),
      'favoritos', (select count(*) from public.favorites where user_id = u.id),
      'aulas_concluidas', (select count(*) from public.lesson_progress where user_id = u.id and completed_at is not null),
      'laboratorios', (select count(*) from public.lab_usage where user_id = u.id),
      'atividades_criadas', (select count(*) from public.activities where created_by = u.id)))
  from auth.users u where u.id = p_user);
end $$;

-- Contas com exclusão agendada.
create function public.admin_exclusoes_agendadas()
returns table (user_id uuid, nome text, email text, pedido_em timestamptz, excluir_em timestamptz, tentativas integer, erro text)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return query select d.user_id, coalesce(p.display_name, ''), u.email::text, d.requested_at, d.scheduled_for, d.attempts, d.last_error
    from public.account_deletions d left join auth.users u on u.id = d.user_id left join public.profiles p on p.id = d.user_id
    where d.status = 'scheduled' order by d.scheduled_for;
end $$;

-- Trilha de auditoria legível. Mostra antes/depois só de colunas de situação (nada de conteúdo pessoal).
create function public.admin_auditoria(p_tabela text default '', p_limite integer default 50, p_antes_de bigint default null)
returns table (id bigint, ocorrido_em timestamptz, ator_nome text, ator_papel text, aal text, tabela text, operacao text,
  colunas text[], mudancas jsonb, registro text)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return query
  select a.id, a.ocorrido_em, coalesce(p.display_name, case when a.ator is null then 'Sistema' else 'Conta removida' end), a.papel, a.aal,
         replace(a.tabela, 'public.', ''), a.operacao, a.colunas,
         (select coalesce(jsonb_object_agg(k, jsonb_build_object('antes', a.antes -> k, 'depois', a.depois -> k)), '{}'::jsonb)
            from unnest(array['status','role','is_published','approval_status','is_open','visibility']) k
            where (a.antes ? k or a.depois ? k) and (a.antes -> k) is distinct from (a.depois -> k)),
         coalesce(a.depois ->> 'title', a.antes ->> 'title', a.depois ->> 'name', a.antes ->> 'name',
                  (select pp.display_name from public.profiles pp where pp.id::text = coalesce(a.depois ->> 'user_id', a.antes ->> 'user_id')), '')
  from seguranca.auditoria a left join public.profiles p on p.id = a.ator
  where (coalesce(p_tabela, '') = '' or a.tabela = 'public.' || p_tabela)
    and (p_antes_de is null or a.id < p_antes_de)
  order by a.id desc
  limit least(greatest(coalesce(p_limite, 50), 1), 500);
end $$;

-- Situação do sistema: tarefa automática, exclusões, tentativas de código de turma e espaço usado.
create function public.admin_estado_sistema()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return jsonb_build_object(
    'agora', now(),
    'tarefas', (select coalesce(jsonb_agg(jsonb_build_object('nome', j.jobname, 'agenda', j.schedule, 'ativa', j.active,
        'ultima', (select jsonb_build_object('inicio', d.start_time, 'situacao', d.status, 'mensagem', left(d.return_message, 200))
                   from cron.job_run_details d where d.jobid = j.jobid order by d.start_time desc limit 1))), '[]'::jsonb) from cron.job j),
    'exclusoes_com_falha', (select count(*) from public.account_deletions where status = 'scheduled' and attempts > 0),
    'codigo_turma_erros_24h', (select count(*) from seguranca.tentativas_codigo_turma where not sucesso and criado_em > now() - interval '24 hours'),
    'codigo_turma_contas_suspeitas', (select count(*) from (select usuario from seguranca.tentativas_codigo_turma
        where not sucesso and criado_em > now() - interval '24 hours' group by usuario having count(*) >= 5) x),
    'alertas_seguranca_30d', (select count(*) from public.notifications where kind = 'security_alert' and created_at > now() - interval '30 days'),
    'banco_mb', round(pg_database_size(current_database()) / 1048576.0, 1),
    'arquivos', (select coalesce(jsonb_agg(jsonb_build_object('bucket', b.id, 'publico', b.public, 'arquivos',
        (select count(*) from storage.objects o where o.bucket_id = b.id),
        'mb', round(coalesce((select sum((o.metadata ->> 'size')::bigint) from storage.objects o where o.bucket_id = b.id), 0) / 1048576.0, 2))), '[]'::jsonb) from storage.buckets b)
  );
end $$;

do $$
declare f text;
begin
  foreach f in array array['admin_painel_resumo(integer)','admin_listar_usuarios(text,text,text,integer,integer)','admin_usuario_detalhe(uuid)',
    'admin_exclusoes_agendadas()','admin_auditoria(text,integer,bigint)','admin_estado_sistema()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
