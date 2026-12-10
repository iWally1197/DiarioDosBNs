-- Painel do administrador: "Última visita" e "Online agora" em tempo real.
-- Usa o aviso que o site já manda a cada minuto com a página visível (registrar_presenca → usage_days.last_ping).
-- Nada novo é gravado sobre os usuários; só o administrador passa a ler esse horário.

-- 1. O administrador lê usage_days de todas as contas (os demais continuam vendo só o próprio).
create policy usage_days_admin_le on public.usage_days for select to authenticated
  using ((select public.is_admin()));

-- 2. Tempo real: as mudanças de usage_days chegam ao painel. O Realtime aplica a RLS acima,
--    então só o administrador recebe as linhas dos outros.
alter publication supabase_realtime add table public.usage_days;

-- 3. Lista de contas com a última visita e a hora do servidor (para o painel calcular "online agora").
--    Situação nova no filtro: 'online' (aviso nos últimos 150 s).
drop function public.admin_listar_usuarios(text, text, text, integer, integer);
create function public.admin_listar_usuarios(p_busca text default '', p_papel text default '', p_situacao text default '',
  p_limite integer default 25, p_deslocamento integer default 0)
returns table (id uuid, nome text, email text, papel text, situacao text, verificacao text, criado_em timestamptz,
  ultimo_acesso timestamptz, email_confirmado boolean, exclusao_em timestamptz, ultima_visita timestamptz,
  agora timestamptz, total bigint)
language plpgsql stable security definer set search_path to '' as $$
declare v_busca text := nullif(trim(coalesce(p_busca, '')), '');
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return query
  with base as (
    select p.id, coalesce(p.display_name, '') nome, u.email::text email, r.role::text papel, r.status::text situacao,
           v.status verificacao, u.created_at criado_em, u.last_sign_in_at ultimo_acesso,
           u.email_confirmed_at is not null email_confirmado, d.scheduled_for exclusao_em,
           (select max(ud.last_ping) from public.usage_days ud where ud.user_id = p.id) ultima_visita
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.user_roles r on r.user_id = p.id
    left join public.teacher_verifications v on v.user_id = p.id
    left join public.account_deletions d on d.user_id = p.id and d.status = 'scheduled'
    where (v_busca is null or p.display_name ilike '%' || v_busca || '%' or u.email ilike '%' || v_busca || '%')
      and (coalesce(p_papel, '') = '' or r.role::text = p_papel)
  )
  select b.id, b.nome, b.email, b.papel, b.situacao, b.verificacao, b.criado_em, b.ultimo_acesso, b.email_confirmado,
         b.exclusao_em, b.ultima_visita, now(), count(*) over ()
  from base b
  where (coalesce(p_situacao, '') = ''
         or (p_situacao = 'exclusao' and b.exclusao_em is not null)
         or (p_situacao = 'sem_confirmar' and not b.email_confirmado)
         or (p_situacao = 'online' and b.ultima_visita > now() - interval '150 seconds')
         or b.situacao = p_situacao)
  order by b.criado_em desc
  limit least(greatest(coalesce(p_limite, 25), 1), 5000) offset greatest(coalesce(p_deslocamento, 0), 0);
end $$;
revoke all on function public.admin_listar_usuarios(text, text, text, integer, integer) from public, anon;
grant execute on function public.admin_listar_usuarios(text, text, text, integer, integer) to authenticated;

-- 4. Ficha da conta: mesma resposta de antes + 'ultima_visita' e 'agora'.
create or replace function public.admin_usuario_detalhe(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador.'; end if;
  return (select jsonb_build_object(
    'id', u.id, 'email', u.email, 'criado_em', u.created_at, 'ultimo_acesso', u.last_sign_in_at,
    'ultima_visita', (select max(ud.last_ping) from public.usage_days ud where ud.user_id = u.id), 'agora', now(),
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
