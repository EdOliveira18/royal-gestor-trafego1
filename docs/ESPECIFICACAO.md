# Prompt para o Claude Code
# Sistema Royal do Gestor de Tráfego (Assessoria Royal / Synapse)

> Cópia da especificação recebida do Ed em 15/12/2026. Fonte da verdade do escopo. Divergências encontradas na documentação oficial das APIs ficam em `docs/DECISOES.md`.

Este documento é ao mesmo tempo a instrução de trabalho e a especificação completa do sistema. Leia tudo antes de executar qualquer comando. Quando terminar a leitura, responda exatamente como pede a seção 21 e espere o OK do Ed.

---

## 0. Como você deve trabalhar

### 0.1 Regras de trabalho

1. Leia este documento inteiro antes de agir. Copie-o para `docs/ESPECIFICACAO.md` no repositório assim que ele existir.
2. Trabalhe por fases (seção 16). Não comece uma fase sem a anterior ter sido aceita pelo Ed.
3. No início de cada fase, apresente a lista de tarefas. No fim, mostre o que foi entregue, como testar e o link de preview da Vercel.
4. Para toda API externa (Meta, Tactiq, Anthropic, GoHighLevel, ClickUp, Vercel, Supabase), confirme na documentação oficial atual os endpoints, campos, permissões e versões antes de escrever o código. Os nomes citados aqui são o ponto de partida, e algo pode ter mudado. Quando a documentação divergir deste texto, siga a documentação e registre a divergência em `docs/DECISOES.md`.
5. Quando faltar informação, use o padrão da seção 20 e registre em `docs/DECISOES.md`. Só pergunte ao Ed quando a falta bloquear o trabalho ou envolver dinheiro, dados de cliente ou ação irreversível.
6. Crie e mantenha atualizado um `CLAUDE.md` na raiz com o resumo do projeto, comandos, convenções, estrutura de pastas e decisões importantes.
7. Faça commits pequenos e descritivos. Nunca commite segredo. Mantenha o `.env.example` atualizado com todas as variáveis, sem valores reais.
8. Nunca afirme que algo funciona sem ter rodado typecheck, lint, testes e build. Se algo não puder ser testado de verdade, diga isso claramente.
9. Escreva todo o texto da interface, as mensagens e os comentários de negócio em português do Brasil. Nomes de variáveis e funções podem ficar em português ou inglês, desde que você mantenha um padrão único.

### 0.2 Regras inegociáveis (guardrails)

1. **A IA nunca ativa nada na Meta.** Toda campanha, conjunto e anúncio criado pelo sistema nasce com status `PAUSED`. Ativar é sempre um clique humano (gestor de tráfego ou admin) com tela de confirmação.
2. **O sistema nunca apaga nem arquiva nada na Meta.** Arquivar na Meta é irreversível. Pausar só acontece por ação humana.
3. **Nenhuma mudança de orçamento em objeto ativo sem confirmação humana.** O padrão é limitar cada mudança a 20% para cima ou para baixo, com valor configurável.
4. **Nenhuma mensagem vai para cliente real fora de produção.** Com `MODO_ENVIO=teste`, todo envio vai para o contato de teste definido em `CONTATO_TESTE_GHL_ID`. Só com `MODO_ENVIO=producao` as mensagens chegam aos clientes.
5. **Valor de contrato nunca entra no sistema.** O sistema nunca pede, armazena nem exibe quanto o cliente paga à Royal (mensalidade, parcela, sinal, total do contrato). A verba de anúncios do cliente pode ser exibida, porque é outra coisa.
6. **Não mexer em nada que já existe** (seção 7), ou seja, projetos da Vercel, projetos do Supabase, workflows e bots do GHL, listas do ClickUp e campanhas da conta de anúncios da própria Royal.
7. **Segredos ficam só no servidor.** Toda chamada à Meta, à Anthropic, ao GHL, ao ClickUp e ao Tactiq acontece no servidor. Nenhum token vai para o navegador, para o log ou para o repositório.
8. **Toda ação de escrita externa fica registrada na auditoria**, com quem, o quê, quando e o payload sem segredos.
9. **A IA não inventa números.** Todo número que aparece para cliente ou para o time vem de dado calculado pelo código. A IA só escreve texto em volta.

---

## 1. Contexto do negócio

- A Assessoria Royal (razão social Synapse Agência de Publicidade LTDA, também chamada Synapse Sales Lab) é uma assessoria de marketing done-for-you especializada exclusivamente em lojas de móveis planejados e marcenarias no Brasil. A sede fica em São Paulo.
- O produto principal é o **Programa de Geração de Demanda Meta Ads**, com tráfego pago no Meta, criativos mensais, formulário instantâneo e automação de contato com o lead. Outros programas incluem CRM e IA de atendimento no GoHighLevel (marca branca "Painel Royal") e Google Ads.
- Os clientes da Royal são donos de loja com pouco conhecimento de marketing digital. O público dos anúncios desses clientes é o consumidor final que quer móveis planejados (cozinha, quarto, closet, apartamento completo) na região da loja.
- O time tem diretoria (dois sócios), gestores de tráfego (proporção de 1 gestor para cada 20 clientes), CS/gestor de projetos, editor de vídeo e design, e SDR.
- Ferramentas usadas hoje:
  - BM da Royal no Meta Business, com acesso de parceiro às contas dos clientes.
  - GoHighLevel, com a subconta "Assessoria Royal" e uma subconta para cada cliente.
  - ClickUp, no espaço "Royal Mind".
  - Tactiq, para transcrever as reuniões do Google Meet.
  - Windsor.ai, que não deve virar dependência do sistema.
  - Supabase, Vercel e GitHub.
- Hoje o gestor de tráfego faz tudo de forma manual e espalhada. O sistema existe para concentrar o trabalho dele num lugar só e automatizar o que é repetitivo.

## 2. Objetivo do sistema

Um sistema web interno, publicado na Vercel num domínio da Royal, em que o gestor de tráfego:

1. Enxerga todas as contas de anúncio dos clientes (status, gasto, leads, custo por lead, anúncios reprovados, histórico de alterações) num painel único.
2. Recebe notificações quando algo precisa de atenção.
3. Conduz o onboarding com checklist de acessos, lê a transcrição da reunião pelo Tactiq e recebe da IA um plano de campanha para validar.
4. Pede criativos ao editor, recebe as entregas, aprova ou reprova.
5. Manda a IA montar as campanhas na conta do cliente, tudo pausado, revisa e ativa com um clique.
6. Avisa o cliente automaticamente quando os anúncios entram no ar.
7. Envia todo dia, no WhatsApp privado de cada cliente, um resumo do que foi feito e de como as campanhas foram, gerado automaticamente e aprovado por ele.
8. Prepara e registra a reunião mensal de alinhamento, que volta a alimentar o ciclo de criativos.
9. Tem as rotinas semanais (relatório de segunda e feedback interno de sexta) pré-preenchidas.

**Metas de sucesso**
- Um gestor consegue cuidar de 20 ou mais clientes.
- Revisar e aprovar os resumos diários de toda a carteira leva menos de 15 minutos por dia.
- Entre a aprovação dos criativos e as campanhas montadas (pausadas) passam menos de 30 minutos.
- Nenhuma campanha é ativada sem um humano.
- O onboarding completo de um cliente novo leva no máximo 10 dias.

## 3. Usuários e permissões

O sistema é só interno. Os clientes não fazem login na versão 1.

| Papel | Quem é | O que pode |
|---|---|---|
| `admin` | Diretoria | Tudo. Usuários, configurações, padrões, todos os clientes, painel da diretoria, custos de IA, saúde das integrações |
| `gestor_trafego` | Gestor de tráfego | Clientes atribuídos a ele, visão da BM, onboarding, planos, pedidos e aprovação de criativos, subida com IA, ativação, resumos, alertas, relatórios |
| `cs` | CS / gestor de projetos | Ver clientes, checklist de acessos, reuniões, status e resumos enviados. Não sobe nem ativa campanha e não aprova criativo |
| `editor` | Editor de vídeo e design | Só a fila de criativos atribuídos a ele, com briefing, copy aprovada, referências e upload. Não vê métricas, verba nem dados do cliente além do nome e do briefing do criativo |

- O login é feito com Supabase Auth (e-mail e senha, com opção de link mágico). Os usuários entram por convite do admin. Não existe cadastro público.
- Aplique RLS em todas as tabelas, refletindo exatamente essa matriz. Teste a RLS com testes automatizados.

## 4. Processo que o sistema digitaliza (POP do gestor de tráfego)

Os SLAs abaixo são padrões, e todos ficam configuráveis na tela de Configurações.

| # | Etapa | Responsável | O que o sistema faz | Saída | SLA padrão |
|---|---|---|---|---|---|
| 1 | Acessos | Gestor (CS cobra o cliente) | Checklist de acessos com verificação automática pela API do que a BM da Royal já enxerga | Checklist 100% verde | 48h após o contrato |
| 2 | Reunião de onboarding | Gestor e CS | Liga a reunião ao cliente, puxa a transcrição do Tactiq (ou recebe colada/enviada) e a IA gera o rascunho do Plano de Campanha com evidência da transcrição | Plano validado pelo gestor | Plano validado até 24h após a reunião |
| 3 | Pedido ao editor | Gestor | A partir do plano, a IA rascunha as copies e roteiros. O gestor revisa e o sistema cria os pedidos de criativo (com espelho no ClickUp) | Pedidos na fila do editor | Mesmo dia da validação |
| 4 | Entrega do editor | Editor | O editor sobe os arquivos no próprio pedido. O gestor é notificado | Criativos em revisão | 3 dias úteis |
| 5 | Aprovação e subida | Gestor aprova, IA monta | O gestor aprova ou reprova com comentário. Com os criativos aprovados, clica em "Montar campanhas". A IA gera o plano de execução, o código cria tudo pausado e o gestor revisa e ativa | Campanhas no ar | 24h após a aprovação |
| 6 | Aviso ao cliente | Automático | Ao ativar, oferece o envio da mensagem "seus anúncios estão no ar" | Mensagem enviada | Imediato |
| 7 | Resumo diário | Automático com aprovação | Gera às 18h o resumo de cada cliente ativo. O gestor aprova (ou o envio é automático, se configurado) e o sistema envia pelo GHL | Mensagem no WhatsApp privado do cliente | Até 18h30 |
| 8 | Reunião mensal | Gestor | Gera a pauta com os números do mês. Depois da reunião, lê a transcrição e propõe o plano do mês seguinte, que volta para a etapa 3 | Plano do próximo mês | A cada 30 dias por cliente |

**Rotinas semanais (fase 3)**
- **Segunda até 12h.** O relatório semanal do cliente (semana fechada, de segunda a domingo) é gerado às 8h para o gestor aprovar e enviar.
- **Sexta até 17h.** O feedback interno de cada cliente, com status verde, amarelo ou vermelho e justificativa, sai pré-preenchido às 14h. Todo cliente vermelho escala para o admin.

## 5. Regras de negócio

1. **Destino padrão** é o formulário instantâneo com maior intenção. WhatsApp ou site como destino só entram se o gestor escolher explicitamente, com justificativa registrada, porque lead direto no WhatsApp tende a vir pior.
2. **Formatos de criativo padrão** são estático e vídeo (até 10 segundos ou até 60 segundos). Carrossel e VSL longa ficam fora. O padrão é editável.
3. **Limite de criativos.** Cada cliente tem o campo `criativos_mes_contratados`. O sistema alerta quando um plano ou pedido passa desse número no mês.
4. **Teste de lead obrigatório.** Antes de ativar uma campanha de formulário, o gestor confirma que um lead de teste chegou ao GHL do cliente. Use a API de leads de teste da Meta se estiver disponível e, além disso, um checkbox de confirmação manual. Sem isso, o botão Ativar fica bloqueado. Existe histórico de leads do Meta que não sincronizavam no GHL, e esse teste é a trava contra isso.
5. **Linguagem com o cliente** é simples e concreta, sem jargão. Nada de CTR, CPM, ROAS ou "conversão". Use investimento, leads (ou contatos), custo por lead e melhor anúncio.
6. **Expressões proibidas.** Nunca use "metro linear" em copy ou mensagem. Para falar do lead que só quer orçamento, a expressão é "curioso pedindo preço".
7. **Fase de aprendizado.** O resumo diário trata como normal o dia sem mudança ("monitoramos e mantivemos, porque..."). O sistema nunca sugere mexer todo dia.
8. **Copy.** A IA rascunha a partir da biblioteca de formatos e do briefing do cliente. O gestor revisa e aprova antes de ir para o editor. A IA não publica copy sozinha.
9. **Copy e política da Meta.** Nada de afirmações sobre atributos pessoais do público ("você está endividado?"), promessas que o cliente não cumpre ou preço que o cliente não autorizou.
10. **Aprovação do cliente.** Por padrão o cliente não aprova o criativo, só é avisado quando o anúncio vai ao ar. Existe uma opção por cliente, `cliente_aprova_criativo`, para quando ele quiser aprovar antes.
11. **Nomenclatura padrão** obrigatória para tudo que o sistema cria (seção 8.1.6).
12. **Melhorias automáticas de criativo da Meta (Advantage+ creative)** ficam desligadas por padrão para preservar a fidelidade do criativo aprovado. Use opt-out explícito, confirmando os nomes dos recursos na documentação.
13. **Dias do resumo diário.** O padrão é de segunda a sexta. É configurável no nível geral e por cliente (por exemplo, incluir sábado).
14. **Horário de envio ao cliente** fica entre 8h e 20h30 (America/Sao_Paulo). Fora disso nada é enviado e a mensagem fica para o próximo dia útil ou é descartada, conforme o tipo.

## 6. Arquitetura e stack

- **Front e back** em Next.js (App Router, versão estável atual) com TypeScript em modo `strict`, Tailwind CSS e shadcn/ui. Lógica no servidor via Route Handlers e Server Actions.
- **Banco** em Supabase (Postgres, Auth, Storage, RLS), com migrations versionadas em `supabase/migrations`. Tipos gerados a partir do banco.
- **Hospedagem** na Vercel, com funções na região `gru1` (São Paulo) se disponível. Agendamentos com Vercel Cron Jobs, ou com o recurso Schedules se a documentação atual indicar que ele substituiu os Cron Jobs. Confirme.
- **IA** pela API da Anthropic com o SDK oficial `@anthropic-ai/sdk`.
- **Tactiq** pelo SDK oficial de MCP (`@modelcontextprotocol/sdk`), como cliente do servidor MCP remoto do Tactiq.
- **Bibliotecas** `zod` (validação de tudo que entra e sai), `date-fns` e `date-fns-tz` (fuso), `recharts` (gráficos), `vitest`, `@playwright/test` e `msw` (mocks de API).
- **Fila de jobs** no próprio Postgres (tabela `jobs`), processada por um worker agendado a cada minuto. Toda escrita externa (Meta, GHL, ClickUp) vira um job com chave de idempotência, tentativas com backoff exponencial e registro de erro. Isso evita estourar o tempo máximo das funções e evita duplicar objetos.
- **Organização do código**
  - `lib/integrations/meta`, `lib/integrations/tactiq`, `lib/integrations/anthropic`, `lib/integrations/ghl` e `lib/integrations/clickup`, cada uma com cliente tipado, schemas zod de resposta, tratamento de erro e testes.
  - `lib/domain` para as regras de negócio puras e testáveis (montagem de payloads, cálculo de métricas, regras de alerta, composição do resumo).
  - `lib/jobs` para a definição e o processamento de jobs.
  - `app` para as telas.
- **Identidade visual** da Royal com tema escuro, preto e dourado (dourado metálico), tipografia premium e animações discretas. A interface precisa funcionar bem no celular, porque o gestor aprova resumos pelo telefone.
- **Fuso** America/Sao_Paulo em toda a interface e nos agendamentos (UTC−3, sem horário de verão hoje). Para métricas "do dia" na Meta, use o fuso da conta de anúncio (`timezone_name`), porque é assim que a Meta corta o dia.
- **Moeda e formatos** em BRL com formato brasileiro (R$ 1.234,56) e datas em dd/mm/aaaa.

## 7. Ambiente existente (use, mas não altere o que já existe)

- **GitHub.** Usuário `EdOliveira18`. Crie o repositório **privado** `royal-gestor-trafego`.
- **Vercel.** Time "Ed Oliveira's projects" (`team_jDB4IfFMpzVsjEsXpmuVQZvx`). Crie um projeto novo, `royal-gestor-trafego`, ligado ao repositório.
  - Os projetos existentes que não podem ser tocados são lp-royal, zimmari-planejados, royal-vagas, onboarding-demanda-meta-royal, royal-processo-comercial, royal-pre-vendas, assessoria-royal-lp, onboarding-aceleracao-royal, synaplabs, assessoria-royal-2, vagas-royal, royal-lp-teste-b, sistema-royal, pro-plan-system e synapsesales.
  - Verifique o plano do time. O plano Hobby da Vercel é restrito a uso pessoal e não comercial, e o sistema precisa do Pro. Se estiver no Hobby, avise o Ed antes de publicar em produção.
- **Supabase.** Organização "Assessoria Royal" (`tsvycjiznzbrzokoddhr`). Crie um projeto novo, `royal-gestor-trafego`, na região `sa-east-1` (São Paulo).
  - Não tocar no projeto "Assessoria Royal" (`zeciuzvnpjdudmbnxmfl`), que guarda o painel comercial com as exportações do Windsor, nem no "pro-plan-system" (`dfhlfqvxpkxxdgqyitjl`).
  - Confira o limite de projetos ativos do plano gratuito antes de criar.
  - O plano gratuito pausa projetos com pouca atividade no banco durante 7 dias. Os jobs de hora em hora escrevem no banco e evitam isso, mas recomende ao Ed o plano Pro quando o sistema for para produção, por causa de backup e estabilidade.
- **Meta.**
  - A conta de anúncios da própria Royal é `act_1435095083856636` ("BM - Ed Oliveira (Mentor)"). Ela tem campanhas reais da Royal rodando, então só leitura. Nunca crie nada nela sem autorização explícita do Ed por escrito.
  - Para testar escrita, use primeiro `validate_only` (seção 8.1.5). Para testes reais de criação, use uma conta de anúncios sandbox da Meta ou uma conta que o Ed indicar.
  - **O Ed já conectou um acesso à Meta neste ambiente do Claude Code.** Primeiro identifique qual é (servidor MCP oficial `https://mcp.facebook.com/ads`, outro MCP ou token em arquivo de configuração). Use esse acesso apenas para explorar e testar em desenvolvimento. Não copie esse token para o repositório, para a Vercel nem para o banco. Produção usa o token de usuário do sistema da seção 17.1.
- **GoHighLevel.**
  - Use a subconta "Assessoria Royal". O location ID provável é `1xc1DYhRymPkQvA5n1a9`; confirme pela API.
  - As subcontas dos clientes têm workflows de atendimento e o bot de IA "Ana". O sistema não altera nenhum workflow, bot, calendário ou automação existente, em nenhuma subconta.
- **ClickUp.** Espaço "Royal Mind". Não altere listas, status nem automações existentes. Pergunte ao Ed em qual lista os pedidos de criativo devem ser espelhados.
- **Windsor.ai.** O Ed assina o plano de US$ 23 por mês. O sistema não depende dele.

## 8. Integrações

### 8.1 Meta (Marketing API / Graph API)

#### 8.1.1 Autenticação e versão
- Produção usa o **token de usuário do sistema** da BM da Royal (seção 17.1), guardado em `META_SYSTEM_USER_TOKEN`. Esse token não expira e enxerga só os ativos atribuídos a ele.
- Use a versão estável mais recente da Graph API, definida em `META_GRAPH_VERSION`. Não use versão perto de ser descontinuada.
- As permissões esperadas no token (confirme na documentação) são `ads_management`, `ads_read`, `business_management`, `pages_show_list`, `pages_read_engagement`, `pages_manage_ads`, `leads_retrieval` e `instagram_basic`.
- Verifique o nível de acesso do app à Marketing API (Development ou Standard). Se o nível atual limitar as contas de clientes ou a taxa de chamadas, explique ao Ed o que pedir à Meta.
- Respeite os limites de taxa. Leia os cabeçalhos de uso (por exemplo `X-Business-Use-Case-Usage`) e faça backoff quando a Meta devolver erro de limite.

#### 8.1.2 Descoberta de contas
- Liste as contas de anúncio que a BM da Royal enxerga com `/{business_id}/client_ad_accounts` e `/{business_id}/owned_ad_accounts`, onde `business_id` é a BM da Royal em `META_BUSINESS_ID`.
- Na tela do cliente, o gestor escolhe qual conta de anúncio, página do Facebook, conta do Instagram e pixel/dataset pertencem a ele.

#### 8.1.3 Leitura (sincronização de hora em hora)
- **Conta.** Busque em `/act_{id}` os campos `name`, `account_status`, `disable_reason`, `currency`, `timezone_name`, `amount_spent`, `balance`, `spend_cap`, `funding_source_details` e `is_prepay_account`.
  - Investigue como obter o saldo disponível de conta pré-paga (Pix/boleto) no Brasil. Se não houver campo confiável, não invente. Desligue o alerta de saldo e avise o Ed. Os alertas de gasto zero e de status da conta cobrem a ausência dele.
- **Estrutura e status.** Busque campanhas, conjuntos e anúncios com `effective_status`, `configured_status`, orçamentos e, nos anúncios, `ad_review_feedback` e `issues_info`. Nos conjuntos, busque também a informação de fase de aprendizado (`learning_stage_info`, se disponível).
- **Métricas.** Use `/act_{id}/insights` por nível (`campaign`, `adset`, `ad`) com `spend`, `impressions`, `reach`, `frequency`, `clicks`, `ctr`, `cpc`, `cpm`, `actions` e `cost_per_action_type`, para o dia atual, D-1, os últimos 7 dias e o mês.
  - Leads ficam centralizados numa única função, `contarLeads()`. Para formulário instantâneo, use as ações de lead do formulário (por exemplo `onsite_conversion.lead_grouped`; confirme quais `action_type` aparecem nas contas reais). Para mensagens, use a ação de conversa iniciada correspondente. A função escolhe pelo destino da campanha.
- **Histórico de alterações.** Use `/act_{id}/activities` com `since` e `until` e os campos `event_time`, `event_type`, `translated_event_type`, `actor_name`, `object_id`, `object_name`, `object_type`, `extra_data` e `date_time_in_timezone` (confirme). Isso alimenta "o que foi feito hoje".
- **Formulários.** Liste os formulários da página com `/{page_id}/leadgen_forms`.

#### 8.1.4 Escrita (apenas por jobs, sempre PAUSED)
Toda criação segue a ordem abaixo, cada passo é um job idempotente, e cada ID criado é gravado em `objetos_meta` antes do passo seguinte.
1. **Imagens.** Envie para `/act_{id}/adimages` e receba o `image_hash`.
2. **Vídeos.** Envie para `/act_{id}/advideos` (por `file_url` assinado do Supabase Storage ou por upload) e consulte o status até o vídeo ficar pronto. Gere a miniatura.
3. **Formulário.** Se o plano pedir um novo, crie com `/{page_id}/leadgen_forms`, usando o formulário padrão da seção 8.1.7. Formulários não podem ser editados depois, só arquivados (o arquivamento é manual, fora do sistema).
4. **Campanha.** Crie em `/act_{id}/campaigns` com `objective=OUTCOME_LEADS`, `status=PAUSED` e `special_ad_categories=[]`. Se o orçamento for na campanha (CBO), use `daily_budget` em centavos. Se não houver orçamento na campanha, informe `is_adset_budget_sharing_enabled` (confirme a exigência).
5. **Conjuntos.** Crie em `/act_{id}/adsets` com `status=PAUSED`, `optimization_goal=LEAD_GENERATION`, `billing_event=IMPRESSIONS`, `destination_type=ON_AD` (formulário), `promoted_object={page_id}` e `targeting` com:
   - `geo_locations`, usando `custom_locations` (latitude, longitude, raio em km) para o raio em volta da loja e `cities` para cidades (chaves obtidas pela busca de localizações da Meta);
   - `age_min`, `age_max` e gêneros;
   - a flag de público Advantage+ explícita (`targeting_automation.advantage_audience`), que a Meta pode exigir em todo conjunto novo.
   - Verifique se anúncios veiculados no Brasil exigem `regional_regulated_categories` com `BRAZIL_REGULATION` e `regional_regulation_identities` (beneficiário e pagador verificados na BM). Se exigir, leia esses IDs do cadastro da conta do cliente.
6. **Criativo.** Crie em `/act_{id}/adcreatives` com `object_story_spec` contendo `page_id`, a conta do Instagram (campo atual, provavelmente `instagram_user_id`; confirme) e `link_data` (imagem) ou `video_data` (vídeo). Inclua o texto principal, o título, a descrição e o `call_to_action` com `lead_gen_form_id`. Confirme o que a Meta exige hoje no campo `link` para anúncio de cadastro. Desligue os recursos automáticos de criativo pelo `degrees_of_freedom_spec`, com opt-out.
7. **Anúncio.** Crie em `/act_{id}/ads` com `adset_id`, `creative={creative_id}` e `status=PAUSED`.
8. **Ativação.** Só por clique humano, mudando o `status` para `ACTIVE` em campanha, conjunto e anúncio, nessa ordem lógica.

#### 8.1.5 Modos de execução e segurança
- A variável `META_MODO` controla a escrita.
  - `dry_run` monta os payloads e grava, mas não chama a Meta.
  - `validate_only` chama a Meta com `execution_options=["validate_only"]`, para a Meta validar sem criar.
  - `real` cria de verdade, sempre pausado.
- O padrão em desenvolvimento é `validate_only`.
- Antes de executar em `real`, o sistema sempre roda uma validação completa e mostra ao gestor uma tela de pré-visualização com tudo o que será criado (nomes, públicos, raios, verbas, criativos, textos).
- Se um passo falhar no meio, o sistema não desfaz o que já criou (nada é apagado). Ele marca a execução como "parcial", mostra o que foi criado (pausado) e permite retomar do passo que falhou, sem duplicar.

#### 8.1.6 Nomenclatura padrão
- O código do cliente é um apelido curto em maiúsculas, cadastrado por cliente (por exemplo `PORTES`).
- **Campanha** segue `{CODIGO} | LEADS | {DESTINO} | {AAAA-MM}`, por exemplo `PORTES | LEADS | FORM | 2026-12`.
- **Conjunto** segue `{CODIGO} | {PUBLICO} | {GEO}`, por exemplo `PORTES | ABERTO 25-60 | RAIO 15KM LOJA`.
- **Anúncio** segue `{CODIGO} | {VIDEO ou IMAGEM} | {NOME DO CRIATIVO} | V{n}`, por exemplo `PORTES | VIDEO | COZINHA PLANEJADA | V1`.
- O padrão fica editável em Configurações, e o código centraliza a geração de nomes numa função testada.

#### 8.1.7 Estrutura padrão inicial (template editável pela diretoria)
- Uma campanha de cadastro (`OUTCOME_LEADS`) com orçamento na campanha (CBO) e lance de menor custo.
- **Conjunto 1.** Raio em volta da loja, usando o raio padrão do cliente (sugestão de 15 km), idade de 25 a 60 anos, todos os gêneros e público Advantage+ desligado.
- **Conjunto 2.** As cidades estratégicas definidas no onboarding, quando houver.
- **Posicionamentos** automáticos.
- **Anúncios.** Os criativos aprovados, até 6 por conjunto.
- **Formulário padrão** com maior intenção (etapa de revisão antes de enviar) e as perguntas:
  - nome completo;
  - telefone (WhatsApp);
  - cidade;
  - ambiente desejado (cozinha, quarto, closet, sala, banheiro, apartamento ou casa completa, outro);
  - faixa de investimento (até R$ 10 mil, de R$ 10 mil a R$ 30 mil, de R$ 30 mil a R$ 60 mil, de R$ 60 mil a R$ 100 mil, acima de R$ 100 mil);
  - prazo para fazer (o quanto antes, em até 3 meses, de 3 a 6 meses, só pesquisando).
- O formulário exige o link da política de privacidade do cliente, que é um campo obrigatório no cadastro do cliente.
- Este template é um ponto de partida. A diretoria vai ajustar, então ele mora no banco e não no código.

### 8.2 Tactiq (transcrições)
- O Tactiq não tem API REST pública. O acesso é pelo **servidor MCP remoto** `https://mcp.tactiq.io`, com OAuth 2.1 (login no navegador, PKCE, escopos `mcp:meetings:*`) e sem chave fixa.
- Transcrições completas e resumos exigem um assento do plano Team do Tactiq. Há limite por usuário de cerca de 10 transcrições completas por hora.
- **Implementação**
  1. Na tela "Integrações", cada usuário clica em "Conectar Tactiq". O sistema faz o fluxo OAuth do MCP (descoberta de metadados, registro dinâmico de cliente se o servidor suportar, PKCE) usando o `OAuthClientProvider` do SDK de MCP, e guarda os tokens criptografados por usuário.
  2. As ferramentas são descobertas em tempo de execução com `tools/list`, sem fixar nomes no código. Os nomes esperados, só como referência, são `list_recent_meetings`, `search_meetings`, `get_meeting`, `get_transcript`, `get_transcript_excerpts`, `list_meeting_artifacts` e `get_meeting_artifact`.
  3. Um job a cada 30 minutos (das 8h às 21h) busca reuniões novas dos usuários conectados. Reuniões com "Onboarding" ou "Alinhamento" no título, ou com o nome do cliente, viram uma sugestão de vínculo. O gestor confirma qual cliente é antes de processar.
- **Plano B, obrigatório desde o primeiro dia da fase 2.** O gestor pode colar a transcrição ou enviar um arquivo (.txt, .docx, .pdf) na tela da reunião. O fluxo de plano funciona igual.
- Se o OAuth do Tactiq não aceitar um cliente de fora do Claude (por exemplo, sem registro dinâmico de cliente), registre em `docs/DECISOES.md`, avise o Ed e siga com o plano B. Isso não bloqueia a entrega.

### 8.3 Anthropic (IA)
- Use o SDK `@anthropic-ai/sdk` com a chave em `ANTHROPIC_API_KEY`.
- **Modelos** em variáveis de ambiente (confirme os IDs na página oficial de modelos antes de usar):
  - `ANTHROPIC_MODELO_PADRAO=claude-sonnet-5-5` para resumos, copies e relatórios;
  - `ANTHROPIC_MODELO_AVANCADO=claude-opus-5-5` para extrair o plano da transcrição e gerar o plano de execução.
- **Saídas estruturadas.** Toda chamada que precisa de dados devolve JSON forçado por uma ferramenta com `input_schema` e `tool_choice` apontando para ela (ou pelas saídas estruturadas da API, se a versão atual do SDK suportar). Toda saída é validada com zod. Se a validação falhar, faça uma nova tentativa com o erro no contexto e, depois de 2 falhas, marque a execução como erro e avise o gestor.
- Registre em `execucoes_ia` o prompt resumido, a saída, os tokens de entrada e saída, o custo estimado, o tempo e quem disparou.
- Use cache de prompt para os prompts de sistema longos, se disponível.
- Trate erros de sobrecarga e de limite com backoff e defina um timeout por chamada.
- Os prompts de sistema ficam em arquivos versionados (`lib/ia/prompts/*.md`) com testes de contrato (schema) e exemplos.

### 8.4 GoHighLevel e WhatsApp
- **API.** Use a API v2 do GHL (`https://services.leadconnectorhq.com`) com o token de **integração privada** da subconta Assessoria Royal (`GHL_TOKEN`) e o cabeçalho de versão exigido (confirme o valor atual).
- **Escopos esperados:** leitura e escrita de contatos, leitura de campos personalizados, leitura de workflows e escrita de mensagens de conversa (confirme os nomes).
- **Contato.** Cada cliente da Royal é um contato na subconta Assessoria Royal (`ghl_contact_id` no cadastro do cliente). O sistema busca o contato pelo telefone e sugere o vínculo. Se ele não existir, cria com upsert depois de confirmação.
- **Envio (método principal).** O sistema grava o texto no campo personalizado do contato (`resumo_diario`, `aviso_cliente` ou `relatorio_semanal`) e coloca o contato no workflow correspondente (`/contacts/{contactId}/workflow/{workflowId}`).
  - Cada workflow, criado pelo Ed no GHL (seção 17.3), envia a mensagem pelo canal de WhatsApp da subconta.
  - Assim o canal, o número e os templates ficam com a Royal, e o código não precisa mudar se o número mudar.
- **Envio direto (alternativo).** Envio pela API de mensagens de conversa (`POST /conversations/messages` com tipo WhatsApp), que só funciona dentro da janela de 24h da última mensagem do cliente.
- **Regra da API oficial do WhatsApp.** Fora da janela de 24h, só sai mensagem por template aprovado, e variável de template não aceita quebra de linha, tabulação nem mais de quatro espaços seguidos.
  - Por isso todo texto é gerado em duas versões. O `texto_whatsapp` tem várias linhas. O `texto_compacto` tem uma linha só, até 900 caracteres, sem quebras, para uso em template.
  - O workflow do GHL escolhe qual usar.
- **Plano B de envio.** Em toda mensagem existe o botão "Enviar pelo meu WhatsApp". Ele abre `https://wa.me/{telefone}?text={texto codificado}` para o gestor mandar manualmente, e o sistema marca a mensagem como "enviada manualmente".
- **Notificações à equipe por WhatsApp (opcional).** Os membros da equipe são contatos com a tag `equipe-sistema`, e existe um workflow "Sistema | Notificação equipe". Esse canal só é usado para alertas críticos e altos.

### 8.5 ClickUp (espelho dos pedidos de criativo)
- Use a API v2 com o token pessoal em `CLICKUP_TOKEN`. Por padrão a integração vem desligada (`CLICKUP_SYNC=false`) até o Ed informar a lista.
- **Ao criar o pedido de criativo**, o sistema cria a tarefa na lista configurada com título, cliente, formato, quantidade, prazo, o link do pedido no sistema e o responsável.
- **O upload acontece só no sistema.** Quando o editor sobe os arquivos, o sistema move a tarefa para o status equivalente a "em revisão". Quando o gestor aprova, move para o status equivalente a "concluído". O mapeamento de status é configurável.
- **Webhook do ClickUp** (opcional, fase 3) para refletir mudanças de status feitas direto no ClickUp, com verificação de assinatura.
- A fonte da verdade é sempre o sistema.

### 8.6 Fora do escopo da versão 1
- Google Ads (deixe o campo `plataforma` no modelo para o futuro).
- Portal do cliente.
- Pagamentos.
- Edição de workflows do GHL.
- Bot de atendimento.

## 9. Modelo de dados (Postgres / Supabase)

Todas as tabelas têm `id uuid`, `criado_em`, `atualizado_em` e RLS ativa. Nomes podem ser ajustados para o padrão que você adotar, mas o conteúdo abaixo é obrigatório.

- **`perfis`** guarda o `id` do auth, `nome`, `email`, `papel` (admin, gestor_trafego, cs, editor), `whatsapp`, `ghl_contact_id` e `ativo`.
- **`clientes`**
  - **Identificação e endereço.** `nome_fantasia`, `codigo` (apelido da nomenclatura), `cidade`, `uf`, `endereco_loja`, `latitude`, `longitude` e `raio_padrao_km`.
  - **Canais e links.** `instagram`, `site` e `politica_privacidade_url`.
  - **Responsáveis e situação.** `gestor_trafego_id`, `cs_id`, `programa` (nome do programa contratado, sem valor), `status` (onboarding, ativo, pausado, encerrado), `data_inicio` e `data_proxima_reuniao_mensal`.
  - **Escopo e metas.** `criativos_mes_contratados`, `verba_diaria_brl`, `cpl_alvo_brl` e `leads_mes_meta`.
  - **Contato e mensagens.** `contato_nome`, `contato_whatsapp`, `ghl_contact_id`, `envio_resumo_automatico` (false), `dias_resumo` (padrão segunda a sexta) e `cliente_aprova_criativo` (false).
  - **Texto livre.** `observacoes`.
  - **Sem nenhum campo de valor de contrato.**
- **`briefings_cliente`** guarda `cliente_id`, `diferenciais`, `tempo_mercado`, `projetos_entregues`, `garantia`, `fabrica_propria`, `cidades_atendidas`, `perfil_cliente_ideal`, `ambientes_foco`, `provas` (depoimentos e cases), `restricoes` (o que não pode ser dito) e `links_fotos`.
- **`contas_meta`** guarda `cliente_id`, `ad_account_id`, `page_id`, `instagram_user_id`, `dataset_id`, `formulario_padrao_id`, `moeda`, `fuso`, `beneficiario_id`, `pagador_id`, `status_acesso` (jsonb) e `verificado_em`.
- **`checklist_acessos`** guarda `cliente_id`, `item`, `status` (pendente, ok, erro), `detalhe`, `verificado_automaticamente` e `verificado_em`.
- **`reunioes`** guarda `cliente_id`, `tipo` (onboarding, mensal, outra), `data`, `origem` (tactiq, colada, arquivo), `tactiq_meeting_id`, `transcricao` (texto), `status_processamento` e `criada_por`.
- **`planos_campanha`** guarda `cliente_id`, `reuniao_id`, `versao`, `status` (rascunho, validado, em_execucao, concluido, descartado), `dados` (jsonb validado pelo schema da seção 12.1), `evidencias` (jsonb), `campos_incertos`, `validado_por` e `validado_em`.
- **`pedidos_criativo`** guarda `cliente_id`, `plano_id`, `formato` (video, imagem), `quantidade`, `formato_copy`, `copy_aprovada` (jsonb), `referencias`, `editor_id`, `prazo`, `status` (rascunho, aguardando_editor, em_producao, entregue, em_revisao, aprovado, reprovado, no_ar), `rodada`, `clickup_task_id` e `comentarios`.
- **`criativos`** guarda `pedido_id`, `cliente_id`, `arquivo_path` (Storage), `tipo`, `proporcao`, `duracao_s`, `versao`, `status` (em_revisao, aprovado, reprovado), `motivo_reprovacao`, `aprovado_por`, `meta_image_hash`, `meta_video_id` e `meta_ad_id`.
- **`execucoes_ia`** guarda `tipo` (plano, copy, plano_execucao, resumo, relatorio, pauta, feedback), `cliente_id`, `entrada` (jsonb resumido, sem segredos), `saida`, `modelo`, `tokens_entrada`, `tokens_saida`, `custo_estimado_usd`, `duracao_ms`, `status`, `erro` e `disparado_por`.
- **`execucoes_meta`** guarda `cliente_id`, `plano_id`, `modo` (dry_run, validate_only, real), `status` (pendente, rodando, concluida, parcial, erro), `passos` (jsonb), `iniciada_por`, `ativada_por` e `ativada_em`.
- **`objetos_meta`** guarda `cliente_id`, `tipo` (campaign, adset, ad, creative, image, video, form), `meta_id`, `nome`, `status`, `criado_pelo_sistema`, `execucao_id` e `payload` (sem segredos).
- **`alteracoes_conta`** é o cache do histórico de alterações, com `cliente_id`, `event_time`, `event_type`, `descricao_original`, `descricao_cliente` (tradução simples), `ator`, `objeto_tipo`, `objeto_nome` e `extra`.
- **`metricas`** guarda `cliente_id`, `data`, `nivel`, `objeto_id`, `objeto_nome`, `investimento`, `impressoes`, `alcance`, `frequencia`, `cliques`, `ctr`, `cpc`, `cpm`, `leads`, `cpl` e `bruto` (jsonb). Use um índice único por cliente, data, nível e objeto.
- **`notas_gestor`** guarda `cliente_id`, `data`, `texto` e `autor_id`.
- **`mensagens_cliente`** guarda `cliente_id`, `tipo` (resumo_diario, aviso_no_ar, relatorio_semanal), `data_ref`, `dados` (números usados), `texto_whatsapp`, `texto_compacto`, `status` (rascunho, aprovado, enviado, enviado_manual, erro, descartado), `aprovado_por`, `enviado_em`, `canal` e `erro`.
- **`feedbacks_semanais`** guarda `cliente_id`, `semana`, `status_cor` (verde, amarelo, vermelho), `justificativa`, `sugerido_pela_ia` e `confirmado_por`.
- **`notificacoes`** guarda `usuario_id`, `cliente_id`, `tipo`, `severidade` (critica, alta, media, info), `titulo`, `mensagem`, `link`, `lida`, `resolvida`, `chave_dedupe` e `enviada_whatsapp`.
- **`jobs`** guarda `tipo`, `payload`, `status`, `tentativas`, `max_tentativas`, `proxima_execucao`, `chave_idempotencia` (única), `erro` e `travado_ate`.
- **`auditoria`** guarda `usuario_id`, `acao`, `entidade`, `entidade_id`, `antes`, `depois` e `contexto`.
- **`integracoes_usuario`** guarda `usuario_id`, `provedor` (tactiq), os tokens criptografados, `expira_em` e `status`.
- **`configuracoes`** é chave e valor em jsonb, com horários, SLAs, limites de alertas, templates de mensagem, nomenclatura, estrutura padrão, formulário padrão, dias de envio e modo de envio.
- **`biblioteca_formatos`** guarda `nome`, `descricao`, `estrutura` (passos do roteiro ou layout), `exemplo`, `tipo` (video, imagem, ambos) e `ativo`. Já vem com os 11 formatos da seção 12.2.

Criptografe os tokens com AES-256-GCM no nível da aplicação, usando `CHAVE_CRIPTOGRAFIA` (32 bytes em base64). O Storage tem o bucket privado `criativos`, acessado por URLs assinadas de curta duração.

## 10. Telas

1. **Início (gestor).**
   - Cards de alertas abertos por severidade, resumos do dia aguardando aprovação, criativos aguardando avaliação, onboardings em andamento com dias restantes e tarefas da semana (relatório de segunda e feedback de sexta).
   - Atalho "Aprovar resumos".
2. **Clientes.**
   - Lista com semáforo (verde, amarelo, vermelho), status, gasto de hoje, leads de hoje, CPL de 7 dias contra o alvo, último resumo enviado e gestor.
   - Filtros por gestor e por status.
3. **Cliente (abas).**
   - **Visão geral.** Números de hoje, de 7 dias e do mês, gráfico de 30 dias (investimento, leads e CPL), e campanhas, conjuntos e anúncios com status e reprovações.
   - **Histórico de alterações.** Linha do tempo das alterações e das notas do gestor.
   - **Onboarding.** Checklist de acessos com o botão "Verificar acessos agora".
   - **Reuniões.**
   - **Planos.**
   - **Criativos.**
   - **Execuções.** Montagens de campanha e IA.
   - **Mensagens.** Resumos, avisos e relatórios.
   - **Cadastro e briefing.**
   - **Configurações do cliente.**
4. **Reunião.** Vincular reunião do Tactiq ou colar/enviar transcrição, botão "Gerar plano" e acompanhamento do processamento.
5. **Plano de Campanha.**
   - Formulário editável com tudo que a IA extraiu. Cada campo mostra o trecho da transcrição que serve de evidência, os campos incertos ficam destacados, e há a pré-visualização da estrutura com os nomes gerados.
   - Botões "Validar plano" e "Gerar copies".
6. **Copies.** Para cada criativo pedido, o formato da biblioteca, o gancho, o roteiro ou layout, o texto principal, o título, a descrição e o CTA, com edição e o botão "Aprovar e enviar ao editor".
7. **Fila de criativos (kanban).**
   - Colunas aguardando editor, em produção, entregue/em revisão, aprovado, reprovado e no ar.
   - O editor vê só os pedidos dele e faz o upload ali.
   - O gestor aprova ou reprova cada arquivo, com comentário obrigatório na reprovação.
8. **Montar campanhas.**
   - Pré-visualização completa do que será criado, com os resultados de `validate_only`, e o botão "Criar na conta (pausado)".
   - Progresso por passo, com links diretos para o Gerenciador de Anúncios.
   - Checklist pré-ativação (lead de teste confirmado, formulário certo, orçamento certo, raio certo).
   - Botão "Ativar campanhas" com confirmação digitada (o gestor digita o código do cliente).
   - Depois da ativação, o botão "Avisar cliente".
9. **Resumos do dia.**
   - Lista de clientes com o rascunho editável, os números usados à mostra e a nota do gestor (campo rápido).
   - Botões "Aprovar", "Aprovar todos os revisados", "Pular hoje" e "Enviar pelo meu WhatsApp".
10. **Notificações.** Central com filtros, marcar como lida e resolver.
11. **Relatórios.** Relatório semanal (segunda) e feedback interno (sexta).
12. **Reuniões mensais.** Agenda por cliente, pauta gerada, transcrição e plano do próximo mês.
13. **Diretoria (admin).**
    - Visão de todos os gestores, clientes por status, SLAs estourados e onboardings acima de 10 dias.
    - Clientes vermelhos, custo de IA do mês e saúde das integrações (último sucesso e último erro de cada uma).
14. **Configurações (admin).** Usuários e convites, integrações, padrões (estrutura, nomenclatura, formulário), horários e dias, limites de alertas, templates de mensagem, biblioteca de formatos e modo de envio.

## 11. Agendamentos

O Brasil está sem horário de verão (America/Sao_Paulo = UTC−3). Cron da Vercel roda em UTC. Se o recurso Schedules com fuso estiver disponível, prefira usá-lo e agende direto em America/Sao_Paulo. Todos os jobs leem a configuração em tempo de execução, por exemplo para checar se hoje é dia de envio daquele cliente. Todos os endpoints de agendamento exigem o segredo `CRON_SECRET` (confirme o cabeçalho que a Vercel envia).

| Rotina | Horário (Brasília) | Cron em UTC |
|---|---|---|
| Worker da fila de jobs | A cada minuto | `* * * * *` |
| Sincronizar contas, status, métricas do dia e histórico, e avaliar alertas | De hora em hora, das 7h às 22h | `0 10-23,0,1 * * *` |
| Fechamento de métricas de D-1 e limpeza | 3h | `0 6 * * *` |
| Buscar reuniões novas no Tactiq | A cada 30 min, das 8h às 21h | `*/30 11-23,0 * * *` |
| Gerar rascunhos dos resumos diários | 18h | `0 21 * * *` |
| Enviar resumos aprovados ou automáticos | 18h30 (e a cada 15 min até 20h30 para os aprovados depois) | `*/15 21-23 * * *` |
| Alertar resumos pendentes | 20h | `0 23 * * *` |
| Gerar relatórios semanais | Segunda, 8h | `0 11 * * 1` |
| Gerar rascunho do feedback interno | Sexta, 14h | `0 17 * * 5` |
| Pautas das reuniões mensais do dia seguinte | 8h, todo dia | `0 11 * * *` |

## 12. Uso da IA

### 12.1 Plano de Campanha a partir da transcrição (modelo avançado)
- **Entrada.** A transcrição, o cadastro e o briefing do cliente, a estrutura padrão e as regras de negócio.
- **Regras do prompt**
  1. Extraia só o que foi dito. Cada decisão vem com o trecho da transcrição que a sustenta.
  2. O que não foi dito vai para `campos_incertos` e recebe o valor da estrutura padrão, marcado como padrão.
  3. Nunca invente cidade, raio, verba ou quantidade.
  4. Quando a transcrição citar números de verba de anúncio, use-os. Se citar valor de contrato, ignore e não registre.
- **Schema de saída (zod)**

```ts
const PlanoCampanha = z.object({
  destino: z.enum(["FORMULARIO_INSTANTANEO", "WHATSAPP", "SITE"]),
  justificativa_destino: z.string().optional(),
  verba_diaria_brl: z.number().positive().nullable(),
  orcamento_no_nivel: z.enum(["CAMPANHA", "CONJUNTO"]),
  publico: z.object({
    idade_min: z.number().int().min(18).max(65),
    idade_max: z.number().int().min(18).max(65),
    generos: z.enum(["todos", "mulheres", "homens"]),
    interesses_sugeridos: z.array(z.string()),
    advantage_audience: z.boolean(),
    observacoes: z.string().optional(),
  }),
  localizacoes: z.array(z.object({
    tipo: z.enum(["RAIO_LOJA", "CIDADE", "REGIAO"]),
    descricao: z.string(),
    raio_km: z.number().positive().optional(),
    cidade: z.string().optional(),
    uf: z.string().length(2).optional(),
    prioridade: z.enum(["principal", "secundaria"]),
  })).min(1),
  estrutura: z.object({
    campanhas: z.number().int().min(1),
    conjuntos: z.array(z.object({
      nome_publico: z.string(),
      indices_localizacoes: z.array(z.number().int()),
      verba_diaria_brl: z.number().positive().optional(),
    })).min(1),
    anuncios_video: z.number().int().min(0),
    anuncios_imagem: z.number().int().min(0),
  }),
  formulario: z.object({
    usar_padrao: z.boolean(),
    perguntas_extras: z.array(z.string()),
    maior_intencao: z.boolean(),
  }),
  metas: z.object({
    cpl_alvo_brl: z.number().positive().nullable(),
    leads_mes: z.number().int().positive().nullable(),
  }),
  ideias_criativos: z.array(z.object({
    formato: z.enum(["VIDEO", "IMAGEM"]),
    ideia: z.string(),
  })),
  pontos_de_atencao: z.array(z.string()),
  evidencias: z.array(z.object({ campo: z.string(), trecho: z.string() })),
  campos_incertos: z.array(z.string()),
});
```

- **Validações do código depois da IA**
  - Coordenadas da loja preenchidas quando houver `RAIO_LOJA`. Se faltarem, o gestor confirma o endereço e o código busca a coordenada.
  - Soma de anúncios dentro do limite mensal.
  - Idade mínima menor ou igual à máxima.
  - Índices de localização válidos.

### 12.2 Copies e roteiros (modelo padrão)
- **Entrada.** O plano validado, o briefing do cliente, os formatos escolhidos da `biblioteca_formatos`, as regras de linguagem e de política.
- **Saída por criativo.** Formato da biblioteca, gancho (headline do estático ou primeiros 3 segundos do vídeo), roteiro (cenas com tempo, no vídeo) ou layout (headline, subheadline, elementos visuais, no estático), texto principal, título, descrição, CTA e observações para o editor.
- **Regras**
  - Linguagem simples, de conversa, para o consumidor final da região.
  - Sem "metro linear".
  - Sem preço não autorizado.
  - Sem afirmação sobre atributo pessoal.
  - Vídeo de até 10 segundos ou até 60 segundos.
  - Variar os formatos entre os criativos do mesmo cliente.
  - Não repetir a mesma copy de outro cliente (verifique semelhança com copies recentes de outros clientes e avise).
- **Biblioteca inicial (11 formatos para criativos de clientes).** Dor e Solução, Antes e Depois, Erro Comum, Bastidores da Fábrica (só se `fabrica_propria`), Prova Social, Oferta Direta, Institucional (quem somos), Oferta com Preço (só com autorização), Segmentado por Cidade, Por que nos Escolher e Case de Projeto Entregue.
- Crie a estrutura de cada formato com uma descrição curta. A diretoria completa os exemplos e importa as copies validadas que já tem pela tela de Configurações.

### 12.3 Plano de execução para montar campanhas (modelo avançado mais código)
- A IA recebe o plano validado, os criativos aprovados (com tipo, nome e copy), a conta Meta do cliente e o template, e devolve um **plano de execução em JSON** (campanha, conjuntos, anúncios, qual criativo vai em qual conjunto, textos finais e nomes).
- O código valida esse JSON com zod e com regras determinísticas (nomes no padrão, status PAUSED, verbas em centavos, limites de quantidade, todos os criativos aprovados usados ou justificados).
- **Quem chama a Meta é o código, nunca a IA diretamente.** A IA nunca tem ferramenta de escrita na Meta. Isso garante que nada fuja das regras.

### 12.4 Resumo diário, relatório semanal, feedback e pauta (modelo padrão)
- **Os números entram pelo código**, nunca pela IA. A IA só escreve as frases do "o que fizemos", a leitura do dia (opcional, uma frase) e o "próximo passo".
- Depois de gerar, um verificador do código confere que nenhum número diferente dos dados aparece no texto da IA. Se aparecer, o texto é gerado de novo ou cai no template sem IA.

## 13. Resumo diário (especificação completa)

### 13.1 Dados
- **"O que fizemos hoje"**
  - Entram as alterações do dia em `alteracoes_conta`, das 00h até a hora da geração, no fuso da conta, já traduzidas para frases simples por um mapa `event_type` para frase. Por exemplo, criação de anúncio vira "Subimos o anúncio X", status pausado vira "Pausamos o anúncio X", mudança de orçamento vira "Ajustamos o orçamento da campanha".
  - Entra também a nota do gestor do dia.
  - Eventos sem tradução no mapa são resumidos pela IA ou ignorados quando forem automáticos da Meta.
  - Agrupe eventos repetidos.
- **"Como foram as campanhas"** traz, de hoje até a hora da geração, investimento, leads, custo por lead e melhor anúncio (o que mais trouxe lead; no empate, o menor CPL). Também calcula a média dos últimos 7 dias para dar contexto, que só aparece no texto quando for relevante.
- **Alertas abertos** do cliente vão só para o gestor, nunca para o cliente.

### 13.2 Texto padrão (multilinha)

```
📊 *Resumo do dia | {nome_fantasia} | {dd/mm}*

*O que fizemos hoje*
✅ {item 1}
⏸️ {item 2}
🔎 {item 3}

*Como foram as campanhas* (até as {HH}h)
💰 Investimento R$ {investimento}
📥 {leads} leads
💲 Custo por lead R$ {cpl}
🏆 Melhor anúncio "{nome_amigavel_anuncio}"

*Próximo passo*
{proximo_passo}
```

- No dia sem alteração, o "o que fizemos" diz que a conta foi monitorada e explica em uma frase por que nada foi alterado (por exemplo, a fase de aprendizado).
- Com zero lead, o texto não esconde. Ele diz o número e o que está sendo feito.
- Com o custo por lead indefinido (0 leads), a linha mostra "ainda sem leads hoje".
- O nome do anúncio aparece no formato amigável, sem o código de nomenclatura.
- Emojis com moderação. Sem jargão.

### 13.3 Versão compacta
Uma linha, até 900 caracteres, sem quebras, por exemplo "Resumo de hoje ({dd/mm}): subimos 2 anúncios novos e mantivemos o orçamento. Investimento R$ 48,20, 6 leads, custo por lead R$ 8,03. Próximo passo: acompanhar os anúncios novos por 48h."

### 13.4 Fluxo
1. Às 18h o sistema gera os rascunhos de todos os clientes ativos no dia de envio e notifica o gestor ("12 resumos para aprovar").
2. O gestor revisa, edita se quiser, adiciona nota e aprova (um por um, ou "aprovar todos os revisados").
3. Os aprovados são enviados no ciclo seguinte de envio. Clientes com `envio_resumo_automatico=true` recebem às 18h30 sem aprovação, a menos que o gestor tenha bloqueado ou editado.
4. Às 20h, os pendentes geram alerta para o gestor e para o admin. Depois de 20h30 nada é enviado e o resumo fica "descartado", com registro.
5. Todo envio grava status e erro. Em caso de erro, o botão "Enviar pelo meu WhatsApp" fica em destaque.

## 14. Alertas (padrões configuráveis)

Cada alerta tem severidade, destinatários e chave de deduplicação (um por tipo, objeto e dia), e se resolve sozinho quando a condição some.

| Alerta | Condição padrão | Severidade | Para quem |
|---|---|---|---|
| Conta com problema | `account_status` diferente de ativo (pagamento pendente, desativada etc.) | Crítica | Gestor e admin |
| Anúncio reprovado ou com problema | `effective_status` reprovado ou com `issues_info` | Alta | Gestor |
| Sem gasto | Conta que deveria rodar com gasto zero até as 14h | Alta | Gestor |
| Sem leads | 0 leads nas últimas 48h com gasto maior que zero | Alta | Gestor |
| CPL alto | CPL de ontem acima de 1,5 vez o alvo (ou da média de 7 dias, sem alvo) | Média | Gestor |
| Frequência alta | Frequência de 7 dias acima de 3 | Média | Gestor |
| Saldo baixo | Saldo pré-pago menor que 3 dias de verba (só se houver campo confiável) | Alta | Gestor |
| Criativo entregue | Editor subiu arquivos | Info | Gestor |
| Pedido atrasado | Pedido de criativo passou do SLA | Média | Gestor, editor e admin |
| Plano não validado | 24h depois da reunião | Média | Gestor |
| Resumos pendentes | Às 20h | Média | Gestor e admin |
| Onboarding atrasado | Cliente em onboarding há mais de 10 dias | Alta | Admin |
| Reunião mensal | Sem reunião mensal há mais de 30 dias | Média | Gestor e CS |
| Integração com erro | Falha repetida da Meta, do Tactiq, do GHL ou do ClickUp, ou token expirando | Crítica | Admin |
| Cliente vermelho | Feedback de sexta vermelho | Alta | Admin |

Alertas críticos e altos podem ir também por WhatsApp para a equipe (seção 8.4) e por e-mail (opcional, desligado por padrão).

## 15. Segurança, privacidade e auditoria

- RLS por papel e por atribuição (o gestor só vê os clientes dele, e o admin vê todos), com testes automatizados de RLS.
- Tokens criptografados no banco. Segredos só em variáveis de ambiente do servidor.
- Endpoints de agendamento protegidos por `CRON_SECRET` e webhooks com verificação de assinatura.
- Logs sem tokens, sem transcrição completa e sem dados pessoais de leads.
- Auditoria de toda ação de escrita externa e de toda ativação, aprovação e envio.
- Leads dos clientes (nome e telefone) não são armazenados pelo sistema na versão 1. Os leads ficam no GHL de cada cliente.
- Política de retenção configurável para as transcrições (padrão de 180 dias).
- Valor de contrato nunca entra (seção 0.2, regra 5).

## 16. Fases de entrega e critérios de aceite

### Fase 0. Fundação e verificação
1. Repositório, projeto Supabase, projeto Vercel, CI no GitHub Actions (typecheck, lint, testes), `CLAUDE.md`, `docs/ESPECIFICACAO.md`, `docs/DECISOES.md` e `.env.example`.
2. Auth com convites, os quatro papéis, layout com a identidade Royal, tela de Configurações básica e tela de Integrações mostrando o status de cada uma.
3. Tabelas, RLS, Storage e fila de jobs com o worker.
4. **Relatório de verificação das integrações**, entregue ao Ed:
   - o token da Meta lista as contas da BM e quais permissões tem;
   - se o servidor MCP do Tactiq aceita OAuth de um app externo;
   - se o token do GHL acessa a subconta e os campos;
   - qual é o plano da Vercel;
   - qual é o limite de projetos do Supabase.

**Aceite.** Login funciona com os quatro papéis e a RLS foi testada. Deploy de preview está no ar. O relatório de verificação foi entregue. Nenhum recurso existente foi alterado.

### Fase 1. Visão da BM, alertas e resumo diário
1. Cadastro de clientes e briefing, com vínculo da conta de anúncio, página, Instagram e dataset, escolhidos da lista que a API devolve.
2. Sincronização de hora em hora (status, métricas, histórico) e fechamento de D-1.
3. Telas Início, Clientes, Cliente (Visão geral e Histórico) e Notificações.
4. Motor de alertas da seção 14.
5. Resumo diário completo (seção 13) com envio pelo GHL em `MODO_ENVIO=teste` e o plano B do wa.me.
6. Notas do gestor.

**Aceite**
- Com pelo menos 3 contas reais, os números do painel batem com o Gerenciador de Anúncios no mesmo período (diferença só por atraso de atualização da Meta).
- Os resumos de teste chegam no contato de teste.
- Os alertas disparam em cenários simulados nos testes.
- O Ed aprova o texto do resumo.

### Fase 2. Onboarding, criativos e montagem com IA
1. Checklist de acessos com verificação automática.
2. Reuniões, com Tactiq (OAuth) e com o plano B de colar ou enviar arquivo.
3. Plano de Campanha com IA, evidências e validação.
4. Copies com IA e aprovação.
5. Pedidos de criativo, fila do editor, upload e aprovação, com o espelho no ClickUp quando a lista estiver configurada.
6. Montagem de campanhas, com plano de execução pela IA, validação, `validate_only`, criação pausada, retomada de execução parcial, checklist pré-ativação, ativação humana e aviso ao cliente.

**Aceite**
- Um onboarding completo de ponta a ponta numa conta de teste (sandbox ou indicada pelo Ed), com tudo criado pausado e nomes no padrão.
- A ativação só acontece com confirmação.
- O lead de teste é exigido.
- Nenhum objeto é duplicado ao repetir uma execução.

### Fase 3. Rotina completa
1. Reunião mensal (pauta, transcrição e plano do próximo mês voltando para os pedidos de criativo).
2. Relatório semanal de segunda e feedback de sexta.
3. Painel da diretoria, custos de IA e saúde das integrações.
4. Webhook do ClickUp.
5. Ajustes de uso pedidos pelo Ed.

**Aceite.** Uma semana real de uso pelo gestor com pelo menos 5 clientes, sem erro bloqueante.

## 17. O que o Ed precisa providenciar (mostre estes guias quando precisar)

Nunca peça para o Ed colar chave ou token no chat. Ele mesmo coloca cada valor nas variáveis de ambiente da Vercel (Settings, Environment Variables) e no `.env.local` da máquina dele.

### 17.1 Token de usuário do sistema da Meta
1. Em developers.facebook.com, confirmar ou criar um app do tipo Business ligado à BM da Royal, com a Marketing API adicionada.
2. Em business.facebook.com, abrir as Configurações do negócio da BM da Royal (a que tem acesso de parceiro às contas dos clientes).
3. Em Usuários, Usuários do sistema, adicionar um usuário chamado "Sistema Royal" com função de administrador.
4. Atribuir a esse usuário os ativos dos clientes. Nas contas de anúncio, gerenciar campanhas. Nas páginas, criar anúncios e acessar leads. Nos pixels/datasets, usar.
5. Clicar em Gerar novo token, escolher o app, escolher a validade "nunca expira" e marcar as permissões da seção 8.1.1.
6. Copiar o token para `META_SYSTEM_USER_TOKEN` na Vercel e no `.env.local`. Anotar o ID da BM em `META_BUSINESS_ID`, e o ID e o segredo do app em `META_APP_ID` e `META_APP_SECRET`.
7. A cada cliente novo, atribuir os ativos dele ao "Sistema Royal" (o checklist de acessos verifica isso).

### 17.2 Chave da Anthropic
Em platform.claude.com, na página de API keys, clicar em Create key, dar o nome "Sistema Royal" e definir a validade. A chave começa com `sk-ant-` e só aparece uma vez. Colocar em `ANTHROPIC_API_KEY` e adicionar crédito na área de cobrança do Console.

### 17.3 GoHighLevel (subconta Assessoria Royal)
1. Criar uma integração privada com os escopos da seção 8.4 e colocar o token em `GHL_TOKEN` e o location ID em `GHL_LOCATION_ID`.
2. Criar os campos personalizados de contato (texto longo) `resumo_diario`, `resumo_diario_compacto`, `aviso_cliente`, `relatorio_semanal` e `notificacao_equipe`. Se o token tiver escopo para isso, o sistema cria esses campos sozinho. Senão, o Ed cria.
3. Criar quatro workflows novos, sem alterar os existentes, cada um com uma única ação de envio de WhatsApp usando o campo correspondente. Os nomes são "Sistema | Resumo diário", "Sistema | Aviso anúncios no ar", "Sistema | Relatório semanal" e "Sistema | Notificação equipe". Copiar os IDs para as variáveis da seção 18.
4. Cadastrar um contato de teste (o WhatsApp do próprio Ed) e colocar o ID em `CONTATO_TESTE_GHL_ID`.

### 17.4 ClickUp
Gerar o token pessoal (Configurações, Apps) e colocar em `CLICKUP_TOKEN`. Informar o ID do workspace e o ID da lista dos pedidos de criativo.

### 17.5 Tactiq
Garantir assento do plano Team para quem grava as reuniões. Cada usuário conecta o próprio Tactiq na tela de Integrações.

### 17.6 Vercel e domínio
Confirmar o plano Pro, informar o subdomínio (sugestão `gestor.` mais o domínio da Royal) e apontar o DNS conforme a Vercel indicar.

## 18. Variáveis de ambiente (`.env.example`)

Ver o arquivo `.env.example` na raiz do repositório (mantido atualizado).

## 19. Qualidade e testes

- TypeScript strict, ESLint e Prettier.
- **Testes unitários (vitest)** para a geração de nomes, a montagem de payloads da Meta a partir do plano de execução, `contarLeads()`, cálculo de métricas, regras de alerta, composição do resumo (incluindo 0 leads e dia sem alteração), versão compacta (sem quebra de linha, até 900 caracteres) e verificador de números.
- **Testes de integração com msw** simulando respostas reais da Meta, do GHL, do ClickUp, do Tactiq e da Anthropic, incluindo erros de limite, token inválido, falha no meio da montagem e repetição de job (idempotência).
- **Testes de RLS** para cada papel.
- **Testes e2e (Playwright)** para login, cadastro de cliente, aprovação e envio de resumo (modo teste), fluxo de plano, criativo e montagem em `dry_run`, e ativação com confirmação.
- **Contas reais** só para leitura e para `validate_only` em desenvolvimento.
- **Definição de pronto.** Testes passando, typecheck e build limpos, deploy de preview funcionando, documentação atualizada e o Ed conseguiu testar.

## 20. Decisões padrão assumidas e pontos em aberto

**Assumido (siga assim, tudo configurável)**
1. A IA rascunha as copies e o gestor revisa.
2. O resumo diário sai pelo número da subconta Assessoria Royal no GHL, via workflow, com aprovação do gestor (o envio automático é opcional por cliente).
3. A reunião mensal é conduzida pelo gestor de tráfego, com o CS como participante opcional.
4. O cliente não aprova o criativo, só é avisado (opção por cliente).
5. Google Ads fica fora da versão 1.
6. Cada usuário conecta o próprio Tactiq.
7. O relatório de segunda continua existindo, como consolidado semanal gerado pelo sistema.
8. O editor faz upload no sistema e o ClickUp é só espelho.
9. Os dias de resumo são de segunda a sexta.
10. A estrutura, o formulário e a nomenclatura padrão são os da seção 8.1.

**Em aberto (pergunte ao Ed só quando chegar a hora)**
- Subdomínio.
- Lista do ClickUp.
- Número e templates de WhatsApp aprovados na subconta.
- Ajustes da diretoria na estrutura padrão.
- Raio padrão por cliente.
- Se o plano da Vercel já é Pro.

## 21. Primeira resposta
(Já cumprida em 15/12/2026: leitura confirmada, ambiente verificado, riscos listados, plano da Fase 0 aprovado pelo Ed.)
