-- =====================================================================
-- Fila de jobs no Postgres (seção 6). Só a service role usa estas funções.
-- =====================================================================

-- Enfileira de forma idempotente: a mesma chave nunca cria um segundo job.
create or replace function public.enfileirar_job(
  p_tipo text,
  p_payload jsonb,
  p_chave text,
  p_max_tentativas integer default 5,
  p_executar_em timestamptz default now()
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  insert into public.jobs (tipo, payload, chave_idempotencia, max_tentativas, proxima_execucao)
  values (p_tipo, coalesce(p_payload, '{}'::jsonb), p_chave, p_max_tentativas, p_executar_em)
  on conflict (chave_idempotencia) do nothing
  returning id into v_id;

  if v_id is null then
    select j.id into v_id from public.jobs j where j.chave_idempotencia = p_chave;
  end if;
  return v_id;
end;
$$;

-- Reserva até p_limite jobs prontos. Jobs "rodando" com trava vencida (worker caiu) voltam para a fila.
create or replace function public.reservar_jobs(p_limite integer default 10, p_trava_segundos integer default 240)
returns setof public.jobs
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  update public.jobs j
     set status = 'rodando',
         tentativas = j.tentativas + 1,
         travado_ate = now() + make_interval(secs => p_trava_segundos)
   where j.id in (
     select f.id from public.jobs f
      where (f.status = 'pendente' and f.proxima_execucao <= now())
         or (f.status = 'rodando' and f.travado_ate < now())
      order by f.proxima_execucao
      limit p_limite
      for update skip locked
   )
  returning j.*;
end;
$$;

revoke all on function public.enfileirar_job(text, jsonb, text, integer, timestamptz) from public, anon, authenticated;
revoke all on function public.reservar_jobs(integer, integer) from public, anon, authenticated;
grant execute on function public.enfileirar_job(text, jsonb, text, integer, timestamptz) to service_role;
grant execute on function public.reservar_jobs(integer, integer) to service_role;
