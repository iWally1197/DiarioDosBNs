-- Contadores públicos recalculados a partir das contas reais:
-- aluno ativo e com e-mail confirmado; professor também aprovado pelo administrador.
-- Escolas mantêm a regra anterior. Nenhum registro de conta é alterado.
create or replace function public.sync_public_account_counts()
returns trigger language plpgsql security definer set search_path to '' as $f$
begin
  -- trava a linha antes de contar, para duas mudanças simultâneas não se sobreporem
  perform 1 from public.public_account_counts where id is true for update;
  update public.public_account_counts c set
    students = t.students, teachers = t.teachers, schools = t.schools, updated_at = now()
  from (
    select
      count(*) filter (where r.role = 'aluno' and r.status = 'active'
        and u.email_confirmed_at is not null and u.deleted_at is null
        and (u.banned_until is null or u.banned_until <= now())) as students,
      count(*) filter (where r.role = 'professor' and r.status = 'active' and v.status = 'verified'
        and u.email_confirmed_at is not null and u.deleted_at is null
        and (u.banned_until is null or u.banned_until <= now())) as teachers,
      count(*) filter (where r.role = 'escola' and r.status in ('active','pending')) as schools
    from public.user_roles r
    join auth.users u on u.id = r.user_id
    left join public.teacher_verifications v on v.user_id = r.user_id
  ) t
  where c.id is true;
  return null;
end;
$f$;
revoke all on function public.sync_public_account_counts() from public, anon, authenticated, service_role;

drop trigger public_account_counts_track_insert_delete on public.user_roles;
drop trigger public_account_counts_track_role_status_update on public.user_roles;
create trigger public_account_counts_track_insert_delete
  after insert or delete on public.user_roles
  for each statement execute function public.sync_public_account_counts();
create trigger public_account_counts_track_role_status_update
  after update of role, status on public.user_roles
  for each statement execute function public.sync_public_account_counts();
create trigger public_account_counts_track_verification
  after insert or update or delete on public.teacher_verifications
  for each statement execute function public.sync_public_account_counts();
create trigger public_account_counts_track_auth
  after update of email_confirmed_at, banned_until, deleted_at on auth.users
  for each statement execute function public.sync_public_account_counts();

-- recalcula agora
update public.user_roles set status = status where false;
