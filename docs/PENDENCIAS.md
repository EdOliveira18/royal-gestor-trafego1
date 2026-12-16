# Pendências do Sistema Royal do Gestor de Tráfego

> Levantamento completo do que falta, feito em 16/12/2026 sobre o commit `db6d35a` da `main`.
> Escrito para ser entregue a outra sessão do Claude Code (ou outro projeto) como instrução de trabalho.
> **Antes de qualquer coisa, leia nesta ordem:** `CLAUDE.md` → `docs/ESPECIFICACAO.md` (fonte da verdade do escopo) → `docs/DECISOES.md` → `docs/RELATORIO-FASE-0.md` → este arquivo.

---

## 0. Como usar este documento

1. Siga as regras de trabalho da seção 0 da especificação: trabalhar por fases, apresentar a lista de tarefas no início de cada fase, só começar uma fase depois de a anterior ser aceita pelo Ed, confirmar toda API na documentação oficial e registrar divergências em `docs/DECISOES.md`.
2. As **regras inegociáveis** (seção 0.2 da especificação e resumo no `CLAUDE.md`) valem para tudo abaixo. As mais sensíveis aqui:
   - nada é ativado na Meta sem clique humano;
   - nada é apagado ou arquivado na Meta;
   - `MODO_ENVIO=teste` manda tudo para o contato de teste;
   - valor de contrato nunca entra no sistema;
   - não mexer em nada que já existe.
3. Cada item tem um código (ex.: `F1-07`) para ser citado em commits e conversas.
4. Marque `[x]` aqui quando um item for entregue e testado. Não marque o que não foi testado de verdade.
5. A ordem recomendada está na seção 10.

---

## 1. Estado atual (o que JÁ existe e funciona)

### 1.1 Fase 0: entregue e aceita pelo Ed
- Login por convite (senha ou link mágico) e os 4 papéis: `admin`, `gestor_trafego`, `cs` e `editor`.
- Layout preto e dourado, responsivo, com menu por papel.
- Banco no Supabase:
  - 23 tabelas, todas com RLS e 51 políticas;
  - funções de permissão no schema `privado`;
  - fila de jobs com `enfileirar_job` e `reservar_jobs`;
  - bucket privado `criativos`;
  - configurações padrão e os 11 formatos da biblioteca.
- Testes de RLS por papel, com PGlite (Postgres em memória).
- Worker da fila com backoff, idempotência e remoção de segredos dos erros.
- Criptografia AES-256-GCM dos tokens (`lib/cripto.ts`).
- CI no GitHub Actions: typecheck, lint, prettier, testes, build e e2e.
- Relatório de verificação em `docs/RELATORIO-FASE-0.md`.

### 1.2 Fase 1: código pronto, falta validar com contas reais
- **Regras puras** (`lib/domain`):
  - `contarLeads()`, CPL, melhor anúncio e janela de envio de 8h às 20h30;
  - dias de resumo;
  - motor de alertas da seção 14 (as regras que dependem de dados da conta), com reconciliação: um alerta é resolvido sozinho quando a condição some;
  - tradução do histórico da Meta para frases simples;
  - composição do resumo (texto multilinha e versão compacta) e verificador de números;
  - cadastro do cliente, semáforo e calendário.
- **Cliente Meta de leitura** (`lib/integrations/meta`, Graph API **v27.0**):
  - contas da BM, conta, anúncios, insights por nível e período, e histórico (activities);
  - testes com respostas simuladas (msw).
- **Cliente GHL v2** (`lib/integrations/ghl`):
  - campos personalizados, gravação `{id, field_value}`, workflow e busca de contato pelo telefone;
  - trava do modo teste (`destinoDoEnvio`) e link do wa.me.
- **Cliente Anthropic** (`lib/integrations/anthropic`):
  - `messages.parse` com `output_config.format` (zod), nova tentativa com o erro no contexto e registro em `execucoes_ia`.
  - Prompt versionado em `lib/ia/prompts/resumo-diario.md`.
- **Serviços:**
  - `lib/servicos/sincronizacao.ts`: sincroniza conta, métricas de hoje e ontem, histórico e alertas;
  - `lib/servicos/resumos.ts`: gera rascunhos (com IA opcional), monta a fila de envio e alerta pendentes às 20h;
  - `lib/servicos/envio-mensagens.ts`: job `ghl.enviar_mensagem`.
- **Endpoints de agendamento** (exigem `CRON_SECRET`):
  - `/api/agendamentos/worker`;
  - `/api/agendamentos/sincronizar`;
  - `/api/agendamentos/resumos?etapa=gerar|enviar|pendentes`.
- **Telas:**
  - Início: alertas, resumos para aprovar, criativos aguardando, onboardings com dias restantes e tarefas da semana;
  - Clientes: lista com semáforo e filtros, e **calendário** com grade do mês no computador e agenda no celular;
  - Novo cliente;
  - Cliente, com as abas Visão geral (números de hoje, 7 dias e mês, gráfico de 30 dias e anúncios do dia), Histórico (linha do tempo e notas do gestor) e Cadastro e briefing;
  - Notificações;
  - Resumos do dia: editar, aprovar um ou em lote, pular, enviar pelo próprio WhatsApp e marcar como enviado manualmente;
  - Integrações;
  - Configurações: modo de envio, convite e lista de usuários, padrões (só leitura);
  - Fila de criativos (só leitura, sem upload).
- **Dados reais já no banco:**
  - 25 clientes importados das contas da BM (via Windsor, só leitura), com 26 contas de anúncio vinculadas em `contas_meta`;
  - situação definida pelo gasto dos últimos 7 dias: 18 ativos e 7 pausados;
  - o Ed é o gestor provisório de todos.
- **Testes:** 127 unitários, de integração e de RLS (`npm test`) e 26 e2e (`npm run test:e2e`).

### 1.3 Endereços e IDs (não confundir)
| Item | Valor |
|---|---|
| Repositório | `EdOliveira18/royal-gestor-trafego1` (**público**; a especificação pedia privado) |
| Supabase | projeto `royal-gestor-trafego`, ref `lkmljzakoyydinhpdqlb`, sa-east-1, organização `tsvycjiznzbrzokoddhr` (plano **free**) |
| Vercel | time `team_jDB4IfFMpzVsjEsXpmuVQZvx` (plano **Hobby**), projeto `prj_xKfTOiMhp9fdvcfrWRA97W67EwhT` (`royal-gestor-trafego`), funções em `gru1`, Node 22 |
| Preview atual | https://royal-gestor-trafego-gaer89g0b-ed-oliveiras-projects.vercel.app (protegido por login na Vercel) |
| GHL | subconta Assessoria Royal `1xc1DYhRymPkQvA5n1a9` |
| Conta Meta da Royal (só leitura!) | `act_1435095083856636` |
| Usuário admin | Ed Oliveira, id `10954c43-bcbb-4044-99e9-e87157c51ed1` |

### 1.4 Variáveis de ambiente na Vercel
- **Já configuradas:**
  - `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (chave publishable);
  - `MODO_ENVIO=teste`, `META_MODO=validate_only`, `META_GRAPH_VERSION=v27.0`;
  - `ANTHROPIC_MODELO_PADRAO=claude-sonnet-5-5` e `ANTHROPIC_MODELO_AVANCADO=claude-opus-5-5`;
  - `TACTIQ_MCP_URL`, `CLICKUP_SYNC=false`;
  - `CRON_SECRET` e `CHAVE_CRIPTOGRAFIA` (sensíveis);
  - `GHL_API_VERSION=2021-07-28` e `GHL_LOCATION_ID`;
  - `APP_URL` (só preview).
- **Faltando:**
  - `SUPABASE_SERVICE_ROLE_KEY`;
  - `META_SYSTEM_USER_TOKEN`, `META_BUSINESS_ID`, `META_APP_ID`, `META_APP_SECRET`;
  - `ANTHROPIC_API_KEY`;
  - `GHL_TOKEN`, `GHL_WORKFLOW_RESUMO_ID`, `GHL_WORKFLOW_AVISO_ID`, `GHL_WORKFLOW_RELATORIO_ID`, `GHL_WORKFLOW_EQUIPE_ID`, `CONTATO_TESTE_GHL_ID`;
  - `CLICKUP_TOKEN`, `CLICKUP_TEAM_ID`, `CLICKUP_LIST_CRIATIVOS_ID`, `CLICKUP_WEBHOOK_SECRET`;
  - `TACTIQ_OAUTH_REDIRECT_URL`;
  - `APP_URL` de produção.

### 1.5 Como o deploy é feito hoje (provisório)
- A conta da Vercel **não tem GitHub conectado** (`no_github_account_connected`), e o plano Hobby **bloqueia deploy de commit cujo autor não é membro do time**.
- Por isso o deploy é feito por uma **Vercel Sandbox** em `gru1`:
  1. a Sandbox clona o repositório público;
  2. copia os arquivos **sem o `.git`**;
  3. cria `.vercel/project.json` com `orgId` e `projectId`;
  4. roda `npx vercel@latest deploy --yes --token $VT`.
- O token da Vercel usado foi colado no chat pelo Ed (ver S-02).
- Cada deploy gera uma URL nova de preview. É preciso atualizar `APP_URL` (preview) depois de cada um.
- Dentro do ambiente de nuvem do Claude Code, o proxy injeta um token salvo para `api.vercel.com` que está **inválido**. Por isso chamar a API da Vercel daqui falha com 403 (ver S-03).

---

## 2. Bloqueios que só o Ed resolve (sem eles, nada é validado de verdade)

| Código | O que | Por que bloqueia | Como (guia da especificação) |
|---|---|---|---|
| **B-01** | Mudar o time da Vercel para **Pro** | O Hobby recusa agendamento de minuto em minuto (worker), aplica atraso aleatório de até 15 min, bloqueia deploy de commit de não membro e proíbe uso comercial | Vercel → Settings → Billing |
| **B-02** | Colocar `SUPABASE_SERVICE_ROLE_KEY` na Vercel | Sem ela não funcionam: convidar usuários, worker, "Gerar rascunhos agora", envio de mensagens, sincronização e auditoria | Supabase → projeto royal-gestor-trafego → Settings → API Keys → chave **secret** |
| **B-03** | Token do **usuário do sistema da Meta** + `META_BUSINESS_ID`, `META_APP_ID`, `META_APP_SECRET` | Sem ele não há sincronização, números, alertas nem resumo real | Seção 17.1 |
| **B-04** | **GHL:** integração privada com os escopos `contacts.readonly`, `contacts.write` e `locations/customFields.readonly` (e `locations/customFields.write` para o sistema criar os campos sozinho). Campos `resumo_diario`, `resumo_diario_compacto`, `aviso_cliente`, `relatorio_semanal` e `notificacao_equipe`. Workflows "Sistema \| Resumo diário", "Sistema \| Aviso anúncios no ar", "Sistema \| Relatório semanal" e "Sistema \| Notificação equipe". Contato de teste (WhatsApp do Ed) | Sem isso o resumo não sai pelo WhatsApp | Seção 17.3 |
| **B-05** | **Nova** chave da Anthropic em `ANTHROPIC_API_KEY` (a que foi colada no chat deve ser revogada) | Sem ela o resumo sai só no template, e a Fase 2 inteira (plano, copies, execução) não funciona | Seção 17.2 |
| **B-06** | Conectar o **GitHub na Vercel** (Account Settings → Authentication) e ligar o repositório ao projeto (Settings → Git) | Deploy automático a cada push. Hoje o deploy é manual pela Sandbox | — |
| **B-07** | Supabase Auth: **desligar cadastro público**; definir **Site URL** e **Redirect URLs** (domínio de produção, `*.vercel.app` do preview e `http://localhost:3000`); trocar os modelos de e-mail de convite e link mágico para `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=invite` (e `type=magiclink`) | Sem isso o convite e o link mágico podem cair em `localhost` ou no fragmento `#access_token`. A rota `/auth/callback` trata o fragmento como contingência, mas o ideal é `token_hash` | Painel do Supabase → Authentication |
| **B-08** | ClickUp: token pessoal, ID do workspace e **ID da lista** dos pedidos de criativo | Espelho dos pedidos (Fase 2) | Seção 17.4 |
| **B-09** | Tactiq: assento do plano Team para quem grava as reuniões | Transcrição completa pela API (Fase 2) | Seção 17.5 |
| **B-10** | **Subdomínio** de produção (sugestão `gestor.` + domínio da Royal) e DNS | `APP_URL` de produção, links de convite e callback do Tactiq | Seção 17.6 |
| **B-11** | Dizer quais são os **4 clientes que ainda não estão ativos na BM** (candidatos: AraMóveis, Planejarte, Moderna, Victory, Promov, L&C e Realce) | Mudar esses 4 para `onboarding` | — |
| **B-12** | Decidir sobre as 7 subcontas do GHL sem conta de anúncio: Haus, Marcenaria Fora da Curva, Tempo Certo, Turin, Unica Móveis, Vereda Movelaria e Zaid Planejados | Entram ou não como clientes (talvez só CRM) | — |
| **B-13** | Preencher em cada cliente: gestor certo, cidade/UF, endereço e coordenadas da loja, raio, verba diária, CPL alvo, meta de leads, criativos por mês, **política de privacidade**, contato e WhatsApp do dono, data de início e próxima reunião mensal | Alertas de CPL, semáforo, calendário, formulário da Meta (exige política) e envio do resumo | Tela Cliente → Cadastro e briefing |
| **B-14** | Confirmar o número de WhatsApp da subconta e os **templates aprovados** | Envio fora da janela de 24h | Seção 8.4 |

---

## 3. Segurança e limpeza (fazer logo)

- [ ] **S-01** Revogar a chave da Anthropic que foi colada no chat (começa com `sk-ant-usr-`) e gerar outra (B-05).
- [ ] **S-02** Revogar o token da Vercel colado no chat (começa com `vcp_4GV6…`) e gerar outro só quando precisar. Depois de B-06 (GitHub conectado), o token deixa de ser necessário para deploy.
- [ ] **S-03** Remover ou substituir o segredo de rede "Token Vercel (Sistema Royal)" salvo no ambiente de nuvem do Claude Code. Ele está inválido e faz o proxy trocar qualquer token enviado para `api.vercel.com`.
- [ ] **S-04** Trocar a senha provisória do admin (apareceu no chat). O Ed preferiu manter por enquanto; lembrar antes de produção.
- [ ] **S-05** Deixar o repositório `royal-gestor-trafego1` **privado** (Settings → Danger Zone).
- [ ] **S-06** Rever a lista de hosts liberados no ambiente de nuvem do Claude Code. Foram adicionados `graph.facebook.com`, `mcp.tactiq.io`, `services.leadconnectorhq.com`, `api.vercel.com`, `lkmljzakoyydinhpdqlb.supabase.co`, o host do preview antigo e `developers.facebook.com`. Remover o que não for mais útil.
- [ ] **S-07** Apagar o clone de documentação em `/home/user/gohighlevel/highlevel-api-docs` do ambiente de nuvem, se ainda existir (só documentação, inofensivo).
- [ ] **S-08** Depois do Pro (B-01), ligar a **proteção de deploy** adequada para produção. Hoje o preview usa "Vercel Authentication"; em produção, o acesso é só pelo login do sistema.

---

## 4. Fase 1: o que falta para o aceite

Aceite da Fase 1 (seção 16 da especificação):
1. Com pelo menos 3 contas reais, os números batem com o Gerenciador de Anúncios.
2. Os resumos de teste chegam no contato de teste.
3. Os alertas disparam nos cenários simulados nos testes. ✅ Já coberto.
4. O Ed aprova o texto do resumo.

### 4.1 Infraestrutura
- [ ] **F1-01** Com o Pro (B-01), colocar no `vercel.json` todos os agendamentos da seção 11, com `timezone: America/Sao_Paulo`. A lista pronta está em `docs/DECISOES.md` → "Agendamentos no Hobby".
  - `/api/agendamentos/worker`: `* * * * *`.
  - `/api/agendamentos/sincronizar`: `0 7-22 * * *` e `0 3 * * *`.
  - `/api/agendamentos/resumos?etapa=gerar`: `0 18 * * 1-6`.
  - `/api/agendamentos/resumos?etapa=enviar`: `30,45 18 * * 1-6` e `*/15 19-20 * * 1-6`.
  - `/api/agendamentos/resumos?etapa=pendentes`: `0 20 * * 1-6`.
  - **Atenção:** os Schedules mandam `POST` por padrão. Usar `requestMethod: "GET"`.
  - **Confirmar** na documentação da Vercel se o Schedules aceita querystring no `path`. Se não aceitar, criar uma rota separada por etapa.
- [ ] **F1-02** Gerar `lib/supabase/tipos-banco.ts` (`npm run tipos`, com a CLI do Supabase logada) e passar a tipar os clientes Supabase (`createServerClient<Database>`). Hoje as consultas não são tipadas e há `as unknown as` nos joins.
- [ ] **F1-03** Alinhar o histórico de migrations do Supabase com os arquivos do repositório. As migrations foram aplicadas pelo MCP com os nomes `tabelas`, `rls`, `fila_jobs`, `storage`, `dados_iniciais` e `schema_privado`, com versões diferentes dos nomes dos arquivos. Usar `supabase migration repair` antes do primeiro `supabase db push`.
- [ ] **F1-04** Depois de B-06, desligar o deploy pela Sandbox e confirmar o deploy automático a cada push. Atualizar `docs/DECISOES.md`.
- [ ] **F1-05** Depois de B-10: `APP_URL` de produção, domínio no projeto da Vercel e Redirect URLs no Supabase. Fazer o deploy de **produção** só depois do Pro.

### 4.2 Meta: vínculo e sincronização
- [ ] **F1-06** **Tela de vínculo da conta** (seção 8.1.2 e Fase 1, item 1). Hoje as contas foram vinculadas por SQL. Falta a tela no cliente com quatro seletores alimentados pela API:
  - conta de anúncio, por `listarContasDaBm` (`/{business_id}/client_ad_accounts` + `owned_ad_accounts`);
  - **página** (`/{business_id}/client_pages` e `owned_pages`; confirmar na documentação);
  - **conta do Instagram** da página (`/{page_id}?fields=instagram_business_account` ou o equivalente atual; confirmar);
  - **pixel/dataset** (`/act_{id}/adspixels` ou `/{business_id}/owned_pixels`; confirmar);
  - grava em `contas_meta` (`page_id`, `instagram_user_id`, `dataset_id`, `beneficiario_id`, `pagador_id`) e audita;
  - permitir mais de uma conta por cliente (a Zimmari tem duas).
- [ ] **F1-07** Rodar a sincronização **com o token real** em 3 contas ativas e comparar com o Gerenciador de Anúncios no mesmo período. Este é o critério de aceite. Conferir:
  - quais `action_type` de lead aparecem de verdade nas contas e ajustar `TIPOS_LEAD` em `lib/domain/metricas.ts`;
  - se o "dia" bate com o fuso da conta (`timezone_name`);
  - se os `event_type` reais do histórico batem com o mapa de `lib/domain/historico.ts` (incluir os que faltarem com frases);
  - o formato real de `extra_data` em `update_*_run_status` (hoje lido como `new_value`/`new_status`);
  - se `date_preset=last_7d` inclui ou não o dia de hoje (afeta o CPL médio e a frequência de 7 dias).
- [ ] **F1-08** Ler os **formulários da página** (`/{page_id}/leadgen_forms`) e mostrá-los no cliente. Hoje não é lido.
- [ ] **F1-09** Ler a **fase de aprendizado** dos conjuntos (`learning_stage_info`, se disponível na v27.0) e passar ao resumo como motivo do "dia sem alteração". Hoje o texto da fase de aprendizado é fixo.
- [ ] **F1-10** Sincronizar também **campanhas e conjuntos** (`effective_status`, `configured_status`, orçamentos) e mostrar na Visão geral do cliente a estrutura campanha → conjunto → anúncio, com status e reprovações (seção 10, tela 3). Hoje a Visão geral mostra só os anúncios do dia, pelas métricas.
- [ ] **F1-11** Ler os cabeçalhos de uso (`X-Business-Use-Case-Usage`, `X-Ad-Account-Usage`) e reduzir o ritmo antes do limite. Hoje o cliente lê o cabeçalho mas não usa. Com 26 contas, a sincronização de hora em hora deve espaçar as chamadas.
- [ ] **F1-12** Mover a sincronização para **jobs por conta**, um job `meta.sincronizar_conta` por conta, em vez de um laço único no endpoint. Assim não se estoura o tempo máximo da função e uma conta com erro não atrasa as outras.
- [ ] **F1-13** **Fechamento de D-1** às 3h: buscar de novo o dia anterior inteiro (a Meta ainda ajusta números) e fazer a **limpeza**:
  - transcrições com mais de `configuracoes.retencao.transcricoes_dias` (180) dias;
  - jobs concluídos antigos;
  - notificações resolvidas antigas.
  - Hoje o endpoint de sincronizar faz só hoje e ontem, e não há limpeza.
- [ ] **F1-14** Verificar o nível de acesso do app à Marketing API (Development ou Standard) e o limite de taxa. Se limitar, explicar ao Ed o que pedir à Meta (seção 8.1.1).
- [ ] **F1-15** Investigar o **saldo de conta pré-paga** (Pix/boleto) com dados reais. Se houver campo confiável, ligar `limites_alertas.alerta_saldo_ativo` e passar o saldo ao motor de alertas (hoje vai `null`). Se não houver, registrar e avisar o Ed.

### 4.3 Alertas que ainda não disparam
- [ ] **F1-16** **Integração com erro** (crítico, para o admin):
  - falha repetida da Meta (`configuracoes.saude.meta` já grava o último erro), do GHL, do Tactiq ou do ClickUp;
  - token expirando (Tactiq) ou inválido (Meta, código 190);
  - criar a notificação com deduplicação diária e resolver quando voltar a funcionar.
- [ ] **F1-17** **Saúde das integrações na tela** Integrações: último sucesso e último erro de cada uma. Hoje mostra só se as variáveis existem e o último ciclo do worker.
- [ ] **F1-18** Notificação por **WhatsApp para a equipe** (opcional, seção 8.4): contatos com a tag `equipe-sistema` + workflow "Sistema | Notificação equipe", só para alertas críticos e altos, e só se `configuracoes.notificacoes.whatsapp_equipe=true`. Gravar `enviada_whatsapp`.
- [ ] **F1-19** E-mail para alertas críticos e altos (opcional, desligado por padrão).

### 4.4 Resumo diário e envio
- [ ] **F1-20** **Lacuna real:** quando o job `ghl.enviar_mensagem` falha de vez (esgota as tentativas ou dá `ErroDefinitivo`), a mensagem fica como `aprovado` e não vira `erro`. Corrigir:
  - no `executar` do job, capturar o erro na última tentativa (ou criar um gancho `aoFalhar` no registro de jobs);
  - gravar `mensagens_cliente.status='erro'` com `erro` legível;
  - notificar o gestor;
  - a tela de Resumos já destaca "Enviar pelo meu WhatsApp" quando o status é `erro`.
- [ ] **F1-21** **Envio automático × edição** (seção 13.4, passo 3): "clientes com envio automático recebem às 18h30 sem aprovação, **a menos que o gestor tenha bloqueado ou editado**". Hoje `filaDeEnvioDoDia` aprova sozinha qualquer rascunho desses clientes. Falta:
  - marcar `editado_pelo_gestor` (coluna nova, com migration e teste de RLS) quando `salvarTexto` rodar;
  - não aprovar sozinho o que foi editado ou pulado;
  - ter um botão "Bloquear envio automático hoje".
- [ ] **F1-22** Na tela de Resumos, mostrar a **nota do gestor** como campo rápido no próprio cartão (seção 10, tela 9). Hoje a nota é escrita na aba Histórico do cliente e só entra se for escrita antes de gerar. Ao salvar a nota, **gerar de novo** o rascunho daquele cliente (`gerarRascunhosDoDia(db, agora, { clienteId })`).
- [ ] **F1-23** "Gerar rascunhos agora" de novo **não deve apagar a edição do gestor**. Hoje o upsert só preserva o que não está em `rascunho`. Com F1-21, preservar o que foi editado.
- [ ] **F1-24** **Vínculo com o contato do GHL:** na tela do cliente, botão "Buscar no GHL pelo WhatsApp", usando `buscarContatoPorTelefone` na subconta Assessoria Royal.
  - Mostrar a sugestão e gravar `ghl_contact_id` depois de confirmar.
  - Se não existir, oferecer criar o contato com upsert (`POST /contacts/upsert`), com confirmação, auditoria e job.
- [ ] **F1-25** Criar os **campos personalizados** automaticamente se o token tiver `locations/customFields.write` (`POST /locations/{id}/customFields`, tipo texto longo). Senão, a tela Integrações lista quais faltam.
- [ ] **F1-26** Testar o envio **real em modo teste**: aprovar um resumo e confirmar que chegou no WhatsApp do contato de teste. Este é o critério de aceite.
- [ ] **F1-27** Mostrar o **texto compacto** na tela de Resumos (aba "versão para template") e validar com o Ed qual versão o workflow usa (B-14).
- [ ] **F1-28** O Ed **aprova o texto do resumo** (critério de aceite). Ajustar o modelo e as frases do histórico conforme o retorno dele.
- [ ] **F1-29** **Contexto da média de 7 dias** no resumo, "só quando for relevante" (seção 13.1). Hoje não aparece. Definir a regra, por exemplo leads de hoje bem acima ou abaixo da média, e escrever a frase pelo código, sem IA.
- [ ] **F1-30** O histórico "do dia" usa `event_time >= 00h no fuso da conta`. Confirmar que `alteracoes_conta.event_time` é gravado em UTC corretamente, porque a Meta devolve `+0000`.

### 4.5 Telas e usabilidade
- [ ] **F1-31** **Configurações editáveis** (seção 10, tela 14, admin): horários e dias, limites de alertas, SLAs, nomenclatura, estrutura padrão, formulário padrão, templates de mensagem e biblioteca de formatos (criar, editar, desativar e importar copies validadas). Hoje é só leitura. Validar cada JSON com zod antes de salvar, auditar e registrar `atualizado_em`.
- [ ] **F1-32** **Lista de clientes no celular em cartões**, em vez de tabela com rolagem lateral, porque o gestor usa o telefone.
- [ ] **F1-33** **Clientes: filtro por gestor para CS e admin** já existe. Falta ordenar por semáforo (vermelho primeiro) e mostrar contadores por cor.
- [ ] **F1-34** **Usuários:** reenviar convite, trocar papel (só admin, com auditoria) e campo WhatsApp e `ghl_contact_id` do usuário (para F1-18).
- [ ] **F1-35** **Testar os 4 papéis com usuários reais** depois de B-02: convidar um gestor, um CS e um editor de teste e conferir menus, permissões e RLS no navegador. A Fase 0 aceitou só com o admin real.
- [ ] **F1-36** Ajustar os 4 clientes de B-11 para `onboarding`, com `data_inicio`, e os gestores certos (B-13).
- [ ] **F1-37** Página de erro e página 404 com a identidade Royal (hoje são as padrão do Next).

### 4.6 Testes que faltam na Fase 1
- [ ] **F1-38** e2e **logado**, com usuários de teste e dados semeados num banco de teste (seção 19): login, cadastro de cliente, aprovação e envio de resumo em modo teste (com o GHL simulado), notas e calendário.
  - Opção: projeto Supabase de teste, ou branch do Supabase, que exige o plano Pro.
  - Opção: Supabase local via Docker no CI.
- [ ] **F1-39** Testes de integração dos **serviços** (`sincronizacao.ts`, `resumos.ts`, `envio-mensagens.ts`) com um Postgres de teste (PGlite + stub do PostgREST, ou o Supabase local) e msw para Meta e GHL. Cobrir: repetição de job sem duplicar, falha no meio, limite de taxa e token inválido.
- [ ] **F1-40** Teste de RLS das **políticas de Storage** (`criativos`). Hoje o PGlite não roda a migration de Storage.

---

## 5. Fase 2: onboarding, criativos e montagem com IA (não começada)

Aceite:
1. Onboarding completo de ponta a ponta numa conta de **teste** (sandbox da Meta ou conta indicada pelo Ed, **nunca** a conta da Royal), com tudo criado `PAUSED` e nomes no padrão.
2. A ativação só acontece com confirmação.
3. O lead de teste é exigido.
4. Nenhum objeto é duplicado ao repetir a execução.

### 5.1 Checklist de acessos (etapa 1 do POP)
- [ ] **F2-01** Itens do checklist, um registro por cliente em `checklist_acessos`:
  - conta de anúncio atribuída ao usuário do sistema, com permissão de gerenciar campanhas;
  - página com permissão de criar anúncios e acessar leads;
  - Instagram ligado à página;
  - pixel/dataset;
  - política de privacidade cadastrada;
  - formulário padrão (ou permissão para criar);
  - subconta do GHL do cliente recebendo leads do Meta;
  - contato do cliente no GHL da Royal.
- [ ] **F2-02** Botão **"Verificar acessos agora"**: consulta a API (`/me/adaccounts` do usuário do sistema, `assigned_users`, `/{page_id}?fields=tasks` ou equivalente; confirmar), grava `status`, `detalhe`, `verificado_automaticamente` e `verificado_em`, e mostra o que falta em linguagem simples para o CS cobrar do cliente.
- [ ] **F2-03** SLA de 48h após o contrato, com alerta.

### 5.2 Reuniões e Tactiq (etapa 2)
- [ ] **F2-04** **Plano B primeiro**, obrigatório desde o dia 1 da Fase 2: na tela da reunião, colar a transcrição ou enviar arquivo `.txt`, `.docx` ou `.pdf`.
  - Extrair o texto no servidor, com biblioteca leve e testada.
  - Gravar em `reunioes` com `origem='colada'` ou `'arquivo'`.
- [ ] **F2-05** **OAuth do Tactiq** com o `@modelcontextprotocol/sdk` (`OAuthClientProvider`):
  - descoberta de metadados e registro dinâmico de cliente (já confirmado que existe);
  - PKCE S256;
  - escopos `mcp:meetings:*`;
  - rota de callback `/api/integracoes/tactiq/callback`;
  - tokens **cifrados** em `integracoes_usuario` (`lib/cripto.ts`);
  - renovação com refresh token;
  - botão "Conectar Tactiq" e "Desconectar" na tela Integrações, por usuário.
- [ ] **F2-06** Descobrir as ferramentas com `tools/list` em tempo de execução, sem fixar nomes.
- [ ] **F2-07** Job a cada 30 min, das 8h às 21h: buscar reuniões novas dos usuários conectados.
  - Reunião com "Onboarding" ou "Alinhamento" no título, ou com o nome do cliente, vira **sugestão de vínculo**.
  - O gestor confirma o cliente antes de processar.
  - Respeitar o limite de cerca de 10 transcrições completas por hora por usuário.
- [ ] **F2-08** Se o OAuth recusar um cliente externo, registrar, avisar o Ed e seguir só com o plano B.
- [ ] **F2-09** Retenção das transcrições (180 dias, configurável) e logs sem a transcrição.

### 5.3 Plano de campanha com IA (seção 12.1)
- [ ] **F2-10** Esquema zod `PlanoCampanha` exatamente como na seção 12.1, mais os testes de contrato.
- [ ] **F2-11** Prompt versionado `lib/ia/prompts/plano-campanha.md`. Regras:
  - só o que foi dito, com trecho de evidência;
  - o que não foi dito vai para `campos_incertos` com o valor padrão;
  - nunca inventar cidade, raio, verba ou quantidade;
  - **ignorar valor de contrato**.
  - Usar o modelo avançado.
- [ ] **F2-12** Validações do código depois da IA:
  - `RAIO_LOJA` exige coordenadas;
  - soma de anúncios dentro de `criativos_mes_contratados`;
  - idade mínima ≤ máxima;
  - índices de localização válidos.
  - **Coordenadas a partir do endereço:** decidir o serviço. A Meta tem busca de localizações (`/search?type=adgeolocation`) para cidades; para endereço exato, o gestor confirma ou ajusta latitude e longitude. Registrar a decisão.
- [ ] **F2-13** Tela do plano: formulário editável com o **trecho de evidência ao lado de cada campo**, campos incertos destacados, pré-visualização da estrutura com os **nomes gerados**, e os botões "Validar plano" e "Gerar copies". SLA: validado até 24h depois da reunião, com alerta "Plano não validado".
- [ ] **F2-14** Versões do plano (`versao`), status e auditoria da validação.

### 5.4 Copies e roteiros (seção 12.2)
- [ ] **F2-15** Prompt `lib/ia/prompts/copies.md` e esquema de saída por criativo:
  - formato da biblioteca;
  - gancho;
  - roteiro com cenas e tempo (vídeo) ou layout (estático);
  - texto principal, título, descrição e CTA;
  - observações para o editor.
- [ ] **F2-16** Regras determinísticas:
  - sem "metro linear";
  - sem preço não autorizado (formato "Oferta com Preço" só com autorização);
  - "Bastidores da Fábrica" só com `fabrica_propria`;
  - sem afirmação de atributo pessoal;
  - vídeo de até 10 s ou 60 s;
  - variar formatos;
  - **semelhança com copies recentes de outros clientes** (ex.: similaridade por trigramas ou embeddings; decidir), com aviso.
- [ ] **F2-17** Tela de copies: edição e "Aprovar e enviar ao editor" (cria os pedidos).

### 5.5 Pedidos de criativo, fila do editor e aprovação (etapas 3 e 4)
- [ ] **F2-18** Criar `pedidos_criativo` a partir das copies aprovadas, com editor, prazo (3 dias úteis) e alerta de limite mensal.
- [ ] **F2-19** **Kanban** com as colunas aguardando editor, em produção, entregue/em revisão, aprovado, reprovado e no ar. O editor vê só os pedidos dele (`fila_editor()` já existe).
- [ ] **F2-20** **Upload** do editor para o Storage (`criativos/{cliente_id}/{pedido_id}/{arquivo}`), com URL assinada de envio. Gravar em `criativos`: tipo, proporção, duração e versão. Validar formato e tamanho. Avisar o gestor ("Criativo entregue", info).
- [ ] **F2-21** Aprovar ou reprovar **cada arquivo**: comentário obrigatório na reprovação (o banco já exige), nova rodada e alerta de "Pedido atrasado".
- [ ] **F2-22** Opção por cliente `cliente_aprova_criativo`: fluxo de envio da prévia para o cliente aprovar antes.
- [ ] **F2-23** **Espelho no ClickUp** (com `CLICKUP_SYNC=true` e B-08), por job:
  - criar a tarefa ao criar o pedido;
  - mover para "em revisão" no upload e para "concluído" na aprovação;
  - mapeamento de status em `configuracoes.clickup_status`;
  - nunca alterar listas, status nem automações existentes;
  - cliente do ClickUp com zod e msw.

### 5.6 Montagem de campanhas (seção 8.1.4 a 8.1.7 e 12.3)
- [ ] **F2-24** **Nomenclatura**: função única e testada a partir de `configuracoes.nomenclatura` (campanha, conjunto, anúncio e `V{n}`).
- [ ] **F2-25** **Plano de execução** pela IA (modelo avançado). Esquema zod do plano de execução e validação determinística:
  - nomes no padrão;
  - tudo `PAUSED`;
  - verbas em **centavos**;
  - até 6 anúncios por conjunto;
  - todos os criativos aprovados usados ou justificados.
  - A IA nunca tem ferramenta de escrita na Meta.
- [ ] **F2-26** **Montadores de payload** puros e testados, a partir do plano de execução:
  - `adimages`;
  - `advideos` (por `file_url` assinado, com consulta do status até ficar pronto e miniatura);
  - `leadgen_forms` (formulário padrão de maior intenção, com as perguntas da seção 8.1.7 e a política de privacidade);
  - `campaigns`: `OUTCOME_LEADS`, `PAUSED`, `special_ad_categories=[]`, CBO com `daily_budget`, e `is_adset_budget_sharing_enabled` quando o orçamento não estiver na campanha (confirmar);
  - `adsets`: `PAUSED`, `LEAD_GENERATION`, `IMPRESSIONS`, `destination_type=ON_AD`, `promoted_object.page_id`, `custom_locations` com raio, `cities` com chave da busca, idade e gênero, `targeting_automation.advantage_audience` explícito, posicionamentos automáticos;
  - `adcreatives`: `object_story_spec` com `page_id`, conta do Instagram, `link_data` ou `video_data`, CTA com `lead_gen_form_id`, e opt-out das melhorias automáticas no `degrees_of_freedom_spec`;
  - `ads`: `PAUSED`.
- [ ] **F2-27** **Confirmar na documentação v27.0** (e registrar em DECISOES):
  - nome atual do campo do Instagram (`instagram_user_id`?);
  - o que vai no `link` do anúncio de cadastro;
  - nomes dos recursos do Advantage+ creative para o opt-out;
  - exigência de `regional_regulated_categories` (`BRAZIL_REGULATION`) com `regional_regulation_identities` (beneficiário e pagador, lidos de `contas_meta`);
  - exigência de `is_adset_budget_sharing_enabled`.
- [ ] **F2-28** **Cliente Meta de escrita**, usado só pelos jobs:
  - um job por passo, com chave de idempotência;
  - grava cada ID em `objetos_meta` **antes** do passo seguinte;
  - modos `dry_run` (não chama a Meta), `validate_only` (`execution_options=["validate_only"]`) e `real`;
  - padrão em desenvolvimento: `validate_only`.
- [ ] **F2-29** **Execução parcial:** se um passo falhar, marcar `execucoes_meta.status='parcial'`, mostrar o que foi criado (pausado) e **retomar do passo que falhou sem duplicar**. Nunca apagar nada.
- [ ] **F2-30** **Tela "Montar campanhas":**
  - pré-visualização completa (nomes, públicos, raios, verbas, criativos, textos) com o resultado do `validate_only`;
  - botão "Criar na conta (pausado)";
  - progresso por passo, com links para o Gerenciador.
- [ ] **F2-31** **Checklist pré-ativação:** lead de teste confirmado, formulário certo, orçamento certo e raio certo.
  - **Lead de teste obrigatório** (regra 4): usar a API de leads de teste da Meta, se disponível, **e** uma caixa de confirmação manual de que o lead chegou no GHL do cliente.
  - Sem isso, "Ativar" fica bloqueado.
- [ ] **F2-32** **Ativação humana:**
  - confirmação digitada (o gestor digita o código do cliente);
  - muda para `ACTIVE` campanha, conjunto e anúncio, nessa ordem;
  - grava `ativada_por` e `ativada_em`, com auditoria;
  - só gestor responsável ou admin.
- [ ] **F2-33** **Aviso ao cliente** ("seus anúncios estão no ar"): botão depois da ativação, mensagem `aviso_no_ar` pelo workflow "Sistema | Aviso anúncios no ar", respeitando o modo teste.
- [ ] **F2-34** **Mudança de orçamento em objeto ativo:** só com confirmação humana e limite de ±20% (configurável) por mudança (regra 0.2.3).
- [ ] **F2-35** Proteção extra no código: **recusar qualquer escrita** em `act_1435095083856636` (conta da Royal) sem uma autorização explícita registrada.
- [ ] **F2-36** Testes da Fase 2 (seção 19):
  - montagem de payload;
  - nomenclatura;
  - msw com limite de taxa, token inválido e falha no meio da montagem;
  - repetição de job sem duplicar;
  - e2e do fluxo plano → criativo → montagem em `dry_run` e ativação com confirmação.

---

## 6. Fase 3: rotina completa (não começada)

- [ ] **F3-01** **Reunião mensal:**
  - às 8h, gerar a **pauta** das reuniões do dia seguinte com os números do mês (código) e o texto (IA);
  - depois da reunião, ler a transcrição e propor o **plano do mês seguinte**, que volta para a etapa 3 (pedidos de criativo);
  - atualizar `data_proxima_reuniao_mensal` (+30 dias);
  - o calendário já mostra essas datas.
- [ ] **F3-02** **Relatório semanal** (semana fechada, de segunda a domingo):
  - gerado na segunda às 8h para o gestor aprovar e enviar até 12h;
  - números pelo código e texto pela IA com verificador;
  - envio pelo workflow "Sistema | Relatório semanal".
- [ ] **F3-03** **Feedback interno de sexta:**
  - rascunho às 14h com verde, amarelo ou vermelho e justificativa sugerida pela IA;
  - o gestor confirma até 17h;
  - **cliente vermelho escala para o admin** (alerta "Cliente vermelho").
- [ ] **F3-04** **Painel da diretoria (admin):**
  - todos os gestores e clientes por status;
  - SLAs estourados;
  - onboardings acima de 10 dias;
  - clientes vermelhos;
  - **custo de IA do mês** (exige `configuracoes.precos_ia` com o preço por milhão de tokens de cada modelo, a preencher pela diretoria);
  - saúde das integrações.
- [ ] **F3-05** **Webhook do ClickUp** com verificação de assinatura (`CLICKUP_WEBHOOK_SECRET`), para refletir mudanças de status feitas direto no ClickUp. A fonte da verdade continua sendo o sistema.
- [ ] **F3-06** Ajustes de uso pedidos pelo Ed.
- [ ] **F3-07** Aceite: uma semana real de uso pelo gestor com pelo menos 5 clientes, sem erro bloqueante.

---

## 7. Dívida técnica e cuidados conhecidos

- **T-01** O worker processa jobs em série. Com muitos clientes, avaliar o paralelismo por tipo de job e respeitar os limites de taxa da Meta e do GHL.
- **T-02** O `Paginado` da Meta tem limite de 20 páginas (`maxPaginas`). Conferir com contas grandes.
- **T-03** `lib/dados/*` e serviços usam `select` sem tipos gerados (F1-02). Há `as unknown as` nos joins (`perfis:gestor_trafego_id(nome)`, `clientes(...)`).
- **T-04** O semáforo considera "verde" quando não há alvo nem CPL. Revisar com o Ed quando os alvos forem preenchidos.
- **T-05** `alertas.ts` considera conta problemática qualquer `account_status != 1`. Confirmar com dados reais (ex.: 201 ANY_ACTIVE).
- **T-06** `deveriaRodar` usa só os anúncios com `ACTIVE`. Considerar também campanha e conjunto ativos e orçamento > 0 (F1-10).
- **T-07** Os textos fixos do resumo (fase de aprendizado, próximo passo padrão) são provisórios até o Ed aprovar (F1-28).
- **T-08** A rota `/auth/callback` trata o convite por fragmento. Com B-07 (`token_hash`), o fluxo principal passa a ser `/auth/confirmar`.
- **T-09** `next.config.ts` está com `cacheComponents: false` de propósito (sistema 100% autenticado). Não ligar sem revisar todas as telas.
- **T-10** O Next 16 usa `proxy.ts` (antigo middleware). O layout checa o acesso por papel com o cabeçalho `x-caminho`, definido no proxy.
- **T-11** Formulários usam `onSubmit` com `startTransition` para o React 19 não limpar o que foi digitado quando dá erro. Manter esse padrão.
- **T-12** Nos testes, os clientes HTTP (Meta, GHL, Anthropic) precisam resolver o `fetch` a cada chamada (o msw liga depois). O msw 3 usa `onUnhandledFrame: "error"`, e não `onUnhandledRequest`.
- **T-13** `vitest.config.mts` troca `server-only` por um módulo vazio (`tests/stubs/server-only.ts`).
- **T-14** A Sandbox de deploy copia o repositório inteiro (docs e testes). Depois de B-06 isso deixa de existir.

---

## 8. Perguntas em aberto para o Ed (perguntar só quando chegar a hora)

1. Quais são os 4 clientes ainda não ativos na BM (B-11)?
2. As 7 subcontas do GHL sem conta de anúncio entram como clientes (B-12)?
3. Subdomínio de produção (B-10).
4. Lista do ClickUp para os pedidos de criativo (B-08).
5. Número de WhatsApp da subconta e templates aprovados. O workflow usa o texto multilinha ou o compacto (B-14, F1-27)?
6. Ajustes da diretoria na estrutura padrão, no formulário padrão e na nomenclatura.
7. Raio padrão por cliente (hoje 15 km para todos).
8. Preço por milhão de tokens dos modelos, para o custo de IA (F3-04).
9. Conta da Meta para testes de escrita da Fase 2: sandbox da Meta ou qual conta de cliente?
10. Quem são os gestores de tráfego, o CS e o editor, para convidar (F1-34, F1-35)?

---

## 9. Comandos úteis

```bash
npm install
npm run verificar        # typecheck + lint + testes + build
npm test                 # unitários + RLS (sem rede)
npm run test:e2e         # Playwright (desktop e celular)
npm run tipos            # tipos do Supabase (CLI logada)
```

- **Testar no navegador contra o banco real** (dentro do ambiente de nuvem do Claude Code): `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt` antes do `next start`, porque o Node não usa o proxy por padrão. Chromium em `/opt/pw-browsers/chromium`.
- Dados de teste criados no banco real precisam ser **apagados** no fim. O código de cliente de teste deve começar com `TESTE`.

---

## 10. Ordem recomendada

1. Segurança: S-01 a S-05.
2. Bloqueios com o Ed: B-01, B-02, B-03, B-04, B-05, B-06 e B-07, nessa ordem de impacto.
3. F1-20, F1-21 e F1-23: lacunas de lógica que já dá para corrigir sem credencial.
4. F1-02, F1-03, F1-12 e F1-13: infraestrutura da sincronização.
5. Com o token da Meta: F1-07, F1-06, F1-08, F1-09, F1-10, F1-11, F1-14 e F1-15.
6. Com o GHL: F1-24, F1-25, F1-26 e F1-27, e o Ed aprova o texto (F1-28).
7. F1-01: agendamentos no Pro.
8. F1-16 a F1-19, F1-22, F1-29 a F1-40.
9. Apresentar o aceite da Fase 1 ao Ed. **Só então** começar a Fase 2 (seção 5), na ordem 5.1 → 5.6, e depois a Fase 3.
