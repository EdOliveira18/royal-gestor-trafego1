# Decisões e divergências

Registro das decisões tomadas sem perguntar ao Ed (seção 0.1, regra 5) e das divergências entre a especificação e a documentação oficial (regra 4). As mais recentes ficam no topo de cada seção.

## Fase 0 — 15/12/2026

### Infraestrutura
- **Publicação sem integração Git (provisória).** A conta da Vercel não tem GitHub conectado, e o Hobby bloqueia deploy de commit cujo autor não é membro do time. O deploy de preview é feito pela CLI da Vercel numa Sandbox (`gru1`) que clona o repositório público e publica os arquivos sem o `.git`. Quando o Ed conectar o GitHub na Vercel, os deploys passam a ser automáticos a cada push na `main`.
- **O time da Vercel está no plano Hobby** (confirmado no primeiro deploy, em 16/12/2026). O Hobby impõe atraso aleatório de até 15 minutos em todo agendamento e recusa o worker de minuto em minuto (`Schedule jitter (15 minutes) exceeds the cron cadence`). Até a mudança para o Pro, o worker roda uma vez por dia (03:00) só para manter o banco ativo. **Antes da Fase 1 o Pro é obrigatório** (sincronização de hora em hora, resumo às 18h e uso comercial, que o Hobby proíbe). No Pro, voltar `worker-fila` para `* * * * *`.
- **Repositório público `EdOliveira18/royal-gestor-trafego1`.** A especificação pedia um repositório privado `royal-gestor-trafego`, mas o Ed criou este como público. Nenhum segredo vai para o repositório (`.env*` ignorado, só `.env.example`). Mesmo assim, recomendo deixá-lo privado: o código descreve as regras de negócio e a estrutura do banco.
- **Next.js 16.5 com Cache Components desligado.** O `create-next-app` atual liga `cacheComponents` por padrão. Como o sistema é 100% autenticado e cada tela depende do usuário, desliguei (`cacheComponents: false`), que é o modelo documentado em `caching-without-cache-components`. Assim nenhum dado de usuário corre risco de ir para cache, e toda página que lê cookies é dinâmica.
- **`middleware.ts` virou `proxy.ts`** no Next 16 (a convenção antiga foi descontinuada). O proxy renova a sessão do Supabase e manda para `/login` quem não está logado.
- **Agendamentos com Vercel Schedules**, não Cron Jobs. A documentação atual da Vercel tem o guia "Migrate from Cron Jobs" e o Schedules aceita `timezone`, então os agendamentos ficam direto em `America/Sao_Paulo`, sem conversão para UTC. A Vercel manda `Authorization: Bearer <CRON_SECRET>` (o segredo precisa ter pelo menos 16 caracteres). Na Fase 0 só o worker (a cada minuto) está agendado. As outras rotinas entram com as fases delas.
- **Envio do resumo depois das 20h30.** A tabela da seção 11 (`*/15 21-23` em UTC) dispararia às 20h45. Com o fuso nativo, o agendamento vai cobrir 18h30–20h30 e o código bloqueia qualquer envio fora da janela de 8h a 20h30 (regra 14), qualquer que seja o horário do disparo.
- **shadcn/ui:** a CLI do shadcn baixa os componentes de `ui.shadcn.com`, que não está liberado na rede deste ambiente. Os componentes base (botão, cartão, campo, selo) foram escritos no mesmo padrão (Tailwind + `class-variance-authority` + `tailwind-merge`) em `components/ui`. Dá para trocar pela CLI depois sem mudar as telas.
- **Fontes:** Playfair Display (títulos) e Inter (texto), pelo `next/font`.
- **Testes de RLS com PGlite** (Postgres em WebAssembly), sem Docker e sem rede. `tests/rls/stub-supabase.sql` reproduz o mínimo do Supabase (papéis `anon`/`authenticated`/`service_role`, `auth.uid()`). Os mesmos arquivos de `supabase/migrations` rodam nos testes e no banco real. A migration de Storage não roda no PGlite (não há schema `storage`).
- **Migrations aplicadas pelo MCP do Supabase.** O histórico do banco tem os nomes `tabelas`, `rls`, `fila_jobs`, `storage`, `dados_iniciais` e `schema_privado`, com versões de data diferentes dos nomes dos arquivos. Os arquivos no repositório são a fonte da verdade. Antes de usar `supabase db push`, alinhar com `supabase migration repair`.
- **Tipos do banco.** O comando `npm run tipos` gera `lib/supabase/tipos-banco.ts` (precisa da CLI do Supabase logada). O arquivo entra no repositório na Fase 1, junto com as consultas tipadas.

### Banco e permissões
- **CS vê todos os clientes.** A matriz da seção 3 diz "ver clientes" sem restringir à atribuição. O CS lê todos os dados por cliente (inclusive métricas e mensagens), opera checklist, reuniões e briefing, e não cria nem altera plano, pedido, criativo, conta Meta ou mensagem.
- **Editor não lê a tabela `clientes`.** Ele recebe só o nome do cliente pela função `fila_editor()`, junto com os campos do pedido. Pode inserir criativo apenas no próprio pedido e sempre com status `em_revisao`.
- **Funções de permissão no schema `privado`,** fora da API REST, como recomenda o verificador de segurança do Supabase. Só `fila_editor()` fica exposta, de propósito.
- **Escritas de sistema só pela service role:** métricas, histórico de alterações, objetos e execuções da Meta, execuções de IA, jobs e auditoria. Nenhum usuário grava nessas tabelas pelo navegador.
- **Tokens de integração:** a coluna `tokens_criptografados` não pode ser lida pelo papel `authenticated` (privilégio por coluna), além de ser cifrada com AES-256-GCM na aplicação.
- **Perfil criado só pelo admin.** O convite (`inviteUserByEmail`) cria o usuário, e o perfil com o papel é gravado pelo servidor. Mesmo que alguém consiga se cadastrar no Auth, fica sem perfil e não vê nada (a RLS exige perfil ativo).
- **Usuário desativado perde o acesso na hora:** todas as funções de permissão exigem `perfis.ativo`.
- **`dias_resumo`** é um array de inteiros (0 = domingo … 6 = sábado), com o padrão `{1,2,3,4,5}`.
- **`plataforma`** existe em `clientes` (padrão `meta`) para o Google Ads no futuro (seção 8.6).
- **Valor de contrato:** nenhuma coluna. Revisado tabela por tabela.

### Integrações (verificação da Fase 0)
- **Tactiq:** o servidor `mcp.tactiq.io` publica metadados OAuth 2.1 com `registration_endpoint` (registro dinâmico de cliente), PKCE `S256` e `token_endpoint_auth_methods_supported: ["none", "client_secret_post"]`. Então um app externo deve conseguir conectar. A confirmação final exige o callback real publicado (Fase 2).
- **Meta:** não há token nem MCP da Meta neste ambiente do Claude Code. O único acesso de leitura disponível é o conector do Windsor.ai (27 contas visíveis), usado só para explorar. O sistema não depende dele.
- **Saldo pré-pago:** o alerta começa desligado (`limites_alertas.alerta_saldo_ativo = false`) até haver campo confiável.

## Fase 1 — 16/12/2026

### Meta (confirmado em developers.facebook.com, 16/12/2026)
- **Versão da Graph API: v27.0** (lançada em 04/11/2026, ainda sem data de descontinuação). A v25.0 vai até 29/07/2028 e a v23.0 até 08/10/2027.
- **Conta de anúncio:** existem os campos `account_status`, `disable_reason`, `is_prepay_account`, `funding_source_details` e `spend_cap`. Códigos de `account_status`: 1 ativa, 2 desativada, 3 UNSETTLED (pagamento pendente), 7 PENDING_RISK_REVIEW, 8 PENDING_SETTLEMENT, 9 IN_GRACE_PERIOD, 100 PENDING_CLOSURE, 101 CLOSED.
- **Histórico de alterações (Ad Activity):** campos `event_time`, `event_type`, `translated_event_type`, `actor_id`, `actor_name`, `application_id`, `application_name`, `object_id`, `object_name`, `object_type`, `extra_data` (JSON em texto) e `date_time_in_timezone`. Tipos de evento confirmados na página: `create_ad`, `create_campaign_group`, `update_ad_creative`, `update_ad_run_status`, `update_ad_set_run_status`, `update_campaign_run_status`, `update_ad_set_budget`, `update_campaign_budget`, `update_ad_set_target_spec`, `update_ad_set_bidding`, `update_campaign_group_spend_cap`, `ad_review_approved` e `ad_review_declined`. O `create_ad_set` não aparece na página, mas ficou no mapa (sem efeito se nunca vier).
- **Página de parâmetros de insights:** devolveu 404 no endereço antigo. Os parâmetros usados (`level`, `date_preset`, `time_range`, `time_increment`, `actions`) são os de sempre e serão validados com o token real.
- **Saldo de conta pré-paga:** a página não descreve um campo de saldo disponível confiável. O alerta de saldo continua desligado.
- **Tipos de ação de lead:** `contarLeads()` usa, em ordem, `onsite_conversion.lead_grouped`, `leadgen_grouped`, `lead` e `onsite_conversion.lead`, e pega só o primeiro presente para não contar o mesmo lead duas vezes. Conferir nas contas reais quando o token chegar.
- **O token vai no cabeçalho `Authorization`, nunca na URL**, e qualquer mensagem de erro tem o token apagado antes de ser gravada.

### Resumo diário
- O verificador de números ignora prazos ("por 48h", "em 7 dias"), que não são métricas. Qualquer outro número escrito pela IA que não esteja entre os números do dia reprova o texto.
- Sem frase da IA, o resumo usa textos fixos: "Seguir acompanhando…" no próximo passo e a explicação da fase de aprendizado no dia sem alteração.


### GoHighLevel (confirmado no repositório oficial GoHighLevel/highlevel-api-docs, 16/12/2026)
- **Cabeçalho `Version: 2021-07-28`** em todas as chamadas da API v2 (`https://services.leadconnectorhq.com`).
- **Escopos necessários na integração privada:** `contacts.readonly` e `contacts.write` (buscar contato, gravar campos, colocar no workflow) e `locations/customFields.readonly` (achar o id dos campos). Para o sistema criar os campos sozinho, também `locations/customFields.write` (opcional).
- **Campo de texto longo** é gravado como `{ id, field_value }` em `PUT /contacts/{contactId}`, com `id` obrigatório. Por isso o sistema lê os ids em `GET /locations/{locationId}/customFields` e casa pela chave (`contact.resumo_diario`).
- **Workflow:** `POST /contacts/{contactId}/workflow/{workflowId}`. O sistema só coloca o contato em workflows que já existem e nunca cria nem altera workflow.
- **Modo teste:** `destinoDoEnvio()` troca o destinatário pelo `CONTATO_TESTE_GHL_ID` sempre que `MODO_ENVIO` não for exatamente `producao`. Sem contato de teste configurado, o envio é bloqueado (falha segura).
- **Link do WhatsApp (plano B):** número brasileiro sem DDI recebe o 55 automaticamente.

### Telas e fluxo do resumo
- **Formulários enviados pelo `onSubmit`** (com `startTransition`) e não pela prop `action`: no React 19 o envio por `action` limpa o formulário mesmo quando a resposta é erro, e o gestor perderia o que digitou.
- **Bloqueio de valor de contrato em texto livre:** observações, briefing e notas recusam frases como "mensalidade de R$…" ou "parcela 3 de 12". A verba de anúncio continua permitida.
- **Gestor só cadastra cliente para si mesmo.** Só o admin escolhe o gestor responsável. A RLS garante a mesma coisa no banco.
- **Aprovar resumo coloca o envio na fila** (`ghl.enviar_mensagem`, chave `enviar:{id}`) e já processa a fila na hora. Assim, mesmo com o worker diário do Hobby, o envio sai no momento da aprovação.
- **Resumo aprovado fora da janela (depois das 20h30) vira "descartado"**, com o motivo gravado.
- **IA no resumo:** sem `ANTHROPIC_API_KEY`, o resumo usa só o template com as frases do histórico. A camada de IA (frases para eventos sem tradução e o "próximo passo") entra quando a chave nova estiver na Vercel, sempre passando pelo verificador de números.
- **Agendamentos no Hobby:** só o worker diário está no `vercel.json`. No Pro, entram os horários da seção 11, todos em `America/Sao_Paulo`:
  - `/api/agendamentos/worker`: a cada minuto.
  - `/api/agendamentos/sincronizar`: `0 7-22 * * *` e `0 3 * * *` (fechamento do dia anterior).
  - `/api/agendamentos/resumos?etapa=gerar`: `0 18 * * 1-6`.
  - `/api/agendamentos/resumos?etapa=enviar`: `30,45 18 * * 1-6`, `*/15 19-20 * * 1-6` (o código bloqueia depois das 20h30).
  - `/api/agendamentos/resumos?etapa=pendentes`: `0 20 * * 1-6`.
  - Os dias de cada cliente são checados no código.
- Enquanto isso, a tela de Resumos tem o botão "Gerar rascunhos agora".

### IA (Anthropic)
- **Saída estruturada com `messages.parse` + `output_config.format` (`zodOutputFormat`)**, o recurso atual do SDK `@anthropic-ai/sdk` 1.21, em vez de forçar uma ferramenta. A saída passa de novo pelo zod e por validações próprias.
- **Nova tentativa com o motivo da recusa no contexto.** Depois de 2 falhas, a execução é marcada como erro em `execucoes_ia` e o resumo usa o template.
- **Cache de prompt** no prompt de sistema (`cache_control: ephemeral`) e timeout de 60 s, com até 3 novas tentativas automáticas do SDK em sobrecarga ou limite.
- **No resumo diário, a IA não recebe os números do dia:** só sabe se houve alteração, leads e investimento (sim/não). Assim não tem como inventar números. O verificador ainda reprova qualquer número que apareça, além de jargão (CTR, CPM, ROAS, conversão…) e "metro linear".
- **Custo estimado:** fica `null` até a diretoria preencher o preço por milhão de tokens de cada modelo em `configuracoes.precos_ia`. Para não inventar preço, os tokens de entrada e saída são gravados sempre.

### Clientes
- **Calendário:** mostra reunião mensal prevista (`data_proxima_reuniao_mensal`), reuniões registradas, início do cliente, prazo do onboarding (início + SLA de 10 dias) e prazos de pedidos de criativo em aberto. Atrasados aparecem com ⚠. No celular vira agenda por dia.
- **Importação inicial (16/12/2026):** 25 clientes criados a partir das contas da BM (via Windsor, só leitura), com a situação definida pelo gasto dos últimos 7 dias e o Ed como gestor provisório.
