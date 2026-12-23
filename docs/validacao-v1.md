# Validação da V1 (Spec 21)

Relatório da verificação de responsividade, permissões e fluxos. Cada item traz o resultado e a evidência. As senhas de teste nunca entram aqui.

**Ambiente desta rodada (20/12/2026):** build de produção (`npm run build && npm run start -p 3002`) contra o **único** projeto Supabase disponível, que hoje faz papel de teste (ainda não há produção; você aprovou criar as contas de teste nele).

**Contas:**
- corretor A: "Teste Thiago", slug `vitrine-teste`;
- corretor B: `corretor-b@imobpro.test`, slug `vitrine-b-teste`;
- proprietário de portal: `proprietario@imobpro.test`, ligado a "Thiago Teste", da carteira A.

B e o proprietário vêm de `scripts/seed-validacao.mjs` (idempotente). As senhas ficam só no `.env` local.

## Resumo

| Área | Situação |
|---|---|
| 0. Validações pendentes das fases anteriores | Pendente: convite (Spec 05) e "Confirm email" (Spec 02) dependem do SMTP; checklist de `plano-fases-4-6.md` em aberto |
| 1. Ambiente e dados (seed com A e B) | **Ok:** `scripts/seed-validacao.mjs` cria B (com vitrine, imóvel, proprietário e interessado) e o proprietário de portal |
| 2. Fluxos F1 a F8 | Parcial: F2, F4, F5 e F8 automatizados no Playwright e passando; F3 sem o convite; F1 e o convite do F3 dependem do SMTP; F7 (19a) validado sem o provedor |
| 3. Matriz de permissões | **Ok:** REST e rotas (97 de 97), vitrine, portal e Server Actions (24 de 24) |
| 4. Exposição de dados | **Ok** na vitrine, nas exportações e no bundle; e-mails pendentes (Resend não configurado) |
| 5. Responsividade | **Ok** em 360, 768, 1024 e 1440 px depois de 2 correções (A5, A6); alvos de toque abaixo de 44 px (A1) |
| 6. Carregamento, erro e vazio | Parcial: vitrine sem `loading.tsx`; 404 da vitrine sai como 200 com `noindex` (achado A2) |
| 7. Acessibilidade | **Ok:** axe sem violação séria ou crítica em 25 telas, depois de 1 correção (A7) |
| 8. Regras e qualidade | **Ok:** testes, tipos e build; `npm audit` com 2 altas aceitas (achado A3) |
| 9. Prontidão para lançamento | Checklist pendente (não é código) |

## 3. Permissões

Script `scripts/check-isolation.mjs`, para rodar de novo a cada release (instruções no topo do arquivo). Resultado desta rodada: **97 PASS, 0 FAIL**, com as credenciais de B e do proprietário.

- **REST como corretor B:** nas 17 tabelas, B só recebe as próprias linhas (uma em `brokers`, `properties`, `owners`, `leads` etc.), e todo `POST` é recusado.
- **REST como proprietário:** `properties`, `owners`, `leads`, `contracts` e `property_history` voltam vazias.
- **App logado como B, com ids de A:**
  - os detalhes de imóvel, proprietário, interessado e contrato dão 404 (`notFound()` no streaming);
  - o PDF do contrato dá HTTP 404;
  - as exportações com `proprietario`/`imovel` de A, testadas com B no Profissional temporário (já removido), voltam só com o cabeçalho;
  - o relatório de situação de B só traz o B-0001.
- **Vitrine com dois corretores:**
  - cada vitrine mostra só os próprios imóveis;
  - `/c/{slugA}/imoveis/{idDeB}` e `/c/{slugB}/imoveis/{idDeA}` dão 404;
  - o WhatsApp de B usa o número de B;
  - o imóvel de B tem endereço e valor patrimonial cadastrados, e nenhum dos dois aparece na lista nem no detalhe.
- **Portal (proprietário "Thiago Teste"):**
  - lista os 4 imóveis vinculados e nenhum outro;
  - o detalhe do próprio imóvel abre;
  - imóvel não vinculado dá 404;
  - nenhuma menção a valor patrimonial (os 4 imóveis não têm o valor cadastrado, então a checagem é parcial);
  - as rotas do painel mandam o proprietário para `/portal`, sem dados de A na resposta.

- **Banco:**
  - RLS ligada nas 17 tabelas públicas;
  - nenhum `INSERT`, `UPDATE`, `DELETE` ou `TRUNCATE` para `anon`/`authenticated`;
  - `purge_property`, `purge_lead` e `anonymize_lead` sem `EXECUTE` para essas roles.
- **REST do Supabase como anônimo (publishable key):** nenhuma das 17 tabelas devolve linhas, e todo `POST` é recusado com HTTP 401 e código `42501`.
- **App sem login:** as 13 rotas de `/painel` e `/portal`, incluindo a exportação de relatório, respondem 307 para `/entrar`. O redirecionamento sai do `src/proxy.ts`, antes de a página renderizar.
- **Contratos:**
  - o bucket `contracts` é privado;
  - o PDF não abre pela URL pública nem como anônimo (HTTP 400).
- **Testes de SQL da Spec 20** (numa transação desfeita):
  - UPDATE/DELETE direto em `property_history`, `lead_activities` e `deletion_log` falham;
  - `authenticated` com `imobpro.purge = on` não apaga nada.
- **Cabeçalho:** `Content-Security-Policy: frame-ancestors 'none'`. O app não abre dentro de iframe, o que protege contra clickjacking.

**Server Actions** (`scripts/check-actions.mjs`): B chama 24 actions de escrita com ids de A, incluindo vínculos cruzados A↔B. O script compara um md5 da carteira de A antes e depois de cada chamada. **24 de 24 recusadas**, e a carteira de A ficou intacta. B recebe as mesmas mensagens de "não encontrado" que receberia para um id inexistente, então não descobre que o registro existe.

**Ressalva:** o `inviteOwner` foi recusado pela trava do plano gratuito antes de chegar à checagem de dono. Para provar esse caso, é preciso rodar o script com B no Profissional; pela leitura do código, a action filtra por `broker.id`.

## 4. Exposição de dados

- **Vitrine** (`/c/vitrine-teste` e o detalhe do IMV-0001): o HTML, que traz o payload RSC embutido, não contém nomes de proprietários, o e-mail do corretor, `patrimonial`/`patrimonialValue`, `address` nem `broker_id`. As consultas de `get-showcase.ts` listam as colunas públicas uma a uma.
- **Exportações:** o relatório de contratos leva só o nome da contraparte, sem CPF/CNPJ.
- **Portal:** a consulta não seleciona o valor patrimonial. O endereço aparece porque o imóvel é do próprio proprietário.
- **Bundle do cliente** (`.next/static`):
  - os valores de `SUPABASE_SECRET_KEY`, `DATABASE_URL` e `RATE_LIMIT_SECRET` não aparecem;
  - a única ocorrência de `sb_secret` é o código do `supabase-js` que testa o prefixo da chave.
- **Pendente:** e-mails (dependem do Resend configurado).

## 5. Responsividade

Medição por script em cada rota: rolagem horizontal fora de contêiner com `overflow` e tamanho dos alvos de toque.

- **360 px**, rotas medidas:
  - painel inicial;
  - imóveis (lista, detalhe e novo);
  - proprietários (lista e detalhe);
  - interessados (lista e detalhe);
  - novo contrato;
  - relatórios.
  
  **Nenhuma rolagem horizontal.** A Spec 19a já tinha conferido `/painel/plano` em 375 px.
- **Rodada de 22/12**, logado como B e como o proprietário de portal:
  - **768, 1024 e 1440 px:** 11 rotas do painel (início; imóveis lista/detalhe/novo; proprietário; interessado; contrato; relatórios; plano; notificações; perfil). Nenhuma rolagem horizontal.
  - **360 px:**
    - vitrine de A e de B, lista e detalhe;
    - 404 da vitrine;
    - página inicial e cadastro;
    - portal (lista, detalhe e notificações).
  - **Valores longos de propósito nos dados de B:** e-mail de 60 caracteres, nome de 47, título de 79, e uma URL comprida numa nota e na descrição. Com eles apareceram os achados A5 e A6, já corrigidos.
  - **Menu do celular:** abre com o foco dentro, tem botão de fechar, marca a página atual e chega a Plano. Notificações fica no sino do topo.
- **Como medir:** no celular emulado, uma página larga demais aumenta o `innerWidth` em vez de rolar. A medição de 20/12 usava esse valor e não pegou dois casos (o "586" do interessado de A era isso). A sonda agora compara com `screen.width`.
- **Alvos de toque:** ver o achado A1.
- **Pendente:**
  - diálogos e `Sheet` de filtros no celular;
  - gesto na galeria;
  - download do PDF no celular.

## 7. Acessibilidade

O axe não está instalado (exige download), então usei uma sonda própria em todas as rotas acima. Ela verifica:
- botões e links sem nome acessível;
- imagens sem `alt`;
- campos sem rótulo;
- ordem dos títulos e um `h1` por página;
- `lang`;
- ids duplicados.

**Resultado:**
- todas as páginas têm um `h1` e `lang="pt-BR"`;
- nenhuma imagem sem `alt`;
- nenhum id duplicado;
- os campos têm rótulo.

Os alertas restantes são falsos positivos:
- os `<select>` e `<input type=checkbox>` ocultos (`aria-hidden`) que o Radix cria para o formulário;
- as caixas de seleção, rotuladas por `label for`;
- os filtros da vitrine, que no celular ficam num `<details>` fechado.

O único achado real é o A7, já corrigido.

**axe** (`e2e/acessibilidade.spec.ts`, WCAG 2.1 A/AA, contraste incluso): **nenhuma violação séria ou crítica** nas 25 telas:
- públicas: início, entrar, cadastro, recuperar senha, vitrine e detalhe;
- todas as do painel, inclusive os detalhes de imóvel, proprietário e interessado;
- portal: lista, detalhe e notificações.

Violações moderadas e menores não reprovam o teste e ficam no relatório HTML do Playwright.

**Pendente:** navegação só por teclado nos diálogos.

## 2. Testes de ponta a ponta (Playwright)

Para rodar: `npm run build && npm run e2e`. O Playwright sobe o build na porta 3002 (ou usa um que já esteja rodando) e entra com as contas do seed. As sessões ficam em `e2e/.auth/`, fora do git. São 29 testes em cerca de 2 minutos, **29 de 29 passando em duas execuções seguidas** (22/12).

| Arquivo | Cobre |
|---|---|
| `carteira.spec.ts` | **F2 e F8:** cadastra proprietário e imóvel, vincula, muda o status de venda, confere o histórico, desvincula, arquiva (a exclusão aparece bloqueada pela movimentação), e exclui o proprietário com a palavra digitada |
| `atendimento.spec.ts` | **F4:** vitrine anônima, filtro "Comprar", detalhe, link do WhatsApp com o número de B, ausência do endereço e formulário enviado. **F5:** a notificação leva ao interessado, troca o status, registra observação e confere depois de recarregar. **F8:** arquiva e exclui o interessado |
| `portal.spec.ts` | **F3 sem o convite:** o portal lista os imóveis vinculados, o detalhe não tem valor patrimonial nem botões de edição, e o painel redireciona para `/portal` |
| `acessibilidade.spec.ts` | axe nas 25 telas |
| `mobile.spec.ts` | **Celular (Pixel 7, toque):** sem rolagem lateral na vitrine, no painel (listas e detalhes) e no portal; o menu abre e navega; o diálogo de arquivar cabe na tela e cancela; o "Sair" do portal fica visível |

Limites:
- cada execução deixa 1 imóvel arquivado na conta B, porque a movimentação de status impede a exclusão. Ele não conta no limite de ativos;
- os testes não geram contrato, porque o PDF é permanente e o plano gratuito permite 3 por mês;
- não cobrem foto nem galeria por gesto.

## 8. Qualidade

- `npx jest`: 8 suítes, 38 testes passando.
- `npx tsc --noEmit`: sem erros.
- `npm run build`: sem erros nem avisos (nenhum aviso de Cache Components).
- `npm audit --omit=dev`: 9 vulnerabilidades (1 baixa, 6 moderadas, 2 altas), todas na árvore do `exceljs` 4.4.0 (ver A3).

## Achados

| # | Achado | Gravidade | Proposta |
|---|---|---|---|
| A1 | Alvos de toque menores que 44 px em quase todos os botões e links no celular. O `Button` do shadcn tem cerca de 36 px de altura. Abaixo de 24 px ficam o link "voltar" do topo dos detalhes, o "Ver todos" do painel, os links "Ver contrato" e as caixas de seleção (que têm rótulo clicável ao lado). | Média (experiência no celular) | Aumentar a altura do `Button` no celular (ex.: `h-11 sm:h-9`) e o espaço de toque dos links pequenos. Muda o visual de todas as telas: **decisão sua** |
| A2 | Vitrine inexistente ou imóvel fora da vitrine respondem **HTTP 200** com a tela de 404 e `<meta name="robots" content="noindex">`. É o comportamento documentado do Next 16 com Cache Components (`notFound()` depois do shell). | Baixa (o `noindex` evita indexação) | Aceitar. Um 404 real exigiria consultar o banco no `proxy.ts` a cada visita da vitrine |
| A3 | `npm audit`: 2 altas (`unzipper`: Zip Slip; `exceljs`, que depende dele) e moderadas (`uuid`, `glob`, `archiver`). Tudo vem do `exceljs` 4.4.0, a versão mais recente; a correção sugerida (voltar para a 1.7.0) não serve. | Baixa no uso atual | Aceitar por enquanto: o app só **gera** planilhas e nunca abre ZIP/XLSX enviado por alguém, que é onde o Zip Slip agiria. Rever quando o `exceljs` publicar uma versão nova |
| A4 | Vitrine sem `loading.tsx` próprio (previsto na seção 6). | Baixa | Avaliar com a medição da primeira visita sem cache |
| A5 | **Corrigido.** Cabeçalho do portal: o bloco de nome, e-mail e "Sair" não encolhia e alargava a página para 414 px em 360. | Média | `min-w-0` no `UserMenu` e `shrink-0` no botão (`src/components/user-menu.tsx`). Agora nome e e-mail são truncados |
| A6 | **Corrigido.** Detalhe do interessado: uma URL longa numa nota alargava a página (396 px; 819 px com e-mail longo). Abaixo de `lg` a grade não definia colunas, então a coluna crescia até o maior conteúdo. | Média | `grid-cols-1` na grade do interessado e do detalhe da vitrine; `wrap-anywhere` nas notas e nas descrições de imóvel (vitrine e portal) |
| A7 | **Corrigido.** Detalhe do proprietário: "Portal do proprietário" era `h3` logo depois do `h1`. | Baixa | Virou `h2` (`owner-access-card.tsx`) |

## O que falta para fechar a Spec 21

1. **SMTP/Resend configurado.** Desbloqueia:
   - "Confirm email" (Spec 02);
   - o convite (Spec 05);
   - os e-mails da Spec 18;
   - o F1 completo.
2. **Decisão sobre A1** (alvos de toque).
3. **Galeria por gesto, upload de fotos e contrato no Playwright**, e a navegação por teclado nos diálogos.
4. **F1 e o convite do F3 no Playwright**, depois do SMTP.
5. **Checklist de prontidão para lançamento (seção 9).**
