# Plano de implementação — ImobiPro, Fases 7 e 8 (Specs 18 a 21)

## Contexto

Este plano cobre as notificações, planos e assinaturas (Fase 7) e a preparação para o lançamento (Fase 8). Ele continua o `docs/plano-fases-4-6.md` e segue o `CLAUDE.md` e o `page-rules/`. A forma de trabalho é a mesma (seção 15 do PRD): uma spec por vez, critérios de aceite reportados ao fim de cada uma e autorização antes de seguir.

### Onde o projeto está hoje (20/12/2026, commit `873dc9b`)

| Item | Situação |
|---|---|
| Fases 1 a 6 (Specs 01 a 17) | Implementadas e na `main` (PR #1 a #3) |
| Validação das Fases 4 a 6 | **Pendente.** Os critérios de aceite de `plano-fases-4-6.md` estão todos em aberto, porque dependiam da execução de `0010` a `0014` no Supabase |
| Spec 05 | Falta validar o aceite do convite: o link chega sem `token_hash` (templates "Invite user" e "Magic link" do Supabase) |
| Spec 02 | "Confirm email" desligado no Supabase; religar antes da produção |
| SQL | `0001` a `0014` no repositório |
| Testes | Jest instalado (`npm test`), com testes de `lead-options`, `property-filters`, `showcase` e `spreadsheet` |

**O que já existe e este plano reaproveita, sem reescrever:**
- **Notificações (base da Spec 18):** tabela `notifications` (`0012`) com o enum dos seis eventos da seção 7.11, `dedupe_key` único, `link` restrito a caminhos internos por CHECK, RLS de leitura só do destinatário e escritas revogadas. Sino no painel (`(painel)/_components/notification-bell.tsx` e `notification-menu.tsx`), `getNotifications()` e as actions `markNotificationRead`/`markAllNotificationsRead`. Hoje só o evento `new_lead` é gerado (`submit-interest.ts`, linha 140), e sem `dedupe_key`.
- **Ponto de chamada marcado:** `contratos/actions/generate-contract.ts:89` ("Spec 18: notificação 'contrato gerado' entra aqui").
- **Status por modalidade:** `setModalityStatus` (`imoveis/actions/modality-status.ts`) e o evento `status_changed` do `recordHistory`.
- **Limites fixos à espera da Spec 19:** `MAX_PHOTOS_PER_PROPERTY` e `MAX_PHOTO_BYTES` em `src/lib/property-photos.ts` (comentário `shortcut:` apontando para a Spec 19).
- **Arquivamento (base da Spec 20):** `setPropertyArchived`, `setOwnerArchived` e o arquivamento de interessados já existem, com a alternância "Ativos / Arquivados" (`?arquivados=1`) nas três listagens. O portal (`getOwnerAccess`, `portal-properties.ts`), a vitrine, o assistente de contratos e o dashboard já ignoram os registros arquivados.
- **FKs `restrict` já pensadas para a Spec 20:** `property_owners`, `property_history`, `lead_properties` (lado do imóvel), `lead_activities` e `contracts`.
- **Segurança:** `requireBroker()`/`requireAuth()`/`getOwnerAccess()` em `@/lib/session`, `createAdminClient()` (server-only), cabeçalhos de segurança no `next.config.ts`, `robots.ts`, `hashClientIp` em `src/lib/rate-limit.ts`.
- **UI:** `EmptyState`, `ErrorState`, `PageHeader`, `PageSkeleton`/`loading-skeleton`, `StatusBadge`, `FormInput`/`FormSelect`/`FormTextarea`, e os componentes shadcn `alert-dialog`, `dialog`, `sheet`, `dropdown-menu`, `table`, `checkbox`, `badge`, `card` e `sonner`.

### Achados desta análise que o plano precisa resolver

1. **Hoje nenhum imóvel ou interessado pode ser excluído.** Todo imóvel nasce com o evento `created` em `property_history`, e todo interessado com a atividade `created` em `lead_activities`. As duas tabelas têm FK `restrict` e um trigger que bloqueia DELETE. A Spec 20 precisa de um caminho controlado para isso (D14).
2. **O snapshot do contrato não guarda o id dos proprietários** (`generate-contract.ts`). Não dá para saber, por id, se um proprietário aparece em algum contrato. O documento continua íntegro (o snapshot é imutável), mas a Spec 20 passa a gravar `ownerId` no snapshot dos contratos novos.
3. **O portal do proprietário não tem sino.** Se o evento "alteração de status" for para o proprietário (D3), o portal precisa de um.
4. **`getNotifications()` usa `requireBroker()`**, que manda o proprietário para `/portal`. Para servir o portal, a leitura passa a usar `requireAuth()` e continua filtrando por `recipient_id = userId`.
5. **O e-mail de autenticação ainda sai pelo SMTP padrão do Supabase**, que tem limite baixo de envios por hora e não serve para produção. Convite de proprietário, confirmação de e-mail e recuperação de senha dependem dele. A Spec 18 configura um SMTP próprio com o mesmo provedor dos e-mails transacionais.
6. **Reativar um registro arquivado pode furar o limite do plano.** Se imóveis arquivados não contam no limite, arquivar, cadastrar outro e reativar passaria do limite. Então a reativação também precisa conferir o limite (Spec 19).
7. **Proprietário arquivado e depois reativado recupera o acesso ao portal sem aviso.** A tela do proprietário passa a avisar isso nas duas ações (Spec 20).
8. **A stack do PRD cita TanStack Query.** O projeto decidiu não usar (D13 do plano anterior), e este plano mantém a decisão.

---

## Decisões (aprovadas em 20/12/2026)

Todas as decisões abaixo foram aprovadas como propostas. D7 continua sem provedor escolhido. Itens marcados como **suposição** são minha proposta, não decisão do PRD. As decisões D1, D6, D7, D8 e D9 são pendências do próprio PRD (seção 16) e **bloqueiam** partes das specs.

| # | Decisão | Proposta |
|---|---|---|
| D1 | Serviço de e-mail transacional | **Resend**, chamado por `fetch` na API HTTP (sem SDK; é um POST), e o SMTP do Resend no Supabase Auth. Exige um domínio próprio do produto com SPF, DKIM e DMARC. **Bloqueia o envio de e-mail da Spec 18.** A parte "no painel" não depende disso |
| D2 | Garantia de entrega | A notificação é gravada na mesma transação do evento, com `email_status = 'pending'`. O e-mail sai depois do commit, em `after()`. Se falhar, uma rotina diária tenta de novo (até 5 tentativas). Assim uma falha de envio nunca desfaz o evento (critério da Spec 18) |
| D3 | Destinatário de "alteração de status de imóvel" | Os **proprietários com acesso ao portal** vinculados ao imóvel (no portal e por e-mail). Quem muda o status é o próprio corretor, então notificá-lo não informa nada. Alternativa: notificar o corretor também (suposição) |
| D4 | E-mail ligado por padrão | Ligado: novo interessado, convite aceito, limite do plano, vencimento e status para o proprietário. **Desligado:** contrato gerado, porque é uma ação do próprio corretor (ele recebe só no painel). Tudo configurável no perfil (suposição) |
| D5 | Rotinas agendadas | Vercel Cron diário chamando `/api/cron/diario`, protegido por `CRON_SECRET`. No plano Hobby da Vercel, o cron roda no máximo uma vez por dia, e a nova tentativa de e-mail acontece nesse ritmo. Alternativa: `pg_cron` no Supabase (só para o que é SQL puro) |
| D6 | Preços e limites dos planos | **Pendente no PRD.** Proposta inicial para começar, em `src/lib/plans.ts`: gratuito com 10 imóveis ativos, 10 fotos por imóvel, 3 contratos por mês, sem portal do proprietário e sem exportação. Pago com 300 imóveis, 30 fotos por imóvel, contratos ilimitados, portal e exportações em PDF e Excel. Interessados ilimitados nos dois (suposição; ver D10) |
| D7 | Provedor de pagamento | **Pendente no PRD. Bloqueia a Spec 19b.** Candidatos para o Brasil (cartão recorrente, Pix e boleto): Stripe, Asaas e Mercado Pago. Os critérios estão na Spec 19b. Confiro recursos e taxas atuais na documentação de cada um antes de você decidir |
| D8 | Política de inadimplência | **Pendente no PRD.** Proposta: 7 dias de tolerância com os limites do pago. Depois disso, o corretor volta aos limites do gratuito. **Nada é apagado nem escondido**: imóveis acima do limite continuam no painel e na vitrine, mas não dá para cadastrar novos nem reativar arquivados até ficar dentro do limite |
| D9 | Regras de retenção e exclusão | **Pendente no PRD** (e LGPD, seção 16). Ver D14 e D15 |
| D10 | O que o plano nunca bloqueia | O formulário público da vitrine (perder um interessado prejudica o corretor), a consulta, a edição e o arquivamento do que já existe, o acesso aos contratos já gerados e o download deles |
| D11 | Onde ficam os limites | Uma constante tipada `PLANS` em `src/lib/plans.ts`, com teste. Mudar um limite exige deploy, mas não exige migração. Uma tabela `plans` no banco só se você quiser mudar limites sem deploy (suposição) |
| D12 | Recursos do plano pago | Portal do proprietário (convite), exportação de relatórios em PDF e Excel e contratos acima da cota. Convites já aceitos continuam funcionando quando o corretor volta ao gratuito; só novos convites ficam bloqueados (suposição) |
| D13 | Registros arquivados | Ficam **somente leitura**: o servidor recusa edições, mudanças de status e novos vínculos. A única ação disponível é "Reativar". A área própria do PRD continua sendo a aba "Arquivados" de cada listagem, que já existe (suposição) |
| D14 | Exclusão definitiva | Permitida só para registros "cadastrados por engano", sem movimentação. Os critérios por entidade estão na Spec 20. O histórico de criação é apagado junto, por uma função SQL controlada, e a exclusão vira uma linha num registro de exclusões sem dados pessoais. Contratos nunca são excluídos |
| D15 | Pedido de exclusão de dados pessoais (LGPD) de um interessado com contrato | **Anonimizar** em vez de excluir: nome, telefone, e-mail e mensagens do interessado são apagados, e o snapshot do contrato continua intacto (obrigação legal e execução de contrato). Proposta para a Spec 20. Pode ficar para depois se você preferir (suposição) |
| D16 | Testes de ponta a ponta | Playwright (dev dependency) para os 5 fluxos principais da Spec 21, rodando contra um projeto Supabase de teste. Alternativa: só o checklist manual com o navegador interno (suposição) |
| D17 | Monitoramento de erros | Sentry não está instalado. Proposta: não instalar na V1 e usar os logs da Vercel. Se você quiser Sentry, ele entra na Spec 21 |

---

## Segurança transversal (vale para as duas fases)

1. **Webhook e cron são endpoints públicos.** O cron confere `Authorization: Bearer ${CRON_SECRET}` com comparação em tempo constante (`crypto.timingSafeEqual`). O webhook de pagamento valida a assinatura do provedor sobre o corpo bruto, antes de qualquer `JSON.parse`. Os dois respondem 401 genérico e não fazem nada sem essa conferência.
2. **Pagamento só vale com confirmação confiável** (Spec 19): a página de retorno do checkout nunca muda o plano. Ela mostra "Aguardando confirmação do pagamento". O plano só muda pelo webhook assinado.
3. **Idempotência:** eventos do provedor gravados com `provider_event_id` único (`on conflict do nothing`), notificações com `dedupe_key` e e-mails com o cabeçalho `Idempotency-Key` = id da notificação. Reprocessar um evento não duplica nada.
4. **E-mail sem dados privados.** O corpo leva só o necessário para entender o evento e um link para o painel ou o portal: nada de telefone, mensagem, CPF/CNPJ, valores ou endereço. Todo texto vindo de usuário (nome do interessado, título do imóvel) é escapado com `escapeHtml`. Quebras de linha são removidas do assunto, para não haver injeção de cabeçalho. O link é montado no servidor a partir de `NEXT_PUBLIC_SITE_URL` + o `link` interno, que o CHECK do banco já restringe a caminhos do app.
5. **O destinatário nunca vem do cliente.** Os e-mails de destino são lidos de `auth.users` no servidor, pelo id do destinatário. Para o proprietário, o destinatário são os `owners.user_id` vinculados ao imóvel, não arquivados e da mesma carteira.
6. **Limites aplicados no servidor e sem corrida.** Toda conferência de limite trava a linha do corretor (`select … from brokers where id = $1 for update`) dentro da transação da criação. Assim, dois cadastros simultâneos não passam juntos do limite. As escritas pela REST do Supabase já estão revogadas (`0010`), então não há como contornar o limite pela API.
7. **Tabelas novas** seguem o padrão: RLS ligada, só política de `select` do dono, e `insert, update, delete, truncate` revogados de `anon, authenticated`.
8. **Segredos novos** (`RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`, `BILLING_WEBHOOK_SECRET` e a chave do provedor) só no servidor, nunca com `NEXT_PUBLIC_`, documentados no `.env.example` e em `docs/setup-supabase.md`.
9. **Logs:** como nas fases anteriores, `console.error` registra só a mensagem de erro, nunca o input, o e-mail do destinatário nem o payload do provedor.

---

## Arquivos SQL novos (`supabase/`, executar em ordem, depois de `0010` a `0014`)

| Arquivo | Spec | Conteúdo |
|---|---|---|
| `0015_notification_delivery.sql` | 18 | Enum `email_status` (`skipped`, `pending`, `sending`, `sent`, `failed`). Em `notifications`: `email_status` (padrão `skipped`), `email_attempts int` (0 a 5), `email_sent_at`, `email_error text` (até 300 caracteres, sem dados pessoais). Índice parcial `(created_at) where email_status in ('pending', 'failed')`. Tabela `notification_preferences (user_id, type, email_enabled, updated_at)`, PK `(user_id, type)`, FK para `auth.users` com `cascade`. Sem linha, vale o padrão de D4. RLS de leitura do próprio usuário; escritas revogadas |
| `0016_plans_subscriptions.sql` | 19 | Enum `subscription_status` (`pending`, `active`, `past_due`, `canceled`). Tabela `subscriptions` (`broker_id` único com FK `restrict`, `plan_code` com CHECK em `('free', 'pro')`, `status`, `provider`, `provider_customer_id`, `provider_subscription_id` único, `current_period_start`, `current_period_end`, `cancel_at_period_end`, `canceled_at`, timestamps). Sem linha, o plano é o gratuito. Tabela `billing_events` (`broker_id`, `provider`, `provider_event_id` único, `type`, `amount_cents`, `currency`, `status`, `period_end`, `occurred_at`, `created_at`), só inclusão, com o trigger `private.prevent_row_change()` de `0011`. Nunca guarda dados de cartão nem o payload completo. RLS de leitura do corretor; escritas revogadas |
| `0017_controlled_deletion.sql` | 20 | Tabela `deletion_log` (`broker_id`, `entity` em `('property', 'owner', 'lead')`, `entity_id`, `label` com só o código do imóvel ou "Proprietário"/"Interessado", sem nome, `reason` em `('user_request', 'lgpd_request')`, `deleted_by`, `deleted_at`), só inclusão. Os triggers de imutabilidade de `property_history` e `lead_activities` passam a permitir DELETE e UPDATE **só** quando `current_setting('imobpro.purge', true) = 'on'`, que é ligado com `set local` exclusivamente dentro das funções `private.purge_property(id, broker_id)`, `private.purge_lead(id, broker_id)` e `private.anonymize_lead(id, broker_id)`. Essas funções conferem as mesmas condições da Spec 20 e não têm `grant` para `anon`/`authenticated` |

`src/db/schema.ts` recebe o espelho de cada tabela quando a spec correspondente começa.

---

## Fase 7 — Planos, notificações e preparação comercial

A ordem dentro da fase: **Spec 18 (painel) → Spec 19a → Spec 18 (e-mail, quando D1 estiver decidido) → Spec 19b (quando D7 e D8 estiverem decididos).** Os eventos `plan_limit` e `subscription_expiring` da Spec 18 dependem da Spec 19 (dependência declarada no PRD), por isso entram junto com ela.

### Spec 18 — Notificações no painel e por e-mail

**Núcleo (`src/lib/notify.ts`, server-only):**
- `notify(tx, { recipientId, type, title, link, dedupeKey })`: insere com `onConflictDoNothing` no `dedupe_key` e define `email_status` como `pending` ou `skipped` conforme a preferência do destinatário (D4). Devolve os ids inseridos. Roda **dentro** da transação do evento: se o evento falha, não sobra notificação de algo que não aconteceu.
- `deliverNotificationEmails(ids)`: chamada pela action **depois** do commit, dentro de `after()`, para não atrasar a resposta. Ela:
  - reivindica as linhas com `update … set email_status = 'sending' where id = any($1) and email_status in ('pending', 'failed') and email_attempts < 5 returning …` (com `for update skip locked` numa CTE), o que evita que o `after()` e o cron enviem o mesmo e-mail;
  - busca o e-mail do destinatário em `auth.users`, monta o e-mail e envia;
  - grava `sent` ou `failed` (incrementando `email_attempts`).
- Os títulos têm até 200 caracteres (CHECK do banco). Textos vindos de usuário são cortados antes, como já é feito em `submit-interest.ts`.

**Envio (`src/lib/email.ts`, server-only):** `sendEmail({ to, subject, html, text, idempotencyKey })` faz um `fetch` para a API do Resend, com timeout de 10 s (`AbortSignal.timeout`). Sem `RESEND_API_KEY` (ambiente local), registra "e-mail não configurado" e a notificação fica `skipped`, sem erro. A documentação atual da API do Resend (cabeçalho de idempotência, limites) é conferida via Context7 na implementação.

**Modelos de e-mail (`src/lib/email-templates.ts`):** uma função por tipo, que devolve `{ subject, html, text }`. O layout é HTML simples com estilos inline (clientes de e-mail não leem CSS externo), tem versão em texto puro e diz no rodapé por que a pessoa recebeu o e-mail, com o link para as preferências. Não há imagens externas nem rastreamento. Exemplos:

| Tipo | Assunto | Corpo (resumo) |
|---|---|---|
| `new_lead` | "Novo interessado no imóvel IMV-0012" | "{Nome} pediu contato pela sua vitrine." + botão "Ver interessado". Sem telefone e sem mensagem |
| `invite_accepted` | "{Nome do proprietário} acessou o portal" | "O convite foi aceito. Ele já vê os imóveis vinculados." |
| `contract_generated` | "Contrato gerado: IMV-0012" | Tipo do contrato + link para `/painel/contratos/{id}` |
| `status_changed` (proprietário) | "Atualização do seu imóvel IMV-0012" | "Aluguel: agora Alugado." + link para o portal. Sem valores |
| `plan_limit` | "Você usou 80% dos imóveis do seu plano" | Uso atual + link para `/painel/plano` |
| `subscription_expiring` | "Sua assinatura vence em 7 dias" | Data de vencimento + link para `/painel/plano` |

**Eventos e onde são gerados:**

| Evento | Ponto de chamada | Destinatário | `dedupe_key` |
|---|---|---|---|
| Novo interessado | `submit-interest.ts` (já existe; passa a usar `notify`) | Corretor | `new_lead:{id da atividade}` |
| Interessado cadastrado manualmente | — | Ninguém (é o próprio corretor) | — |
| Convite aceito | `accept-invite.ts`, dentro da transação | Corretor do convite (`invite.brokerId`) | `invite_accepted:{invite.id}` |
| Contrato gerado | `generate-contract.ts:89`, dentro da transação | Corretor | `contract_generated:{contract.id}` |
| Alteração de status | `recordHistory`, para cada entrada `status_changed`. Assim cobre `setModalityStatus` e a limpeza de status ao trocar a finalidade em `updateProperty` | Proprietários com `user_id`, não arquivados, vinculados ao imóvel (D3). Imóvel arquivado não notifica | `status_changed:{id do histórico}:{user_id}` |
| Limite próximo / atingido | Ações que criam recursos (Spec 19), depois da criação | Corretor | `plan_limit:{brokerId}:{recurso}:{80 ou 100}:{plano}:{início do período}` |
| Vencimento próximo | Cron diário (Spec 19b) | Corretor | `subscription_expiring:{subscriptionId}:{period_end}:{7 ou 1}` |

O `dedupe_key` atende "evitar duplicidade indevida": reenviar o formulário gera uma atividade nova (e, portanto, uma notificação nova, que é o desejado), mas reprocessar o mesmo evento não. Se um imóvel muda venda e aluguel no mesmo salvamento, o proprietário recebe duas notificações, uma por modalidade, o que é aceitável. Juntar as duas só se você preferir.

**Leitura e interface:**
- `getNotifications()` passa a usar `requireAuth()`, sempre com `recipient_id = userId`. O mesmo vale para as actions de marcar como lida. Isso serve o painel e o portal.
- **Sino no portal:** o `(portal)/layout.tsx` ganha o mesmo `NotificationBell`.
- **Página `/painel/notificacoes`:**
  - lista paginada (50 por vez, "Carregar mais" por cursor na URL `?antes={created_at}`) com filtro "Todas / Não lidas" e "Marcar todas como lidas";
  - cada item mostra o ícone do tipo, o título, o tempo relativo ("há 2 horas") com a data completa no `title`, e um ponto de não lida;
  - estado vazio: "Nenhuma notificação por aqui";
  - o sino ganha o link "Ver todas".
- **Preferências:** um card "Notificações por e-mail" em `/painel/perfil`, com um `Checkbox` por tipo e a explicação de cada um. As notificações no painel não podem ser desligadas, porque são o registro do evento. No portal, uma opção única: "Receber e-mails sobre meus imóveis". A action valida o `type` contra o enum e grava com `on conflict (user_id, type) do update`.
- **Acessibilidade do sino:** `aria-label` com a contagem ("Notificações, 3 não lidas"), contador limitado a "9+", foco visível, e menu navegável por teclado (o `DropdownMenu` do Radix já cuida disso).

**Infraestrutura de e-mail (parte da Spec 18):**
- Domínio do produto verificado no Resend (SPF, DKIM e DMARC) e `EMAIL_FROM` = `ImobiPro <avisos@dominio>`.
- SMTP do Resend configurado no Supabase Auth. Isso libera os e-mails de convite, confirmação e recuperação do limite do SMTP padrão.
- Templates "Invite user" e "Magic link" do Supabase com `token_hash`, para **fechar a validação pendente da Spec 05**. Os textos dos templates ficam versionados em `docs/setup-supabase.md`.
- Religar "Confirm email" (pendência da Spec 02) assim que o SMTP próprio estiver ativo.

**Cron (`src/app/api/cron/diario/route.ts` + `vercel.json`):** confere o `CRON_SECRET` (item 1 da segurança). Cada tarefa roda em seu próprio `try`, para que uma falha não impeça as outras. Tarefas da Spec 18:
- reenviar e-mails `failed` ou `pending` há mais de 10 minutos, com menos de 5 tentativas;
- apagar notificações **lidas** com mais de 180 dias (suposição de retenção). As não lidas ficam.

**Testes:** `escapeHtml` e os modelos de e-mail (o nome `<script>` sai escapado; o assunto sem `\n`), a regra de preferência padrão (D4) e a montagem do `dedupe_key`.

**Aceite (PRD):**
- [ ] Novo interessado gera notificação (no painel e por e-mail).
- [ ] Aceite de convite gera notificação.
- [ ] Geração de contrato gera notificação.
- [ ] Alteração de status gera notificação para os proprietários com acesso ao portal (D3).
- [ ] Limite de plano próximo gera notificação (Spec 19a).
- [ ] Vencimento próximo gera notificação (Spec 19b).
- [ ] Notificações vão para o usuário correto. Testar com o corretor B e com um proprietário de outro imóvel: nenhum recebe a notificação, nem no sino, nem pela REST do Supabase com o próprio JWT.
- [ ] Falha de envio não compromete o registro: com uma `RESEND_API_KEY` inválida, o evento e a notificação continuam gravados com `email_status = 'failed'`, e o cron reenvia depois de a chave ser corrigida.
- [ ] Extras: reprocessar o mesmo evento não duplica (`dedupe_key`); desligar o e-mail de um tipo no perfil faz a próxima notificação sair com `skipped`; um e-mail de teste com nome `<b>x</b>` chega com o texto literal.

### Spec 19a — Planos, limites e controle de assinatura (sem provedor)

Tudo o que não depende do provedor de pagamento: o plano de cada corretor, a aplicação dos limites e a tela do plano. Enquanto não houver provedor, todos ficam no gratuito, e um corretor pode ser promovido ao pago manualmente por SQL (para testes e para os primeiros clientes).

**Regras puras (`src/lib/plans.ts`, seguro para client e server, com testes):**
- `PLANS`: para cada plano, nome, limites (`activeProperties`, `photosPerProperty`, `contractsPerMonth`, `null` = ilimitado) e recursos (`ownerPortal`, `reportExport`). Os valores iniciais são os de D6.
- `getEffectivePlan(subscription | null, now)`: devolve o plano em vigor.
  - Sem assinatura, ou `pending`: gratuito.
  - `active`: pago.
  - `past_due` dentro da tolerância de D8: pago; depois disso, gratuito.
  - `canceled` antes do fim do período pago: pago; depois, gratuito.
- `getUsageLevel(used, limit)`: `ok`, `near` (≥ 80%) ou `reached`.
- Testes cobrindo cada estado na fronteira (exatamente no `current_period_end`, último dia da tolerância).

**Uso (`src/lib/plan-usage.ts`, server-only):**
- `getPlanUsage(brokerId)` numa consulta: imóveis não arquivados, contratos do mês corrente no fuso `America/Sao_Paulo` (reaproveita a regra de offset de `relatorios/report-params.ts`) e proprietários com acesso ao portal.
- `assertWithinPlan(tx, broker, resource)`: trava a linha do corretor (segurança, item 6), calcula o plano efetivo e o uso e lança `PlanLimitError` com uma mensagem pronta para o usuário.

**Onde o limite é aplicado (no servidor, dentro da transação):**

| Ação | Recurso conferido |
|---|---|
| `createProperty` (`save-property.ts`) | `activeProperties` |
| `setPropertyArchived(id, false)`, a reativação (achado 6) | `activeProperties` |
| Geração da URL de upload e `confirmPhotoUpload` (`property-photos.ts`) | `photosPerProperty`. Substitui `MAX_PHOTOS_PER_PROPERTY` e remove o comentário `shortcut:` |
| `generateContract` | `contractsPerMonth` |
| `inviteOwner` / reenvio de convite | recurso `ownerPortal` |
| `relatorios/exportar/route.ts` | recurso `reportExport` (403 com mensagem; o botão na tela vira "Disponível no plano pago") |
| `submitInterest` e cadastro manual de interessado | Nunca bloqueados (D10) |

Depois de uma criação bem-sucedida que leva o uso a `near` ou `reached`, a action chama `notify` com o `plan_limit` (Spec 18).

**Mensagens e experiência:**
- `PlanLimitError` vira um `ActionResult` com uma mensagem clara ("Seu plano permite 10 imóveis ativos. Arquive um imóvel ou conheça o plano pago.") e um link para `/painel/plano`, mostrado no toast e no formulário.
- **Avisar antes de bloquear:** a tela "Novo imóvel" mostra um aviso quando o corretor está em `near` e substitui o formulário por um `EmptyState` com as duas saídas (arquivar ou assinar) quando está em `reached`. Isso evita que ele preencha um formulário inteiro para ser recusado no final.
- No uploader de fotos, o contador "8 de 10 fotos" já reflete o plano.
- No assistente de contratos, a etapa 1 avisa "2 de 3 contratos usados este mês".

**Página `/painel/plano`** (item "Plano" no menu do usuário, `user-menu.tsx`):
- Card do plano atual: nome, `StatusBadge` do estado (Ativa, Pendente, Vencida, Cancelada), data do próximo vencimento ou "Acesso pago até dd/mm" quando cancelado.
- Uso com barras de progresso acessíveis (`role="progressbar"` com `aria-valuenow`/`aria-valuemax` e o texto "7 de 10 imóveis ativos" visível). A barra muda de cor em `near` e `reached`, sem depender só da cor: o texto diz "Limite atingido".
- Comparação Gratuito × Pago em duas colunas no desktop e empilhada no mobile, com o preço "a definir" até D6.
- Histórico de pagamentos e vencimentos (`billing_events`): tabela no desktop e cards no mobile, estado vazio "Nenhum pagamento registrado".
- Em 19a, os botões "Assinar" e "Cancelar" aparecem desabilitados, com a explicação "Pagamento online em breve".

**Aceite da 19a:**
- [ ] Cada corretor tem um plano identificado (sem linha em `subscriptions` = gratuito).
- [ ] O plano gratuito aplica os limites configurados em cada ação da tabela.
- [ ] Promover um corretor ao pago por SQL amplia os limites na hora.
- [ ] O sistema impede passar do limite: a 11ª criação é recusada; dois cadastros simultâneos com 9 imóveis não chegam a 11; reativar um arquivado no limite é recusado.
- [ ] O formulário público continua aceitando interessados com o plano no limite.
- [ ] O estado da assinatura e o histórico aparecem em `/painel/plano`.
- [ ] As permissões acompanham o plano vigente: com o pago vencido além da tolerância, os recursos pagos param, e nada é apagado nem some da vitrine.

### Spec 19b — Contratação, webhook e ciclo da assinatura (depende de D7 e D8)

**Critérios para escolher o provedor (D7):** assinatura recorrente com cartão; Pix e boleto (muito usados por corretores autônomos); webhooks assinados; página de checkout hospedada (assim os dados de cartão nunca passam pelo app, o que reduz a exigência de PCI); portal do cliente para trocar o cartão e cancelar; taxas; e emissão de nota fiscal, se for necessária.

**Fluxo:**
1. `/painel/plano` → "Assinar". A action `startCheckout()` (`requireBroker()`):
   - cria ou reaproveita o cliente no provedor;
   - cria a sessão de checkout com `broker_id` nos metadados, definidos **no servidor**;
   - grava `subscriptions.status = 'pending'`;
   - redireciona para a URL do provedor, conferindo que o host é o do provedor.
2. O retorno vai para `/painel/plano?retorno=1`, que mostra "Aguardando confirmação do pagamento". **Nada muda por causa do retorno.** Pix e boleto podem levar de minutos a dias.
3. Webhook `src/app/api/webhooks/pagamento/route.ts`:
   - valida a assinatura sobre o corpo bruto;
   - insere em `billing_events` com `on conflict (provider_event_id) do nothing`; se o evento já existia, responde 200 e para;
   - na mesma transação, atualiza `subscriptions` a partir do estado **consultado no provedor** pela API (não só do payload), localizando o corretor pelo `provider_customer_id` e conferindo o `broker_id` dos metadados;
   - responde 200 rápido. Erros respondem 500, para o provedor tentar de novo.
4. Mapeamento de estados: pagamento confirmado → `active` com o novo `current_period_end`; falha de cobrança ou vencimento sem pagamento → `past_due`; cancelamento → `canceled` (com `cancel_at_period_end` quando o acesso vai até o fim do período).
5. **Cancelar:** pelo portal do cliente do provedor, ou por uma action que chama a API do provedor. Em todos os casos, o estado local só muda pelo webhook. Antes de cancelar, um `AlertDialog` explica o que acontece com os limites e até quando o acesso pago continua.
6. **Cron diário (D5)**, tarefas da 19b:
   - `subscription_expiring` com 7 dias e 1 dia de antecedência, só para cobranças que **não** são renovadas automaticamente (Pix e boleto);
   - conferir assinaturas `active` com `current_period_end` vencido sem evento (webhook perdido): consultar o provedor e corrigir.

**Testes:** o mapeamento evento do provedor → estado (função pura, com eventos de exemplo da documentação do provedor) e a recusa de assinatura inválida no webhook.

**Aceite da 19b (PRD):**
- [ ] O corretor escolhe o plano pago e segue o fluxo de contratação.
- [ ] O fluxo não considera pagamento concluído sem confirmação confiável: voltar do checkout sem pagar não muda o plano; um POST forjado no webhook (sem assinatura ou com assinatura errada) dá 401 e não grava nada.
- [ ] O pagamento confirmado atualiza o plano e os limites.
- [ ] O sistema mostra o vencimento e o histórico.
- [ ] O cancelamento aparece no estado da assinatura e respeita o período já pago.
- [ ] O evento reenviado pelo provedor não duplica o histórico.
- [ ] O vencimento próximo gera notificação (Spec 18).

---

## Fase 8 — Qualidade e preparação para lançamento

### Spec 20 — Arquivamento, exclusão controlada e integridade dos registros

**Arquivamento (completar o que existe):**
- **Somente leitura (D13):** as actions de edição de imóvel, proprietário e interessado, a mudança de status, os vínculos, as fotos, as observações e a geração de contrato passam a recusar registros arquivados ("Reative o registro para editar"). A conferência é feita no `where` do UPDATE (`isNull(archivedAt)`), e não só na tela.
- **Detalhe do registro arquivado:** faixa no topo ("Arquivado em 12/12/2026"), com o botão "Reativar". Os botões de edição ficam escondidos e os campos em modo leitura. O histórico, a linha do tempo e os contratos continuam visíveis.
- **Avisos antes de arquivar** (no `AlertDialog` que já existe), com os números consultados no servidor:
  - Imóvel: "Sai da vitrine. N interessados ativos continuam no CRM. Os contratos são preservados."
  - Proprietário com acesso ao portal: "O acesso dele ao portal fica suspenso enquanto estiver arquivado." Na reativação, o aviso inverso (achado 7).
  - Proprietário que é o único dono de imóveis ativos: "Os imóveis IMV-0003 e IMV-0007 ficam sem proprietário ativo."
  - Interessado: "Some da lista principal. O histórico de atendimento é preservado."
- **Convites pendentes:** arquivar um proprietário revoga os convites pendentes dele (`revoked_at`) na mesma transação. Hoje o aceite já é bloqueado pelo `isNull(owners.archivedAt)`, mas o convite ficaria "pendente" na tela.

**Exclusão definitiva (D14).** Uma função por entidade, `getDeletionBlockers(tx, broker, id)`, devolve a lista de impedimentos, cada um com o motivo, a quantidade e um link. A mesma função alimenta a tela e a action. A action roda tudo numa transação, travando o registro (`for update`), e confere os impedimentos **de novo** antes de apagar. Se ainda assim uma FK `restrict` disparar (código `23503`), a resposta é uma mensagem amigável, e não um erro 500.

| Entidade | Pode excluir se | Impedimentos mostrados | O que a exclusão apaga |
|---|---|---|---|
| Imóvel | Sem contratos, sem interessados vinculados ou com atividade sobre ele, e histórico só de cadastro e edição de dados (sem mudança de status, venda ou aluguel) | "Tem 2 contratos gerados (os contratos são documentos preservados)", "Está vinculado a 3 interessados", "Tem movimentações de status no histórico" | Vínculos com proprietários, fotos (registro e arquivos no Storage, apagados em `after()` depois do commit) e o histórico, via `private.purge_property` |
| Proprietário | Sem vínculo com imóveis (ativos ou arquivados) | "Está vinculado aos imóveis IMV-0003, IMV-0007. Desvincule antes." | Convites (`cascade`). Se tinha acesso ao portal, o vínculo `user_id` some com a linha. A conta de login **não** é apagada, porque pode ser proprietário de outra carteira |
| Interessado | Sem contratos | "Aparece no contrato de 05/12/2026. Use 'Anonimizar dados' para atender um pedido de exclusão." | Vínculos com imóveis (`cascade`) e atividades, via `private.purge_lead` |
| Contrato | Nunca | "Contratos gerados são documentos preservados e não podem ser excluídos." | — |

- **Confirmação forte:** `AlertDialog` que lista o que será apagado, avisa "Esta ação não pode ser desfeita" e exige digitar o código do imóvel ou a palavra "EXCLUIR". O botão de confirmar fica desabilitado até a digitação conferir.
- **Onde fica o botão:** só no detalhe de registros **arquivados**, na seção "Zona de exclusão" no fim da página. Assim a exclusão passa sempre pelo arquivamento e não fica ao lado dos botões do dia a dia.
- **Registro de exclusões:** cada exclusão grava uma linha em `deletion_log` (sem nome nem dados pessoais), e a rastreabilidade de "quem apagou o quê e quando" se mantém.
- **Anonimização (D15)**, botão "Anonimizar dados" no interessado arquivado. `private.anonymize_lead` troca o nome por "Interessado anonimizado", limpa telefone, e-mail e mensagem, e limpa o `body` das atividades. Os snapshots dos contratos ficam intactos, com a justificativa exibida na tela. A operação é registrada em `deletion_log` com `reason = 'lgpd_request'`.
- **Snapshot dos contratos (achado 2):** `generate-contract.ts` passa a gravar `ownerId` em cada proprietário do snapshot dos contratos **novos**. Os antigos não mudam, porque são imutáveis.
- **Exclusão em massa:** fora do escopo (PRD).
- **Exclusão da conta do corretor:** fora do escopo do PRD. Fica registrada como pendência de LGPD.

**Testes:** as regras de `getDeletionBlockers` como funções puras sobre contagens, e testes em SQL (no Postgres local, como no `0010`):
- `purge_property` recusa um imóvel com contrato;
- DELETE direto em `property_history` continua falhando fora das funções;
- `set local imobpro.purge = 'on'` não tem efeito para a role `authenticated`, porque as escritas estão revogadas.

**Aceite (PRD):**
- [ ] O corretor arquiva registros elegíveis.
- [ ] Os arquivados saem das listagens principais, da vitrine, do dashboard e dos seletores (imóveis no assistente de contrato, imóveis no vínculo de interessado).
- [ ] Os arquivados podem ser consultados (aba "Arquivados" e detalhe em modo leitura).
- [ ] O sistema impede exclusões que comprometam dados relacionados (cada linha da tabela de impedimentos testada).
- [ ] O sistema explica o motivo do impedimento, com links para resolver.
- [ ] O histórico e os documentos preservados continuam íntegros: depois de excluir um proprietário que aparece num contrato antigo, o PDF baixado tem o mesmo SHA-256 gravado no banco.
- [ ] Extra: o corretor B não exclui nem anonimiza registros de A, nem chamando a action com ids de A.

### Spec 21 — Validação de responsividade, permissões e fluxos completos

Esta spec é de **verificação**, não de funcionalidade. O resultado é um relatório (`docs/validacao-v1.md`) com cada item marcado, evidências (capturas, respostas HTTP) e os problemas encontrados, que viram correções nesta mesma spec (se forem pequenas) ou um item novo para você decidir.

**0. Pré-requisito: fechar as validações pendentes.** Antes de validar a V1, fechar:
- todos os itens `[ ]` de `plano-fases-4-6.md` (Specs 11 a 17);
- o aceite do convite (Spec 05);
- o "Confirm email" (Spec 02).

Isso exige `0010` a `0017` executados no Supabase.

**1. Ambiente de validação:**
- projeto Supabase de **teste** (não o de produção), com o build de produção (`npm run build && npm run start`), não o `dev`;
- script de dados `scripts/seed-validacao.ts`, que cria os corretores A e B (A no pago, B no gratuito, perto do limite), proprietários com coproprietários, um proprietário com imóveis em duas carteiras, imóveis em todas as combinações de finalidade e status, interessados de vitrine e manuais, e um contrato de cada tipo;
- as senhas de teste ficam no próprio script de seed, nunca no relatório.

**2. Fluxos de ponta a ponta (critério "funcionam de ponta a ponta"):**

| # | Fluxo | Passos verificados |
|---|---|---|
| F1 | Corretor | Cadastro → confirmação de e-mail → login → perfil com slug e WhatsApp → recuperação de senha |
| F2 | Carteira | Proprietário → imóvel com 2 proprietários e fotos (ordenar e remover) → status por modalidade → histórico |
| F3 | Proprietário | Convite → e-mail → aceite com senha → portal mostra só os imóveis vinculados → notificação de status → tentativa de editar falha |
| F4 | Visitante | Vitrine em janela anônima → filtros → detalhe → galeria no touch → WhatsApp → formulário → confirmação |
| F5 | Atendimento | Notificação → CRM → status → observação → contrato a partir do imóvel → PDF → histórico do imóvel |
| F6 | Gestão | Dashboard → cada card abre uma listagem com o mesmo total → relatórios → exportação PDF e Excel com os mesmos totais |
| F7 | Plano | Limite do gratuito → aviso de 80% → bloqueio a 100% → (19b) assinatura → webhook → limites ampliados → cancelamento |
| F8 | Encerramento | Arquivar → consultar → reativar → exclusão bloqueada com motivo → exclusão permitida |

Com D16 aprovado, F1 a F5 viram testes Playwright em `e2e/`, rodando contra o projeto de teste.

**3. Matriz de permissões (critérios "sem acesso cruzado", "proprietário não edita", "visitante não acessa"):**

Um script `scripts/check-isolation.ts`, que pode rodar de novo a cada release, faz:
- **pela REST do Supabase, com a publishable key, como anônimo, como corretor B e como proprietário:** `select`, `insert`, `update` e `delete` em **todas** as tabelas públicas. O esperado é: anônimo não lê nada; B não lê nada de A; o proprietário não lê `properties`, `owners`, `leads` nem `contracts`; ninguém escreve;
- **pelo app, logado como B:** GET em cada rota de detalhe com ids de A (imóvel, proprietário, interessado, contrato, PDF do contrato, exportação com `proprietario={idDeA}`). O esperado é 404 ou um relatório vazio;
- **pelo app, sem login:** cada rota de `/painel` e `/portal` redireciona para `/entrar`;
- **Storage:** os objetos do bucket `contracts` não abrem por nenhuma URL pública nem assinada que o app exponha.

As Server Actions com ids de outra carteira são conferidas no checklist manual, porque o script não chama actions.

**4. Exposição de dados:**
- HTML e payload RSC da vitrine sem endereço, valor patrimonial, proprietário nem e-mail do corretor (busca nas respostas pela aba Rede);
- portal sem valor patrimonial nem observações internas;
- e-mails sem os dados proibidos (segurança, item 4);
- exportações sem CPF da contraparte;
- nenhum segredo no bundle do cliente: busca por `SECRET`, `sb_secret` e `RESEND` em `.next/static`.

**5. Responsividade (critério "formulários, cards, tabelas, galerias e dashboards"):** larguras de 360, 375, 768, 1024 e 1440 px, no navegador interno (`resize_window`), em **todas** as rotas do inventário abaixo. Em cada uma:
- sem rolagem horizontal da página (só dentro de tabelas com `overflow-x-auto`);
- alvos de toque de pelo menos 44 × 44 px;
- campos com o teclado certo no celular (`inputMode` numérico para telefone, CPF e valores; `type="email"`);
- o `Sheet` de filtros funciona;
- os diálogos cabem na tela;
- a galeria passa por gesto;
- o menu do painel no mobile (`MobileNav`) alcança todas as áreas, incluindo Notificações e Plano;
- o PDF baixa e abre no celular.

**6. Estados de carregamento, erro e vazio** (inventório atual):

| Área | `loading.tsx` | `error.tsx` | Observação |
|---|---|---|---|
| `(painel)/painel` | Sim | Sim | Conferir os `Suspense` das subpáginas, que fazem a sessão e os dados dentro da fronteira |
| `(portal)/portal` | Sim | Sim | Estado vazio "nenhum imóvel vinculado" |
| `(vitrine)/c/[slug]` | **Não** | Sim | Avaliar um skeleton da vitrine (a primeira visita sem cache demora mais) e um `not-found.tsx` próprio, previsto no plano anterior. Hoje cai no `not-found.tsx` da raiz |
| `(auth)` | **Não** | **Não** | Formulários client; conferir o estado de "enviando" dos botões e as mensagens de erro do Supabase traduzidas |
| Novas: `/painel/notificacoes`, `/painel/plano` | Herdam do painel | Herdam do painel | Estados vazios próprios |

Também: cada listagem tem estado vazio com ação, e cada filtro sem resultado tem "Limpar filtros". As mensagens de erro nunca mostram detalhes técnicos.

**7. Acessibilidade básica** (desejável, porque melhora a experiência de todos):
- navegação completa por teclado nos fluxos F1 a F5;
- foco visível;
- `label` em todos os campos;
- contraste AA nos temas claro e escuro (`prefers-color-scheme`);
- `alt` nas fotos;
- leitura de tela no sino e nas barras de uso.

Uma passada com o axe (pelo navegador interno, via JavaScript) nas páginas principais.

**8. Regras de negócio com validação verificável (critério do PRD):**
- `npm test` verde, com os testes das Fases 4 a 8;
- `npx tsc --noEmit` e `npm run build` sem erros nem avisos de Cache Components;
- um imóvel "ambos" percorrendo as combinações de status, conferido na vitrine, no dashboard, nos relatórios e nas notificações (recomendação da seção 16 do PRD);
- `npm audit --omit=dev` sem vulnerabilidades altas;
- Security Advisor e Performance Advisor do Supabase sem alertas críticos (RLS, `search_path` das funções, índices de FK).

**9. Prontidão para lançamento (checklist; não é código):**
- variáveis de ambiente de produção conferidas contra o `.env.example`;
- `NEXT_PUBLIC_SITE_URL` com o domínio real;
- URLs de redirecionamento do Supabase Auth só com o domínio de produção;
- "Confirm email" ligado e SMTP próprio ativo;
- backups do Supabase (o PITR depende do plano contratado);
- cron e webhook registrados com os segredos de produção;
- termos de uso e política de privacidade publicados e com link no cadastro, na vitrine e no formulário público (pendência do PRD);
- modelos de contrato revisados por profissional jurídico (D7 do plano anterior);
- remoção do aviso "MODELO — REVISAR" só depois dessa revisão.

**Aceite (PRD):**
- [ ] Os fluxos principais funcionam de ponta a ponta (F1 a F8).
- [ ] Não há acesso cruzado entre carteiras (script de isolamento e checklist de actions).
- [ ] Proprietários não conseguem editar dados.
- [ ] Visitantes não acessam áreas privadas.
- [ ] Contratos e documentos não são públicos.
- [ ] Formulários, cards, tabelas, galerias e dashboards funcionam em telas pequenas e grandes.
- [ ] Estados de carregamento, erro e ausência de dados são compreensíveis.
- [ ] Os limites de plano são respeitados.
- [ ] As principais regras de negócio têm validações verificáveis (testes e relatório).

---

## Verificação (em todas as specs)

- `npx tsc --noEmit`, `npm test` e `npm run build`.
- Teste manual no navegador interno com `npm run dev`, em 375 px e no desktop.
- **Isolamento com duas contas (A e B) a cada spec:** abrir ids de A logado como B, chamar as actions de B com ids de A, e consultar as tabelas novas pela REST do Supabase com a publishable key (anônimo e com o JWT de B).
- **Banco:** tentativas de `UPDATE`/`DELETE` em `billing_events`, `deletion_log`, `property_history` e `lead_activities` fora das funções controladas devem falhar.
- **Context7** (precisa de autorização em `/mcp`) para conferir a documentação atual do Resend, do provedor de pagamento escolhido e do Vercel Cron na implementação.

## Pendências do PRD que afetam este plano

- **Serviço de e-mail (D1):** bloqueia o e-mail da Spec 18 e o fechamento da Spec 05.
- **Domínio do produto:** necessário para o remetente dos e-mails e para a produção.
- **Preços e limites (D6), provedor (D7) e inadimplência (D8):** bloqueiam a Spec 19b. A 19a segue com os valores provisórios.
- **Retenção e exclusão de dados (D9, D14, D15)** e **termos e política de privacidade:** necessários antes do lançamento.
- **Revisão jurídica dos contratos.**

## Fora deste plano

Notificações por WhatsApp, e-mail marketing e automações configuráveis (fora da Spec 18). Cobrança anual, gestão contábil e definição final de preços (fora da Spec 19). Exclusão em massa, recuperação depois de exclusão definitiva e política jurídica completa de retenção (fora da Spec 20). Testes de carga, certificações e auditoria de segurança independente (fora da Spec 21). Exclusão da conta do corretor. Notificações em tempo real (o sino atualiza a cada navegação, como hoje).

---

## Acompanhamento das fases

- [ ] **Pré-requisito:** `0010` a `0014` executados no Supabase e validação das Fases 4 a 6 (`plano-fases-4-6.md`)
- [x] **Decisões:** D1 a D17 aprovadas como propostas em 20/12/2026. D6 vale como limite provisório; D7 (provedor de pagamento) segue em aberto e bloqueia a Spec 19b
- [ ] **Fase 7 — Planos, notificações e preparação comercial**
  - [x] Spec 18 — Notificações no painel e por e-mail: código pronto em 20/12 (eventos, sino no portal, `/painel/notificacoes`, `/portal/notificacoes`, preferências, fila de e-mail pelo Resend, cron diário). `0015` executado em 20/12. Validado no navegador: novo interessado pela vitrine gera notificação no painel com e-mail na fila (`pending`), abrir marca como lida e leva ao interessado, preferências gravam e voltam, painel e portal mostram só os tipos de cada área, tela em 375 px, cron responde 401 sem o segredo. **Falta:** configurar Resend e testar o envio real e a falha de envio; testar convite aceito e status (nenhum proprietário tem portal ainda, depende do SMTP e dos templates da Spec 05) e contrato gerado
  - [x] Spec 19a — Planos e limites (sem provedor): código pronto e `0016` executado em 20/12. Validado no build de produção: conta de teste no gratuito com 16 imóveis ativos vê o aviso de limite e não o formulário em "Cadastrar imóvel"; relatórios escondem a exportação e a rota responde 403; card do proprietário bloqueia o convite; `/painel/plano` mostra uso, comparação e histórico vazio, sem rolagem lateral em 375 px. Com uma assinatura `pro` temporária (já removida), o cadastro e a exportação liberam e a página mostra o vencimento. **Falta:** testar pela interface o bloqueio na action (corrida com duas abas), a notificação de 80% e 100% e a cota de contratos ao chegar em 3
  - [ ] Spec 19b — Contratação, webhook e ciclo da assinatura (depende de D7 e D8)
- [ ] **Fase 8 — Qualidade e preparação para lançamento**
  - [x] Spec 20 — Arquivamento, exclusão controlada e integridade dos registros: código pronto e `0017` executado em 20/12. Testes de SQL (numa transação desfeita): `purge_property` recusa imóvel com contrato; UPDATE/DELETE direto em `property_history`, `lead_activities` e `deletion_log` falham; `authenticated` com `imobpro.purge = on` não apaga nada nem executa as funções; caminho feliz de imóvel, anonimização e exclusão de interessado. Validado no build de produção com registros descartáveis: detalhe arquivado com faixa e campos desabilitados, aviso antes de arquivar, impedimentos com link (interessado com 2 contratos), confirmação digitada que só libera com a palavra certa, exclusão de imóvel, proprietário e interessado, anonimização, e as quatro linhas em `deletion_log`. **Falta:** teste do corretor B chamando as actions com ids de A; conferir o SHA-256 do PDF depois de excluir um proprietário que aparece em contrato; tela em 375 px dos detalhes arquivados
  - [ ] Spec 21 — Validação de responsividade, permissões e fluxos completos: **em andamento**, relatório em `validacao-v1.md`. Feito em 20/12: `scripts/check-isolation.mjs` (53/53 como anônimo, banco e rotas sem login), exposição de dados na vitrine, exportações e bundle, responsividade em 360 px, `npm audit` e build. Com o seed (corretor B e proprietário de portal): 97/97 pela REST e pelas rotas, vitrine com dois corretores e portal ok; Server Actions de B com ids de A: 24/24 recusadas. Em 22/12: 768, 1024 e 1440 px, vitrine e portal no celular e checagem própria de acessibilidade; corrigidos A5 (cabeçalho do portal), A6 (URL longa no interessado) e A7 (título fora de ordem). Playwright e axe instalados: 29 testes em `e2e/` (F2, F3 sem convite, F4, F5, F8, axe em 25 telas, celular), todos passando. **Falta:** SMTP (F1 e o convite do F3), decisão sobre alvos de toque (A1), galeria por gesto, fotos e contrato no e2e, teclado nos diálogos e o checklist de lançamento

Desvios da Spec 20:
- O modo leitura usa um `<fieldset disabled>` em volta das partes editáveis, em vez de esconder cada botão: campos e botões aparecem desabilitados, e o servidor recusa do mesmo jeito.
- A exclusão de proprietário é feita pela action (não há histórico imutável a apagar); imóvel e interessado passam por `private.purge_property` e `private.purge_lead`, que gravam o `deletion_log`.
- `leads.phone` passou a aceitar nulo, só para o interessado anonimizado. A anonimização também apaga as notificações do painel que levam ao interessado (o título tem o nome dele).
- Arquivar, reativar, excluir e anonimizar usam componentes compartilhados (`ArchiveToggle`, `ArchivedBanner`, `DeletionZone`, `TypedConfirmButton`), que substituem os três botões de arquivar por entidade.

Desvios da Spec 19a:
- "Plano" entra no menu lateral do painel, e não no menu do usuário, porque o painel já organiza tudo por ali.
- Fotos não geram notificação de limite: o aviso aparece na própria galeria, na hora do envio.
- Assinatura `active` com o período vencido também ganha os 7 dias de carência, como a `past_due`, para um webhook atrasado não rebaixar o corretor.

Desvios da Spec 18:
- As preferências de e-mail ficam na própria página de notificações (`/painel/notificacoes#preferencias` e `/portal/notificacoes#preferencias`), e não no perfil, para haver um só lugar no painel e no portal.
- Um e-mail que não sai em até 3 dias deixa de ser tentado; a notificação continua no painel.
- Sem `RESEND_API_KEY`, as notificações ficam `pending` (e não `skipped`), para o cron enviar quando o serviço for configurado.
- O sino, a lista e o "marcar todas como lidas" mostram só os tipos da área: no painel os do corretor, no portal os do proprietário (uma conta pode ser as duas coisas).
