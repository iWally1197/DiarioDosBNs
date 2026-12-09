-- Painel administrativo, etapa 2 (parte 2): transmissões com agenda, módulos de curso, categorias e capas de downloads,
-- cadastro de laboratórios, listas de exercícios, histórico do PIX com confirmação e gerenciador de conteúdo.
-- Tudo que escreve exige is_admin(); leitura pública só do que está publicado.

-- ------------------------------------------------------------------ transmissões
create table public.live_streams (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 140),
  description text not null default '' check (char_length(description) <= 1000),
  youtube_url text not null check (youtube_url ~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)/[^\s<>"]+$' and char_length(youtube_url) <= 300),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  pinned boolean not null default false,
  cancelled boolean not null default false,
  is_published boolean not null default true,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '24 hours')
);
create index live_streams_agenda on public.live_streams (starts_at);
create unique index live_streams_um_fixado on public.live_streams ((true)) where pinned;
alter table public.live_streams enable row level security;
revoke all on table public.live_streams from public, anon, authenticated;
grant select on table public.live_streams to anon, authenticated;
grant insert, update, delete on table public.live_streams to authenticated;
create policy live_streams_ler_anon on public.live_streams for select to anon using (is_published);
create policy live_streams_ler on public.live_streams for select to authenticated using (is_published or (select public.is_admin()));
create policy live_streams_admin on public.live_streams for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy conta_suspensa_bloqueio on public.live_streams as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));
create trigger auditoria_live_streams after insert or update or delete on public.live_streams for each row execute function seguranca.registrar_auditoria();

-- a configuração antiga (um vídeo só) vira o vídeo fixado, que aparece quando não há transmissão ao vivo nem agendada
insert into public.live_streams (title, description, youtube_url, starts_at, ends_at, pinned, is_published, created_by)
select coalesce(nullif(btrim(value ->> 'title'), ''), 'Diário dos BNs ao vivo'), left(coalesce(value ->> 'description', ''), 1000), value ->> 'youtube_url',
       updated_at, updated_at + interval '2 hours', true, coalesce((value ->> 'enabled')::boolean, false), updated_by
from public.site_settings
where key = 'live_video' and coalesce(value ->> 'youtube_url', '') ~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)/[^\s<>"]+$';

-- ------------------------------------------------------------------ cursos com módulos
alter table public.courses add column cover_path text check (cover_path is null or cover_path ~ '^capas/cursos/[0-9a-f-]{36}\.(png|jpe?g|webp)$'),
  add column level text not null default '' check (char_length(level) <= 60),
  add column position integer not null default 0;
-- o administrador também cria cursos (antes só professores podiam, e o formulário antigo falhava para o admin)
create policy courses_admin_insert on public.courses for insert to authenticated with check (public.is_admin());
create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 140),
  description text not null default '' check (char_length(description) <= 1000),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index course_modules_curso on public.course_modules (course_id, position);
alter table public.lessons add column module_id uuid references public.course_modules (id) on delete set null,
  add column duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 600);
create index lessons_modulo on public.lessons (module_id);
-- uma aula só pode ficar num módulo do próprio curso
create function public.lessons_modulo_do_curso() returns trigger language plpgsql set search_path to '' as $$
begin
  if new.module_id is not null and not exists (select 1 from public.course_modules m where m.id = new.module_id and m.course_id = new.course_id) then
    raise exception 'O módulo escolhido não pertence a este curso.';
  end if;
  return new;
end $$;
create trigger lessons_modulo_do_curso before insert or update of module_id, course_id on public.lessons for each row execute function public.lessons_modulo_do_curso();
alter table public.course_modules enable row level security;
revoke all on table public.course_modules from public, anon, authenticated;
grant select on table public.course_modules to anon, authenticated;
grant insert, update, delete on table public.course_modules to authenticated;
create policy course_modules_ler_anon on public.course_modules for select to anon
  using (exists (select 1 from public.courses c where c.id = course_modules.course_id and c.is_published));
create policy course_modules_ler on public.course_modules for select to authenticated
  using (exists (select 1 from public.courses c where c.id = course_modules.course_id and (c.is_published or c.created_by = (select auth.uid()) or (select public.is_admin()))));
create policy course_modules_editar on public.course_modules for all to authenticated
  using (public.is_admin() or exists (select 1 from public.courses c where c.id = course_modules.course_id and c.created_by = (select auth.uid()) and public.has_active_role('professor'::public.account_role)))
  with check (public.is_admin() or exists (select 1 from public.courses c where c.id = course_modules.course_id and c.created_by = (select auth.uid()) and public.has_active_role('professor'::public.account_role)));
create policy conta_suspensa_bloqueio on public.course_modules as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));

-- ------------------------------------------------------------------ downloads: categorias, capa e tamanho
create table public.download_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  description text not null default '' check (char_length(description) <= 300),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index download_categories_nome on public.download_categories (lower(btrim(name)));
alter table public.download_categories enable row level security;
revoke all on table public.download_categories from public, anon, authenticated;
grant select on table public.download_categories to anon, authenticated;
grant insert, update, delete on table public.download_categories to authenticated;
create policy download_categories_ler on public.download_categories for select to anon, authenticated using (true);
create policy download_categories_admin on public.download_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy conta_suspensa_bloqueio on public.download_categories as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));
alter table public.downloads add column category_id uuid references public.download_categories (id) on delete set null,
  add column cover_path text check (cover_path is null or cover_path ~ '^capas/downloads/[0-9a-f-]{36}\.(png|jpe?g|webp)$'),
  add column file_size bigint check (file_size is null or file_size between 0 and 52428800),
  add column updated_at timestamptz not null default now();
-- capas (de downloads e cursos) ficam no bucket privado "downloads", na pasta capas/: qualquer pessoa pode ver a capa de algo publicado
create policy "DBN capas publicadas" on storage.objects for select to anon, authenticated
  using (bucket_id = 'downloads' and case when name ~ '^capas/(downloads|cursos)/[0-9a-f-]{36}\.(png|jpe?g|webp)$'
    then exists (select 1 from public.downloads d where d.cover_path = objects.name and d.is_published)
      or exists (select 1 from public.courses c where c.cover_path = objects.name and c.is_published)
    else false end);

-- ------------------------------------------------------------------ cadastro de laboratórios
create table public.lab_catalog (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 60),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  summary text not null default '' check (char_length(summary) <= 300),
  area text not null check (area in ('fisica', 'quimica', 'matematica', 'biologia', 'astronomia', 'outra')),
  level text not null default 'Ensino médio' check (char_length(level) between 2 and 60),
  url text not null check (char_length(url) <= 300 and (url ~ '^/[a-z0-9/_-]*/?(\?[a-z0-9=&_-]*)?$' or url ~ '^https://[a-z0-9.-]+\.[a-z]{2,}(/[^\s<>"]*)?$')),
  status text not null default 'draft' check (status in ('draft', 'published')),
  featured boolean not null default false,
  position integer not null default 0,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.lab_catalog enable row level security;
revoke all on table public.lab_catalog from public, anon, authenticated;
grant select on table public.lab_catalog to anon, authenticated;
grant insert, update, delete on table public.lab_catalog to authenticated;
create policy lab_catalog_ler_anon on public.lab_catalog for select to anon using (status = 'published');
create policy lab_catalog_ler on public.lab_catalog for select to authenticated using (status = 'published' or (select public.is_admin()));
create policy lab_catalog_admin on public.lab_catalog for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy conta_suspensa_bloqueio on public.lab_catalog as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));
create trigger auditoria_lab_catalog after insert or update or delete on public.lab_catalog for each row execute function seguranca.registrar_auditoria();

-- ------------------------------------------------------------------ listas de exercícios
create table public.question_lists (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 140),
  description text not null default '' check (char_length(description) <= 2000),
  discipline text not null default '' check (char_length(discipline) <= 60),
  is_published boolean not null default false,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.question_list_items (
  list_id uuid not null references public.question_lists (id) on delete cascade,
  question_id uuid not null references public.physics_questions (id) on delete cascade,
  position integer not null default 0,
  primary key (list_id, question_id)
);
create index question_list_items_ordem on public.question_list_items (list_id, position);
alter table public.question_lists enable row level security;
alter table public.question_list_items enable row level security;
revoke all on table public.question_lists, public.question_list_items from public, anon, authenticated;
grant select on table public.question_lists, public.question_list_items to anon, authenticated;
grant insert, update, delete on table public.question_lists, public.question_list_items to authenticated;
create policy question_lists_ler_anon on public.question_lists for select to anon using (is_published);
create policy question_lists_ler on public.question_lists for select to authenticated using (is_published or (select public.is_admin()));
create policy question_lists_admin on public.question_lists for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy question_list_items_ler_anon on public.question_list_items for select to anon
  using (exists (select 1 from public.question_lists l join public.physics_questions q on q.id = question_list_items.question_id
         where l.id = question_list_items.list_id and l.is_published and q.status = 'published'));
create policy question_list_items_ler on public.question_list_items for select to authenticated
  using ((select public.is_admin()) or exists (select 1 from public.question_lists l join public.physics_questions q on q.id = question_list_items.question_id
         where l.id = question_list_items.list_id and l.is_published and q.status = 'published'));
create policy question_list_items_admin on public.question_list_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy conta_suspensa_bloqueio on public.question_lists as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));
create policy conta_suspensa_bloqueio on public.question_list_items as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));
create trigger auditoria_question_lists after insert or update or delete on public.question_lists for each row execute function seguranca.registrar_auditoria();

-- ------------------------------------------------------------------ PIX: histórico e alteração confirmada
create table public.pix_history (
  id bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users (id) on delete set null,
  key_before text not null default '',
  key_after text not null default '',
  instructions_before text not null default '',
  instructions_after text not null default '',
  qr_changed boolean not null default false,
  value_before jsonb,
  note text not null default '' check (char_length(note) <= 300)
);
alter table public.pix_history enable row level security;
revoke all on table public.pix_history from public, anon, authenticated;
grant select on table public.pix_history to authenticated;
create policy pix_history_admin on public.pix_history for select to authenticated using (public.is_admin());
create policy conta_suspensa_bloqueio on public.pix_history as restrictive for all to authenticated
  using (not (select public.conta_suspensa())) with check (not (select public.conta_suspensa()));

-- salva o PIX só com a confirmação: os 4 últimos caracteres da chave nova digitados de novo
create function public.admin_pix_salvar(p_chave text, p_instrucoes text, p_qr text, p_confirmacao text, p_nota text default '')
returns timestamptz language plpgsql volatile security definer set search_path to '' as $$
declare
  v_antes jsonb; v_chave text := btrim(coalesce(p_chave, '')); v_qr text := coalesce(p_qr, ''); v_agora timestamptz := now();
begin
  if not public.is_admin() then raise exception 'Só administradores alteram o PIX.'; end if;
  if char_length(v_chave) < 5 or char_length(v_chave) > 200 then raise exception 'Informe a chave PIX completa (5 a 200 caracteres).'; end if;
  if char_length(coalesce(p_instrucoes, '')) > 500 then raise exception 'O texto de apoio pode ter até 500 caracteres.'; end if;
  if v_qr <> '' and (v_qr !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$' or char_length(v_qr) > 720000) then raise exception 'A imagem do QR Code precisa ser PNG, JPG ou WebP de até 512 KB.'; end if;
  if lower(btrim(coalesce(p_confirmacao, ''))) <> lower(right(v_chave, 4)) then raise exception 'A confirmação não confere com o final da chave nova.'; end if;
  select value into v_antes from public.site_settings where key = 'pix';
  insert into public.site_settings (key, value, updated_by, updated_at)
  values ('pix', jsonb_build_object('pix_key', v_chave, 'instructions', coalesce(p_instrucoes, ''), 'qr_image_data', v_qr, 'qr_image_url', ''), auth.uid(), v_agora)
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.pix_history (changed_by, key_before, key_after, instructions_before, instructions_after, qr_changed, value_before, note)
  values (auth.uid(), coalesce(v_antes ->> 'pix_key', ''), v_chave, coalesce(v_antes ->> 'instructions', ''), coalesce(p_instrucoes, ''),
          coalesce(v_antes ->> 'qr_image_data', '') is distinct from v_qr, v_antes, left(coalesce(p_nota, ''), 300));
  if coalesce(v_antes ->> 'pix_key', '') is distinct from v_chave then
    perform seguranca.alertar_admins('Chave PIX alterada',
      'A chave PIX exibida na página Apoie foi alterada. Se não foi você ou outro administrador, restaure a versão anterior no painel (PIX e contribuições).',
      'pix:' || to_char(v_agora, 'YYYYMMDDHH24MISS'));
  end if;
  return v_agora;
end $$;
-- restaurar uma versão anterior (também exige a confirmação da chave que volta)
create function public.admin_pix_restaurar(p_historico bigint, p_confirmacao text)
returns timestamptz language plpgsql volatile security definer set search_path to '' as $$
declare v jsonb;
begin
  if not public.is_admin() then raise exception 'Só administradores alteram o PIX.'; end if;
  select value_before into v from public.pix_history where id = p_historico;
  if v is null then raise exception 'Esta versão não pode ser restaurada.'; end if;
  return public.admin_pix_salvar(v ->> 'pix_key', v ->> 'instructions', coalesce(nullif(v ->> 'qr_image_data', ''), ''), p_confirmacao, 'Restauração da versão de ' || to_char((select changed_at from public.pix_history where id = p_historico) at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI'));
end $$;
create function public.admin_pix_historico(p_limite integer default 50)
returns table (id bigint, quando timestamptz, autor text, chave_antes text, chave_depois text, texto_mudou boolean, qr_mudou boolean, nota text, restauravel boolean)
language sql stable security definer set search_path to '' as $$
  select h.id, h.changed_at, coalesce(p.display_name, 'Administrador'), h.key_before, h.key_after, h.instructions_before is distinct from h.instructions_after, h.qr_changed, h.note,
         h.value_before is not null and coalesce(h.value_before ->> 'pix_key', '') <> ''
  from public.pix_history h left join public.profiles p on p.id = h.changed_by
  where public.is_admin()
  order by h.changed_at desc limit least(greatest(coalesce(p_limite, 50), 1), 200);
$$;

-- ------------------------------------------------------------------ gerenciador de conteúdo
create function public.admin_conteudos(p_tipo text default null, p_busca text default null, p_situacao text default null, p_limite integer default 50, p_pagina integer default 0)
returns table (tipo text, id text, titulo text, detalhe text, publicado boolean, atualizado_em timestamptz, total bigint)
language plpgsql stable security definer set search_path to '' as $$
declare v_busca text := nullif(lower(btrim(coalesce(p_busca, ''))), '');
begin
  if not public.is_admin() then raise exception 'Só administradores veem o gerenciador de conteúdo.'; end if;
  return query
  with tudo as (
    select 'animacao'::text tipo, a.id::text id, a.title titulo, concat_ws(' · ', nullif(a.topic, ''), nullif(a.level, '')) detalhe, a.is_published publicado, coalesce(a.updated_at, a.created_at) atualizado_em from public.animations a
    union all select 'curso', c.id::text, c.title, (select count(*) || ' aula(s)' from public.lessons l where l.course_id = c.id), c.is_published, coalesce(c.updated_at, c.created_at) from public.courses c
    union all select 'download', d.id::text, d.title, concat_ws(' · ', (select k.name from public.download_categories k where k.id = d.category_id), d.file_name), d.is_published, coalesce(d.updated_at, d.created_at) from public.downloads d
    union all select 'laboratorio', b.slug, b.title, concat_ws(' · ', b.area, b.url), b.status = 'published', b.updated_at from public.lab_catalog b
    union all select 'transmissao', s.id::text, s.title, to_char(s.starts_at at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') || case when s.cancelled then ' · cancelada' when s.pinned then ' · fixada' else '' end, s.is_published and not s.cancelled, s.updated_at from public.live_streams s
    union all select 'lista', q.id::text, q.title, (select count(*) || ' questão(ões)' from public.question_list_items i where i.list_id = q.id), q.is_published, q.updated_at from public.question_lists q
    union all select 'questao', x.id::text, coalesce(nullif(x.title, ''), left(x.statement, 90)), concat_ws(' · ', x.bank, x.year::text, nullif(x.subject, '')), x.status = 'published', coalesce(x.updated_at, x.created_at) from public.physics_questions x
  ), filtrado as (
    select * from tudo t
    where (p_tipo is null or p_tipo = '' or t.tipo = p_tipo)
      and (p_situacao is null or p_situacao = '' or (p_situacao = 'publicado' and t.publicado) or (p_situacao = 'rascunho' and not t.publicado))
      and (v_busca is null or lower(t.titulo) like '%' || v_busca || '%' or lower(coalesce(t.detalhe, '')) like '%' || v_busca || '%')
  )
  select f.tipo, f.id, f.titulo, f.detalhe, f.publicado, f.atualizado_em, count(*) over ()
  from filtrado f order by f.atualizado_em desc nulls last
  limit least(greatest(coalesce(p_limite, 50), 1), 200) offset greatest(coalesce(p_pagina, 0), 0) * least(greatest(coalesce(p_limite, 50), 1), 200);
end $$;
create function public.admin_conteudo_publicar(p_tipo text, p_id text, p_publicar boolean)
returns void language plpgsql volatile security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Só administradores publicam conteúdo.'; end if;
  case p_tipo
    when 'animacao' then update public.animations set is_published = p_publicar, updated_at = now() where id = p_id::uuid;
    when 'curso' then update public.courses set is_published = p_publicar, updated_at = now() where id = p_id::uuid;
    when 'download' then update public.downloads set is_published = p_publicar, updated_at = now() where id = p_id::uuid;
    when 'laboratorio' then update public.lab_catalog set status = case when p_publicar then 'published' else 'draft' end, updated_at = now() where slug = p_id;
    when 'transmissao' then update public.live_streams set is_published = p_publicar, updated_at = now() where id = p_id::uuid;
    when 'lista' then update public.question_lists set is_published = p_publicar, updated_at = now() where id = p_id::uuid;
    when 'questao' then update public.physics_questions set status = case when p_publicar then 'published' else 'draft' end, updated_at = now(),
                          published_at = case when p_publicar then coalesce(published_at, now()) else published_at end where id = p_id::uuid;
    else raise exception 'Tipo de conteúdo desconhecido.';
  end case;
  if not found then raise exception 'Conteúdo não encontrado.'; end if;
end $$;

-- resumo das transmissões para a página inicial: a que está no ar, as próximas e a fixada
create function public.transmissoes_agenda()
returns table (id uuid, titulo text, descricao text, url text, inicio timestamptz, fim timestamptz, fixada boolean, situacao text)
language sql stable security definer set search_path to '' as $$
  select s.id, s.title, s.description, s.youtube_url, s.starts_at, s.ends_at, s.pinned,
         case when s.starts_at <= now() and s.ends_at > now() then 'ao_vivo' when s.starts_at > now() then 'agendada' else 'encerrada' end
  from public.live_streams s
  where s.is_published and not s.cancelled and (s.ends_at > now() - interval '1 minute' or s.pinned)
  order by (s.starts_at <= now() and s.ends_at > now()) desc, (s.starts_at > now()) desc, s.starts_at
  limit 8;
$$;

do $$
declare f text;
begin
  foreach f in array array['admin_pix_salvar(text,text,text,text,text)', 'admin_pix_restaurar(bigint,text)', 'admin_pix_historico(integer)',
                           'admin_conteudos(text,text,text,integer,integer)', 'admin_conteudo_publicar(text,text,boolean)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  revoke all on function public.transmissoes_agenda() from public;
  grant execute on function public.transmissoes_agenda() to anon, authenticated;
  revoke all on function public.lessons_modulo_do_curso() from public, anon, authenticated;
end $$;
