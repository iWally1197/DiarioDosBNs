-- Reversão da blindagem de 03/12/2026 (Etapa 25).
-- Restaura EXATAMENTE as definições que existiam antes das migrações
-- 20261204*_seguranca_base e 20261204*_seguranca_correcoes. Não apaga dados.
-- As tabelas novas do esquema "seguranca" (auditoria, tentativas, snapshot) ficam;
-- para tirá-las, veja o fim do arquivo. Rode no SQL Editor do Supabase só se for preciso desfazer.
-- Uma cópia de todas as funções, políticas, gatilhos e buckets anteriores também está
-- guardada no próprio banco: select * from seguranca.snapshot_definicoes where rotulo = 'antes-blindagem-2026-12-03';

begin;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.has_active_role('admin'::public.account_role);
$function$;

CREATE OR REPLACE FUNCTION public.generate_class_join_code()
 RETURNS text
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select 'DBN-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,5));
$function$;

CREATE OR REPLACE FUNCTION public.join_class_by_code(p_code text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_class public.classrooms%rowtype;
begin
  if not public.has_active_role('aluno'::public.account_role) then
    raise exception 'Somente alunos ativos podem entrar em uma turma.';
  end if;
  select c.* into v_class from public.classrooms c
    where upper(trim(c.join_code))=upper(trim(p_code)) limit 1;
  if v_class.id is null then raise exception 'Código de turma inválido.'; end if;
  if not v_class.is_open or not v_class.join_code_enabled or v_class.status<>'active'
     or (v_class.starts_on is not null and v_class.starts_on>current_date)
     or (v_class.ends_on is not null and v_class.ends_on<current_date) then
    raise exception 'Esta turma não está mais aceitando novos alunos.';
  end if;
  insert into public.student_classrooms(classroom_id,user_id) values(v_class.id,(select auth.uid())) on conflict do nothing;
  return v_class.id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_admin_animation_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.is_published is distinct from old.is_published
     and not public.is_admin() then
    raise exception 'Somente administradores ativos podem alterar a publicação.'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

drop trigger if exists animations_admin_publication_only on public.animations;
CREATE TRIGGER animations_admin_publication_only BEFORE UPDATE OF is_published ON public.animations FOR EACH ROW EXECUTE FUNCTION enforce_admin_animation_publication();

-- políticas de leitura pública (uma só política para visitantes e usuários logados)
drop policy if exists animations_read_published_anon on public.animations;
drop policy if exists animations_read_published_or_owner on public.animations;
create policy animations_read_published_or_owner on public.animations as PERMISSIVE for SELECT to anon, authenticated using ((is_published OR (created_by = ( SELECT auth.uid() AS uid)) OR is_admin()));

drop policy if exists courses_read_published_anon on public.courses;
drop policy if exists courses_read_published_or_owner on public.courses;
create policy courses_read_published_or_owner on public.courses as PERMISSIVE for SELECT to anon, authenticated using ((is_published OR (created_by = ( SELECT auth.uid() AS uid)) OR is_admin()));

drop policy if exists downloads_read_public_anon on public.downloads;
drop policy if exists downloads_read_by_visibility on public.downloads;
create policy downloads_read_by_visibility on public.downloads as PERMISSIVE for SELECT to anon, authenticated using ((is_admin() OR (created_by = ( SELECT auth.uid() AS uid)) OR (is_published AND ((visibility = 'public'::download_visibility) OR ((visibility = 'students'::download_visibility) AND (has_active_role('aluno'::account_role) OR has_active_role('professor'::account_role) OR is_admin())) OR ((visibility = 'teachers'::download_visibility) AND (has_active_role('professor'::account_role) OR is_admin()))))));

drop policy if exists lessons_read_published_anon on public.lessons;
drop policy if exists lessons_read_published_or_owner on public.lessons;
create policy lessons_read_published_or_owner on public.lessons as PERMISSIVE for SELECT to anon, authenticated using ((EXISTS ( SELECT 1
   FROM courses c
  WHERE ((c.id = lessons.course_id) AND (c.is_published OR (c.created_by = ( SELECT auth.uid() AS uid)) OR is_admin())))));

drop policy if exists physics_questions_read_published_anon on public.physics_questions;
drop policy if exists physics_questions_read_published_or_admin on public.physics_questions;
create policy physics_questions_read_published_or_admin on public.physics_questions as PERMISSIVE for SELECT to anon, authenticated using (((status = 'published'::text) OR is_admin()));

drop policy if exists "Download access public anon" on storage.objects;
drop policy if exists "Download access follows database visibility" on storage.objects;
create policy "Download access follows database visibility" on storage.objects as PERMISSIVE for SELECT to anon, authenticated using (((bucket_id = 'downloads'::text) AND can_access_download(name)));

-- aulas de cursos (professor podia editar aulas de curso já publicado)
drop policy if exists lessons_teacher_insert_own on public.lessons;
create policy lessons_teacher_insert_own on public.lessons as PERMISSIVE for INSERT to authenticated with check (((EXISTS ( SELECT 1
   FROM courses c
  WHERE ((c.id = lessons.course_id) AND (c.created_by = ( SELECT auth.uid() AS uid)) AND has_active_role('professor'::account_role)))) OR is_admin()));
drop policy if exists lessons_editor_update on public.lessons;
create policy lessons_editor_update on public.lessons as PERMISSIVE for UPDATE to authenticated using ((is_admin() OR (EXISTS ( SELECT 1
   FROM courses c
  WHERE ((c.id = lessons.course_id) AND (c.created_by = ( SELECT auth.uid() AS uid)) AND has_active_role('professor'::account_role)))))) with check ((is_admin() OR (EXISTS ( SELECT 1
   FROM courses c
  WHERE ((c.id = lessons.course_id) AND (c.created_by = ( SELECT auth.uid() AS uid)) AND has_active_role('professor'::account_role))))));
drop policy if exists lessons_editor_delete on public.lessons;
create policy lessons_editor_delete on public.lessons as PERMISSIVE for DELETE to authenticated using ((is_admin() OR (EXISTS ( SELECT 1
   FROM courses c
  WHERE ((c.id = lessons.course_id) AND (c.created_by = ( SELECT auth.uid() AS uid)) AND has_active_role('professor'::account_role))))));

-- matrículas feitas pelo administrador (versão anterior, com a comparação r.user_id = r.user_id)
drop policy if exists teacher_classrooms_admin_insert on public.teacher_classrooms;
create policy teacher_classrooms_admin_insert on public.teacher_classrooms as PERMISSIVE for INSERT to authenticated with check ((is_admin() AND (EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = r.user_id) AND (r.role = 'professor'::account_role) AND (r.status = 'active'::account_status))))));
drop policy if exists student_classrooms_admin_insert on public.student_classrooms;
create policy student_classrooms_admin_insert on public.student_classrooms as PERMISSIVE for INSERT to authenticated with check ((is_admin() AND (EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = r.user_id) AND (r.role = 'aluno'::account_role) AND (r.status = 'active'::account_status))))));

-- materiais de turma (versão anterior, que comparava com o nome da turma)
drop policy if exists "DBN class materials upload" on storage.objects;
create policy "DBN class materials upload" on storage.objects as PERMISSIVE for INSERT to authenticated with check (((bucket_id = 'class-materials'::text) AND (is_admin() OR ((name ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}_[A-Za-z0-9._-]{1,180}$'::text) AND (split_part(name, '/'::text, 2) = (( SELECT auth.uid() AS uid))::text) AND (EXISTS ( SELECT 1
   FROM classrooms c
  WHERE (((c.id)::text = split_part(c.name, '/'::text, 1)) AND teacher_class_can(c.id, 'create_activities'::text))))))));
drop policy if exists "DBN class materials delete by owner or admin" on storage.objects;
create policy "DBN class materials delete by owner or admin" on storage.objects as PERMISSIVE for DELETE to authenticated using (((bucket_id = 'class-materials'::text) AND (is_admin() OR ((split_part(name, '/'::text, 2) = (( SELECT auth.uid() AS uid))::text) AND (EXISTS ( SELECT 1
   FROM classrooms c
  WHERE (((c.id)::text = split_part(c.name, '/'::text, 1)) AND teacher_class_can(c.id, 'create_activities'::text))))))));

-- buckets
update storage.buckets set file_size_limit = 52428800, allowed_mime_types = null where id = 'class-materials';
update storage.buckets set file_size_limit = null, allowed_mime_types = null where id = 'downloads';
update storage.buckets set file_size_limit = 8388608, allowed_mime_types = '{image/png,image/jpeg,image/webp}'::text[] where id = 'question-images';

-- execução por visitantes
grant execute on function public.can_access_download(p_path text) to anon;
grant execute on function public.has_active_role(p_role account_role) to anon;
grant execute on function public.is_admin() to anon;

-- restrições novas (não mudam dados; tire só se atrapalharem)
alter table public.profiles drop constraint if exists profiles_avatar_path_formato;
alter table public.lessons drop constraint if exists lessons_body_tamanho;
alter table public.lessons drop constraint if exists lessons_video_url_https;
alter table public.animations drop constraint if exists animations_video_url_https;
alter table public.animations drop constraint if exists animations_slug_tamanho;

-- gatilhos de auditoria
do $$ declare t text; begin
  foreach t in array array['user_roles','teacher_verifications','class_permissions','classrooms','teacher_classrooms','student_classrooms','site_settings','animations','physics_questions','downloads','activities'] loop
    execute format('drop trigger if exists auditoria_%s on public.%I', t, t);
  end loop;
end $$;

drop function if exists public.mfa_ok();

commit;

-- Para remover também o esquema de segurança (apaga a trilha de auditoria; só faça se tiver certeza):
-- drop schema seguranca cascade;
