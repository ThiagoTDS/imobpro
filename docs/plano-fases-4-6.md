# Plano de implementação — ImobiPro, Fases 4 a 6 (Specs 11 a 17)

## Contexto

Este plano cobre a vitrine pública e captação (Fase 4), o CRM e os contratos (Fase 5) e a gestão patrimonial com relatórios (Fase 6). Ele continua o `docs/plano-fases-1-3.md` e segue o `CLAUDE.md` e o `page-rules/`. A forma de trabalho é a mesma (seção 15 do PRD): uma spec por vez, critérios de aceite reportados ao fim de cada uma e sua autorização antes de seguir.

### Onde o projeto está hoje (13/12/2026, commit `ad56d7f`)

| Item | Situação |
|---|---|
| Fases 1 e 3 (Specs 01 a 03 e 06 a 10) | Implementadas e validadas (ver `plano-fases-1-3.md`) |
| Spec 04 | Validada |
| Spec 05 (convite e portal) | Código pronto; falta validar o aceite (templates "Invite user" e "Magic link" do Supabase). Não bloqueia as Fases 4 a 6 |
| SQL | `0001` a `0009` no repositório. Nada das Fases 4 a 6 existe ainda |
| Testes automatizados | Nenhum runner instalado (`package.json` sem `test`) |

**O que este plano reaproveita, sem reescrever:**
- `isListedFor(property, 'sale' | 'rent')` e `includesModality` em `src/lib/property-status.ts`: a regra de "disponível na vitrine".
- `recordHistory(executor, broker, propertyId, entries)` em `imoveis/record-history.ts`, e o evento `contract_generated`, que já existe no enum e em `src/lib/property-history.ts`.
- `PROPERTY_TYPES`, `FEATURES`, `PURPOSES` e os rótulos de status em `src/lib/property-options.ts`.
- `photoPublicUrl` e a capa em `position = 0` (`src/lib/property-photos.ts`); `next.config.ts` já libera o bucket no `next/image`.
- `parseBrlDecimal`/`formatBrl` em `src/lib/money.ts` (o `numeric` volta como string; nunca somar em float).
- `createAdminClient()` (secret key, `server-only`) em `src/lib/supabase/admin.ts`, para o bucket privado de contratos.
- `FormInput`, `FormTextarea`, `FormSelect`, `StatusBadge`, `EmptyState`, `PageHeader`, `PageSkeleton` e o padrão de filtros na URL de `property-filters.tsx`.
- Filtros que a listagem `/painel/imoveis` já aceita: `q`, `modalidade` (`sale`/`rent`), `status` (em qualquer das modalidades) e `arquivados=1`.
- `phoneSchema`, `optionalDocumentSchema`, `slugify` em `src/lib/validators.ts`.

---

## Decisões que preciso que você aprove

Itens marcados como **suposição** são minha proposta, não decisão do PRD.

| # | Decisão | Proposta |
|---|---|---|
| D1 | URL da vitrine e do imóvel | `/c/[slug]` e `/c/[slug]/imoveis/[id]` (id uuid, porque o código do imóvel é editável e quebraria links). Já decidido para a vitrine; o caminho do imóvel é suposição |
| D2 | O que a vitrine mostra de um imóvel reservado, em negociação, vendido ou alugado | Some da vitrine na modalidade em questão. A página de detalhe só abre se o imóvel estiver disponível em pelo menos uma modalidade, e mostra só as modalidades disponíveis. Link antigo de imóvel que saiu da vitrine dá 404 com link para a vitrine (suposição) |
| D3 | Cache da vitrine | `"use cache"` por corretor com `cacheTag`, invalidado por `updateTag` em toda action que mexe em imóvel, foto ou perfil. `cacheLife('hours')` como rede de segurança (detalhes na Spec 11) |
| D4 | Proteção do formulário público | Honeypot + limite por IP (hash) e por corretor no Postgres, sem serviço externo. Cloudflare Turnstile fica como opção se houver abuso (exige conta e chave) |
| D5 | Notificação de novo interessado (Spec 13) | Antecipar só a parte "no painel" da Spec 18: tabela `notifications` mínima e um sino no cabeçalho. **E-mail fica para a Spec 18**, porque o serviço de e-mail transacional ainda não foi definido (PRD, seção 16). Justificativa exigida pela seção 14 do PRD |
| D6 | Interessado repetido | Se o mesmo telefone já é um interessado ativo da carteira, o envio público vira uma nova atividade nele (e vincula o imóvel), em vez de criar um registro duplicado. A resposta ao visitante é idêntica nos dois casos |
| D7 | Texto jurídico dos contratos | Você fornece ou um advogado revisa. Até lá, eu monto os modelos com cláusulas-padrão marcadas "MODELO — REVISAR COM PROFISSIONAL JURÍDICO" em todas as páginas |
| D8 | Armazenamento dos contratos | PDF gerado guardado em bucket **privado** `contracts`, com o snapshot dos dados em `jsonb` e o hash SHA-256 do arquivo. Download só por Route Handler que confere a carteira. Nunca URL pública |
| D9 | Dados extras para o contrato | Proprietário ganha nacionalidade, estado civil, profissão, RG e endereço (opcionais, adiados da Fase 2 no plano anterior). Corretor ganha CRECI opcional no perfil |
| D10 | Bibliotecas novas | `@react-pdf/renderer` (PDF de contratos e relatórios; já está na lista de pacotes externos automáticos do Next) e `exceljs` (Excel). Não uso o pacote `xlsx` do npm, que está parado com vulnerabilidades conhecidas. Versões e compatibilidade com React 19.3 são conferidas na instalação |
| D11 | Critério de "elegível" nos valores potenciais | Valor potencial de venda = soma de `sale_price` com `sale_status = 'available'`. Aluguel: idem com `rent_status`. Reservado e em negociação ficam fora (suposição; alternativa: incluir tudo que não está vendido/alugado/inativo) |
| D12 | Imóveis arquivados no dashboard | Ficam fora de todos os indicadores. O relatório patrimonial tem a opção de incluí-los |
| D13 | TanStack Query | Continua fora, como no plano anterior: dados via props do servidor e Server Actions |

---

## Segurança transversal (vale para as três fases)

**1. Endurecimento da RLS (pré-requisito, `0010_rls_hardening.sql`).** Hoje `properties`, `property_owners` e `property_photos` têm políticas de INSERT/UPDATE/DELETE para `authenticated`. Como a publishable key é pública, um corretor logado pode chamar a REST do Supabase direto com o próprio JWT e:
- mudar preço ou status sem passar pelo `recordHistory`, furando a rastreabilidade da Spec 10;
- publicar um imóvel sem validação do Zod;
- no futuro, passar dos limites do plano (Spec 19).

O app escreve só pelo Drizzle no servidor, então essas escritas pela API não têm uso. Proposta: remover as políticas de escrita e fazer `revoke insert, update, delete` dessas tabelas para `anon, authenticated`, como já é feito em `owner_invites` e `property_history`. As leituras continuam pela RLS (defesa em profundidade). Todas as tabelas novas deste plano seguem o mesmo padrão: RLS ligada, só política de `select` do corretor e escritas revogadas.

**1b. Vazamento do valor patrimonial para o proprietário (achado nesta revisão).** O `portal-properties.ts` deixa de fora o valor patrimonial de propósito ("dado interno do corretor"). Mas a política `properties_owner_select` (`0006`) libera a **linha inteira** para o proprietário logado. Com o próprio JWT e a publishable key, ele chama `GET /rest/v1/properties?select=patrimonial_value,broker_id` e recebe o valor. O portal lê tudo pelo Drizzle, então a política não tem uso. O `0010` remove `properties_owner_select` e `property_photos_owner_select`, e o proprietário passa a ver só o que a DAL do portal entrega. A função `private.my_owned_property_ids()` pode continuar, porque só devolve ids.

**2. Server Actions públicas são endpoints públicos.** A action do formulário de interesse é um POST aberto para a internet. Ela:
- nunca recebe `broker_id` do cliente: deriva o corretor do `slug` e confere que o imóvel é dele, está publicado, não está arquivado e está disponível;
- valida tudo com Zod, com tamanhos máximos;
- aplica honeypot e limite de taxa antes de qualquer escrita;
- devolve mensagens genéricas, sem revelar se o telefone já existe na carteira.

**3. DTOs públicos explícitos.** A DAL da vitrine faz `select` coluna a coluna e devolve o tipo `PublicProperty`. Nunca sai para a vitrine: `address` (logradouro e número), `patrimonial_value`, proprietários, `broker_id`, observações, nada de `owners`. Do corretor saem só `full_name`, `slug` e `whatsapp`. E-mail e telefone pessoal ficam fora.

**4. Painel continua pelo `requireBroker()`.** Toda DAL e action nova filtra por `broker.id`; id de outra carteira dá `notFound()`. Os vínculos novos (interessado-imóvel, contrato-imóvel, contrato-interessado) usam FKs compostas `(id, broker_id)`, para o banco recusar mistura de carteiras.

**5. Arquivos privados.** Contratos e exportações nunca passam por URL pública. Contratos ficam no bucket privado sem políticas em `storage.objects` (só a secret key acessa). Exportações são geradas na hora e entregues pelo Route Handler com `Cache-Control: private, no-store` e `Content-Disposition: attachment`.

**6. Cabeçalhos de segurança** (a vitrine abre a superfície pública): `headers()` no `next.config.ts` com `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` e `frame-ancestors 'none'` (via CSP mínima) no painel, portal e auth. Um `robots.ts` bloqueia `/painel`, `/portal` e `/convite` e libera `/c/`.

**7. Dados pessoais (LGPD).** Interessados e contrapartes de contrato são dados pessoais de terceiros:
- O formulário público mostra um aviso curto: os dados vão para o corretor X, para contato sobre o imóvel. O link para a política de privacidade entra quando ela existir (pendência do PRD, seção 16).
- O IP é guardado só como hash HMAC com segredo próprio (`RATE_LIMIT_SECRET`), e o registro de envios é apagado após 7 dias.
- Nenhum dado de interessado ou contrato aparece em logs (`console.error` registra só o erro, nunca o input).

---

## Arquivos SQL novos (`supabase/`, executar em ordem)

| Arquivo | Spec | Conteúdo |
|---|---|---|
| `0010_rls_hardening.sql` | Pré-requisito da Fase 4 | Remove as políticas de escrita de `properties`, `property_owners` e `property_photos` e revoga INSERT/UPDATE/DELETE de `anon, authenticated` (item 1). Remove as políticas de leitura do proprietário `owners_self_select` (expunha as observações internas do corretor), `properties_owner_select` e `property_photos_owner_select` (item 1b). Também cobre `brokers` e `owners`, que tinham as mesmas escritas abertas (um corretor podia gravar `owners.user_id` sem convite), e revoga `TRUNCATE`, que a RLS não filtra. Os arquivos `0005` a `0007` recebem um comentário apontando para o `0010` |
| `0011_leads.sql` | 13 e 14 | Enums `lead_status` (`new`, `in_progress`, `visit_scheduled`, `negotiating`, `converted`, `lost`) e `lead_source` (`showcase`, `manual`). Tabela `leads` (`broker_id`, `name`, `phone`, `email`, `message`, `status`, `source`, `last_contact_at`, `archived_at`, timestamps), `unique(id, broker_id)`, índice parcial `(broker_id, phone) where archived_at is null` para a deduplicação. Tabela `lead_properties (lead_id, property_id, broker_id)` com FKs compostas (`on delete cascade` no lado do interessado e `restrict` no do imóvel). Tabela `lead_activities` (`kind`: `created`, `note`, `status_changed`, `contact_received`, `property_linked`, `property_unlinked`; `body`, `old_value`, `new_value`, `actor_id` nulo para envio público, `created_at`), só inclusão, com trigger que bloqueia UPDATE/DELETE como em `0008`. Tabela `public_form_submissions (ip_hash, broker_id, created_at)` com índices para o limite de taxa. RLS de leitura do corretor; escritas revogadas |
| `0012_notifications.sql` | 13 (base da 18) | Enum `notification_type` (já com os seis eventos da seção 7.11). Tabela `notifications` (`recipient_id`, `broker_id`, `type`, `title`, `link`, `dedupe_key` único quando presente, `read_at`, `created_at`). RLS: o destinatário só lê as próprias |
| `0013_contract_party_fields.sql` | 15 | `owners`: `nationality`, `marital_status`, `profession`, `rg`, `address` (todos opcionais, com CHECK de tamanho). `brokers`: `creci` opcional e `grant update (creci)` |
| `0014_contracts.sql` | 15 | Enum `contract_type` (`sale`, `rent`). Tabela `contracts` (`broker_id`, `property_id`, `lead_id` nulo, `type`, `template_version`, `data jsonb` com o snapshot completo, `storage_path`, `file_sha256`, `created_by`, `created_by_name`, `created_at`). FK composta para o imóvel com `restrict` e para o interessado com `restrict`. Imutável (trigger igual ao do histórico). Bucket `contracts` **privado**, 5 MB, só `application/pdf`, sem políticas em `storage.objects`. Índice `(broker_id, created_at desc)` |

`src/db/schema.ts` recebe o espelho de cada tabela quando a spec correspondente começa. A Fase 6 não cria tabelas; se algum relatório ficar lento, os índices entram num `0015`.

---

## Fase 4 — Vitrine pública e captação

### Spec 11 — Vitrine pública exclusiva do corretor

**Rotas:** um grupo `(vitrine)` com layout próprio, sem sessão e sem menu de gestão.
```
src/app/(vitrine)/c/[slug]/
  layout.tsx                       cabeçalho com nome do corretor e botão de WhatsApp geral
  page.tsx                         listagem (Spec 12 acrescenta filtros)
  not-found.tsx                    "vitrine não encontrada"
  imoveis/[id]/page.tsx            detalhe (Spec 12)
  _components/ data-access/ actions/
```

**Dados (`data-access/get-showcase.ts`):**
- `getShowcase(slug)` com `"use cache"`, `cacheTag('showcase:' + brokerId)` e `cacheLife('hours')`.
  - Busca o corretor pelo slug (nulo ou inexistente dá `notFound()`).
  - Devolve os imóveis elegíveis da carteira como `PublicProperty[]`: publicado, não arquivado e `isListedFor` em pelo menos uma modalidade, com a foto de capa.
  - Limite de 500 imóveis, com comentário `shortcut:` (paginar no banco se uma carteira passar disso).
- Os filtros da Spec 12 rodam em memória sobre esse array. Assim há uma entrada de cache por corretor, em vez de uma por combinação de filtros, e o banco não é consultado a cada visita ou robô.
- Os cálculos de elegibilidade reutilizam `isListedFor`. A condição SQL equivalente fica ao lado dela, em `src/lib/property-status.ts`, para a vitrine, o dashboard e os relatórios usarem a mesma regra.

**Invalidação:** helper `revalidateShowcase(brokerId)` em `src/lib/showcase-cache.ts` (chama `updateTag('showcase:' + brokerId)`), acrescentado ao lado do `refresh()` que já existe nestas actions:

| Arquivo | Actions |
|---|---|
| `imoveis/actions/save-property.ts` | `createProperty`, `updateProperty` (preço, finalidade, publicação, dados), `setPropertyArchived` |
| `imoveis/actions/modality-status.ts` | `setModalityStatus` |
| `imoveis/actions/property-photos.ts` | `confirmPhotoUpload`, `movePhoto`, `deletePhoto` |
| `perfil/actions/update-profile.ts` | `updateProfile` (nome, WhatsApp e slug; a tag é pelo id do corretor, então trocar o slug não deixa cache velho no endereço antigo, que passa a dar 404) |

`linkOwner`/`unlinkOwner` não mudam nada que a vitrine mostre e ficam de fora. Uma action futura que mude imóvel, foto ou perfil precisa chamar o helper; o comentário dele diz isso. **Risco:** esquecer uma chamada mostra um imóvel vendido como disponível por até uma hora (o `cacheLife`). A validação da spec testa cada linha da tabela acima.

**Painel:**
- No perfil, o link da vitrine fica clicável quando o slug existe. Sem slug, o painel mostra o aviso "Defina o endereço da sua vitrine".
- Sem WhatsApp cadastrado, o perfil avisa que os botões de WhatsApp não aparecerão.
- Na página do imóvel, um selo explica a situação na vitrine: "Na vitrine (venda)", "Fora da vitrine: não publicado", "Fora da vitrine: nenhuma modalidade disponível". Isso usa `isListedFor` e evita a dúvida "por que meu imóvel não aparece?".

**Metadata e SEO:** `generateMetadata` com o nome do corretor (vitrine) e o título, bairro e cidade do imóvel (detalhe). A imagem OG é a foto de capa. O título nunca inclui endereço ou dado privado.

**Visual:** ler a skill `frontend-design` antes. A direção do plano anterior vale: vitrine com foco em fotos, cards grandes, sem cara de painel administrativo.

**Aceite (PRD):**
- [ ] Cada corretor tem uma URL exclusiva (`/c/{slug}`).
- [ ] A vitrine mostra só imóveis da carteira correspondente (testar com dois corretores, cada um com imóveis publicados).
- [ ] Nenhum dado privado no HTML nem no payload RSC: conferir o código-fonte da página buscando endereço, valor patrimonial e nome de proprietário.
- [ ] Funciona em 375px e no desktop.
- [ ] A URL é compartilhável e abre sem login, em janela anônima.
- [ ] Imóvel arquivado, não publicado ou indisponível não aparece.

### Spec 12 — Pesquisa, filtros e detalhes do imóvel

**Filtros (via `searchParams`, validados por um schema Zod que cai no padrão quando o valor é inválido):**

| Parâmetro | Valores | Regra |
|---|---|---|
| `finalidade` | `venda`, `aluguel`, `todos` (padrão) | `venda`: só imóveis com `isListedFor(p, 'sale')`. `todos`: disponível em qualquer modalidade |
| `tipo` | chaves de `property-options.ts` | |
| `cidade`, `bairro` | opções vindas dos imóveis elegíveis do próprio corretor | Selects, não texto livre |
| `quartos` | mínimo de 1 a 4+ | |
| `precoMin`, `precoMax` | valor em reais, lido com `parseBrlDecimal` | Aplicados ao valor da modalidade escolhida. Com `todos`, entra o imóvel em que qualquer valor disponível estiver na faixa |
| `ordem` | `recentes` (padrão), `menor-preco`, `maior-preco` | Com `todos`, ordena pelo menor valor disponível do imóvel |
| `codigo` | texto | Busca exata pelo código, sem diferenciar maiúsculas (desejável 5.2) |

- Os filtros atualizam a URL (compartilhável), com um componente client que usa `useRouter`/`useSearchParams` atrás de `Suspense`, no mesmo padrão do `owner-filters.tsx`.
- No mobile, os filtros ficam num `Sheet` com botão "Filtrar".
- Estado vazio: "Nenhum imóvel encontrado com esses filtros", com botão para limpar.

**Card:** foto de capa (`next/image` com `sizes` correto), tipo, bairro e cidade, valor da modalidade (com `todos`, mostra as duas, rotuladas "Venda" e "Aluguel/mês"), quartos, banheiros, vagas e área. Venda e aluguel nunca aparecem somados nem num rótulo único.

**Detalhe (`imoveis/[id]`):**
- Busca pelo id dentro do resultado de `getShowcase(slug)`: se o imóvel não está lá (outra carteira, não publicado, arquivado ou indisponível), dá `notFound()`. Isso garante que o detalhe nunca mostra mais que a listagem.
- O detalhe precisa de campos além do card (descrição, características, todas as fotos, condomínio, IPTU). Duas opções: incluir esses campos no `getShowcase` ou criar um `getShowcaseProperty(slug, id)` cacheado com a mesma tag. Escolho a segunda, para a listagem não carregar descrição e galeria de todos os imóveis.
- Conteúdo: galeria, título, código, tipo, bairro/cidade/estado (sem logradouro), valores separados por modalidade disponível, condomínio e IPTU rotulados como mensal e anual, características com rótulos em português, mobiliado, descrição com quebras de linha preservadas e sem HTML.

**Galeria:** imagem principal e miniaturas. Ao tocar, abre um `Dialog` em tela cheia com anterior/próximo, setas do teclado, contador "3 de 12" e `alt` descritivo ("Foto 3 do imóvel {título}"). Sem biblioteca de carrossel; rolagem com `scroll-snap` no mobile.

**Aceite (PRD):**
- [ ] Filtra por venda e por aluguel.
- [ ] Os resultados respeitam a disponibilidade da modalidade: um imóvel de finalidade "ambos" alugado e disponível para venda aparece em "venda" e não em "aluguel" (PRD, seção 16, recomendação de validação).
- [ ] Os cards mostram imagem, bairro e valor aplicável.
- [ ] O detalhe mostra as informações públicas cadastradas.
- [ ] A galeria permite ver todas as fotos, inclusive no touch.
- [ ] Responsivo.
- [ ] Extra de segurança: abrir `/c/{slugA}/imoveis/{idDeB}` dá 404.

### Spec 13 — Contato por WhatsApp e formulário de interesse

**WhatsApp:**
- `src/lib/whatsapp.ts`: `whatsappLink(numero, mensagem)`. Se o número tem 10 ou 11 dígitos, prefixa `55`. Monta `https://wa.me/{numero}?text={encodeURIComponent(mensagem)}`.
- Mensagem do imóvel: `Olá! Tenho interesse no imóvel {código} – {título} ({bairro}, {cidade}). {URL do imóvel}`. Na vitrine geral: `Olá! Vi sua vitrine no ImobiPro e gostaria de mais informações.`
- Link com `target="_blank" rel="noopener noreferrer"`. Corretor sem WhatsApp: o botão não aparece e o formulário vira o contato principal.
- Teste unitário de `whatsappLink`: prefixo do DDI, número já com DDI e caracteres especiais na mensagem.

**Formulário de interesse (página de detalhe):**
- Campos: nome (2 a 120), telefone (`phoneSchema`), mensagem opcional (até 2.000), mais o honeypot `website`, escondido de leitores de tela e do teclado.
- Schema Zod compartilhado entre client e action, `Field` + react-hook-form, no padrão do projeto.
- Aviso de privacidade abaixo do botão.

**Action `actions/submit-interest.ts` (pública), nesta ordem:**
1. Validar o input (Zod). Honeypot preenchido: responde sucesso falso e não grava nada.
2. Limite de taxa: lê o IP de `x-forwarded-for`/`x-real-ip` via `headers()` e calcula `HMAC-SHA256(ip, RATE_LIMIT_SECRET)`. Limites iniciais em constante: 5 envios por IP em 10 minutos, 20 por IP por dia e 100 por corretor por dia. Acima disso: "Muitas tentativas. Tente de novo mais tarde ou chame no WhatsApp". **Suposição:** deploy na Vercel, que preenche esses cabeçalhos de forma confiável. Em outro host o proxy reverso precisa ser configurado, e isso fica anotado.
3. Resolver o corretor pelo slug e o imóvel pelo id, exigindo que seja do corretor e elegível (a mesma regra da vitrine, consultada no banco, sem cache). Imóvel inelegível: mensagem genérica.
4. Numa transação:
   - registrar a linha em `public_form_submissions`;
   - procurar um interessado ativo com o mesmo telefone na carteira (D6). Se existe: vincula o imóvel (se ainda não estiver vinculado), cria a atividade `contact_received` com a mensagem e atualiza `last_contact_at`. Se não existe: cria o interessado (`source = 'showcase'`, `status = 'new'`), o vínculo e a atividade `created`;
   - inserir a notificação "Novo interessado: {nome} – {código do imóvel}", com link para o interessado.
5. Apagar envios com mais de 7 dias do registro de limite, dentro de `after()`, sem atrasar a resposta.
6. Responder sempre com a mesma mensagem de sucesso: "Recebemos seu contato. O corretor vai falar com você em breve."

**Notificação no painel (antecipação justificada, D5):**
- Sino no cabeçalho do painel com contador de não lidas e lista das 10 últimas (`DropdownMenu`, que já existe). Clicar marca como lida e abre o link.
- Data-access e action filtram por `recipient_id = userId`.
- A Spec 18 acrescenta e-mail, preferências, os outros eventos e a página de notificações.

**Onde o corretor vê o interessado:** a tela do CRM é a Spec 14, a seguinte. Entre as duas specs, o link da notificação aponta para `/painel/interessados/[id]`, que nasce na Spec 14. Por isso proponho validar as Specs 13 e 14 em sequência, sem deploy no meio.

**Aceite (PRD):**
- [ ] O botão de WhatsApp usa o número do corretor certo (testar com dois corretores).
- [ ] A mensagem inicial identifica o imóvel (código, título e link).
- [ ] O formulário valida nome e telefone, no client e na action (chamada direta com dados inválidos é recusada).
- [ ] O envio cria um interessado vinculado ao imóvel e ao corretor.
- [ ] O visitante recebe confirmação.
- [ ] O corretor recebe notificação no painel. **E-mail pendente da Spec 18** (D5).
- [ ] Proteção contra abuso: o 6º envio em 10 minutos do mesmo IP é recusado, o honeypot descarta envios, e um `property_id` de outra carteira ou não publicado é recusado.
- [ ] Extra: um usuário com a publishable key não consegue ler nem inserir `leads` pela REST do Supabase.

---

## Fase 5 — CRM e contratos

### Spec 14 — CRM e gestão de interessados

**Rotas** (`/painel/interessados`, no padrão de `proprietarios/`):
```
interessados/
  page.tsx  _components/  actions/  data-access/  schema.ts
  novo/page.tsx
  [id]/page.tsx
```
O item "Interessados" entra no menu do painel (`painel-nav.tsx`).

**Listagem:**
- Busca por nome, telefone ou e-mail, com os curingas do LIKE escapados como em `list-owners.ts`.
- Filtros por status, origem (vitrine ou manual) e imóvel, e alternância ativos/arquivados, tudo pela URL.
- Ordenação por último contato (padrão) ou cadastro.
- No desktop, tabela. No mobile, cards. Selo de status com cor por estado e destaque para "novo".
- Limite de 500 com comentário `shortcut:`, como em proprietários.

**Cadastro manual (`novo`):** nome e telefone obrigatórios; e-mail, mensagem/observação inicial e imóveis de interesse opcionais. O seletor mostra só imóveis ativos da carteira. A origem é `manual` e o status inicial é `new`.

**Detalhe (`[id]`):**
- **Dados:** formulário de edição (nome, telefone, e-mail) e botão "Chamar no WhatsApp" para o telefone do interessado, reutilizando `whatsappLink`.
- **Status:** select com os seis status do PRD. A action grava o novo status e a atividade `status_changed` (anterior e novo) na mesma transação. Mudar para o mesmo status não faz nada.
- **Imóveis de interesse:** lista com link para cada imóvel no painel, mais adicionar e remover vínculo. A action confere que interessado e imóvel são da carteira; a FK composta garante isso no banco. Cada vínculo e desvínculo vira uma atividade.
- **Atendimento:** linha do tempo das atividades (mais recentes primeiro), com data, hora e responsável ("Visitante da vitrine" quando `actor_id` é nulo), e um campo para registrar observação (até 2.000 caracteres). Observações não são editadas nem apagadas: corrigir é registrar outra, como no histórico de imóveis.
- **Arquivar e reativar:** com `AlertDialog`. Arquivado sai da lista principal e continua consultável pelo filtro "arquivados".
- A mensagem enviada pelo visitante aparece como texto puro, nunca como HTML, porque é conteúdo não confiável da internet.

**Integração com a Spec 13:** o selo "novo" e o contador da notificação levam à mesma lista filtrada (`?status=new`).

**Aceite (PRD):**
- [ ] Cadastrar interessado manualmente.
- [ ] Editar e consultar.
- [ ] Associar e desassociar imóveis.
- [ ] Atualizar os seis status, com registro na linha do tempo.
- [ ] Registrar observações.
- [ ] Isolamento: o corretor B não abre, não edita e não vincula interessados de A, nem pela URL, nem chamando a action com ids de A, nem vinculando um imóvel de A a um interessado de B.
- [ ] Arquivar e reativar.

### Spec 15 — Modelos e geração de contratos em PDF

**Rotas:**
```
contratos/
  page.tsx                      lista dos contratos gerados (filtro por tipo e imóvel)
  novo/page.tsx                 assistente em etapas (?tipo=&imovel=)
  [id]/page.tsx                 resumo do contrato e botão de download
  [id]/pdf/route.ts             GET: download do PDF (confere a carteira)
  modelos/[tipo]/route.ts       GET: modelo em branco para preenchimento manual
  _components/ actions/ data-access/ templates/
```
Os `route.ts` ficam em segmentos sem `page.tsx`, como exige o Next. O item "Contratos" entra no menu. A página do imóvel ganha o botão "Gerar contrato", que abre `novo?imovel={id}`.

**Modelos (`templates/`):**
- Um componente `@react-pdf/renderer` por tipo (`sale-contract.tsx`, `rent-contract.tsx`) e uma constante `TEMPLATE_VERSION`.
- O mesmo componente gera o documento preenchido e o modelo em branco (campos vazios viram linhas para preencher à mão), o que mantém um único texto por tipo.
- Rodapé em toda página: "Documento gerado pelo ImobiPro. Não constitui assinatura digital nem validação jurídica." Até a revisão jurídica (D7), também: "MODELO — REVISAR COM PROFISSIONAL JURÍDICO".
- Fonte embutida com acentuação correta, testada com "ç", "ã" e "º".

**Assistente (`novo`), em etapas, com o estado no client e os dados prontos vindos do servidor:**
1. **Tipo e imóvel.** Compra e venda exige finalidade com venda; locação exige finalidade com aluguel. Imóvel arquivado não aparece. Imóvel já vendido ou alugado aparece com aviso, sem bloqueio, porque o contrato pode ser justamente o registro da operação.
2. **Dados do imóvel e dos proprietários.** Pré-preenchidos com código, endereço completo, cidade/estado, área, valor da modalidade e, para cada proprietário vinculado, nome, CPF/CNPJ e os campos da D9. O corretor pode corrigir no contrato; isso **não altera** o cadastro (fica só no snapshot). Imóvel sem proprietário vinculado: aviso e link para vincular.
3. **Comprador ou locatário.** Nome, CPF/CNPJ (`optionalDocumentSchema`, obrigatório aqui), RG, nacionalidade, estado civil, profissão, endereço, e-mail e telefone. Opção de partir de um interessado do CRM (preenche nome, telefone e e-mail e grava `lead_id`).
4. **Condições.**
   - Venda: preço, sinal, forma de pagamento, prazo para a escritura, foro.
   - Locação: aluguel mensal, dia de vencimento, início, prazo em meses, índice de reajuste (IGP-M, IPCA ou outro), garantia (caução, fiador, seguro-fiança ou nenhuma) e valor da caução, foro.
   - Para os dois: dados do corretor (nome e CRECI, vindos do perfil).
5. **Revisão.** Tudo em modo leitura, agrupado por seção, com "voltar e editar" por etapa e um checkbox obrigatório: "Revisei os dados e sei que o modelo deve ser revisado juridicamente".

**Action `generate-contract.ts`:**
1. `requireBroker()`. Validar o payload inteiro com o schema Zod do tipo (o mesmo do client).
2. Recarregar o imóvel do banco, exigindo que seja da carteira, não arquivado e com a finalidade compatível. Se veio `lead_id`, conferir que é da carteira.
3. Montar o snapshot: os dados do formulário mais `template_version` e a data de geração.
4. Gerar o PDF com `renderToBuffer` e calcular o SHA-256.
5. Enviar ao bucket `contracts` em `{broker_id}/{contract_id}.pdf` com `createAdminClient()`.

Os valores do contrato usam `parseBrlDecimal` no schema; como o schema transforma o texto, o client envia `form.getValues()` à action, no mesmo padrão do `property-form.tsx` (CLAUDE.md).
6. Numa transação: inserir em `contracts` e chamar `recordHistory(tx, broker, propertyId, [{ event: 'contract_generated', newValue: { contractId, type } }])`. O `history-timeline.tsx` ganha o rótulo desse evento com link para o contrato (o rótulo-base já existe em `src/lib/property-history.ts`).
7. Se a transação falhar, apagar o objeto enviado. Isso evita arquivo órfão. Ordem inversa (gravar antes de enviar) deixaria um contrato sem arquivo, que é pior.
8. Redirecionar para `/painel/contratos/{id}`.

A notificação "contrato gerado" é da Spec 18. A Spec 15 deixa o ponto de chamada marcado.

**Download (`[id]/pdf/route.ts`):**
- `requireBroker()` e busca por `id` + `broker_id`; senão 404.
- Baixa o objeto com o cliente admin e responde com o PDF, `Content-Disposition: attachment; filename="contrato-{codigo}-{data}.pdf"` e `Cache-Control: private, no-store`.
- Sem URL assinada exposta ao navegador, para não haver link reutilizável.
- O PDF guardado nunca é regerado: o download devolve exatamente o arquivo cujo hash está no banco.

**Modelos em branco (`modelos/[tipo]/route.ts`):** exige corretor logado (os modelos são parte do produto, não conteúdo público). Responde com o PDF em branco do tipo, gerado na hora.

**Perfil e proprietário:** o formulário do proprietário ganha a seção opcional "Dados para contrato" (D9), e o perfil ganha o campo CRECI. Os schemas e o `toOwnerRow` são atualizados.

**Aceite (PRD):**
- [ ] Existem modelos de compra e venda e de locação.
- [ ] O corretor baixa os modelos em branco.
- [ ] O contrato pode ser iniciado a partir de um imóvel.
- [ ] Os dados disponíveis do imóvel e dos proprietários aparecem preenchidos.
- [ ] O corretor completa e revisa antes de gerar.
- [ ] O PDF é gerado e baixado, com acentuação correta.
- [ ] Só o corretor dono baixa: o corretor B recebe 404 em `/painel/contratos/{idDeA}/pdf`; sem login, vai para `/entrar`; o objeto não abre por nenhuma URL pública do Storage.
- [ ] A geração aparece no histórico do imóvel.
- [ ] Extra: `UPDATE` e `DELETE` em `contracts` falham no banco, e o imóvel com contrato não pode ser apagado (FK `restrict`, base da Spec 20).

---

## Fase 6 — Gestão patrimonial e relatórios

### Fonte única dos critérios

Os critérios de cálculo precisam ser os mesmos no dashboard, na listagem de imóveis e nos relatórios (PRD: "indicadores deverão ter critérios de cálculo consistentes" e "listagens coerentes"). Hoje as condições ficam dentro de `list-properties.ts`. A Spec 16 move essa montagem para `buildPropertyWhere(brokerId, filtros)` em `imoveis/data-access/property-where.ts`, usada pela listagem, pelo dashboard, pelos relatórios e pelas exportações.

Filtros (na URL da listagem):
- **já existem:** `q`, `modalidade`, `status` (qualquer modalidade) e `arquivados`. Note que `status=available` já é exatamente "disponível em pelo menos uma modalidade", `status=rented` só casa com aluguel e `status=sold` só com venda;
- **novos:** `venda` e `aluguel` (status de uma modalidade só, para os valores potenciais), `proprietario` (id, conferido contra a carteira) e `valorPatrimonial=com`.

Os novos filtros aparecem como "chips" removíveis acima da lista, em vez de mais selects, porque só chegam por link do dashboard ou do relatório. Cada indicador é definido como um objeto de filtros: o link do card é `/painel/imoveis?` + esses filtros, e a contagem usa a mesma condição.

### Spec 16 — Dashboard e indicadores clicáveis

Substitui a tela provisória de `/painel` (`painel/page.tsx`). Uma única consulta agregada com `count(*) filter (where …)` e `sum(…) filter (where …)`, sempre com `broker_id` da sessão e `archived_at is null` (D12):

| Indicador | Critério | Clique abre |
|---|---|---|
| Total de imóveis | Não arquivados | `/painel/imoveis` |
| Disponíveis | `sale_status = 'available'` ou `rent_status = 'available'` (o imóvel conta uma vez) | `?status=available` (já existe) |
| Alugados | `rent_status = 'rented'` | `?status=rented` (já existe) |
| Vendidos | `sale_status = 'sold'` | `?status=sold` (já existe) |
| Valor patrimonial cadastrado | Soma de `patrimonial_value`, com a legenda "N de M imóveis com valor informado" | `?valorPatrimonial=com` |
| Valor potencial de venda | Soma de `sale_price` com `sale_status = 'available'` (D11) | `?venda=available` |
| Valor potencial de aluguel (mensal) | Soma de `rent_price` com `rent_status = 'available'` (D11) | `?aluguel=available` |
| Imóveis por proprietário | Contagem de vínculos com imóveis não arquivados, por proprietário ativo; os 10 maiores | Cada linha abre `?proprietario={id}`; "ver todos" abre o relatório por proprietário |

**Regras de exibição:**
- Cada valor tem rótulo e uma frase curta de explicação (por exemplo, "Soma dos valores patrimoniais informados. Não é receita."). Venda e aluguel ficam em cards separados e nunca são somados.
- Um imóvel com dois proprietários conta para os dois na lista por proprietário, e o card avisa isso. Por isso a soma da coluna pode passar do total.
- Somas: feitas no banco (`sum` sobre `numeric`), que devolve texto. A exibição usa `formatBrl` de `@/lib/money`; nada é somado em JavaScript.
- Carteira vazia: o estado vazio atual continua, com os atalhos para cadastrar.
- Cards são `Link`s inteiros, com foco visível e texto acessível ("Ver os 4 imóveis alugados"). Grade de 1 coluna no mobile, 2 no tablet, 4 no desktop.
- A página fica atrás de `Suspense` com skeleton, porque lê a sessão.

**Testes:** testes de `buildPropertyWhere` e das definições dos indicadores com um imóvel "ambos" alugado e disponível para venda, que deve contar como disponível, como alugado e no potencial de venda, e não no potencial de aluguel.

**Aceite (PRD):**
- [ ] Total, disponíveis, alugados e vendidos.
- [ ] Valor patrimonial cadastrado.
- [ ] Potenciais de venda e de aluguel separados.
- [ ] Imóveis por proprietário, considerando os vínculos.
- [ ] Cada indicador abre uma listagem cujo total bate com o número do card (conferir todos).
- [ ] Dados exclusivos da carteira: com duas contas, os números de B não mudam quando A cadastra imóveis.

### Spec 17 — Relatórios gerenciais e exportações

**Rota:** `/painel/relatorios`, com o item "Relatórios" no menu. Um seletor de tipo (`?tipo=`) e os filtros de cada tipo na URL. A mesma função de data-access alimenta a tela e as duas exportações, o que garante que o arquivo bate com a consulta.

| Relatório (`tipo`) | Filtros | Colunas / conteúdo |
|---|---|---|
| Imóveis por proprietário (`proprietario`) | Proprietário (obrigatório para a lista detalhada; sem ele, mostra o resumo de todos), incluir arquivados | Código, título, tipo, bairro/cidade, finalidade, status por modalidade, valores separados, valor patrimonial, coproprietários |
| Situação dos imóveis (`situacao`) | Finalidade, status de venda, status de aluguel, publicado | Contagem por status em cada modalidade e a lista filtrada |
| Patrimonial (`patrimonio`) | Proprietário, tipo, cidade, incluir arquivados | Totais separados (patrimonial, potencial de venda, potencial de aluguel), mesmos critérios do dashboard, e a lista por imóvel |
| Interessados e conversões (`interessados`) | Período (cadastro), origem, status, imóvel | Total, quantidade por status, taxa de conversão (convertidos ÷ total do período, com a fórmula escrita na tela), por origem, e a lista |
| Contratos gerados (`contratos`) | Período, tipo, imóvel | Data, tipo, imóvel, contraparte (nome), responsável. **Sem CPF nem dados completos da contraparte** na exportação |

- Período: padrão dos últimos 30 dias, máximo de 24 meses, datas validadas no Zod e interpretadas no fuso `America/Sao_Paulo`.
- Telas com tabela rolável no mobile (`overflow-x-auto`) ou cards, e estado vazio por relatório.

**Exportação (`relatorios/exportar/route.ts`, GET com os mesmos parâmetros e `formato=pdf|xlsx`):**
- `requireBroker()`, o mesmo schema de filtros e a mesma função de dados. Parâmetro inválido: 400 genérico.
- **PDF:** `@react-pdf/renderer`, com cabeçalho (nome do relatório, corretor, filtros aplicados, data e hora da geração) e paginação.
- **Excel:** `exceljs`, uma aba de dados e uma de "Filtros". Valores monetários como número com formato BRL, datas como data.
- **Injeção de fórmula:** nomes e mensagens de interessados vêm do formulário público. Todo texto é gravado como string, e texto que começa com `=`, `+`, `-`, `@`, tab ou CR recebe um apóstrofo na frente. Teste unitário dessa função.
- Respostas com `Content-Disposition: attachment`, nome de arquivo sem dados pessoais (`relatorio-situacao-2026-12-06.xlsx`) e `Cache-Control: private, no-store`.
- Limite de linhas na exportação (5.000, em constante com `shortcut:`), com aviso na tela se o resultado passar disso.

**Aceite (PRD):**
- [ ] Relatório de imóveis por proprietário; selecionar um proprietário mostra os imóveis dele.
- [ ] Relatório por situação.
- [ ] Relatório patrimonial.
- [ ] Relatório de interessados e conversões.
- [ ] Relatório de contratos gerados.
- [ ] Exportação em PDF e Excel de cada um.
- [ ] O arquivo exportado tem as mesmas linhas e totais da tela com os mesmos filtros.
- [ ] Permissões: o corretor B exportando com `proprietario={idDeA}` recebe um relatório vazio (ou 404), nunca dados de A; sem login, a rota redireciona para `/entrar`.

---

## Verificação (em todas as specs)

- `npx tsc --noEmit` e `npm run build` (pega erros de Suspense e de dados dinâmicos do Cache Components, que a vitrine com `"use cache"` torna mais prováveis).
- Teste manual no navegador interno com `npm run dev`, em 375px e no desktop.
- **Isolamento com duas contas (A e B), a cada spec:** abrir ids de A logado como B, chamar as actions de B com ids de A, e chamar a REST do Supabase com a publishable key (anônimo e com o JWT de B) nas tabelas novas. Tudo deve falhar.
- **Vitrine:** janela anônima; procurar no HTML e no payload RSC (aba Rede) por endereço, valor patrimonial, nome de proprietário e e-mail do corretor; nenhum pode aparecer.
- **Status por modalidade:** um imóvel "ambos" percorrendo as combinações de status, conferido na vitrine, no dashboard e nos relatórios (recomendação da seção 16 do PRD).
- **Banco:** tentativas de `UPDATE`/`DELETE` em `lead_activities` e `contracts`, e de vínculo entre carteiras em `lead_properties` e `contracts`, devem falhar.
- **Testes automatizados:** não há runner instalado (o Jest das `page-rules` nunca entrou). Proponho instalar na Spec 11 (se você aprovar), começando pelas funções que já existem e que este plano passa a usar na vitrine (`isListedFor`, `parseBrlDecimal`), e cobrir as funções puras críticas deste plano: `whatsappLink`, o schema de filtros da vitrine, `buildPropertyWhere`/indicadores e o escape de fórmulas do Excel. O restante segue o checklist manual.

## Pendências do PRD que afetam este plano

- **Serviço de e-mail transacional:** necessário para o e-mail de novo interessado (Spec 18). Recomendação do plano anterior: Resend.
- **Política de privacidade e termos:** o formulário público e a vitrine precisam do link antes do lançamento.
- **Texto jurídico dos modelos de contrato** (D7).
- **Host de produção:** o limite de taxa depende de um IP confiável nos cabeçalhos.
- **Context7:** o servidor MCP precisa de autorização (`/mcp`) para eu consultar a documentação atual de `@react-pdf/renderer` e `exceljs` na implementação.

## Fora deste plano

Notificações por e-mail e os demais eventos (Spec 18), planos e limites (Spec 19), exclusão definitiva e área de arquivados completa (Spec 20) e a validação final de ponta a ponta (Spec 21). Contratos não aparecem no portal do proprietário na V1. Mapa interativo, comparação de imóveis e domínio próprio continuam fora (PRD).

---

## Acompanhamento das fases

- [x] Fase 3 validada (Specs 06 a 10, em 10/12)
- [ ] **Pré-requisito:** executar `0010` a `0014` no SQL Editor, em ordem (escritos e validados num Postgres local em 13/12). Até lá o painel não abre: o código já lê `brokers.creci` (0013) e as tabelas novas.
- [ ] **Fase 4 — Vitrine pública e captação** (implementada em 13/12; falta validar com o banco migrado)
  - [x] Spec 11 — Vitrine pública exclusiva do corretor (`e02e8e8`)
  - [x] Spec 12 — Pesquisa, filtros e detalhes do imóvel (`e02e8e8`)
  - [x] Spec 13 — Contato por WhatsApp e formulário de interesse (`57d198a`; exige `RATE_LIMIT_SECRET`)
- [ ] **Fase 5 — CRM e contratos** (implementada em 13/12; falta validar com o banco migrado)
  - [x] Spec 14 — CRM e gestão de interessados (`f98dcdd`)
  - [x] Spec 15 — Modelos e geração de contratos em PDF (`5f6f5c1`)
- [ ] **Fase 6 — Gestão patrimonial e relatórios** (implementada em 13/12; falta validar com o banco migrado)
  - [x] Spec 16 — Dashboard e indicadores clicáveis (`6357460`)
  - [x] Spec 17 — Relatórios gerenciais e exportações (`0bc34e6`)

Desvios do plano: o modelo do contrato usa a Helvetica padrão do PDF (cobre ç, ã, º) em vez de fonte embutida; os dois tipos de contrato ficam num só componente; o teste de `buildPropertyWhere` é feito sobre `matchesPropertyFilters`, o espelho em JS da mesma regra.
