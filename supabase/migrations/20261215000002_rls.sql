-- =====================================================================
-- RLS — matriz de permissões da seção 3
--   admin           tudo
--   gestor_trafego  só clientes atribuídos a ele (clientes.gestor_trafego_id)
--   cs              vê todos os clientes; edita checklist, reuniões e briefing; não sobe/ativa/aprova
--   editor          só pedidos de criativo atribuídos a ele (e criativos desses pedidos)
-- Escritas de sistema (métricas, histórico, execuções, jobs, auditoria) usam a service role no servidor.
-- =====================================================================

-- Funções auxiliares (security definer para não recursar nas políticas de perfis/clientes)
create or replace function public.papel_atual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.papel from public.perfis p where p.id = auth.uid() and p.ativo
$$;

create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.papel_atual() = 'admin', false)
$$;

create or replace function public.eh_equipe_interna()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.papel_atual() in ('admin', 'gestor_trafego', 'cs'), false)
$$;

-- Ler dados do cliente: admin, cs, ou gestor responsável
create or replace function public.pode_ver_cliente(p_cliente_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.papel_atual()
    when 'admin' then true
    when 'cs' then true
    when 'gestor_trafego' then exists (
      select 1 from public.clientes c where c.id = p_cliente_id and c.gestor_trafego_id = auth.uid()
    )
    else false
  end
$$;

-- Decidir sobre campanhas, planos, criativos e mensagens: admin ou gestor responsável
create or replace function public.pode_gerir_cliente(p_cliente_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.papel_atual()
    when 'admin' then true
    when 'gestor_trafego' then exists (
      select 1 from public.clientes c where c.id = p_cliente_id and c.gestor_trafego_id = auth.uid()
    )
    else false
  end
$$;

-- Operar o onboarding (checklist, reuniões, briefing): quem gere o cliente ou o CS
create or replace function public.pode_operar_cliente(p_cliente_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.pode_gerir_cliente(p_cliente_id) or coalesce(public.papel_atual() = 'cs', false)
$$;

-- Editor responsável pelo pedido
create or replace function public.eh_editor_do_pedido(p_pedido_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.papel_atual() = 'editor', false) and exists (
    select 1 from public.pedidos_criativo pc where pc.id = p_pedido_id and pc.editor_id = auth.uid()
  )
$$;

revoke all on function public.papel_atual() from public, anon;
revoke all on function public.eh_admin() from public, anon;
revoke all on function public.eh_equipe_interna() from public, anon;
revoke all on function public.pode_ver_cliente(uuid) from public, anon;
revoke all on function public.pode_gerir_cliente(uuid) from public, anon;
revoke all on function public.pode_operar_cliente(uuid) from public, anon;
revoke all on function public.eh_editor_do_pedido(uuid) from public, anon;
grant execute on function public.papel_atual() to authenticated;
grant execute on function public.eh_admin() to authenticated;
grant execute on function public.eh_equipe_interna() to authenticated;
grant execute on function public.pode_ver_cliente(uuid) to authenticated;
grant execute on function public.pode_gerir_cliente(uuid) to authenticated;
grant execute on function public.pode_operar_cliente(uuid) to authenticated;
grant execute on function public.eh_editor_do_pedido(uuid) to authenticated;

-- Liga RLS em todas as tabelas e ajusta privilégios (anon não acessa nada)
do $$
declare t text;
begin
  foreach t in array array[
    'perfis','clientes','briefings_cliente','contas_meta','checklist_acessos','reunioes','planos_campanha',
    'pedidos_criativo','criativos','execucoes_ia','execucoes_meta','objetos_meta','alteracoes_conta','metricas',
    'notas_gestor','mensagens_cliente','feedbacks_semanais','notificacoes','jobs','auditoria',
    'integracoes_usuario','configuracoes','biblioteca_formatos'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end;
$$;

-- Tabelas que só o servidor lê/escreve com a service role
revoke all on public.jobs from authenticated;

-- ---------------------------------------------------------------------
-- perfis
-- ---------------------------------------------------------------------
create policy perfis_select on public.perfis for select to authenticated
  using (id = (select auth.uid()) or (select public.eh_equipe_interna()));
create policy perfis_admin_insert on public.perfis for insert to authenticated
  with check ((select public.eh_admin()));
create policy perfis_admin_update on public.perfis for update to authenticated
  using ((select public.eh_admin())) with check ((select public.eh_admin()));

-- ---------------------------------------------------------------------
-- clientes
-- ---------------------------------------------------------------------
create policy clientes_select on public.clientes for select to authenticated
  using (public.pode_ver_cliente(id));
create policy clientes_insert on public.clientes for insert to authenticated
  with check (
    (select public.eh_admin())
    or ((select public.papel_atual()) = 'gestor_trafego' and gestor_trafego_id = (select auth.uid()))
  );
create policy clientes_update on public.clientes for update to authenticated
  using (public.pode_gerir_cliente(id))
  with check (
    (select public.eh_admin())
    or ((select public.papel_atual()) = 'gestor_trafego' and gestor_trafego_id = (select auth.uid()))
  );
create policy clientes_delete on public.clientes for delete to authenticated
  using ((select public.eh_admin()));

-- ---------------------------------------------------------------------
-- Tabelas por cliente: leitura para quem vê o cliente
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'briefings_cliente','contas_meta','checklist_acessos','reunioes','planos_campanha','execucoes_meta',
    'objetos_meta','alteracoes_conta','metricas','notas_gestor','mensagens_cliente','feedbacks_semanais'
  ] loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.pode_ver_cliente(cliente_id))',
      t || '_select', t
    );
  end loop;
end;
$$;

-- Onboarding: gestor responsável, admin ou CS
do $$
declare t text;
begin
  foreach t in array array['briefings_cliente','checklist_acessos','reunioes'] loop
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.pode_operar_cliente(cliente_id))',
      t || '_insert', t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.pode_operar_cliente(cliente_id)) with check (public.pode_operar_cliente(cliente_id))',
      t || '_update', t
    );
  end loop;
end;
$$;

-- Decisões de tráfego: só gestor responsável ou admin
do $$
declare t text;
begin
  foreach t in array array['contas_meta','planos_campanha','feedbacks_semanais'] loop
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.pode_gerir_cliente(cliente_id))',
      t || '_insert', t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.pode_gerir_cliente(cliente_id)) with check (public.pode_gerir_cliente(cliente_id))',
      t || '_update', t
    );
  end loop;
end;
$$;

-- Mensagens: rascunhos são criados pelo servidor; gestor/admin aprovam e editam
create policy mensagens_cliente_update on public.mensagens_cliente for update to authenticated
  using (public.pode_gerir_cliente(cliente_id)) with check (public.pode_gerir_cliente(cliente_id));

-- Notas do gestor: autor é sempre quem grava
create policy notas_gestor_insert on public.notas_gestor for insert to authenticated
  with check (public.pode_gerir_cliente(cliente_id) and autor_id = (select auth.uid()));
create policy notas_gestor_update on public.notas_gestor for update to authenticated
  using (public.pode_gerir_cliente(cliente_id) and autor_id = (select auth.uid()))
  with check (public.pode_gerir_cliente(cliente_id) and autor_id = (select auth.uid()));

-- execucoes_ia: cliente pode ser nulo (ex.: tarefas gerais) — só admin vê essas
create policy execucoes_ia_select on public.execucoes_ia for select to authenticated
  using ((select public.eh_admin()) or (cliente_id is not null and public.pode_gerir_cliente(cliente_id)));

-- ---------------------------------------------------------------------
-- Pedidos de criativo e criativos
-- ---------------------------------------------------------------------
create policy pedidos_select on public.pedidos_criativo for select to authenticated
  using (public.pode_ver_cliente(cliente_id) or editor_id = (select auth.uid()));
create policy pedidos_insert on public.pedidos_criativo for insert to authenticated
  with check (public.pode_gerir_cliente(cliente_id));
create policy pedidos_update on public.pedidos_criativo for update to authenticated
  using (public.pode_gerir_cliente(cliente_id)) with check (public.pode_gerir_cliente(cliente_id));

create policy criativos_select on public.criativos for select to authenticated
  using (public.pode_ver_cliente(cliente_id) or public.eh_editor_do_pedido(pedido_id));
-- O editor só sobe arquivo novo, sempre em revisão, no próprio pedido
create policy criativos_insert_editor on public.criativos for insert to authenticated
  with check (
    (public.eh_editor_do_pedido(pedido_id) and status = 'em_revisao' and aprovado_por is null
      and cliente_id = (select pc.cliente_id from public.pedidos_criativo pc where pc.id = pedido_id))
    or public.pode_gerir_cliente(cliente_id)
  );
create policy criativos_update on public.criativos for update to authenticated
  using (public.pode_gerir_cliente(cliente_id)) with check (public.pode_gerir_cliente(cliente_id));

-- ---------------------------------------------------------------------
-- Notificações: cada um vê e marca as suas
-- ---------------------------------------------------------------------
create policy notificacoes_select on public.notificacoes for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy notificacoes_update on public.notificacoes for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Auditoria: só admin lê; ninguém altera pelo cliente
-- ---------------------------------------------------------------------
create policy auditoria_select on public.auditoria for select to authenticated
  using ((select public.eh_admin()));

-- ---------------------------------------------------------------------
-- Integrações do usuário: cada um vê o status das suas (tokens são cifrados e não são lidos pela UI)
-- ---------------------------------------------------------------------
create policy integracoes_select on public.integracoes_usuario for select to authenticated
  using (usuario_id = (select auth.uid()));
-- A coluna de tokens nunca é legível por usuários: privilégio por coluna
revoke all on public.integracoes_usuario from authenticated;
grant select (id, usuario_id, provedor, expira_em, status, criado_em, atualizado_em)
  on public.integracoes_usuario to authenticated;

-- ---------------------------------------------------------------------
-- Configurações e biblioteca de formatos
-- ---------------------------------------------------------------------
create policy configuracoes_select on public.configuracoes for select to authenticated
  using ((select public.eh_equipe_interna()));
create policy configuracoes_admin_insert on public.configuracoes for insert to authenticated
  with check ((select public.eh_admin()));
create policy configuracoes_admin_update on public.configuracoes for update to authenticated
  using ((select public.eh_admin())) with check ((select public.eh_admin()));

create policy biblioteca_select on public.biblioteca_formatos for select to authenticated
  using ((select public.papel_atual()) is not null);
create policy biblioteca_admin_insert on public.biblioteca_formatos for insert to authenticated
  with check ((select public.eh_admin()));
create policy biblioteca_admin_update on public.biblioteca_formatos for update to authenticated
  using ((select public.eh_admin())) with check ((select public.eh_admin()));

-- ---------------------------------------------------------------------
-- Fila do editor: devolve só o que o editor pode ver (nome do cliente + pedido)
-- ---------------------------------------------------------------------
create or replace function public.fila_editor()
returns table (
  pedido_id uuid,
  cliente_nome text,
  formato text,
  quantidade integer,
  formato_copy text,
  copy_aprovada jsonb,
  referencias text,
  prazo date,
  status text,
  rodada integer,
  comentarios text
)
language sql
stable
security definer
set search_path = ''
as $$
  select pc.id, c.nome_fantasia, pc.formato, pc.quantidade, pc.formato_copy, pc.copy_aprovada,
         pc.referencias, pc.prazo, pc.status, pc.rodada, pc.comentarios
  from public.pedidos_criativo pc
  join public.clientes c on c.id = pc.cliente_id
  where pc.editor_id = auth.uid()
    and public.papel_atual() = 'editor'
    and pc.status <> 'rascunho'
  order by pc.prazo nulls last
$$;
revoke all on function public.fila_editor() from public, anon;
grant execute on function public.fila_editor() to authenticated;
