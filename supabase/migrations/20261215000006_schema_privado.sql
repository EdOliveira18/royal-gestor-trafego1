-- =====================================================================
-- Move as funções auxiliares de permissão para um schema fora da API REST.
-- As políticas referenciam as funções pelo OID, então continuam valendo.
-- =====================================================================
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated, service_role;

alter function public.papel_atual() set schema privado;
alter function public.eh_admin() set schema privado;
alter function public.eh_equipe_interna() set schema privado;
alter function public.pode_ver_cliente(uuid) set schema privado;
alter function public.pode_gerir_cliente(uuid) set schema privado;
alter function public.pode_operar_cliente(uuid) set schema privado;
alter function public.eh_editor_do_pedido(uuid) set schema privado;

-- Corpos que chamavam public.* passam a chamar privado.* (mesma assinatura: o OID se mantém)
create or replace function privado.eh_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(privado.papel_atual() = 'admin', false) $$;

create or replace function privado.eh_equipe_interna()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(privado.papel_atual() in ('admin', 'gestor_trafego', 'cs'), false) $$;

create or replace function privado.pode_ver_cliente(p_cliente_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select case privado.papel_atual()
    when 'admin' then true
    when 'cs' then true
    when 'gestor_trafego' then exists (
      select 1 from public.clientes c where c.id = p_cliente_id and c.gestor_trafego_id = auth.uid()
    )
    else false
  end
$$;

create or replace function privado.pode_gerir_cliente(p_cliente_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select case privado.papel_atual()
    when 'admin' then true
    when 'gestor_trafego' then exists (
      select 1 from public.clientes c where c.id = p_cliente_id and c.gestor_trafego_id = auth.uid()
    )
    else false
  end
$$;

create or replace function privado.pode_operar_cliente(p_cliente_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select privado.pode_gerir_cliente(p_cliente_id) or coalesce(privado.papel_atual() = 'cs', false) $$;

create or replace function privado.eh_editor_do_pedido(p_pedido_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(privado.papel_atual() = 'editor', false) and exists (
    select 1 from public.pedidos_criativo pc where pc.id = p_pedido_id and pc.editor_id = auth.uid()
  )
$$;

-- A fila do editor continua pública (é chamada pela tela), mas usa as funções privadas
create or replace function public.fila_editor()
returns table (
  pedido_id uuid, cliente_nome text, formato text, quantidade integer, formato_copy text, copy_aprovada jsonb,
  referencias text, prazo date, status text, rodada integer, comentarios text
)
language sql stable security definer set search_path = ''
as $$
  select pc.id, c.nome_fantasia, pc.formato, pc.quantidade, pc.formato_copy, pc.copy_aprovada,
         pc.referencias, pc.prazo, pc.status, pc.rodada, pc.comentarios
  from public.pedidos_criativo pc
  join public.clientes c on c.id = pc.cliente_id
  where pc.editor_id = auth.uid()
    and privado.papel_atual() = 'editor'
    and pc.status <> 'rascunho'
  order by pc.prazo nulls last
$$;
