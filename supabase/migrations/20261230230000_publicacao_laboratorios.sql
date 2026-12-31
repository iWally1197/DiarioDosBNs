-- Publicação dos laboratórios de Física e Química (30/12/2026).
-- Usa a tabela que já existe (public.animations); nada é apagado e nenhum estado atual muda.
--  1. published_at: quando o registro foi publicado pela última vez (preenchido pelo gatilho).
--  2. Registros "lab-…" (slug, criação e exclusão) só pelo administrador. A troca de is_published já era só dele.
--  3. Registros de controle dos laboratórios que ainda não tinham um, para todos poderem ser publicados e tirados do ar.

alter table public.animations add column if not exists published_at timestamptz;
comment on column public.animations.published_at is 'Última publicação (is_published de false para true). Preenchido pelo gatilho; nulo nos publicados antes de 30/12/2026.';

create or replace function public.enforce_admin_animation_publication()
returns trigger
language plpgsql
set search_path to ''
as $function$
declare v_admin boolean;
begin
  -- manutenção direta no banco (painel do Supabase, service role) conta como administrador
  v_admin := current_user not in ('anon', 'authenticated') or public.is_admin();

  if tg_op = 'DELETE' then
    if not v_admin and old.slug like 'lab-%' then
      raise exception 'Somente administradores alteram os registros dos laboratórios.' using errcode = '42501';
    end if;
    return old;
  end if;

  if not v_admin then
    if new.slug like 'lab-%' or (tg_op = 'UPDATE' and old.slug like 'lab-%') then
      raise exception 'Somente administradores alteram os registros dos laboratórios.' using errcode = '42501';
    end if;
    if tg_op = 'INSERT' then
      if new.is_published then
        raise exception 'Somente administradores ativos podem publicar animações.' using errcode = '42501';
      end if;
    else
      if new.is_published is distinct from old.is_published then
        raise exception 'Somente administradores ativos podem alterar a publicação.' using errcode = '42501';
      end if;
      if old.is_published then
        raise exception 'Animações publicadas só podem ser alteradas pelo administrador.' using errcode = '42501';
      end if;
    end if;
  end if;

  if tg_op = 'INSERT' then
    new.published_at := case when new.is_published then now() end;
  elsif new.is_published and not old.is_published then
    new.published_at := now();
  else
    new.published_at := old.published_at; -- a data não é editável à mão
  end if;
  return new;
end;
$function$;

drop trigger if exists animations_admin_publication_only on public.animations;
create trigger animations_admin_publication_only
  before insert or update or delete on public.animations
  for each row execute function public.enforce_admin_animation_publication();

insert into public.animations (slug, title, topic, summary, level, is_published)
values
  ('lab-optica-visao', 'Óptica da visão humana', 'Laboratório de Física', 'Sete laboratórios do olho: miopia, hipermetropia, astigmatismo, presbiopia, anisometropia, afacia e ceratocone, com lentes corretivas.', 'Ensino médio', false),
  ('lab-vetores', 'Laboratório de vetores', 'Laboratório de Física', 'Crie, edite, decomponha e combine vetores em 2D e 3D; componentes, resultantes e aplicações físicas.', 'Ensino médio', true),
  ('lab-queda-livre', 'Queda livre — comparação de massas', 'Laboratório de Física', 'Dois objetos de massas diferentes caem lado a lado; alturas, velocidades e gráficos sincronizados.', 'Ensino médio', true),
  ('lab-inducao-faraday', 'Indução eletromagnética e lei de Faraday', 'Laboratório de Física', 'Bobina girando em campo uniforme: fluxo magnético, força eletromotriz e gráficos.', 'Ensino médio', true),
  ('lab-circuitos-eletricos', 'Circuitos elétricos', 'Laboratório de Física', 'Bancada 2D para montar circuitos com fontes, resistores, medidores, capacitores e desafios.', 'Ensino médio', false),
  ('lab-leis-de-newton', 'Leis de Newton', 'Laboratório de Física', 'Força resultante, massa e aceleração de um bloco.', 'Ensino médio', false),
  ('lab-pendulo-simples', 'Pêndulo simples', 'Laboratório de Física', 'Período, energia e trajetória de um pêndulo simples.', 'Ensino médio', false),
  ('lab-plano-inclinado', 'Atrito e plano inclinado', 'Laboratório de Física', 'Forças, atrito estático e cinético num plano inclinado.', 'Ensino médio', false),
  ('lab-movimento-circular', 'Movimento circular e aceleração centrípeta', 'Laboratório de Física', 'Velocidade, período e aceleração centrípeta no movimento circular uniforme.', 'Ensino médio', false),
  ('lab-energia-na-rampa', 'Conservação da energia na rampa', 'Laboratório de Física', 'Energia cinética, potencial e dissipada na descida de uma rampa.', 'Ensino médio', false),
  ('lab-colisoes', 'Colisão entre carrinhos', 'Laboratório de Física', 'Quantidade de movimento e energia em colisões.', 'Ensino médio', false),
  ('lab-massa-mola', 'Oscilador massa-mola', 'Laboratório de Física', 'Posição, velocidade e energia no movimento harmônico simples.', 'Ensino médio', false),
  ('lab-hidrostatica', 'Hidrostática e empuxo', 'Laboratório de Física', 'Pressão, densidade e empuxo em corpos imersos.', 'Ensino médio', false),
  ('lab-trocas-de-calor', 'Trocas de calor', 'Laboratório de Física', 'Temperatura de equilíbrio na mistura de dois corpos.', 'Ensino médio', false),
  ('lab-gases-termodinamica', 'Gases e termodinâmica', 'Laboratório de Física', 'Transformações de um gás ideal, trabalho e calor.', 'Ensino médio', false),
  ('lab-ondas-em-corda', 'Ondas em uma corda', 'Laboratório de Física', 'Comprimento de onda, frequência e velocidade de propagação.', 'Ensino médio', false),
  ('lab-som-ressonancia', 'Som e ressonância', 'Laboratório de Física', 'Ondas estacionárias e ressonância em tubos.', 'Ensino médio', false),
  ('lab-efeito-doppler', 'Efeito Doppler', 'Laboratório de Física', 'Frequência percebida com fonte e observador em movimento.', 'Ensino médio', false),
  ('lab-refracao', 'Refração e reflexão total', 'Laboratório de Física', 'Lei de Snell, ângulo limite e reflexão total.', 'Ensino médio', false),
  ('lab-lente-convergente', 'Lente delgada convergente', 'Laboratório de Física', 'Foco, distância da imagem e aumento numa lente convergente.', 'Ensino médio', false),
  ('lab-interferencia-difracao', 'Interferência e difração', 'Laboratório de Física', 'Franjas de interferência e difração em fendas.', 'Ensino médio', false),
  ('lab-campo-eletrico', 'Campo elétrico de duas cargas', 'Laboratório de Física', 'Campo e linhas de força de duas cargas puntiformes.', 'Ensino médio', false),
  ('lab-lei-de-ohm', 'Lei de Ohm', 'Laboratório de Física', 'Tensão, corrente, resistência e potência.', 'Ensino médio', false),
  ('lab-radioatividade', 'Radioatividade e meia-vida', 'Laboratório de Física', 'Decaimento, atividade e meia-vida de uma amostra.', 'Ensino médio', false)
on conflict (slug) do nothing;
