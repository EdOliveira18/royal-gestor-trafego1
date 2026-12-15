-- =====================================================================
-- Sistema Royal do Gestor de Tráfego — tabelas (seção 9 da especificação)
-- Regra inegociável: nenhum campo de valor de contrato.
-- =====================================================================

create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Perfis (usuários internos)
-- ---------------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  email text not null,
  papel text not null check (papel in ('admin', 'gestor_trafego', 'cs', 'editor')),
  whatsapp text,
  ghl_contact_id text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome_fantasia text not null,
  codigo text not null unique check (codigo = upper(codigo) and codigo ~ '^[A-Z0-9_-]{2,20}$'),
  cidade text,
  uf text check (uf is null or char_length(uf) = 2),
  endereco_loja text,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  raio_padrao_km numeric(5, 1) default 15,
  instagram text,
  site text,
  politica_privacidade_url text,
  gestor_trafego_id uuid references public.perfis (id),
  cs_id uuid references public.perfis (id),
  programa text,
  status text not null default 'onboarding' check (status in ('onboarding', 'ativo', 'pausado', 'encerrado')),
  data_inicio date,
  data_proxima_reuniao_mensal date,
  criativos_mes_contratados integer check (criativos_mes_contratados is null or criativos_mes_contratados >= 0),
  verba_diaria_brl numeric(12, 2) check (verba_diaria_brl is null or verba_diaria_brl >= 0),
  cpl_alvo_brl numeric(12, 2) check (cpl_alvo_brl is null or cpl_alvo_brl >= 0),
  leads_mes_meta integer check (leads_mes_meta is null or leads_mes_meta >= 0),
  contato_nome text,
  contato_whatsapp text,
  ghl_contact_id text,
  envio_resumo_automatico boolean not null default false,
  dias_resumo smallint[] not null default '{1,2,3,4,5}', -- 0=domingo ... 6=sábado
  cliente_aprova_criativo boolean not null default false,
  plataforma text not null default 'meta' check (plataforma in ('meta', 'google')),
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index clientes_gestor_idx on public.clientes (gestor_trafego_id);
create index clientes_cs_idx on public.clientes (cs_id);

create table public.briefings_cliente (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null unique references public.clientes (id) on delete cascade,
  diferenciais text,
  tempo_mercado text,
  projetos_entregues text,
  garantia text,
  fabrica_propria boolean not null default false,
  cidades_atendidas text[] not null default '{}',
  perfil_cliente_ideal text,
  ambientes_foco text[] not null default '{}',
  provas text,
  restricoes text,
  links_fotos text[] not null default '{}',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.contas_meta (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  ad_account_id text not null,
  page_id text,
  instagram_user_id text,
  dataset_id text,
  formulario_padrao_id text,
  moeda text,
  fuso text,
  beneficiario_id text,
  pagador_id text,
  status_acesso jsonb not null default '{}'::jsonb,
  verificado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, ad_account_id)
);

create table public.checklist_acessos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  item text not null,
  status text not null default 'pendente' check (status in ('pendente', 'ok', 'erro')),
  detalhe text,
  verificado_automaticamente boolean not null default false,
  verificado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, item)
);

create table public.reunioes (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  tipo text not null check (tipo in ('onboarding', 'mensal', 'outra')),
  data timestamptz not null,
  origem text not null check (origem in ('tactiq', 'colada', 'arquivo')),
  tactiq_meeting_id text,
  transcricao text,
  status_processamento text not null default 'pendente'
    check (status_processamento in ('pendente', 'processando', 'concluido', 'erro')),
  criada_por uuid references public.perfis (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index reunioes_cliente_idx on public.reunioes (cliente_id, data desc);

create table public.planos_campanha (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  reuniao_id uuid references public.reunioes (id) on delete set null,
  versao integer not null default 1,
  status text not null default 'rascunho'
    check (status in ('rascunho', 'validado', 'em_execucao', 'concluido', 'descartado')),
  dados jsonb not null default '{}'::jsonb,
  evidencias jsonb not null default '[]'::jsonb,
  campos_incertos text[] not null default '{}',
  validado_por uuid references public.perfis (id),
  validado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, versao)
);

create table public.pedidos_criativo (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  plano_id uuid references public.planos_campanha (id) on delete set null,
  formato text not null check (formato in ('video', 'imagem')),
  quantidade integer not null default 1 check (quantidade > 0),
  formato_copy text,
  copy_aprovada jsonb,
  referencias text,
  editor_id uuid references public.perfis (id),
  prazo date,
  status text not null default 'rascunho' check (status in (
    'rascunho', 'aguardando_editor', 'em_producao', 'entregue', 'em_revisao', 'aprovado', 'reprovado', 'no_ar'
  )),
  rodada integer not null default 1,
  clickup_task_id text,
  comentarios text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index pedidos_editor_idx on public.pedidos_criativo (editor_id, status);
create index pedidos_cliente_idx on public.pedidos_criativo (cliente_id);

create table public.criativos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos_criativo (id) on delete cascade,
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  arquivo_path text not null,
  tipo text not null check (tipo in ('video', 'imagem')),
  proporcao text,
  duracao_s numeric(6, 1),
  versao integer not null default 1,
  status text not null default 'em_revisao' check (status in ('em_revisao', 'aprovado', 'reprovado')),
  motivo_reprovacao text,
  aprovado_por uuid references public.perfis (id),
  meta_image_hash text,
  meta_video_id text,
  meta_ad_id text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (status <> 'reprovado' or coalesce(btrim(motivo_reprovacao), '') <> '')
);
create index criativos_pedido_idx on public.criativos (pedido_id);

create table public.execucoes_ia (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('plano', 'copy', 'plano_execucao', 'resumo', 'relatorio', 'pauta', 'feedback')),
  cliente_id uuid references public.clientes (id) on delete set null,
  entrada jsonb not null default '{}'::jsonb,
  saida jsonb,
  modelo text,
  tokens_entrada integer,
  tokens_saida integer,
  custo_estimado_usd numeric(10, 5),
  duracao_ms integer,
  status text not null default 'pendente' check (status in ('pendente', 'rodando', 'concluida', 'erro')),
  erro text,
  disparado_por uuid references public.perfis (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index execucoes_ia_cliente_idx on public.execucoes_ia (cliente_id, criado_em desc);

create table public.execucoes_meta (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  plano_id uuid references public.planos_campanha (id) on delete set null,
  modo text not null check (modo in ('dry_run', 'validate_only', 'real')),
  status text not null default 'pendente' check (status in ('pendente', 'rodando', 'concluida', 'parcial', 'erro')),
  passos jsonb not null default '[]'::jsonb,
  iniciada_por uuid references public.perfis (id),
  ativada_por uuid references public.perfis (id),
  ativada_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.objetos_meta (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  tipo text not null check (tipo in ('campaign', 'adset', 'ad', 'creative', 'image', 'video', 'form')),
  meta_id text not null,
  nome text,
  status text,
  criado_pelo_sistema boolean not null default false,
  execucao_id uuid references public.execucoes_meta (id) on delete set null,
  payload jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (tipo, meta_id)
);

create table public.alteracoes_conta (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  event_time timestamptz not null,
  event_type text not null,
  descricao_original text,
  descricao_cliente text,
  ator text,
  objeto_id text,
  objeto_tipo text,
  objeto_nome text,
  extra jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, event_time, event_type, objeto_id)
);
create index alteracoes_cliente_idx on public.alteracoes_conta (cliente_id, event_time desc);

create table public.metricas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  data date not null,
  nivel text not null check (nivel in ('conta', 'campaign', 'adset', 'ad')),
  objeto_id text not null,
  objeto_nome text,
  investimento numeric(14, 2) not null default 0,
  impressoes bigint not null default 0,
  alcance bigint not null default 0,
  frequencia numeric(8, 4),
  cliques bigint not null default 0,
  ctr numeric(10, 4),
  cpc numeric(12, 4),
  cpm numeric(12, 4),
  leads integer not null default 0,
  cpl numeric(12, 2),
  bruto jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, data, nivel, objeto_id)
);

create table public.notas_gestor (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  data date not null,
  texto text not null,
  autor_id uuid not null references public.perfis (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index notas_cliente_idx on public.notas_gestor (cliente_id, data desc);

create table public.mensagens_cliente (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  tipo text not null check (tipo in ('resumo_diario', 'aviso_no_ar', 'relatorio_semanal')),
  data_ref date not null,
  dados jsonb not null default '{}'::jsonb,
  texto_whatsapp text,
  texto_compacto text check (texto_compacto is null or (char_length(texto_compacto) <= 900 and texto_compacto !~ '[\n\r\t]')),
  status text not null default 'rascunho'
    check (status in ('rascunho', 'aprovado', 'enviado', 'enviado_manual', 'erro', 'descartado')),
  aprovado_por uuid references public.perfis (id),
  enviado_em timestamptz,
  canal text,
  erro text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, tipo, data_ref)
);

create table public.feedbacks_semanais (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  semana date not null,
  status_cor text check (status_cor in ('verde', 'amarelo', 'vermelho')),
  justificativa text,
  sugerido_pela_ia boolean not null default false,
  confirmado_por uuid references public.perfis (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, semana)
);

create table public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  cliente_id uuid references public.clientes (id) on delete cascade,
  tipo text not null,
  severidade text not null check (severidade in ('critica', 'alta', 'media', 'info')),
  titulo text not null,
  mensagem text,
  link text,
  lida boolean not null default false,
  resolvida boolean not null default false,
  chave_dedupe text,
  enviada_whatsapp boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (usuario_id, chave_dedupe)
);
create index notificacoes_usuario_idx on public.notificacoes (usuario_id, resolvida, criado_em desc);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  tipo text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pendente'
    check (status in ('pendente', 'rodando', 'concluido', 'erro', 'falhou')),
  tentativas integer not null default 0,
  max_tentativas integer not null default 5,
  proxima_execucao timestamptz not null default now(),
  chave_idempotencia text not null unique,
  resultado jsonb,
  erro text,
  travado_ate timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index jobs_fila_idx on public.jobs (status, proxima_execucao);

create table public.auditoria (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references public.perfis (id) on delete set null,
  acao text not null,
  entidade text not null,
  entidade_id text,
  antes jsonb,
  depois jsonb,
  contexto jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index auditoria_entidade_idx on public.auditoria (entidade, entidade_id);

create table public.integracoes_usuario (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  provedor text not null check (provedor in ('tactiq')),
  tokens_criptografados text, -- AES-256-GCM na aplicação (lib/cripto.ts)
  expira_em timestamptz,
  status text not null default 'desconectado' check (status in ('conectado', 'desconectado', 'erro', 'expirado')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (usuario_id, provedor)
);

create table public.configuracoes (
  id uuid primary key default gen_random_uuid(),
  chave text not null unique,
  valor jsonb not null,
  descricao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.biblioteca_formatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  descricao text not null,
  estrutura jsonb not null default '[]'::jsonb,
  exemplo text,
  tipo text not null check (tipo in ('video', 'imagem', 'ambos')),
  restricao text, -- ex.: 'fabrica_propria', 'preco_autorizado'
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Gatilho de atualizado_em em todas as tabelas
do $$
declare t text;
begin
  foreach t in array array[
    'perfis','clientes','briefings_cliente','contas_meta','checklist_acessos','reunioes','planos_campanha',
    'pedidos_criativo','criativos','execucoes_ia','execucoes_meta','objetos_meta','alteracoes_conta','metricas',
    'notas_gestor','mensagens_cliente','feedbacks_semanais','notificacoes','jobs','auditoria',
    'integracoes_usuario','configuracoes','biblioteca_formatos'
  ] loop
    execute format(
      'create trigger tocar_atualizado_em before update on public.%I for each row execute function public.tocar_atualizado_em()',
      t
    );
  end loop;
end;
$$;
