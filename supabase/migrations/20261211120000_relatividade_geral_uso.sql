-- Relatividade geral (11/12/2026): o laboratório /laboratorio-relatividade-geral/ entra na lista de laboratórios aceitos
-- no registro de uso do perfil. Só a lista muda: mesma regra, mesmas permissões (create or replace mantém os grants).
-- Aplicada em 11/12/2026 com aprovação do proprietário (no servidor: relatividade_geral_uso). Teste correspondente: bloco "Relatividade geral" em seguranca/testes-banco.sql.
create or replace function public.registrar_uso_laboratorio(p_lab text) returns void
language plpgsql volatile security definer set search_path to '' as $$
begin
  if auth.uid() is null or public.conta_suspensa() then return; end if;
  if p_lab is null or p_lab not in ('movimento-retilineo','relatividade-geral','mru','mruv','queda-livre','espelhos','magnetismo',
      'magnetismo-completo','faraday','vetores','vetores-avancado','experimento','tabela-periodica','modelos-atomicos',
      'experimentos-atomicos','construcao-molecular','lab-antigo','lab-digital','laboratorio-fisica') then return; end if;
  insert into public.lab_usage (user_id, lab) values (auth.uid(), p_lab)
  on conflict (user_id, lab) do update
    set visits = public.lab_usage.visits + case when public.lab_usage.last_at < now() - interval '10 minutes' then 1 else 0 end,
        last_at = now();
end $$;
revoke all on function public.registrar_uso_laboratorio(text) from public, anon;
grant execute on function public.registrar_uso_laboratorio(text) to authenticated;
