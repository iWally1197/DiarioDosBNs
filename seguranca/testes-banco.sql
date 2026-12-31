-- Testes de autorização do banco do Diário dos BNs (Etapa 25).
-- Roda tudo dentro de uma transação que termina SEMPRE com erro proposital
-- ("RESULTADO: ..."), então nenhum dado criado aqui fica gravado.
-- Uso: cole no SQL Editor do Supabase (ou rode pela ferramenta execute_sql) e leia a mensagem de erro final.
do $$
declare
  r text := '';
  falhas int := 0;
  v_admin uuid; v_prof uuid; v_aluno uuid; v_aluno2 uuid;
  v_turma uuid; v_turma2 uuid; v_codigo text; v_res uuid; v_n int; v_b boolean; v_err text; v_txt text;
  v_anim uuid; v_curso uuid; v_aula uuid; v_aud0 bigint; v_alert0 int; v_tem boolean;
  i int;
begin
  -- contas reais usadas só dentro desta transação
  select user_id into v_admin from public.user_roles where role = 'admin' and status = 'active' limit 1;
  select user_id into v_prof from public.user_roles where role = 'professor' and status = 'active' limit 1;
  select user_id into v_aluno from public.user_roles where role = 'aluno' and status = 'active' order by created_at limit 1;
  select user_id into v_aluno2 from public.user_roles where role = 'aluno' and status = 'active' order by created_at desc limit 1;
  select count(*) into v_aud0 from seguranca.auditoria;
  select count(*) into v_alert0 from public.notifications where kind = 'security_alert';

  -- A. visitante (anon): leituras públicas iguais às de antes e sem acesso às funções privilegiadas
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  v_txt := (select count(*) from public.animations) || '/' || (select count(*) from public.physics_questions) || '/'
        || (select count(*) from public.site_settings) || '/' || (select count(*) from public.public_account_counts) || '/'
        || (select count(*) from public.courses) || '/' || (select count(*) from public.downloads);
  execute 'reset role';
  if v_txt = (select count(*) from public.animations where is_published) || '/' || (select count(*) from public.physics_questions where status = 'published') || '/2/1/'
     || (select count(*) from public.courses where is_published) || '/' || (select count(*) from public.downloads where is_published and visibility = 'public')
  then r := r || 'A1 OK leituras públicas (' || v_txt || '); ';
  else r := r || 'A1 FALHA leituras públicas ' || v_txt || '; '; falhas := falhas + 1; end if;

  execute 'set local role anon';
  begin
    v_b := public.is_admin();
    r := r || 'A2 FALHA anon executou is_admin; '; falhas := falhas + 1;
  exception when insufficient_privilege then r := r || 'A2 OK anon sem is_admin; ';
  end;
  begin
    v_b := public.can_access_download('x');
    r := r || 'A3 FALHA anon executou can_access_download; '; falhas := falhas + 1;
  exception when insufficient_privilege then r := r || 'A3 OK anon sem can_access_download; ';
  end;
  execute 'reset role';

  -- B. código de turma: formato novo, limite de tentativas, entrada válida
  v_codigo := public.generate_class_join_code();
  if v_codigo ~ '^DBN-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$' then r := r || 'B1 OK código novo ' || length(v_codigo) || ' caracteres; ';
  else r := r || 'B1 FALHA código ' || v_codigo || '; '; falhas := falhas + 1; end if;

  insert into public.classrooms(name, created_by) values ('Turma de teste de segurança', v_admin) returning id, join_code into v_turma, v_codigo;
  insert into public.classrooms(name, created_by) values ('Turma de teste 2', v_admin) returning id into v_turma2;
  delete from seguranca.tentativas_codigo_turma where usuario = v_aluno;

  perform set_config('request.jwt.claims', json_build_object('sub', v_aluno, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  v_n := 0;
  for i in 1..8 loop
    begin
      v_res := public.join_class_by_code('DBN-ZZZZZZ' || i);
      if v_res is null then v_n := v_n + 1; end if;
    exception when others then null;
    end;
  end loop;
  begin
    v_res := public.join_class_by_code(v_codigo);
    r := r || 'B2 FALHA 9ª tentativa não foi bloqueada; '; falhas := falhas + 1;
  exception when others then
    if sqlerrm like 'Muitas tentativas%' and v_n = 8 then r := r || 'B2 OK 8 códigos errados → bloqueio; ';
    else r := r || 'B2 FALHA ' || v_n || ' nulos, erro: ' || sqlerrm || '; '; falhas := falhas + 1; end if;
  end;
  execute 'reset role';
  select count(*) into v_n from public.notifications where kind = 'security_alert' and dedupe_key like 'join-limite:%';
  if v_n >= 1 then r := r || 'B3 OK alerta ao admin; '; else r := r || 'B3 FALHA sem alerta; '; falhas := falhas + 1; end if;

  delete from seguranca.tentativas_codigo_turma where usuario = v_aluno;
  execute 'set local role authenticated';
  begin
    v_res := public.join_class_by_code(lower(v_codigo));
    if v_res = v_turma then r := r || 'B4 OK código válido entra na turma; ';
    else r := r || 'B4 FALHA retorno ' || coalesce(v_res::text, 'nulo') || '; '; falhas := falhas + 1; end if;
  exception when others then r := r || 'B4 FALHA ' || sqlerrm || '; '; falhas := falhas + 1;
  end;
  execute 'reset role';

  -- C. MFA do administrador
  select exists(select 1 from auth.mfa_factors where user_id = v_admin and status = 'verified') into v_tem;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  v_b := public.is_admin();
  execute 'reset role';
  -- sem fator verificado o admin continua admin (aal1); com fator real ativado, aal1 NÃO vale como admin
  if v_tem and not v_b then r := r || 'C1 OK admin com fator real ativado: sessão aal1 sem poderes de admin; ';
  elsif not v_tem and v_b then r := r || 'C1 OK admin sem fator continua admin; ';
  else r := r || 'C1 FALHA fator_real=' || v_tem || ' is_admin_aal1=' || v_b || '; '; falhas := falhas + 1; end if;

  begin
    insert into auth.mfa_factors(id, user_id, friendly_name, factor_type, status, created_at, updated_at)
    values (gen_random_uuid(), v_admin, 'teste-seguranca', 'totp', 'verified', now(), now());
    execute 'set local role authenticated';
    v_b := public.is_admin();
    begin
      perform * from public.admin_teacher_verifications();
      v_txt := 'executou';
    exception when others then v_txt := 'bloqueado';
    end;
    execute 'reset role';
    if not v_b and v_txt = 'bloqueado' then r := r || 'C2 OK fator verificado + aal1 → sem poderes de admin; ';
    else r := r || 'C2 FALHA aal1 com fator: is_admin=' || v_b || ' rpc=' || v_txt || '; '; falhas := falhas + 1; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    execute 'set local role authenticated';
    v_b := public.is_admin();
    execute 'reset role';
    if v_b then r := r || 'C3 OK aal2 → admin; '; else r := r || 'C3 FALHA aal2 sem admin; '; falhas := falhas + 1; end if;
  exception when others then
    execute 'reset role';
    r := r || 'C2/C3 FALHA ' || sqlerrm || '; '; falhas := falhas + 1;
  end;

  -- D. animações: professor não publica e não altera animação publicada
  perform set_config('request.jwt.claims', json_build_object('sub', v_prof, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  begin
    insert into public.animations(title, topic, slug, is_published, created_by) values ('Teste', 'Teste', 'teste-seguranca-pub', true, v_prof);
    r := r || 'D1 FALHA professor publicou ao inserir; '; falhas := falhas + 1;
  exception when others then r := r || 'D1 OK professor não publica ao inserir; ';
  end;
  begin
    insert into public.animations(title, topic, slug, is_published, created_by) values ('Teste', 'Teste', 'teste-seguranca-rasc', false, v_prof) returning id into v_anim;
    r := r || 'D2 OK rascunho do professor; ';
  exception when others then r := r || 'D2 FALHA rascunho: ' || sqlerrm || '; '; falhas := falhas + 1;
  end;
  execute 'reset role';
  if v_anim is not null then
    update public.animations set is_published = true where id = v_anim;
    execute 'set local role authenticated';
    begin
      update public.animations set video_url = 'https://exemplo.invalid/video.mp4' where id = v_anim;
      r := r || 'D3 FALHA professor alterou animação publicada; '; falhas := falhas + 1;
    exception when others then r := r || 'D3 OK animação publicada fica travada para o professor; ';
    end;
    execute 'reset role';
  end if;

  -- E. aulas de curso publicado não mudam pelas mãos do professor
  insert into public.courses(title, created_by, is_published) values ('Curso teste', v_prof, true) returning id into v_curso;
  insert into public.lessons(course_id, title, position) values (v_curso, 'Aula teste', 1) returning id into v_aula;
  execute 'set local role authenticated';
  update public.lessons set title = 'Alterada' where id = v_aula;
  get diagnostics v_n = row_count;
  execute 'reset role';
  update public.courses set is_published = false where id = v_curso;
  execute 'set local role authenticated';
  update public.lessons set title = 'Alterada 2' where id = v_aula;
  get diagnostics i = row_count;
  execute 'reset role';
  if v_n = 0 and i = 1 then r := r || 'E1 OK aula de curso publicado travada, rascunho editável; ';
  else r := r || 'E1 FALHA publicado=' || v_n || ' rascunho=' || i || '; '; falhas := falhas + 1; end if;

  -- F. matrícula pelo admin só aceita a pessoa com o papel certo
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  execute 'set local role authenticated';
  begin
    insert into public.student_classrooms(classroom_id, user_id) values (v_turma2, v_prof);
    r := r || 'F1 FALHA professor matriculado como aluno; '; falhas := falhas + 1;
  exception when others then r := r || 'F1 OK professor não entra como aluno; ';
  end;
  begin
    insert into public.student_classrooms(classroom_id, user_id) values (v_turma2, v_aluno2);
    r := r || 'F2 OK aluno matriculado pelo admin; ';
  exception when others then r := r || 'F2 FALHA ' || sqlerrm || '; '; falhas := falhas + 1;
  end;
  execute 'reset role';

  -- G. materiais de turma: professor envia só na própria turma e com permissão
  insert into public.teacher_classrooms(classroom_id, user_id) values (v_turma, v_prof) on conflict do nothing;
  insert into public.teacher_verifications(user_id, status) values (v_prof, 'verified') on conflict (user_id) do update set status = 'verified';
  update public.class_permissions set can_create_activities = true where classroom_id = v_turma;
  perform set_config('request.jwt.claims', json_build_object('sub', v_prof, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  begin
    insert into storage.objects(bucket_id, name) values ('class-materials', v_turma::text || '/' || v_prof::text || '/' || gen_random_uuid()::text || '_teste.pdf');
    r := r || 'G1 OK professor envia material da própria turma; ';
  exception when others then r := r || 'G1 FALHA ' || sqlerrm || '; '; falhas := falhas + 1;
  end;
  begin
    insert into storage.objects(bucket_id, name) values ('class-materials', v_turma2::text || '/' || v_prof::text || '/' || gen_random_uuid()::text || '_teste.pdf');
    r := r || 'G2 FALHA enviou em turma alheia; '; falhas := falhas + 1;
  exception when others then r := r || 'G2 OK turma alheia recusada; ';
  end;
  begin
    insert into storage.objects(bucket_id, name) values ('class-materials', v_turma::text || '/' || v_aluno::text || '/' || gen_random_uuid()::text || '_teste.pdf');
    r := r || 'G3 FALHA enviou em nome de outro; '; falhas := falhas + 1;
  exception when others then r := r || 'G3 OK pasta de outra pessoa recusada; ';
  end;
  execute 'reset role';

  -- H. perfil: foto só como imagem em base64 e com tamanho limitado
  perform set_config('request.jwt.claims', json_build_object('sub', v_aluno, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  begin
    update public.profiles set avatar_path = 'javascript:alert(1)' where id = v_aluno;
    r := r || 'H1 FALHA avatar inválido aceito; '; falhas := falhas + 1;
  exception when check_violation then r := r || 'H1 OK avatar inválido recusado; ';
  end;
  begin
    update public.profiles set avatar_path = 'data:image/png;base64,iVBORw0KGgo=' where id = v_aluno;
    r := r || 'H2 OK avatar válido aceito; ';
  exception when others then r := r || 'H2 FALHA ' || sqlerrm || '; '; falhas := falhas + 1;
  end;
  begin
    update public.user_roles set role = 'admin' where user_id = v_aluno;
    get diagnostics v_n = row_count;
    if v_n = 0 then r := r || 'H3 OK aluno não se promove a admin; ';
    else r := r || 'H3 FALHA aluno virou admin; '; falhas := falhas + 1; end if;
  exception when others then r := r || 'H3 OK aluno não se promove a admin (' || sqlstate || '); ';
  end;
  execute 'reset role';

  -- I. auditoria e alerta de mudança de administrador
  update public.user_roles set role = 'admin' where user_id = v_aluno2;
  select count(*) into v_n from public.notifications where kind = 'security_alert' and dedupe_key like 'admin-role:%';
  if v_n >= 1 then r := r || 'I1 OK alerta de novo admin; '; else r := r || 'I1 FALHA sem alerta de novo admin; '; falhas := falhas + 1; end if;
  select count(*) into v_n from seguranca.auditoria where id > v_aud0;
  if v_n >= 5 then r := r || 'I2 OK ' || v_n || ' eventos auditados; '; else r := r || 'I2 FALHA ' || v_n || ' eventos; '; falhas := falhas + 1; end if;
  begin
    update seguranca.auditoria set tabela = 'adulterado' where id = (select max(id) from seguranca.auditoria);
    r := r || 'I3 FALHA auditoria alterável; '; falhas := falhas + 1;
  exception when others then r := r || 'I3 OK auditoria somente de inclusão; ';
  end;

  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;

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

-- Exclusão de conta em 30 dias (08/12/2026). Roda numa transação sempre desfeita; precisa da migração 20261208190000.
do $$
declare
  v_anim uuid; v_aluno uuid; v_admin uuid; frase text; d timestamptz; n int; r text := ''; falhas int := 0; ok boolean;
  agora bigint := extract(epoch from now())::bigint;
  claims_novo text; claims_velho text;
begin
  select r2.user_id into v_aluno from public.user_roles r2 join auth.users u on u.id = r2.user_id
    where r2.role = 'aluno' and r2.status = 'active' and u.email_confirmed_at is not null
      and not exists (select 1 from auth.mfa_factors f where f.user_id = r2.user_id and f.status = 'verified') limit 1;
  select user_id into v_admin from public.user_roles where role = 'admin' limit 1;
  claims_novo := json_build_object('sub', v_aluno, 'role', 'authenticated', 'aal', 'aal1', 'amr', json_build_array(json_build_object('method','password','timestamp', agora)))::text;
  claims_velho := json_build_object('sub', v_aluno, 'role', 'authenticated', 'aal', 'aal1', 'amr', json_build_array(json_build_object('method','password','timestamp', agora - 3600)))::text;
  select id into v_anim from public.animations limit 1;
  insert into auth.sessions (id, user_id, created_at, updated_at) values (gen_random_uuid(), v_aluno, now(), now());

  perform set_config('request.jwt.claims', claims_novo, true);
  execute 'set local role authenticated';
  frase := public.exclusao_gerar_frase();
  if frase ~ '^[a-z]+ [a-z]+ [a-z]+ [0-9]{4}$' then r := r || 'A1 OK frase "' || frase || '"; '; else r := r || 'A1 FALHA frase; '; falhas := falhas + 1; end if;
  if public.exclusao_gerar_frase() <> frase then r := r || 'A2 OK frase nova a cada tentativa; '; else r := r || 'A2 aviso frase repetida; '; end if;
  begin select phrase into frase from public.account_deletion_challenges where user_id = v_aluno;
    r := r || 'A3 FALHA frase legível; '; falhas := falhas + 1;
  exception when others then r := r || 'A3 OK frase não legível pela API; '; end;
  execute 'reset role';
  select phrase into frase from public.account_deletion_challenges where user_id = v_aluno;
  execute 'set local role authenticated';

  if public.exclusao_agendar(left(frase, -1)) is null then r := r || 'B1 OK frase incompleta recusada; '; else r := r || 'B1 FALHA; '; falhas := falhas + 1; end if;
  if public.exclusao_agendar(upper(frase)) is null then r := r || 'B2 OK frase diferente recusada; '; else r := r || 'B2 FALHA; '; falhas := falhas + 1; end if;
  perform set_config('request.jwt.claims', claims_velho, true);
  begin perform public.exclusao_agendar(frase); r := r || 'B3 FALHA sem reautenticação; '; falhas := falhas + 1;
  exception when others then r := r || 'B3 OK exige senha recente; '; end;
  perform set_config('request.jwt.claims', claims_novo, true);
  d := public.exclusao_agendar(frase);
  if d between now() + interval '29 days 23 hours' and now() + interval '30 days 1 hour' then r := r || 'B4 OK agendada para +30 dias; '; else r := r || 'B4 FALHA data ' || coalesce(d::text,'nula') || '; '; falhas := falhas + 1; end if;

  select count(*) into n from public.profiles where id = v_aluno;
  if n = 0 then r := r || 'C1 OK perfil bloqueado; '; else r := r || 'C1 FALHA perfil legível; '; falhas := falhas + 1; end if;
  begin insert into public.favorites (user_id, animation_id) values (v_aluno, v_anim);
    r := r || 'C2 FALHA gravou favorito; '; falhas := falhas + 1;
  exception when others then r := r || 'C2 OK gravação bloqueada; '; end;
  if not public.has_active_role('aluno') then r := r || 'C3 OK papel suspenso; '; else r := r || 'C3 FALHA papel ativo; '; falhas := falhas + 1; end if;
  begin update public.account_deletions set scheduled_for = now() + interval '1 year'; r := r || 'C4 FALHA alterou data; '; falhas := falhas + 1;
  exception when others then r := r || 'C4 OK data não alterável; '; end;
  select dias_restantes into n from public.exclusao_situacao();
  if n = 30 then r := r || 'C5 OK faltam 30 dias; '; else r := r || 'C5 FALHA dias ' || coalesce(n::text,'?') || '; '; falhas := falhas + 1; end if;
  execute 'reset role';
  select count(*) into n from auth.sessions where user_id = v_aluno;
  if n = 0 then r := r || 'C6 OK sessões encerradas; '; else r := r || 'C6 FALHA sessões ' || n || '; '; falhas := falhas + 1; end if;
  if public.exclusao_executar_vencidas() = 0 and exists (select 1 from auth.users where id = v_aluno) then r := r || 'C7 OK não exclui antes do prazo; '; else r := r || 'C7 FALHA; '; falhas := falhas + 1; end if;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', claims_velho, true);
  begin perform public.exclusao_cancelar(); r := r || 'D1 FALHA cancelou sem senha; '; falhas := falhas + 1;
  exception when others then r := r || 'D1 OK recuperação exige senha; '; end;
  perform set_config('request.jwt.claims', claims_novo, true);
  ok := public.exclusao_cancelar();
  select count(*) into n from public.profiles where id = v_aluno;
  if ok and n = 1 and public.has_active_role('aluno') then r := r || 'D2 OK conta recuperada com dados; '; else r := r || 'D2 FALHA; '; falhas := falhas + 1; end if;

  frase := public.exclusao_gerar_frase();
  execute 'reset role';
  select phrase into frase from public.account_deletion_challenges where user_id = v_aluno;
  execute 'set local role authenticated';
  perform public.exclusao_agendar(frase);
  execute 'reset role';
  update public.account_deletions set scheduled_for = now() - interval '1 second' where user_id = v_aluno and status = 'scheduled';
  execute 'set local role authenticated';
  begin perform public.exclusao_cancelar(); r := r || 'E1 FALHA cancelou vencida; '; falhas := falhas + 1;
  exception when others then r := r || 'E1 OK prazo vencido não recupera; '; end;
  begin perform public.exclusao_executar_vencidas(); r := r || 'E2 FALHA usuário executou exclusão; '; falhas := falhas + 1;
  exception when others then r := r || 'E2 OK só o servidor executa; '; end;
  execute 'reset role';
  n := public.exclusao_executar_vencidas();
  if n = 1 and not exists (select 1 from auth.users where id = v_aluno) and not exists (select 1 from public.profiles where id = v_aluno)
     and exists (select 1 from public.account_deletions where user_id = v_aluno and status = 'completed')
  then r := r || 'E3 OK exclusão definitiva automática; '; else r := r || 'E3 FALHA n=' || n || '; '; falhas := falhas + 1; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role','authenticated','aal','aal2','amr', json_build_array(json_build_object('method','password','timestamp', agora)))::text, true);
  execute 'set local role authenticated';
  begin perform public.exclusao_gerar_frase(); r := r || 'F1 FALHA admin pediu exclusão; '; falhas := falhas + 1;
  exception when others then r := r || 'F1 OK admin protegido; '; end;
  perform public.registrar_uso_laboratorio('mru'); perform public.registrar_uso_laboratorio('mru'); perform public.registrar_uso_laboratorio('inventado');
  select coalesce(sum(visits),0) into n from public.lab_usage where user_id = v_admin;
  if n = 1 then r := r || 'G1 OK uso de laboratório registrado sem duplicar; '; else r := r || 'G1 FALHA visitas ' || n || '; '; falhas := falhas + 1; end if;
  select count(*) into n from public.admin_minhas_acoes();
  r := r || 'G2 OK ações admin legíveis (' || n || '); ';
  select count(*) into n from public.minhas_sessoes();
  r := r || 'G3 OK sessões (' || n || '); ';
  execute 'reset role';
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;

-- Painel administrativo, etapa 1 (08/12/2026). Precisa da migração 20261208200000. Transação sempre desfeita.
do $$
declare v_admin uuid; v_aluno uuid; j jsonb; n bigint; r text := ''; falhas int := 0;
begin
  select user_id into v_admin from public.user_roles where role = 'admin' limit 1;
  select user_id into v_aluno from public.user_roles where role = 'aluno' limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', v_aluno, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  begin perform public.admin_painel_resumo(); r := r || 'A1 FALHA aluno leu resumo; '; falhas := falhas + 1; exception when others then r := r || 'A1 OK aluno barrado; '; end;
  begin perform * from public.admin_listar_usuarios(); r := r || 'A2 FALHA aluno listou; '; falhas := falhas + 1; exception when others then r := r || 'A2 OK; '; end;
  begin perform public.admin_estado_sistema(); r := r || 'A3 FALHA; '; falhas := falhas + 1; exception when others then r := r || 'A3 OK; '; end;
  begin perform * from public.admin_auditoria(); r := r || 'A4 FALHA; '; falhas := falhas + 1; exception when others then r := r || 'A4 OK; '; end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  begin perform public.admin_painel_resumo(); r := r || 'A5 FALHA admin sem 2º fator; '; falhas := falhas + 1; exception when others then r := r || 'A5 OK admin sem código barrado; '; end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  j := public.admin_painel_resumo();
  r := r || 'B1 resumo alunos=' || (j #>> '{contas,alunos}') || ' profs=' || (j #>> '{contas,professores_aprovados}') || ' pend=' || (j #>> '{pendencias,professores}') || ' questoes=' || (j #>> '{conteudo,questoes}') || ' semanas=' || jsonb_array_length(j -> 'semanas') || '; ';
  if (j #>> '{contas,alunos}')::int = (select students from public.public_account_counts) and (j #>> '{contas,professores_aprovados}')::int = (select teachers from public.public_account_counts)
    then r := r || 'B2 OK bate com os contadores públicos; '; else r := r || 'B2 FALHA diverge dos contadores; '; falhas := falhas + 1; end if;
  select count(*), max(total) into n from public.admin_listar_usuarios('', '', '', 5, 0);
  r := r || 'C1 lista página=' || n || '; ';
  select count(*) into n from public.admin_listar_usuarios('', 'professor', '', 100, 0); r := r || 'C2 professores=' || n || '; ';
  select count(*) into n from public.admin_listar_usuarios('@', '', '', 100, 0); r := r || 'C3 busca por e-mail=' || n || '; ';
  select count(*) into n from public.admin_listar_usuarios('', '', 'sem_confirmar', 100, 0); r := r || 'C4 sem confirmar=' || n || '; ';
  j := public.admin_usuario_detalhe(v_aluno);
  if j ? 'atividade' and j #> '{perfil}' ? 'display_name' and not (j #> '{perfil}' ? 'avatar_path') then r := r || 'D1 OK ficha sem foto embutida; '; else r := r || 'D1 FALHA ficha; '; falhas := falhas + 1; end if;
  select count(*) into n from public.admin_exclusoes_agendadas(); r := r || 'D2 exclusões=' || n || '; ';
  select count(*) into n from public.admin_auditoria('', 50, null); r := r || 'E1 auditoria=' || n || '; ';
  select count(*) into n from public.admin_auditoria('teacher_verifications', 50, null); r := r || 'E2 verificações=' || n || '; ';
  j := public.admin_estado_sistema(); r := r || 'F1 tarefas=' || jsonb_array_length(j -> 'tarefas') || ' banco_mb=' || (j ->> 'banco_mb') || '; ';
  execute 'reset role';
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;

-- Perfil como central pessoal (08/12/2026). Precisa da migração 20261208210000. Transação sempre desfeita.
do $$
declare v_prof uuid; v_a uuid; v_b uuid; v_c uuid; v_turma uuid := gen_random_uuid(); j jsonb; n int; r text := ''; falhas int := 0; ok boolean;
begin
  select user_id into v_prof from public.teacher_verifications where status = 'verified' limit 1;
  select (arr->>0)::uuid, (arr->>1)::uuid, (arr->>2)::uuid into v_a, v_b, v_c from (select jsonb_agg(user_id) arr from (select user_id from public.user_roles where role = 'aluno' and status = 'active' order by user_id limit 3) y) z;
  insert into public.classrooms (id, name, created_by) values (v_turma, 'Turma de teste', v_prof);
  insert into public.teacher_classrooms (classroom_id, user_id) values (v_turma, v_prof) on conflict do nothing;
  insert into public.student_classrooms (classroom_id, user_id) values (v_turma, v_a), (v_turma, v_b);
  update public.profiles set privacy = privacy || '{"colegas": false, "bio": false}'::jsonb, bio = 'segredo' where id = v_b;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  -- validação
  begin update public.profiles set username = 'Com Espaço' where id = v_a; r := r || 'A1 FALHA nome inválido aceito; '; falhas := falhas + 1; exception when check_violation then r := r || 'A1 OK nome inválido recusado; '; end;
  update public.profiles set username = 'ana_teste', interest_subjects = array['Física','Química'], institution = 'Escola X' where id = v_a;
  r := r || 'A2 OK nome válido salvo; ';
  begin update public.profiles set interest_subjects = array['x'] where id = v_a; r := r || 'A3 FALHA disciplina curta; '; falhas := falhas + 1; exception when others then r := r || 'A3 OK disciplina curta recusada; '; end;
  if not public.nome_usuario_livre('ana_teste') then r := r || 'A4 FALHA; '; falhas := falhas + 1; else r := r || 'A4 OK o próprio nome aparece livre; '; end if;
  -- visibilidade
  begin j := public.perfil_visivel(v_b); r := r || 'B1 FALHA colega sem permissão visível; '; falhas := falhas + 1; exception when others then r := r || 'B1 OK colega fechado; '; end;
  begin j := public.perfil_visivel(v_c); r := r || 'B2 FALHA estranho visível; '; falhas := falhas + 1; exception when others then r := r || 'B2 OK fora da turma bloqueado; '; end;
  j := public.perfil_visivel(v_prof); r := r || 'B3 OK aluno vê o professor (' || (j ->> 'relacao') || '); ';
  select count(*) into n from public.turma_pessoas(); r := r || 'B4 aluno vê ' || n || ' pessoa(s) na turma; ';
  execute 'reset role';
  update public.profiles set privacy = privacy || '{"colegas": true}'::jsonb where id = v_b;
  execute 'set local role authenticated';
  j := public.perfil_visivel(v_b);
  if j ->> 'relacao' = 'colega' and j ->> 'bio' is null then r := r || 'B5 OK colega liberado, bio escondida; '; else r := r || 'B5 FALHA ' || j::text || '; '; falhas := falhas + 1; end if;
  j := public.perfil_visivel(v_a, true); if j ? 'usuario' then r := r || 'B6 OK prévia do próprio perfil; '; end if;
  -- professor vê aluno, mas respeitando os campos
  perform set_config('request.jwt.claims', json_build_object('sub', v_prof, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  j := public.perfil_visivel(v_b);
  if j ->> 'relacao' = 'professor' and j ->> 'bio' is null then r := r || 'C1 OK professor vê aluno sem a bio fechada; '; else r := r || 'C1 FALHA; '; falhas := falhas + 1; end if;
  select count(*) into n from public.turma_pessoas() where turma_id = v_turma; r := r || 'C2 professor vê ' || n || ' aluno(s); ';
  -- favoritos e tempo
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  insert into public.lab_favorites (user_id, lab) values (v_a, 'mru');
  begin insert into public.lab_favorites (user_id, lab) values (v_b, 'mru'); r := r || 'D1 FALHA favoritou por outro; '; falhas := falhas + 1; exception when others then r := r || 'D1 OK favorito só próprio; '; end;
  perform public.registrar_presenca(); perform public.registrar_presenca();
  select minutes into n from public.usage_days where user_id = v_a and day = (now() at time zone 'America/Sao_Paulo')::date;
  if n = 1 then r := r || 'D2 OK presença não conta em dobro; '; else r := r || 'D2 FALHA minutos ' || n || '; '; falhas := falhas + 1; end if;
  begin update public.usage_days set minutes = 900 where user_id = v_a; get diagnostics n = row_count; if n = 0 then r := r || 'D3 OK tempo não editável; '; else r := r || 'D3 FALHA; '; falhas := falhas + 1; end if;
  exception when others then r := r || 'D3 OK tempo não editável; '; end;
  -- preferências de notificação
  if (public.meu_perfil() ->> 'username') = 'ana_teste' and public.meu_perfil() ? 'terms_version' then r := r || 'F1 OK meu_perfil completo; '; else r := r || 'F1 FALHA; '; falhas := falhas + 1; end if;
  update public.profiles set notification_prefs = '{"turmas": false, "atividades": true, "prazos": true}' where id = v_a;
  execute 'reset role';
  insert into public.notifications (recipient_id, kind, title, body) values (v_a, 'new_activity', 'teste-pref', 'x'), (v_a, 'activity_review', 'teste-pref', 'x'), (v_a, 'security_alert', 'teste-pref', 'x');
  select count(*) into n from public.notifications where recipient_id = v_a and title = 'teste-pref';
  if n = 2 then r := r || 'E1 OK aviso de turma bloqueado, revisão e segurança entregues; '; else r := r || 'E1 FALHA ' || n || '; '; falhas := falhas + 1; end if;
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;

-- Gerenciamento de turmas (08/12/2026). Precisa da migração 20261208220000. Transação sempre desfeita.
do $$
declare v_admin uuid; v_prof uuid; v_prof_rec uuid; v_a uuid; v_b uuid; v_c uuid; v_t uuid; v_t2 uuid; v_cod text; j jsonb; n int; r text := ''; falhas int := 0; adm text; x uuid;
begin
  select user_id into v_admin from public.user_roles where role = 'admin' limit 1;
  select user_id into v_prof from public.teacher_verifications where status = 'verified' limit 1;
  select v.user_id into v_prof_rec from public.teacher_verifications v where v.status <> 'verified' limit 1;
  select (arr->>0)::uuid, (arr->>1)::uuid, (arr->>2)::uuid into v_a, v_b, v_c from (select jsonb_agg(user_id) arr from (select user_id from public.user_roles where role = 'aluno' and status = 'active' order by user_id limit 3) y) z;
  adm := json_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text;
  perform set_config('request.jwt.claims', adm, true);
  execute 'set local role authenticated';
  begin perform public.admin_turma_salvar(null, '{"nome":"Física 2A","disciplina":"Física","periodo":"2027.1"}', v_prof_rec, '{}'); r := r || 'A1 FALHA professor não aprovado aceito; '; falhas := falhas + 1;
  exception when others then r := r || 'A1 OK professor não aprovado recusado; '; end;
  begin perform public.admin_turma_salvar(null, '{"nome":"Física 2A","inicio":"2027-03-01","fim":"2027-02-01"}', null, '{}'); r := r || 'A2 FALHA datas invertidas; '; falhas := falhas + 1;
  exception when others then r := r || 'A2 OK datas invertidas recusadas; '; end;
  begin perform public.admin_turma_salvar(null, '{"nome":"x"}', null, '{}'); r := r || 'A3 FALHA nome curto; '; falhas := falhas + 1; exception when others then r := r || 'A3 OK nome curto recusado; '; end;
  v_t := public.admin_turma_salvar(null, '{"nome":"Física 2A","disciplina":"Física","serie":"2º ano","etapa":"Ensino Médio","periodo":"2027.1","inicio":"2027-02-01","fim":"2027-12-15"}', v_prof, '{}');
  select count(*) into n from public.teacher_classrooms where classroom_id = v_t and papel = 'responsavel';
  if n = 1 then r := r || 'A4 OK turma criada com responsável; '; else r := r || 'A4 FALHA; '; falhas := falhas + 1; end if;
  begin perform public.admin_turma_salvar(null, '{"nome":"física 2a","disciplina":"FÍSICA","periodo":"2027.1"}', null, '{}'); r := r || 'A5 FALHA duplicada aceita; '; falhas := falhas + 1;
  exception when others then r := r || 'A5 OK duplicada recusada; '; end;
  perform public.admin_turma_salvar(v_t, '{"nome":"Física 2A","disciplina":"Física","periodo":"2027.1"}', null, '{}');
  select count(*) into n from public.teacher_classrooms where classroom_id = v_t;
  if n = 0 then r := r || 'A6 OK sem professor remove vínculos; '; else r := r || 'A6 FALHA ' || n || '; '; falhas := falhas + 1; end if;
  perform public.admin_turma_salvar(v_t, '{"nome":"Física 2A","disciplina":"Física","periodo":"2027.1"}', v_prof, '{}');
  begin insert into public.teacher_classrooms (classroom_id, user_id) values (v_t, v_prof_rec); r := r || 'A7 FALHA vínculo direto de não aprovado; '; falhas := falhas + 1;
  exception when others then r := r || 'A7 OK vínculo direto de não aprovado barrado pela regra de acesso; '; end;
  n := public.admin_turma_alunos_adicionar(v_t, array[v_a, v_b, v_a, v_prof]);
  if n = 2 then r := r || 'B1 OK 2 alunos (repetido e professor ignorados); '; else r := r || 'B1 FALHA ' || n || '; '; falhas := falhas + 1; end if;
  if public.admin_turma_alunos_adicionar(v_t, array[v_a]) = 0 then r := r || 'B2 OK sem duplicar; '; else r := r || 'B2 FALHA; '; falhas := falhas + 1; end if;
  select alunos into n from public.admin_turmas() where id = v_t;
  if n = 2 then r := r || 'B3 OK contagem real 2; '; else r := r || 'B3 FALHA ' || n || '; '; falhas := falhas + 1; end if;
  select count(*) into n from public.admin_turma_alunos(v_t); r := r || 'B4 lista ' || n || '; ';
  begin perform public.admin_turma_codigo(v_t, true, now() - interval '1 day', false); r := r || 'C1 FALHA validade passada; '; falhas := falhas + 1;
  exception when others then r := r || 'C1 OK validade passada recusada; '; end;
  select join_code into v_cod from public.classrooms where id = v_t;
  j := public.admin_turma_codigo(v_t, false, null, true);
  if j ->> 'codigo' <> v_cod and (j ->> 'ativo')::boolean = false then r := r || 'C2 OK código renovado e desativado; '; else r := r || 'C2 FALHA; '; falhas := falhas + 1; end if;
  v_cod := j ->> 'codigo';
  update public.classrooms set starts_on = null where id = v_t;
  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  begin perform public.join_class_by_code(v_cod); r := r || 'C3 FALHA entrou com código desativado; '; falhas := falhas + 1;
  exception when others then r := r || 'C3 OK código desativado barra; '; end;
  perform set_config('request.jwt.claims', adm, true);
  perform public.admin_turma_codigo(v_t, true, now() + interval '7 days', false);
  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  x := public.join_class_by_code(lower(v_cod));
  if x = v_t then r := r || 'C4 OK entrou com código válido; '; else r := r || 'C4 FALHA; '; falhas := falhas + 1; end if;
  select count(*) into n from public.classrooms; r := r || 'D1 aluno vê ' || n || ' turma(s); ';
  begin perform * from public.admin_turmas(); r := r || 'D2 FALHA aluno listou; '; falhas := falhas + 1; exception when others then r := r || 'D2 OK aluno barrado; '; end;
  begin perform public.admin_turma_salvar(v_t, '{"nome":"Hack"}', null, '{}'); r := r || 'D3 FALHA aluno editou; '; falhas := falhas + 1; exception when others then r := r || 'D3 OK aluno não edita; '; end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_prof, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  begin perform public.admin_turma_codigo(v_t, true, null, true); r := r || 'D4 FALHA professor mexeu no código; '; falhas := falhas + 1; exception when others then r := r || 'D4 OK professor não altera código; '; end;
  select count(*) into n from public.classrooms where id = v_t; r := r || 'D5 professor vê a própria turma (' || n || '); ';
  execute 'reset role';
  update public.classrooms set join_code_expires_at = now() - interval '1 minute' where id = v_t;
  delete from public.student_classrooms where classroom_id = v_t and user_id = v_c;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  begin perform public.join_class_by_code(v_cod); r := r || 'C5 FALHA código vencido aceito; '; falhas := falhas + 1; exception when others then r := r || 'C5 OK código vencido barra; '; end;
  perform set_config('request.jwt.claims', adm, true);
  perform public.admin_turma_situacao(v_t, 'archived');
  begin perform public.admin_turma_alunos_adicionar(v_t, array[v_c]); r := r || 'E1 FALHA adicionou em arquivada; '; falhas := falhas + 1; exception when others then r := r || 'E1 OK arquivada não recebe alunos; '; end;
  perform public.admin_turma_situacao(v_t, 'active');
  v_t2 := public.admin_turma_duplicar(v_t, 'Física 2B', true, true);
  select count(*) into n from public.student_classrooms where classroom_id = v_t2;
  if n = 2 and exists (select 1 from public.teacher_classrooms where classroom_id = v_t2 and papel = 'responsavel') and (select join_code from public.classrooms where id = v_t2) <> v_cod
    then r := r || 'E2 OK duplicada com alunos, professor e código novo; '; else r := r || 'E2 FALHA ' || n || '; '; falhas := falhas + 1; end if;
  select count(*) into n from public.admin_turma_historico(v_t); r := r || 'F1 histórico ' || n || ' evento(s); ';
  delete from public.classrooms where id = v_t2;
  if not exists (select 1 from public.classrooms where id = v_t2) then r := r || 'F2 OK exclusão pelo admin; '; else r := r || 'F2 FALHA; '; falhas := falhas + 1; end if;
  execute 'reset role';
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;

-- 08/12/2026 — turmas dos alunos (26 verificações, todas OK). Rodado junto com a migração 20261208230000, dentro de uma transação desfeita.
do $$
declare v_prof uuid; v_a uuid; v_b uuid; v_c uuid; v_t uuid; v_at uuid := gen_random_uuid(); v_q1 uuid := gen_random_uuid(); v_q2 uuid := gen_random_uuid();
  n int; r text := ''; falhas int := 0; st text; ts timestamptz; ok boolean;
  ca text; cb text; cc text; cp text;
begin
  select user_id into v_prof from public.teacher_verifications where status = 'verified' limit 1;
  select (arr->>0)::uuid, (arr->>1)::uuid, (arr->>2)::uuid into v_a, v_b, v_c from (select jsonb_agg(user_id) arr from (select user_id from public.user_roles where role = 'aluno' and status = 'active' order by user_id limit 3) y) z;
  insert into public.classrooms (name, discipline, created_by, cover) values ('Turma teste alunos', 'Física', v_prof, 'ondas') returning id into v_t;
  insert into public.teacher_classrooms (classroom_id, user_id, papel) values (v_t, v_prof, 'responsavel');
  insert into public.student_classrooms (classroom_id, user_id, joined_at) values (v_t, v_a, now() - interval '1 day'), (v_t, v_b, now() - interval '1 day');
  insert into public.activities (id, title, subject, description, created_by, is_published, approval_status, allow_files, points) values (v_at, 'Lista MRU', 'Física', 'Resolva.', v_prof, true, 'approved', true, 10);
  insert into public.activity_questions (id, activity_id, position, prompt, kind, choices) values (v_q1, v_at, 1, 'Qual a unidade de velocidade?', 'objetiva', '["m/s","kg","N"]'), (v_q2, v_at, 2, 'Explique MRU.', 'discursiva', '[]');
  insert into public.activity_question_keys values (v_q1, 0);
  insert into public.classroom_activities (classroom_id, activity_id, assigned_by, due_at) values (v_t, v_at, v_prof, now() + interval '3 days');
  insert into public.class_announcements (classroom_id, created_by, title, body, is_important) values (v_t, v_prof, 'Prova sexta', 'Estudem.', true);
  ca := json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal1')::text;
  cb := json_build_object('sub', v_b, 'role', 'authenticated', 'aal', 'aal1')::text;
  cc := json_build_object('sub', v_c, 'role', 'authenticated', 'aal', 'aal1')::text;
  cp := json_build_object('sub', v_prof, 'role', 'authenticated', 'aal', 'aal1')::text;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', ca, true);
  select pendentes, novidades into n, st from public.aluno_turmas() where id = v_t;
  if n = 1 and st::int >= 2 then r := r || 'A1 OK turma com 1 pendente e ' || st || ' novidades; '; else r := r || 'A1 FALHA ' || coalesce(n::text,'-') || '/' || coalesce(st,'-') || '; '; falhas := falhas + 1; end if;
  select count(*) into n from public.turma_mural(v_t); r := r || 'A2 mural ' || n || ' item(ns); ';
  select importante into ok from public.turma_mural(v_t) where tipo = 'aviso'; if ok then r := r || 'A3 OK aviso importante; '; else r := r || 'A3 FALHA; '; falhas := falhas + 1; end if;
  select count(*) into n from public.activity_question_keys; if n = 0 then r := r || 'A4 OK gabarito invisível; '; else r := r || 'A4 FALHA gabarito visível; '; falhas := falhas + 1; end if;
  select count(*) into n from public.activity_questions where activity_id = v_at; r := r || 'A5 questões visíveis ' || n || '; ';
  select situacao into st from public.aluno_atividades(v_t); if st = 'pendente' then r := r || 'B1 OK pendente; '; else r := r || 'B1 FALHA ' || st || '; '; falhas := falhas + 1; end if;
  insert into public.submission_drafts (activity_id, classroom_id, answers) values (v_at, v_t, jsonb_build_object(v_q2::text, 'rascunho'));
  select situacao into st from public.aluno_atividades(v_t); if st = 'em_andamento' then r := r || 'B2 OK em andamento; '; else r := r || 'B2 FALHA ' || st || '; '; falhas := falhas + 1; end if;
  begin perform public.aluno_entregar(v_at, v_t, jsonb_build_object(gen_random_uuid()::text, 'x'), '{}'); r := r || 'B3 FALHA questão estranha; '; falhas := falhas + 1; exception when others then r := r || 'B3 OK questão estranha recusada; '; end;
  begin perform public.aluno_entregar(v_at, v_t, jsonb_build_object(v_q1::text, 5), '{}'); r := r || 'B4 FALHA alternativa inválida; '; falhas := falhas + 1; exception when others then r := r || 'B4 OK alternativa inválida recusada; '; end;
  begin perform public.aluno_entregar(v_at, v_t, '{}', '{}'); r := r || 'B5 FALHA vazia; '; falhas := falhas + 1; exception when others then r := r || 'B5 OK entrega vazia recusada; '; end;
  begin perform public.aluno_entregar(v_at, v_t, jsonb_build_object(v_q2::text, 'x'), array['entregas/' || v_t || '/' || v_at || '/' || v_b || '/' || gen_random_uuid() || '_a.pdf']); r := r || 'B6 FALHA arquivo de outro; '; falhas := falhas + 1; exception when others then r := r || 'B6 OK arquivo alheio recusado; '; end;
  ts := public.aluno_entregar(v_at, v_t, jsonb_build_object(v_q1::text, 0, v_q2::text, 'Velocidade constante.'), '{}');
  select situacao into st from public.aluno_atividades(v_t);
  select count(*) into n from public.submission_drafts;
  if st = 'entregue' and n = 0 and (select response from public.activity_submissions where student_id = v_a and activity_id = v_at) like '%Alternativa A) m/s%' then r := r || 'B7 OK entregue, rascunho apagado, resposta legível; '; else r := r || 'B7 FALHA ' || st || '; '; falhas := falhas + 1; end if;
  perform set_config('request.jwt.claims', cb, true);
  select count(*) into n from public.activity_submissions where activity_id = v_at; if n = 0 then r := r || 'C1 OK colega não vê a entrega; '; else r := r || 'C1 FALHA; '; falhas := falhas + 1; end if;
  perform set_config('request.jwt.claims', cc, true);
  select count(*) into n from public.aluno_turmas(); r := r || 'C2 aluno de fora vê ' || n || ' turma(s) do teste; ';
  begin perform * from public.turma_mural(v_t); r := r || 'C3 FALHA estranho leu o mural; '; falhas := falhas + 1; exception when others then r := r || 'C3 OK mural fechado para quem é de fora; '; end;
  begin perform public.aluno_entregar(v_at, v_t, jsonb_build_object(v_q2::text, 'x'), '{}'); r := r || 'C4 FALHA estranho entregou; '; falhas := falhas + 1; exception when others then r := r || 'C4 OK quem é de fora não entrega; '; end;
  perform set_config('request.jwt.claims', cp, true);
  select count(*) into n from public.submission_drafts; r := r || 'C5 professor vê ' || n || ' rascunho(s); ';
  begin insert into public.class_labs (classroom_id, lab, instructions) values (v_t, 'mru', 'Teste'); r := r || 'D1 FALHA professor sem permissão; '; falhas := falhas + 1; exception when others then r := r || 'D1 OK professor sem permissão barrado; '; end;
  execute 'reset role';
  update public.class_permissions set can_send_materials = true where classroom_id = v_t;
  execute 'set local role authenticated';
  insert into public.class_labs (classroom_id, lab, instructions) values (v_t, 'mru', 'Meça a velocidade.');
  r := r || 'D2 OK professor com permissão recomenda laboratório; ';
  perform set_config('request.jwt.claims', ca, true);
  begin insert into public.class_labs (classroom_id, lab) values (v_t, 'vetores'); r := r || 'D3 FALHA aluno recomendou; '; falhas := falhas + 1; exception when others then r := r || 'D3 OK aluno não recomenda; '; end;
  insert into public.class_visits (classroom_id) values (v_t) on conflict (user_id, classroom_id) do update set last_seen = now();
  select novidades into n from public.aluno_turmas() where id = v_t; if n = 0 then r := r || 'D4 OK novidades zeram após visita; '; else r := r || 'D4 FALHA ' || n || '; '; falhas := falhas + 1; end if;
  execute 'reset role';
  select count(*) into n from public.notifications where recipient_id = v_a and kind = 'new_material' and href = 'turma.html?id=' || v_t; if n >= 1 then r := r || 'E1 OK aviso de laboratório; '; else r := r || 'E1 FALHA; '; falhas := falhas + 1; end if;
  update public.classroom_activities set due_at = now() - interval '1 hour' where classroom_id = v_t and activity_id = v_at;
  select count(*) into n from public.notifications where recipient_id = v_b and kind = 'deadline_changed'; if n >= 1 then r := r || 'E2 OK aviso de prazo alterado; '; else r := r || 'E2 FALHA; '; falhas := falhas + 1; end if;
  insert into public.class_resources (classroom_id, created_by, title, resource_url) values (v_t, v_prof, 'Apostila', 'https://exemplo.com/a.pdf');
  select count(*) into n from public.notifications where recipient_id = v_b and kind = 'new_material' and title like 'Novo material%'; if n >= 1 then r := r || 'E3 OK aviso de material; '; else r := r || 'E3 FALHA; '; falhas := falhas + 1; end if;
  insert into public.submission_feedback (submission_id, teacher_id, feedback, score) select id, v_prof, 'Muito bem', 9 from public.activity_submissions where student_id = v_a and activity_id = v_at;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', cb, true);
  select situacao into st from public.aluno_atividades(v_t); if st = 'atrasada' then r := r || 'F1 OK atrasada; '; else r := r || 'F1 FALHA ' || st || '; '; falhas := falhas + 1; end if;
  begin perform public.aluno_entregar(v_at, v_t, jsonb_build_object(v_q2::text, 'x'), '{}'); r := r || 'F2 FALHA entregou atrasado; '; falhas := falhas + 1; exception when others then r := r || 'F2 OK prazo vencido fecha a entrega; '; end;
  perform set_config('request.jwt.claims', ca, true);
  select situacao, nota into st, n from public.aluno_atividades(v_t); if st = 'corrigida' and n = 9 then r := r || 'F3 OK corrigida com nota; '; else r := r || 'F3 FALHA ' || st || '; '; falhas := falhas + 1; end if;
  execute 'reset role';
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;

-- 09/12/2026 — painel etapa 2 (transmissões, módulos, downloads, laboratórios, listas, PIX, gerenciador): 28 verificações, todas OK. Rodado junto com a migração 20261209150000.
do $$
declare v_adm uuid; v_al uuid; ca text; cl text; n int; r text := ''; falhas int := 0; v_c uuid; v_m uuid; v_m2 uuid; v_c2 uuid; v_l uuid; v_q uuid; v_h bigint; t timestamptz; ok boolean; st text;
begin
  select user_id into v_adm from public.user_roles where role = 'admin' and status = 'active' limit 1;
  select user_id into v_al from public.user_roles where role = 'aluno' and status = 'active' limit 1;
  ca := json_build_object('sub', v_adm, 'role', 'authenticated', 'aal', 'aal2')::text;
  cl := json_build_object('sub', v_al, 'role', 'authenticated', 'aal', 'aal1')::text;
  select count(*) into n from public.live_streams where pinned; if n = 1 then r := r || 'A0 OK vídeo antigo migrado como fixado; '; else r := r || 'A0 FALHA ' || n || '; '; falhas := falhas + 1; end if;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', ca, true);
  insert into public.live_streams (title, youtube_url, starts_at, ends_at) values ('Aula ao vivo de MRU', 'https://www.youtube.com/watch?v=abcdefghijk', now() - interval '10 min', now() + interval '50 min');
  insert into public.live_streams (title, youtube_url, starts_at, ends_at) values ('Revisão de óptica', 'https://youtu.be/abcdefghijk', now() + interval '2 days', now() + interval '2 days 1 hour');
  begin insert into public.live_streams (title, youtube_url, starts_at, ends_at) values ('Ruim', 'https://evil.com/x', now(), now() + interval '1 hour'); r := r || 'A1 FALHA link ruim; '; falhas := falhas + 1; exception when others then r := r || 'A1 OK link fora do YouTube recusado; '; end;
  begin insert into public.live_streams (title, youtube_url, starts_at, ends_at, pinned) values ('Outro fixo', 'https://youtu.be/abcdefghijk', now(), now() + interval '1 hour', true); r := r || 'A2 FALHA dois fixados; '; falhas := falhas + 1; exception when others then r := r || 'A2 OK só um fixado; '; end;
  select string_agg(situacao, ',' order by inicio) into st from public.transmissoes_agenda(); r := r || 'A3 agenda: ' || st || '; ';
  insert into public.courses (title, description, created_by, is_published) values ('Blender do zero', 'Curso', v_adm, true) returning id into v_c;
  insert into public.courses (title, created_by) values ('Outro curso', v_adm) returning id into v_c2;
  insert into public.course_modules (course_id, title, position) values (v_c, 'Interface', 1) returning id into v_m;
  insert into public.course_modules (course_id, title, position) values (v_c2, 'Módulo do outro', 1) returning id into v_m2;
  insert into public.lessons (course_id, module_id, title, position) values (v_c, v_m, 'Primeira aula', 1);
  begin insert into public.lessons (course_id, module_id, title) values (v_c, v_m2, 'Aula trocada'); r := r || 'B1 FALHA módulo de outro curso; '; falhas := falhas + 1; exception when others then r := r || 'B1 OK módulo de outro curso recusado; '; end;
  insert into public.download_categories (name) values ('Apostilas');
  begin insert into public.download_categories (name) values (' apostilas '); r := r || 'C1 FALHA categoria repetida; '; falhas := falhas + 1; exception when others then r := r || 'C1 OK categoria repetida recusada; '; end;
  insert into public.lab_catalog (slug, title, area, url, status) values ('circuitos', 'Circuitos elétricos', 'fisica', '/laboratorio-circuitos/', 'published');
  insert into public.lab_catalog (slug, title, area, url) values ('rascunho-lab', 'Lab rascunho', 'quimica', 'https://phet.colorado.edu/pt_BR/');
  begin insert into public.lab_catalog (slug, title, area, url) values ('ruim', 'Ruim', 'fisica', 'javascript:alert(1)'); r := r || 'D1 FALHA url perigosa; '; falhas := falhas + 1; exception when others then r := r || 'D1 OK endereço perigoso recusado; '; end;
  insert into public.question_lists (title, is_published) values ('Lista de cinemática', true) returning id into v_l;
  select id into v_q from public.physics_questions where status = 'published' limit 1;
  insert into public.question_list_items (list_id, question_id, position) select v_l, id, row_number() over () from public.physics_questions where status = 'published' limit 5;
  -- PIX
  begin perform public.admin_pix_salvar('chave-teste@exemplo.com', 'Apoie', '', 'xxxx'); r := r || 'E1 FALHA confirmação errada; '; falhas := falhas + 1; exception when others then r := r || 'E1 OK confirmação errada recusada; '; end;
  t := public.admin_pix_salvar('chave-teste@exemplo.com', 'Apoie o projeto', '', '.com', 'teste');
  select count(*) into n from public.admin_pix_historico(); select id into v_h from public.pix_history order by id desc limit 1;
  if n >= 1 then r := r || 'E2 OK histórico registrado; '; else r := r || 'E2 FALHA; '; falhas := falhas + 1; end if;
  begin perform public.admin_pix_restaurar(v_h, 'zzzz'); r := r || 'E3 FALHA restaurar sem confirmar; '; falhas := falhas + 1; exception when others then r := r || 'E3 OK restaurar exige confirmação; '; end;
  select restauravel into ok from public.admin_pix_historico() where id = v_h;
  if ok then perform public.admin_pix_restaurar(v_h, right((select key_before from public.pix_history where id = v_h), 4)); r := r || 'E4 OK restauração; '; else r := r || 'E4 versão anterior sem chave (não restaurável); '; end if;
  select count(*) into n from public.notifications where kind is not null and title = 'Chave PIX alterada'; r := r || 'E5 alertas PIX ' || n || '; ';
  -- gerenciador
  select count(*), max(total) into n, v_h from public.admin_conteudos(null, 'cinemática', null, 50, 0); r := r || 'F1 busca "cinemática" ' || n || '; ';
  perform public.admin_conteudo_publicar('laboratorio', 'rascunho-lab', true);
  select publicado into ok from public.admin_conteudos('laboratorio', 'rascunho', null) limit 1; if ok then r := r || 'F2 OK publicar pelo gerenciador; '; else r := r || 'F2 FALHA; '; falhas := falhas + 1; end if;
  perform public.admin_conteudo_publicar('laboratorio', 'rascunho-lab', false);
  -- aluno
  perform set_config('request.jwt.claims', cl, true);
  begin perform public.admin_conteudos(); r := r || 'G1 FALHA aluno no gerenciador; '; falhas := falhas + 1; exception when others then r := r || 'G1 OK aluno barrado no gerenciador; '; end;
  begin perform public.admin_pix_salvar('aluno-chave-x', '', '', '-x'); r := r || 'G2 FALHA aluno mudou PIX; '; falhas := falhas + 1; exception when others then r := r || 'G2 OK aluno não muda PIX; '; end;
  select count(*) into n from public.pix_history; if n = 0 then r := r || 'G3 OK aluno não lê histórico PIX; '; else r := r || 'G3 FALHA; '; falhas := falhas + 1; end if;
  select count(*) into n from public.lab_catalog where slug in ('circuitos', 'rascunho-lab'); if n = 1 then r := r || 'G4 OK aluno vê só lab publicado; '; else r := r || 'G4 FALHA ' || n || '; '; falhas := falhas + 1; end if;
  begin insert into public.live_streams (title, youtube_url, starts_at, ends_at) values ('Aluno', 'https://youtu.be/abcdefghijk', now(), now() + interval '1 hour'); r := r || 'G5 FALHA aluno criou transmissão; '; falhas := falhas + 1; exception when others then r := r || 'G5 OK aluno não cria transmissão; '; end;
  select count(*) into n from public.course_modules where course_id = v_c2; if n = 0 then r := r || 'G6 OK módulo de curso não publicado oculto; '; else r := r || 'G6 FALHA; '; falhas := falhas + 1; end if;
  select count(*) into n from public.question_list_items where list_id = v_l; r := r || 'G7 aluno vê ' || n || ' itens da lista; ';
  update public.question_lists set title = 'hack' where id = v_l; get diagnostics n = row_count; if n = 0 then r := r || 'G8 OK aluno não edita lista; '; else r := r || 'G8 FALHA; '; falhas := falhas + 1; end if;
  -- visitante
  execute 'reset role'; execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  select count(*) into n from public.transmissoes_agenda(); r := r || 'H1 visitante vê ' || n || ' transmissão(ões); ';
  select count(*) into n from public.live_streams where title = 'Aula ao vivo de MRU'; if n = 1 then r := r || 'H2 OK; '; else r := r || 'H2 FALHA; '; falhas := falhas + 1; end if;
  begin perform public.admin_conteudos(); r := r || 'H3 FALHA; '; falhas := falhas + 1; exception when others then r := r || 'H3 OK visitante barrado; '; end;
  execute 'reset role';
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;

-- Painel: última visita e "online agora" (migração 20261209233000). Transação sempre desfeita.
do $$
declare
  r text := ''; falhas int := 0; n int; n2 int; ok boolean; v_adm uuid; v_al uuid; v_al2 uuid; ca text; cl text;
begin
  select user_id into v_adm from public.user_roles where role = 'admin' and status = 'active' limit 1;
  select user_id into v_al from public.user_roles where role = 'aluno' and status = 'active' order by created_at limit 1;
  select user_id into v_al2 from public.user_roles where role <> 'admin' and user_id <> v_al order by created_at desc limit 1;
  ca := json_build_object('sub', v_adm, 'role', 'authenticated', 'aal', 'aal2')::text;
  cl := json_build_object('sub', v_al, 'role', 'authenticated', 'aal', 'aal1')::text;
  -- dados de teste: aluno ativo agora, outra conta com último aviso há 1 hora
  insert into public.usage_days (user_id, day, minutes, last_ping) values (v_al, '2000-01-01', 1, now())
    on conflict (user_id, day) do update set last_ping = now();
  insert into public.usage_days (user_id, day, minutes, last_ping) values (v_al2, '2000-01-02', 1, now() - interval '1 hour')
    on conflict (user_id, day) do update set last_ping = now() - interval '1 hour';
  update public.usage_days set last_ping = least(last_ping, now() - interval '1 hour') where user_id = v_al2;

  select count(*) into n from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'usage_days';
  if n = 1 then r := r || 'P1 OK usage_days no tempo real; '; else r := r || 'P1 FALHA publicação; '; falhas := falhas + 1; end if;

  -- administrador
  execute 'set local role authenticated'; perform set_config('request.jwt.claims', ca, true);
  select count(distinct user_id) into n from public.usage_days where user_id in (v_al, v_al2);
  if n = 2 then r := r || 'P2 OK admin lê a atividade das contas; '; else r := r || 'P2 FALHA admin leu ' || n || '; '; falhas := falhas + 1; end if;
  select (ultima_visita is not null and agora is not null) into ok from public.admin_listar_usuarios('', '', '', 5000, 0) where id = v_al;
  if ok then r := r || 'P3 OK lista com última visita; '; else r := r || 'P3 FALHA lista; '; falhas := falhas + 1; end if;
  select count(*) filter (where id = v_al), count(*) filter (where id = v_al2) into n, n2
    from (select id from public.admin_listar_usuarios('', '', 'online', 5000, 0)) x;
  if n = 1 and n2 = 0 then r := r || 'P4 OK filtro online; '; else r := r || 'P4 FALHA filtro online ' || n || '/' || n2 || '; '; falhas := falhas + 1; end if;
  select (public.admin_usuario_detalhe(v_al) ? 'ultima_visita') into ok;
  if ok then r := r || 'P5 OK ficha com última visita; '; else r := r || 'P5 FALHA ficha; '; falhas := falhas + 1; end if;

  -- aluno
  perform set_config('request.jwt.claims', cl, true);
  select count(*) into n from public.usage_days where user_id <> v_al;
  if n = 0 then r := r || 'P6 OK aluno só vê a própria atividade; '; else r := r || 'P6 FALHA aluno viu ' || n || '; '; falhas := falhas + 1; end if;
  begin perform public.admin_listar_usuarios(); r := r || 'P7 FALHA aluno listou contas; '; falhas := falhas + 1;
  exception when others then r := r || 'P7 OK aluno barrado na lista; '; end;

  -- visitante
  execute 'reset role'; execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin perform public.admin_listar_usuarios(); r := r || 'P8 FALHA visitante executou a lista; '; falhas := falhas + 1;
  exception when insufficient_privilege then r := r || 'P8 OK visitante sem a lista; '; end;
  begin select count(*) into n from public.usage_days; r := r || 'P9 FALHA visitante leu usage_days; '; falhas := falhas + 1;
  exception when insufficient_privilege then r := r || 'P9 OK visitante sem usage_days; '; end;
  execute 'reset role';
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;

-- Movimento retilíneo (10/12/2026). Precisa da migração 20261210120000. Transação sempre desfeita.
do $$
declare v_aluno uuid; n int; r text := ''; falhas int := 0;
begin
  select user_id into v_aluno from public.user_roles where role = 'aluno' and status = 'active' order by created_at limit 1;
  delete from public.lab_usage where user_id = v_aluno and lab in ('movimento-retilineo', 'inventado-mr');
  perform set_config('request.jwt.claims', json_build_object('sub', v_aluno, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.registrar_uso_laboratorio('movimento-retilineo'); perform public.registrar_uso_laboratorio('movimento-retilineo');
  perform public.registrar_uso_laboratorio('inventado-mr');
  execute 'reset role';
  select coalesce(sum(visits), 0) into n from public.lab_usage where user_id = v_aluno and lab = 'movimento-retilineo';
  if n = 1 then r := r || 'M1 OK uso do Movimento retilíneo registrado sem duplicar; '; else r := r || 'M1 FALHA visitas ' || n || '; '; falhas := falhas + 1; end if;
  select count(*) into n from public.lab_usage where user_id = v_aluno and lab = 'inventado-mr';
  if n = 0 then r := r || 'M2 OK nome fora da lista ignorado; '; else r := r || 'M2 FALHA aceitou nome inventado; '; falhas := falhas + 1; end if;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin perform public.registrar_uso_laboratorio('movimento-retilineo'); r := r || 'M3 FALHA visitante executou; '; falhas := falhas + 1;
  exception when insufficient_privilege then r := r || 'M3 OK visitante não registra uso; '; end;
  execute 'reset role';
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;

-- Relatividade geral (11/12/2026). Precisa da migração 20261211120000. Transação sempre desfeita.
do $$
declare v_aluno uuid; n int; r text := ''; falhas int := 0;
begin
  select user_id into v_aluno from public.user_roles where role = 'aluno' and status = 'active' order by created_at limit 1;
  delete from public.lab_usage where user_id = v_aluno and lab in ('relatividade-geral', 'inventado-rg');
  perform set_config('request.jwt.claims', json_build_object('sub', v_aluno, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.registrar_uso_laboratorio('relatividade-geral'); perform public.registrar_uso_laboratorio('relatividade-geral');
  perform public.registrar_uso_laboratorio('inventado-rg');
  execute 'reset role';
  select coalesce(sum(visits), 0) into n from public.lab_usage where user_id = v_aluno and lab = 'relatividade-geral';
  if n = 1 then r := r || 'G1 OK uso da Relatividade geral registrado sem duplicar; '; else r := r || 'G1 FALHA visitas ' || n || '; '; falhas := falhas + 1; end if;
  select count(*) into n from public.lab_usage where user_id = v_aluno and lab = 'inventado-rg';
  if n = 0 then r := r || 'G2 OK nome fora da lista ignorado; '; else r := r || 'G2 FALHA aceitou nome inventado; '; falhas := falhas + 1; end if;
  delete from public.lab_usage where user_id = v_aluno and lab = 'movimento-retilineo';
  perform set_config('request.jwt.claims', json_build_object('sub', v_aluno, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.registrar_uso_laboratorio('movimento-retilineo');
  execute 'reset role';
  select count(*) into n from public.lab_usage where user_id = v_aluno and lab = 'movimento-retilineo';
  if n = 1 then r := r || 'G3 OK lista anterior preservada (movimento-retilineo continua aceito); '; else r := r || 'G3 FALHA a lista anterior perdeu movimento-retilineo; '; falhas := falhas + 1; end if;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin perform public.registrar_uso_laboratorio('relatividade-geral'); r := r || 'G4 FALHA visitante executou; '; falhas := falhas + 1;
  exception when insufficient_privilege then r := r || 'G4 OK visitante não registra uso; '; end;
  execute 'reset role';
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;

-- P. publicação dos laboratórios (30/12/2026), Física e Química, por papel. Bloco à parte, com a mesma regra:
-- termina SEMPRE com erro proposital ("RESULTADO: ..."), então nada fica gravado.
do $$
declare
  r text := ''; falhas int := 0; n int; b boolean; d timestamptz; antes text; depois text; papel text; quem uuid;
  v_admin uuid; v_prof uuid; v_aluno uuid; lab text; nome text; publicar boolean; negado boolean;
begin
  select user_id into v_admin from public.user_roles where role = 'admin' and status = 'active' limit 1;
  select user_id into v_prof from public.user_roles where role = 'professor' and status = 'active' limit 1;
  select user_id into v_aluno from public.user_roles where role = 'aluno' and status = 'active' order by created_at limit 1;
  foreach lab in array array['lab-lente-divergente', 'lab-quimica-pilhas'] loop
    nome := case when lab like 'lab-quimica%' then 'Química ' else 'Física ' end;
    update public.animations set is_published = false where slug = lab;
    select string_agg((to_jsonb(a) - 'is_published' - 'published_at' - 'updated_at')::text, '|' order by slug) into antes from public.animations a;

    foreach publicar in array array[true, false] loop
      -- quem não é administrador não altera (nos dois estados)
      foreach papel in array array['visitante', 'aluno', 'professor'] loop
        quem := case papel when 'aluno' then v_aluno when 'professor' then v_prof end;
        if papel <> 'visitante' and quem is null then r := r || nome || '(sem conta de ' || papel || ' para testar); '; continue; end if;
        perform set_config('request.jwt.claims', case when papel = 'visitante' then '{"role":"anon"}' else json_build_object('sub', quem, 'role', 'authenticated', 'aal', 'aal1')::text end, true);
        execute case when papel = 'visitante' then 'set local role anon' else 'set local role authenticated' end;
        begin update public.animations set is_published = publicar where slug = lab; exception when others then null; end;
        execute 'reset role';
        select is_published into b from public.animations where slug = lab;
        if b is distinct from publicar then r := r || nome || papel || case when publicar then ' não publica OK; ' else ' não tira do ar OK; ' end;
        else r := r || nome || papel || ' FALHA alterou; '; falhas := falhas + 1; end if;
      end loop;
      -- o administrador altera e o visitante passa a ver (ou deixa de ver)
      perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
      execute 'set local role authenticated';
      update public.animations set is_published = publicar where slug = lab and is_published <> publicar;
      get diagnostics n = row_count;
      execute 'reset role';
      perform set_config('request.jwt.claims', '{"role":"anon"}', true);
      execute 'set local role anon';
      select exists (select 1 from public.animations where slug = lab) into b;
      execute 'reset role';
      select published_at into d from public.animations where slug = lab;
      if n = 1 and b = publicar and d is not null then r := r || nome || case when publicar then 'admin publica e visitante vê OK; ' else 'admin tira do ar e visitante não vê OK; ' end;
      else r := r || nome || 'FALHA admin (' || n || ' linha, visível ' || b || '); '; falhas := falhas + 1; end if;
    end loop;

    select string_agg((to_jsonb(a) - 'is_published' - 'published_at' - 'updated_at')::text, '|' order by slug) into depois from public.animations a;
    if antes = depois then r := r || nome || 'conteúdo preservado OK; '; else r := r || nome || 'FALHA conteúdo mudou; '; falhas := falhas + 1; end if;
  end loop;

  -- registros "lab-…" são só do administrador, também na criação
  if v_prof is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', v_prof, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    execute 'set local role authenticated';
    negado := false;
    begin insert into public.animations(title, topic, slug, is_published, created_by) values ('x', 'x', 'lab-inventado', false, v_prof); exception when insufficient_privilege then negado := true; end;
    execute 'reset role';
    if negado then r := r || 'professor não cria registro de laboratório OK; '; else r := r || 'FALHA professor criou registro lab-; '; falhas := falhas + 1; end if;
  end if;
  raise exception 'RESULTADO (% falha(s)): %', falhas, r;
end $$;
