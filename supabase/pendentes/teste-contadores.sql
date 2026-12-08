-- Contadores públicos (08/12/2026). Roda numa transação sempre desfeita.
do $$
declare v_admin uuid; v_prof uuid; v_aluno uuid; a bigint; p bigint; r text := ''; falhas int := 0;
begin
  select user_id into v_admin from public.user_roles where role='admin' and status='active' limit 1;
  select user_id into v_prof from public.teacher_verifications where status='verified' limit 1;
  select r2.user_id into v_aluno from public.user_roles r2 join auth.users u on u.id=r2.user_id
    where r2.role='aluno' and r2.status='active' and u.email_confirmed_at is not null limit 1;
  update public.user_roles set status=status where user_id=v_prof;
  select students, teachers into a, p from public.public_account_counts;
  r := r || format('base alunos=%s professores=%s; ', a, p);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role','authenticated','aal','aal2')::text, true);
  perform public.admin_review_teacher(v_prof,'rejected','teste');
  if (select teachers from public.public_account_counts) = p-1 then r := r||'rejeitar OK; '; else r := r||'rejeitar FALHA; '; falhas:=falhas+1; end if;
  perform public.admin_review_teacher(v_prof,'verified','teste');
  if (select teachers from public.public_account_counts) = p then r := r||'aprovar OK; '; else r := r||'aprovar FALHA; '; falhas:=falhas+1; end if;
  perform public.admin_review_teacher(v_prof,'blocked','teste');
  if (select teachers from public.public_account_counts) = p-1 then r := r||'desativar OK; '; else r := r||'desativar FALHA; '; falhas:=falhas+1; end if;
  update auth.users set banned_until = now() + interval '1 day' where id=v_aluno;
  if (select students from public.public_account_counts) = a-1 then r := r||'banir aluno OK; '; else r := r||'banir FALHA; '; falhas:=falhas+1; end if;
  update auth.users set banned_until = null where id=v_aluno;
  delete from public.user_roles where user_id=v_aluno;
  if (select students from public.public_account_counts) = a-1 then r := r||'remover aluno OK; '; else r := r||'remover FALHA; '; falhas:=falhas+1; end if;
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;
