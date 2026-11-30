-- Remove o assistente de IA "BNzinho" (retirado do site a pedido do proprietário).
-- Sem CASCADE: se houver alguma dependência inesperada, a migração falha em vez de apagar algo a mais.
drop function if exists public.consume_physics_ai_request();
drop table if exists public.physics_ai_messages;
drop table if exists public.physics_ai_conversations;
drop table if exists public.physics_ai_request_limits;
