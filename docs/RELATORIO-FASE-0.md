# Relatório de verificação — Fase 0

Data: 16/12/2026 · Preview: https://royal-gestor-trafego-18tsyklrp-ed-oliveiras-projects.vercel.app (exige login na Vercel)

## Critérios de aceite

| Critério | Situação | Evidência |
|---|---|---|
| Login funciona com os quatro papéis | ✅ admin testado de ponta a ponta no preview publicado (desktop e celular). Os outros três papéis estão cobertos pelos testes de RLS e de menu, e o teste real deles depende de convidar usuários, que exige a `SUPABASE_SERVICE_ROLE_KEY` | Login real em 16/12 · `tests/rls/rls.test.ts` · `lib/papeis.test.ts` |
| RLS testada | ✅ 24 testes automáticos por papel (admin, gestor, CS, editor, inativo, anônimo), contra as mesmas migrations do banco real | `npm test` (45 testes passando) |
| Deploy de preview no ar | ✅ build limpo na Vercel, funções em `gru1`, worker protegido por `CRON_SECRET` (401 sem o segredo) | link acima |
| Relatório de verificação entregue | ✅ este documento | — |
| Nenhum recurso existente alterado | ✅ nada foi tocado nos projetos Supabase "Assessoria Royal" e "pro-plan-system", nos 15 projetos Vercel existentes, no GHL, no ClickUp nem na conta de anúncios da Royal. Foram criados só o projeto Supabase `royal-gestor-trafego`, o projeto Vercel `royal-gestor-trafego` e o repositório `royal-gestor-trafego1` | — |

## Verificação das integrações

| Integração | Resultado | O que falta |
|---|---|---|
| **Vercel** | Plano **Hobby** (confirmado pelo primeiro deploy: o Hobby recusou o agendamento de minuto em minuto e bloqueia deploy de commit cujo autor não é membro do time). A conta da Vercel **não tem GitHub conectado** | **Mudar para o Pro antes da Fase 1** (sincronização de hora em hora, resumo às 18h, uso comercial). Conectar o GitHub na Vercel para o deploy automático |
| **Supabase** | Organização no plano **gratuito**: 2 projetos ativos (Assessoria Royal e royal-gestor-trafego) e 1 pausado (pro-plan-system). O limite do plano gratuito é de 2 ativos, então **reativar o pro-plan-system exige o Pro ou pausar outro**. 23 tabelas com RLS, 51 políticas, verificador de segurança sem pendências além das intencionais | Colocar `SUPABASE_SERVICE_ROLE_KEY` na Vercel. Recomendado: plano Pro na ida para produção (backup e sem pausa automática). Recomendado: desligar o cadastro público em Authentication |
| **Tactiq** | O servidor `mcp.tactiq.io` publica OAuth 2.1 com registro dinâmico de cliente, PKCE S256 e cliente público: um app externo deve conseguir conectar. O conector do Claude lê as reuniões do Ed normalmente | Confirmação final na Fase 2, com o callback publicado. Plano B (colar/enviar transcrição) já previsto |
| **Meta** | Sem token neste ambiente. Pelo conector do Windsor (só para exploração) a BM enxerga 27 contas, incluindo a da Royal (`act_1435095083856636`) | Token do usuário do sistema (guia 17.1), `META_BUSINESS_ID`, `META_APP_ID`, `META_APP_SECRET` |
| **GoHighLevel** | Subconta "Assessoria Royal" confirmada: `1xc1DYhRymPkQvA5n1a9`. 32 subcontas visíveis pelo Windsor | Token de integração privada, campos personalizados, 4 workflows "Sistema \| …" e contato de teste (guia 17.3) |
| **Anthropic** | Modelos `claude-sonnet-5-5` e `claude-opus-5-5` disponíveis | `ANTHROPIC_API_KEY` nova, colocada direto na Vercel (a que foi colada no chat deve ser revogada) |
| **ClickUp** | Desligado (`CLICKUP_SYNC=false`) | Lista dos pedidos de criativo (Fase 2) |

## Pendências de segurança
- Revogar a chave da Anthropic e o token da Vercel que apareceram no chat.
- Trocar a senha provisória do admin (o Ed optou por manter por enquanto).
- Deixar o repositório `royal-gestor-trafego1` privado.
