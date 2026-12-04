-- Etapa 25 — Correções de segurança no banco. Não apaga dados.
-- Reversão: seguranca/rollback/2026-12-03-antes-da-blindagem.sql

-- 1. MFA do administrador: com um fator TOTP verificado, os poderes de admin exigem sessão aal2.
--    Sem fator cadastrado nada muda (não tranca o proprietário fora).
create or replace function public.mfa_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified');
$$;
comment on function public.mfa_ok() is 'Verdadeiro se a sessão já passou pelo segundo fator ou se o usuário não tem fator verificado.';

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_active_role('admin'::public.account_role) and public.mfa_ok();
$$;

-- 2. Código de turma: 8 símbolos de um alfabeto de 32 (2^40 combinações) para turmas novas
--    e limite de 8 códigos errados a cada 15 minutos por conta.
create or replace function public.generate_class_join_code()
returns text language sql volatile set search_path = '' as $$
  select 'DBN-' || string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + (get_byte(r.b, i) % 32), 1), '' order by i)
  from (select extensions.gen_random_bytes(8) as b) r, generate_series(0, 7) as i;
$$;

create or replace function public.join_class_by_code(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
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
    -- não levanta erro: o registro da tentativa precisa ficar gravado (um erro desfaria a gravação)
    insert into seguranca.tentativas_codigo_turma(usuario, sucesso) values (v_user, false);
    if v_falhas + 1 = 8 then
      perform seguranca.alertar_admins('Alerta de segurança: muitos códigos de turma errados',
        'Uma conta de aluno errou o código de turma 8 vezes em 15 minutos e foi bloqueada por 15 minutos. Pode ser tentativa de adivinhar códigos.',
        'join-limite:' || v_user::text || ':' || to_char(date_trunc('hour', now()), 'YYYYMMDDHH24'));
    end if;
    return null;
  end if;

  if not v_class.is_open or not v_class.join_code_enabled or v_class.status <> 'active'
     or (v_class.starts_on is not null and v_class.starts_on > current_date)
     or (v_class.ends_on is not null and v_class.ends_on < current_date) then
    raise exception 'Esta turma não está mais aceitando novos alunos.';
  end if;

  insert into public.student_classrooms(classroom_id, user_id) values (v_class.id, v_user) on conflict do nothing;
  insert into seguranca.tentativas_codigo_turma(usuario, sucesso) values (v_user, true);
  return v_class.id;
end;
$$;

-- 3. Animações: só o administrador publica, e animação publicada só muda pelas mãos dele
create or replace function public.enforce_admin_animation_publication()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- manutenção direta no banco (painel do Supabase, service role) não passa por aqui
  if current_user not in ('anon', 'authenticated') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.is_published then
      raise exception 'Somente administradores ativos podem publicar animações.' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.is_published is distinct from old.is_published then
    raise exception 'Somente administradores ativos podem alterar a publicação.' using errcode = '42501';
  end if;
  if old.is_published then
    raise exception 'Animações publicadas só podem ser alteradas pelo administrador.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists animations_admin_publication_only on public.animations;
create trigger animations_admin_publication_only before insert or update on public.animations
  for each row execute function public.enforce_admin_animation_publication();

-- 4. Aulas de curso: o professor só cria, edita ou apaga aulas de curso ainda não publicado
drop policy if exists lessons_teacher_insert_own on public.lessons;
create policy lessons_teacher_insert_own on public.lessons for insert to authenticated
  with check (public.is_admin() or exists (
    select 1 from public.courses c where c.id = lessons.course_id and c.created_by = (select auth.uid())
      and not c.is_published and public.has_active_role('professor'::public.account_role)));
drop policy if exists lessons_editor_update on public.lessons;
create policy lessons_editor_update on public.lessons for update to authenticated
  using (public.is_admin() or exists (
    select 1 from public.courses c where c.id = lessons.course_id and c.created_by = (select auth.uid())
      and not c.is_published and public.has_active_role('professor'::public.account_role)))
  with check (public.is_admin() or exists (
    select 1 from public.courses c where c.id = lessons.course_id and c.created_by = (select auth.uid())
      and not c.is_published and public.has_active_role('professor'::public.account_role)));
drop policy if exists lessons_editor_delete on public.lessons;
create policy lessons_editor_delete on public.lessons for delete to authenticated
  using (public.is_admin() or exists (
    select 1 from public.courses c where c.id = lessons.course_id and c.created_by = (select auth.uid())
      and not c.is_published and public.has_active_role('professor'::public.account_role)));

-- 5. Matrícula feita pelo administrador: a verificação comparava r.user_id com ele mesmo
drop policy if exists student_classrooms_admin_insert on public.student_classrooms;
create policy student_classrooms_admin_insert on public.student_classrooms for insert to authenticated
  with check (public.is_admin() and exists (
    select 1 from public.user_roles r where r.user_id = student_classrooms.user_id and r.role = 'aluno' and r.status = 'active'));
drop policy if exists teacher_classrooms_admin_insert on public.teacher_classrooms;
create policy teacher_classrooms_admin_insert on public.teacher_classrooms for insert to authenticated
  with check (public.is_admin() and exists (
    select 1 from public.user_roles r where r.user_id = teacher_classrooms.user_id and r.role = 'professor' and r.status = 'active'));

-- 6. Materiais de turma: a política comparava o id da turma com o NOME da turma (c.name),
--    o que impedia o envio pelo professor. Agora compara com o caminho do arquivo (objects.name).
drop policy if exists "DBN class materials upload" on storage.objects;
create policy "DBN class materials upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'class-materials' and (public.is_admin() or (
    objects.name ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}_[A-Za-z0-9._-]{1,180}$'
    and split_part(objects.name, '/', 2) = (select auth.uid())::text
    and exists (select 1 from public.classrooms c where c.id::text = split_part(objects.name, '/', 1)
                and public.teacher_class_can(c.id, 'create_activities')))));
drop policy if exists "DBN class materials delete by owner or admin" on storage.objects;
create policy "DBN class materials delete by owner or admin" on storage.objects for delete to authenticated
  using (bucket_id = 'class-materials' and (public.is_admin() or (
    split_part(objects.name, '/', 2) = (select auth.uid())::text
    and exists (select 1 from public.classrooms c where c.id::text = split_part(objects.name, '/', 1)
                and public.teacher_class_can(c.id, 'create_activities')))));

-- 7. Buckets: só tipos de arquivo que o site usa (nada de HTML, SVG ou scripts) e 50 MB por arquivo
update storage.buckets
   set file_size_limit = 52428800,
       allowed_mime_types = array['application/pdf','application/octet-stream','application/zip','application/x-zip-compressed',
         'video/mp4','model/gltf-binary','application/x-blender','image/png','image/jpeg','image/webp']
 where id in ('class-materials', 'downloads');

-- 8. Leitura pública sem chamar funções privilegiadas: uma política para visitantes e outra para contas
drop policy if exists animations_read_published_or_owner on public.animations;
drop policy if exists animations_read_published_anon on public.animations;
create policy animations_read_published_anon on public.animations for select to anon using (is_published);
create policy animations_read_published_or_owner on public.animations for select to authenticated
  using (is_published or created_by = (select auth.uid()) or public.is_admin());

drop policy if exists courses_read_published_or_owner on public.courses;
drop policy if exists courses_read_published_anon on public.courses;
create policy courses_read_published_anon on public.courses for select to anon using (is_published);
create policy courses_read_published_or_owner on public.courses for select to authenticated
  using (is_published or created_by = (select auth.uid()) or public.is_admin());

drop policy if exists lessons_read_published_or_owner on public.lessons;
drop policy if exists lessons_read_published_anon on public.lessons;
create policy lessons_read_published_anon on public.lessons for select to anon
  using (exists (select 1 from public.courses c where c.id = lessons.course_id and c.is_published));
create policy lessons_read_published_or_owner on public.lessons for select to authenticated
  using (exists (select 1 from public.courses c where c.id = lessons.course_id
                 and (c.is_published or c.created_by = (select auth.uid()) or public.is_admin())));

drop policy if exists downloads_read_by_visibility on public.downloads;
drop policy if exists downloads_read_public_anon on public.downloads;
create policy downloads_read_public_anon on public.downloads for select to anon
  using (is_published and visibility = 'public');
create policy downloads_read_by_visibility on public.downloads for select to authenticated
  using (public.is_admin() or created_by = (select auth.uid()) or (is_published and (
    visibility = 'public'
    or (visibility = 'students' and (public.has_active_role('aluno'::public.account_role) or public.has_active_role('professor'::public.account_role)))
    or (visibility = 'teachers' and public.has_active_role('professor'::public.account_role)))));

drop policy if exists physics_questions_read_published_or_admin on public.physics_questions;
drop policy if exists physics_questions_read_published_anon on public.physics_questions;
create policy physics_questions_read_published_anon on public.physics_questions for select to anon using (status = 'published');
create policy physics_questions_read_published_or_admin on public.physics_questions for select to authenticated
  using (status = 'published' or public.is_admin());

drop policy if exists "Download access follows database visibility" on storage.objects;
drop policy if exists "Download access public anon" on storage.objects;
create policy "Download access public anon" on storage.objects for select to anon
  using (bucket_id = 'downloads' and exists (
    select 1 from public.downloads d where d.storage_bucket = 'downloads' and d.storage_path = objects.name
      and d.is_published and d.visibility = 'public'));
create policy "Download access follows database visibility" on storage.objects for select to authenticated
  using (bucket_id = 'downloads' and public.can_access_download(objects.name));

-- 9. Funções privilegiadas fora do alcance de visitantes
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.has_active_role(public.account_role) from public, anon;
revoke execute on function public.can_access_download(text) from public, anon;
revoke execute on function public.mfa_ok() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.has_active_role(public.account_role) to authenticated, service_role;
grant execute on function public.can_access_download(text) to authenticated, service_role;
grant execute on function public.mfa_ok() to authenticated, service_role;

-- 10. Limites de tamanho e formato (abuso de armazenamento e links inseguros)
alter table public.profiles drop constraint if exists profiles_avatar_path_formato;
alter table public.profiles add constraint profiles_avatar_path_formato check (
  avatar_path is null or avatar_path = ''
  or (char_length(avatar_path) <= 450000 and avatar_path ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$'));
alter table public.lessons drop constraint if exists lessons_body_tamanho;
alter table public.lessons add constraint lessons_body_tamanho check (body is null or char_length(body) <= 20000);
alter table public.lessons drop constraint if exists lessons_video_url_https;
alter table public.lessons add constraint lessons_video_url_https check (video_url is null or video_url = '' or (char_length(video_url) <= 2000 and video_url ~* '^https://'));
alter table public.animations drop constraint if exists animations_video_url_https;
alter table public.animations add constraint animations_video_url_https check (video_url is null or video_url = '' or (char_length(video_url) <= 2000 and video_url ~* '^https://'));
alter table public.animations drop constraint if exists animations_slug_tamanho;
alter table public.animations add constraint animations_slug_tamanho check (char_length(slug) <= 160);
