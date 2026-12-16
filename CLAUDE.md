# Sistema Royal do Gestor de Tráfego

Sistema interno da Assessoria Royal (Synapse) para o gestor de tráfego cuidar de 20+ clientes de móveis planejados num lugar só: visão das contas Meta, alertas, onboarding com IA, criativos, montagem de campanhas (sempre pausadas) e resumo diário por WhatsApp.

- Especificação completa: `docs/ESPECIFICACAO.md` (fonte da verdade do escopo)
- Decisões e divergências: `docs/DECISOES.md` (registrar toda decisão tomada sem o Ed)
- **O que falta fazer: `docs/PENDENCIAS.md`** (lista completa e ordenada, com códigos B-, S-, F1-, F2-, F3-, T-)
- Leia também `AGENTS.md`: o Next.js 16 mudou APIs, então consulte `node_modules/next/dist/docs/` antes de usar algo novo.

## Regras inegociáveis (resumo da seção 0.2)
1. Tudo que o sistema cria na Meta nasce `PAUSED`. Ativar é sempre clique humano com confirmação.
2. Nunca apagar nem arquivar nada na Meta.
3. Mudança de orçamento em objeto ativo só com confirmação humana (limite padrão de 20%).
4. `MODO_ENVIO=teste` manda toda mensagem para `CONTATO_TESTE_GHL_ID`.
5. Valor de contrato nunca entra no sistema (verba de anúncio pode).
6. Não alterar nada que já existe (outros projetos da Vercel/Supabase, workflows do GHL, listas do ClickUp, conta de anúncios da Royal `act_1435095083856636` só leitura).
7. Segredos só no servidor. Nada de token em log, navegador ou repositório (`lib/segredos.ts`).
8. Toda escrita externa vira job e é auditada (`lib/auditoria.ts`).
9. A IA não inventa números: números vêm do código, a IA só escreve o texto em volta.

## Stack
Next.js 16.5 (App Router, `cacheComponents: false`) · TypeScript strict · Tailwind 4 · componentes estilo shadcn em `components/ui` · Supabase (Postgres, Auth, Storage, RLS) · Vercel (`gru1`, Schedules) · zod · date-fns(-tz) · vitest · Playwright · msw · PGlite (testes de RLS).

## Comandos
| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor local (precisa de `.env.local`, ver `.env.example`) |
| `npm run verificar` | typecheck + lint + testes + build (rodar antes de dizer que algo funciona) |
| `npm test` | vitest: unitários + RLS (Postgres embutido, sem rede) |
| `npm run test:e2e` | Playwright (desktop e celular). Sobe `next start` na porta 3100 |
| `npm run format` | Prettier |
| `npm run tipos` | Gera `lib/supabase/tipos-banco.ts` (CLI do Supabase logada) |

No ambiente de nuvem do Claude Code, o Playwright usa o Chromium de `/opt/pw-browsers/chromium` (ver `playwright.config.ts`). Não rode `playwright install` lá.

## Estrutura
```
app/
  (app)/            telas autenticadas (layout com menu por papel)
  api/agendamentos/ endpoints chamados pelos Schedules da Vercel (exigem CRON_SECRET)
  auth/             confirmar (token_hash), callback (hash do convite), sair
  login/
components/ui/      botão, cartão, campo, selo (padrão shadcn)
components/app/     marca, navegação, cabeçalho
lib/
  supabase/         server (RLS), client (navegador), admin (service role), proxy
  jobs/             fila: tipos, worker (backoff), registro de jobs, repositório
  integracoes/      status das integrações (e, a partir da Fase 1, meta/, ghl/, ...)
  domain/           regras de negócio puras (a partir da Fase 1)
  papeis.ts         papéis, menu e acesso por rota
  cripto.ts         AES-256-GCM para tokens
  segredos.ts       remove segredos de objetos e textos
supabase/migrations/ SQL versionado (tabelas, RLS, fila, storage, dados iniciais)
tests/rls/          testes de RLS por papel (PGlite)
tests/e2e/          Playwright
docs/               especificação e decisões
```

## Convenções
- Interface, mensagens e comentários de negócio em **português do Brasil**. Identificadores em português (padrão adotado).
- Fuso `America/Sao_Paulo` na interface. Métricas "do dia" usam o fuso da conta de anúncio.
- Moeda e data com `lib/formato.ts` (R$ 1.234,56 · dd/mm/aaaa).
- Toda entrada e saída de API externa passa por zod.
- Escrita externa: enfileirar com `enfileirar()` (chave de idempotência), nunca chamar a API direto de uma tela.
- Nova tabela: RLS ligada, políticas em migration nova e teste em `tests/rls`.
- Funções de permissão ficam em `privado.*` (fora da API REST).
- Commits pequenos e descritivos. Nunca commitar `.env*` (exceto `.env.example`).

## Ambiente
- Supabase: projeto `royal-gestor-trafego` (`lkmljzakoyydinhpdqlb`, sa-east-1), na organização Assessoria Royal (plano free).
- Vercel: time `team_jDB4IfFMpzVsjEsXpmuVQZvx`, projeto `royal-gestor-trafego`.
- GitHub: `EdOliveira18/royal-gestor-trafego1` (público, por escolha do Ed — nunca commitar segredo).

## Fases
- [x] Fase 0: fundação (auth, papéis, banco, RLS, fila, CI, layout)
- [ ] Fase 1: visão da BM, alertas, resumo diário (código pronto; falta validar com contas reais, ver PENDENCIAS)
- [ ] Fase 2: onboarding, criativos, montagem com IA
- [ ] Fase 3: rotina completa
