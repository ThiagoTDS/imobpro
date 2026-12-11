# Plano de implementação — ImobiPro, Fases 1 a 3 (Specs 01 a 10)

## Contexto

O `docs/prd-inicial.md` define o ImobiPro, um SaaS para corretores autônomos. O repositório ainda é o template do `create-next-app` (Next 16.4, React 19.3, Tailwind v4, `cacheComponents` e React Compiler ligados) e não tem nenhum código de domínio. Este plano cobre as três primeiras fases do PRD: base e autenticação, proprietários e portal, imóveis. Ele segue as regras do `CLAUDE.md` e do `page-rules/`.

**Decisões já tomadas com o usuário:**
- Sem TanStack Query. Os dados vêm do servidor (`page.tsx` → `content.tsx`) e as mutações são Server Actions, como diz o CLAUDE.md.
- O projeto Supabase já existe. Os e-mails de auth usam o serviço nativo do Supabase; um SMTP próprio (Resend) entra antes do lançamento.
- A vitrine fica em `/c/[slug]`. O slug é editado no perfil (Spec 03); a vitrine em si é da Fase 4.
- Código do imóvel: sugerido automaticamente (`IMV-0001`, sequencial por corretor), editável e único na carteira.
- O imóvel ganha um campo próprio e opcional de **valor patrimonial**, separado dos valores de venda e aluguel.
- Cadastro **básico** de proprietário: nome, CPF/CNPJ, e-mail, telefone e observações. Endereço, estado civil e profissão ficam para a Fase 5.
- Fotos em **bucket público** com caminhos impossíveis de adivinhar. Documentos ficam num bucket privado, a partir da Fase 5.
- Limite provisório de fotos: 20 por imóvel e 10 MB cada, em constante. Na Spec 19 ele passa a vir do plano.

**Forma de trabalho (seção 15 do PRD):** uma spec por vez. Ao fim de cada spec eu reporto cada critério de aceite e aguardo sua autorização para seguir.

---

## Arquitetura transversal (montada na Spec 01 e na Spec 02)

**Dependências a instalar:** `@supabase/supabase-js`, `@supabase/ssr`, `drizzle-orm`, `postgres`, `zod`, `react-hook-form`, `@hookform/resolvers`, `server-only`, e shadcn/ui via `npx shadcn init` (traz Radix, `lucide-react`, `sonner` para toasts, entre outros). Nenhuma lib de teste nesta etapa (veja Verificação).

**Banco e SQL:**
- A fonte da verdade são os arquivos `.sql` em `supabase/`, numerados e executados em ordem no SQL Editor do Supabase.
- O `src/db/schema.ts` espelha esses arquivos em Drizzle, escrito à mão. Não uso `drizzle-kit` para migrar.
- O `src/db/index.ts` conecta o Drizzle por `DATABASE_URL` (pooler em transaction mode, `prepare: false`).
- Essa conexão usa a role `postgres`, que **ignora a RLS**. Por isso o isolamento acontece na DAL e nas actions: toda query filtra por `brokerId`, vindo de `requireBroker()`.
- Mesmo assim, toda tabela recebe RLS com políticas `broker_id = auth.uid()` como defesa em profundidade, porque a anon key expõe o PostgREST.
- Vínculos entre carteiras diferentes são bloqueados **no próprio banco**, por FKs compostas `(id, broker_id)`.

**Supabase e sessão:**
- `src/lib/supabase/server.ts` e `src/lib/supabase/client.ts` criam os clientes via `@supabase/ssr`.
- `src/lib/supabase/admin.ts` usa a secret key, é `server-only` e serve para convites e para URLs de upload assinadas.
- `src/proxy.ts` (no Next 16, o `middleware` virou `proxy`; veja `docs/01-app/01-getting-started/16-proxy.md`) renova o cookie de sessão e faz o redirecionamento otimista de `/painel` e `/portal` para `/entrar`.
- `src/lib/session.ts` concentra a verificação de acesso:
  - `requireAuth()`: usuário autenticado, via `supabase.auth.getUser()`.
  - `requireBroker()`: exige uma linha em `brokers` e devolve `{ userId, broker }`.
  - `requireOwnerAccess()`: exige ao menos um `owners.user_id = uid`.
- O perfil é derivado dos dados, sem coluna `role`. Quem tem linha em `brokers` é corretor. Quem tem registros de proprietário vinculados ao seu usuário é proprietário. Uma mesma pessoa pode ser os dois.

**Cache Components:** `page.tsx` não lê sessão no topo. A parte autenticada é um componente async dentro de `<Suspense>`, com skeleton de fallback (guia `docs/01-app/02-guides/authentication-with-cache-components.md`). As mutações chamam `revalidatePath`/`refresh` conforme `07-mutating-data.md`.

**Estrutura de rotas:**
```
src/app/
  page.tsx                          landing pública (Spec 01)
  (auth)/entrar | cadastro | recuperar-senha | redefinir-senha
  auth/confirm/route.ts             verifyOtp(token_hash) → redireciona para `next`
  (painel)/painel/
    page.tsx                        início/dashboard provisório
    perfil/                         Spec 03
    proprietarios/ [id]/ novo/      Spec 04-05
    imoveis/ [id]/ novo/            Specs 06-10
  (portal)/portal/ [imovelId]/      Spec 05 (consulta do proprietário)
  convite/aceitar/                  Spec 05
```
Cada página segue `page.tsx` + `_components/content.tsx` + `actions/` + `data-access/`, **sem underscore** em `actions/` e `data-access/`, conforme o CLAUDE.md. Os formulários usam shadcn Form + react-hook-form + Zod 4 (`z.flattenError`), com o schema compartilhado entre client e action.

**Variáveis de ambiente** (o `.env.example` vai versionado): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`.

---

## Arquivos SQL (`supabase/`, executar em ordem)

| Arquivo | Fase | Conteúdo |
|---|---|---|
| `0001_base.sql` | 1 | Função `set_updated_at()` (trigger genérico) |
| `0002_brokers.sql` | 1 | Tabela `brokers` (id = `auth.users.id`, `full_name`, `phone`, `whatsapp`, `slug` único e nulo até ser definido, `property_seq`, timestamps), trigger `security definer` em `auth.users` que cria o corretor quando `raw_user_meta_data.signup_as = 'broker'`, e RLS |
| `0003_owners.sql` | 2 | Tabela `owners` (`broker_id`, `name`, `document`, `email`, `phone`, `notes`, `user_id` nulo, `archived_at`), `unique(id, broker_id)`, `unique(broker_id, document)` quando o documento existe, e RLS do corretor |
| `0004_owner_invites.sql` | 2 | Tabela `owner_invites` (`owner_id`, `broker_id`, `email`, `token_hash`, `expires_at`, `accepted_at`, `created_at`) e RLS só para o corretor |
| `0005_properties.sql` | 3 | Enums `property_type`, `property_purpose` (`sale`, `rent`, `both`) e `commercial_status` (`available`, `reserved`, `negotiating`, `rented`, `sold`, `inactive`). Tabela `properties` com todos os campos da seção 7.4, mais `patrimonial_value`, `features text[]`, `sale_status`, `rent_status`, `is_published` e `archived_at`. `unique(broker_id, code)` e `unique(id, broker_id)`. CHECKs de coerência (abaixo) e trigger `set_property_code`: se o código vier vazio, gera o próximo `IMV-NNNN` livre da carteira |
| `0006_property_owners.sql` | 3 | Tabela de vínculo `(property_id, owner_id, broker_id)` com FKs compostas para garantir a mesma carteira. RLS do corretor, e políticas de leitura do proprietário em `properties` e no vínculo, via `owners.user_id = auth.uid()` |
| `0007_property_photos.sql` | 3 | Tabela `property_photos` (`storage_path`, `position`), bucket `property-photos` (público, 10 MB, jpeg/png/webp) e RLS |
| `0009_owners_cnpj_alfanumerico.sql` | 2 | Aceita o CNPJ alfanumérico (desde jul/2026) em bancos que rodaram a versão antiga do `0003` |
| `0008_property_history.sql` | 3 | Enum `history_event` e tabela `property_history` (`event`, `field`, `old_value jsonb`, `new_value jsonb`, `actor_id`, `created_at`). Um trigger bloqueia `UPDATE` e `DELETE`, o que deixa o histórico imutável |

**CHECKs de `properties` (Spec 09):**
- `sale_status` só existe se a finalidade inclui venda, e nesse caso é obrigatório. O mesmo vale para `rent_status` com aluguel.
- `sale_status <> 'rented'` e `rent_status <> 'sold'`.
- `sale_price` é obrigatório quando a finalidade inclui venda, e `rent_price` quando inclui aluguel.
- Valores monetários são `numeric(14,2)` e `>= 0`.

---

## Fase 1 — Base do produto e autenticação

### Spec 01 — Base visual e navegação
- Rodar `shadcn init` e adicionar os componentes base: button, input, form, label, card, sheet, dropdown-menu, skeleton, sonner, badge, select, textarea, checkbox, dialog, table e alert-dialog.
- Definir os tokens da marca (cores, raio) em `globals.css` via `@theme`, respeitando o dark mode.
- Ler a skill `frontend-design` antes de escolher a identidade visual. A direção pretendida: painel sóbrio e profissional, vitrine focada em fotos.
- Layouts:
  - `(painel)/layout.tsx`: sidebar no desktop e `Sheet` no mobile, menu do usuário e sair.
  - `(portal)/layout.tsx`: cabeçalho simples, sem menu de gestão.
  - `(auth)/layout.tsx`: cartão centralizado.
  - Landing pública com chamada para entrar ou cadastrar-se.
- A navegação mostra só as áreas já implementadas: Início, Imóveis, Proprietários e Perfil. As próximas entram em cada fase. O item `/portal` só aparece para quem é proprietário.
- Componentes compartilhados em `src/components`: `empty-state`, `page-header` e `loading-skeleton`, mais `error.tsx`, `not-found.tsx` e `loading.tsx` nos grupos de rota.
- Metadata do `layout.tsx` com `lang="pt-BR"`.
- **Aceite:** navegação por perfil, uso no mobile e no desktop, e estados vazio, carregando e erro.

### Spec 02 — Cadastro, login e recuperação
- **Cadastro** (nome, e-mail, telefone, senha e confirmação): `supabase.auth.signUp` com `options.data = { full_name, phone, signup_as: 'broker' }` e `emailRedirectTo = /auth/confirm?next=/painel`.
  - E-mail já cadastrado: o Supabase devolve um usuário com `identities: []`. Nesse caso a tela mostra uma mensagem clara.
- **Confirmação:** `auth/confirm/route.ts` chama `verifyOtp({ type, token_hash })`. No painel do Supabase é preciso editar os templates *Confirm signup*, *Reset password*, *Invite* e *Magic link* para usar `{{ .TokenHash }}`, e cadastrar a Site URL e as Redirect URLs. Esse passo fica descrito no plano para você fazer.
- **Login:** `signInWithPassword`. Se o erro for `email_not_confirmed`, a tela mostra uma mensagem e o botão "reenviar e-mail" (`auth.resend`).
- **Sair:** server action com `signOut`.
- **Recuperação:** `resetPasswordForEmail` redireciona para `/auth/confirm?next=/redefinir-senha`, onde `updateUser({ password })` define a nova senha.
- Todas as mensagens são em português, mapeadas a partir dos códigos de erro do Supabase.
- **Aceite:** criar conta, e-mail duplicado, verificação, entrar e sair, recuperar senha, mensagens claras.

### Spec 03 — Perfil do corretor e isolamento
- Executar `0001` e `0002`. O trigger cria a linha em `brokers` no signup.
- Tela `/painel/perfil`: editar nome, telefone, WhatsApp e slug. O slug aceita `^[a-z0-9-]{3,40}$`, deve ser único e mostra o link da futura vitrine `/c/{slug}`.
- `requireBroker()` vira a única porta de entrada das actions e DALs do painel. Padrão obrigatório: `where(and(eq(t.id, id), eq(t.brokerId, broker.id)))`. Não achou o registro: `notFound()`. Nunca 403 com dados.
- **Aceite:** um corretor não lê nem altera dados de outro, nem pela URL nem chamando a action diretamente. Teste com duas contas e a RLS via REST com a anon key.

## Fase 2 — Proprietários e portal

### Spec 04 — Proprietários
- Executar `0003`.
- Listagem `/painel/proprietarios` com busca por nome ou documento (via `searchParams`) e alternância entre ativos e arquivados.
- Páginas `novo` e `[id]`: ver, editar, arquivar e desarquivar.
- Validação no Zod: nome obrigatório. CPF/CNPJ é opcional; quando preenchido, valida os dígitos verificadores (função pura em `src/lib/validators/document.ts`). E-mail opcional e válido.
- A página `[id]` já reserva a seção "Imóveis vinculados", que fica vazia até a Spec 07.
- **Aceite:** cadastrar sem e-mail nem senha, consultar, editar, arquivar, e nada de outra carteira.

### Spec 05 — Convite e portal do proprietário
- Executar `0004`.
- Ação "Convidar" no proprietário (exige e-mail):
  1. Gera um token aleatório e guarda só o hash, com validade de 7 dias.
  2. Se o e-mail não tem conta, `admin.inviteUserByEmail(email, { redirectTo: /convite/aceitar?token=… })`.
  3. Se o e-mail já tem conta (um corretor, ou um proprietário de outra carteira), `signInWithOtp({ shouldCreateUser: false, emailRedirectTo: … })`.
  4. As duas mensagens são enviadas pelo Supabase.
- `/convite/aceitar`:
  1. Usuário recém-convidado: define a senha (`updateUser`).
  2. A action valida o token (hash bate, não expirou, não foi usado e o e-mail do convite é igual ao e-mail autenticado). Isso impede assumir o acesso de outro proprietário.
  3. Grava `owners.user_id = uid` e `accepted_at`.
- O corretor vê o status do convite (não convidado, pendente, aceito) e pode reenviar ou revogar.
- `/portal`: só leitura, lista os imóveis dos `owners` ligados ao usuário. Nesta fase mostra o estado vazio; com a Spec 07 passa a listar de verdade. A página `/portal/[imovelId]` só abre se o vínculo existir. O proprietário vê dados e fotos do imóvel, nunca dados de outros coproprietários.
- A recuperação de senha do proprietário reutiliza o fluxo da Spec 02.
- **Aceite:** convite enviado, senha criada, só imóveis vinculados, nada de edição, recuperação de senha, token não transferível.

## Fase 3 — Imóveis

### Spec 06 — Cadastro e edição de imóveis
- Executar `0005`.
- Formulário em seções: identificação, valores, localização, características e situação. O código é opcional: em branco, o banco gera o próximo `IMV-NNNN` no insert, e o formulário mostra a prévia (`property_seq + 1`) sem consumir número. Tipos e características ficam em listas fixas em `src/lib/property-options.ts` (piscina, varanda, elevador, churrasqueira etc.).
- Os campos de valor aparecem conforme a finalidade, e o Zod (`superRefine`) espelha os CHECKs do banco.
- Listagem `/painel/imoveis` com busca por código e título, filtros por finalidade e status, e alternância entre ativos e arquivados.
- **Aceite:** cadastrar com os campos da seção 7.4, validar obrigatórios e inválidos, editar, carteira correta, listagem.

### Spec 07 — Imóveis e coproprietários
- Executar `0006`.
- No imóvel, um seletor múltiplo de proprietários ativos da carteira, com adicionar e remover vínculo. No proprietário, a lista de imóveis vinculados.
- A action confere que os dois registros são do corretor, e a FK composta garante isso no banco. Remover um vínculo nunca apaga o imóvel nem o proprietário.
- O portal passa a refletir os vínculos.
- **Aceite:** N:N nos dois sentidos, nenhum vínculo entre carteiras, portal coerente.

### Spec 08 — Galeria de imagens
- Executar `0007`.
- **Upload:**
  1. Uma action valida a posse do imóvel e o limite provisório (`MAX_PHOTOS_PER_PROPERTY = 20`, com comentário `shortcut:` apontando para a Spec 19).
  2. A action devolve `createSignedUploadUrl` para o caminho `{broker_id}/{property_id}/{uuid}.{ext}`.
  3. O client envia o arquivo direto ao Storage, o que evita o limite de corpo das Server Actions.
  4. Uma segunda action registra a linha da foto.
- Falhas de envio aparecem por arquivo.
- Ordenar com botões subir/descer, que funcionam bem no touch sem lib de drag-and-drop. Uma action grava as posições numa transação.
- A capa é a `position = 0`, com selo "Destaque" e a ação "definir como destaque".
- Remover apaga o objeto no Storage e depois a linha.
- `next/image` com `remotePatterns` para o domínio do Supabase.
- **Aceite:** várias fotos, erros informados, ordenar, remover, destaque, limite respeitado. "A vitrine mostra as fotos" é validado na Fase 4.

### Spec 09 — Finalidade e status independentes
- Status por modalidade: venda aceita disponível, reservado, em negociação, vendido e inativo. Aluguel aceita disponível, reservado, em negociação, alugado e inativo. Fica num mapa em `src/lib/property-status.ts`, usado pelo select e pelo Zod.
- Na página do imóvel, um controle separado para cada modalidade com sua própria action. Mudar uma modalidade nunca toca na outra.
- Trocar a finalidade limpa e anula o status e o valor da modalidade removida, com confirmação.
- A função pura `isListedFor(property, 'sale' | 'rent')` (publicado, não arquivado e status `available`) fica pronta para a vitrine e os filtros da Fase 4.
- **Aceite:** finalidades, independência nos dois sentidos, nenhum estado incompatível oferecido. Os filtros públicos são validados na Fase 4.

### Spec 10 — Histórico de movimentações
- Executar `0008`.
- Helper `recordHistory(tx, { propertyId, event, field, oldValue, newValue, actorId })`, chamado **na mesma transação** das actions de imóvel.
- Eventos registrados: criação, mudança de preço (venda, aluguel, patrimonial), status por modalidade (com destaque para alugado e vendido como movimentação), finalidade, vínculo e desvínculo de proprietário, publicação e arquivamento. O enum já inclui `contract_generated` para a Fase 5.
- A aba "Histórico" no imóvel mostra uma linha do tempo em ordem cronológica, com data, hora e nome do responsável.
- O trigger da `0008` impede `UPDATE` e `DELETE`.
- **Aceite:** preço, status e movimentações registrados, com data, hora e responsável, consultáveis e imutáveis. O registro de contrato fica para a Spec 15.

---

## Verificação

- Ao fim de cada spec: `npx tsc --noEmit`, `npm run build` (pega erros de Suspense e cookies do Cache Components) e um teste manual no navegador interno com `npm run dev`, em desktop e mobile (375px).
- **Isolamento**, em todas as fases: duas contas de corretor (A e B).
  - Abrir por URL os IDs da carteira de A estando logado como B.
  - Chamar as actions de B passando IDs de A.
  - Chamar a REST do Supabase com a anon key para checar a RLS.
  - Tudo isso deve falhar.
- **Portal:** um proprietário com dois imóveis e um coproprietário, cada um vendo só os próprios imóveis e sem nenhuma ação de edição.
- **Banco:** tentar `UPDATE` e `DELETE` em `property_history` e inserir status incompatível. Os dois devem falhar.
- Testes automatizados (Jest, conforme as regras) só para as funções puras críticas: validação de CPF/CNPJ, mapa de status e `isListedFor`. Eles entram na Spec 04/09 se você aprovar. Até lá, a validação é pelo checklist manual acima.

## Fora deste plano
Vitrine pública, CRM, contratos, dashboard, relatórios, notificações, planos e a exclusão definitiva com área de arquivados completa (Specs 11 a 21). Nas Fases 1 a 3 entram só o arquivar e desarquivar das Specs 04 e 06.

---

## Acompanhamento das fases

Quando aprovado, este plano é copiado para `docs/plano-fases-1-3.md`, no repositório. Lá marco cada item assim que seus critérios de aceite forem validados.

- [x] **Fase 1 — Base do produto e autenticação**
  - [x] Spec 01 — Base visual e navegação
  - [x] Spec 02 — Cadastro, login e recuperação de acesso (pendente: religar "Confirm email" antes da produção)
  - [x] Spec 03 — Perfil do corretor e isolamento (acesso cruzado entre carteiras testado na Spec 04, com duas contas)
- [ ] **Fase 2 — Proprietários e portal**
  - [x] Spec 04 — Cadastro e gestão de proprietários (validada em 06/12 com duas contas e conferência no banco; inclui CNPJ alfanumérico, `supabase/0009`)
  - [ ] Spec 05 — Convite e portal do proprietário (código pronto; envio e cancelamento de convite testados. Falta validar o aceite: o link do e-mail chega sem `token_hash`, ou seja, os templates "Invite user"/"Magic link" do Supabase ainda não estão valendo)
- [x] **Fase 3 — Cadastro e gestão de imóveis**
  - [x] Spec 06 — Cadastro e edição de imóveis (validada em 06/12 no navegador e no banco: cadastro com código automático, validações, edição com código manual, filtros, arquivamento, 404 e celular. Não exercitados no navegador, só nos testes do schema e no banco: troca de finalidade e código duplicado)
  - [x] Spec 07 — Imóveis e coproprietários (validada em 06/12: dois proprietários num imóvel, os dois sentidos do vínculo, desvínculo sem apagar registros, banco conferido. O portal com imóveis vinculados depende do aceite da Spec 05 e não foi visto por um proprietário real; o bloqueio do portal para quem não é proprietário foi testado)
  - [x] Spec 08 — Galeria e armazenamento de imagens (validada em 10/12 no navegador, no banco e no Storage: envio de 3 fotos com recusa de GIF, destaque, ordem, remoção com confirmação, celular, bloqueio de upload anônimo e de imóvel de outra carteira. Limite de 20 fotos coberto só pelo código e testes. Fotos no portal dependem do aceite da Spec 05)
  - [x] Spec 09 — Finalidade e status independentes (validada em 10/12 no navegador e no banco: troca para "Venda e aluguel" exigindo o aluguel, aluguel "Alugado" sem mexer na venda e vice-versa, status incompatíveis não oferecidos, aviso e limpeza ao voltar para "Venda". `isListedFor` testada; filtros públicos ficam para a Fase 4. Desvio: aviso visível antes de salvar em vez de caixa de confirmação)
  - [x] Spec 10 — Histórico de movimentações (validada em 10/12 no navegador e no banco: status por modalidade, preço, vínculo e desvínculo de proprietário, arquivar e reativar, selo de movimentação em vendido; data, hora e responsável; UPDATE, DELETE e TRUNCATE bloqueados. Evento de cadastro coberto pelo código, sem teste no navegador; geração de contrato entra na Spec 15)
