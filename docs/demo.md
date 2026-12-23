# Demonstração com ferramentas gratuitas

Como publicar o ImobiPro para demonstração sem pagar nada além do que você já tem. Os planos gratuitos usados:

| Serviço | Plano | Para quê |
|---|---|---|
| Vercel | Hobby | Hospedagem e cron diário. A Vercel proíbe uso comercial no Hobby: serve para a demonstração; quando houver cobrança, passe para o Pro |
| Supabase | Free | Banco, login e arquivos (fotos e PDFs). O cron diário usa o banco, então o projeto não pausa por inatividade. Não há backup automático |
| GitHub | Free | Código, ligado à Vercel para publicar a cada push |

**Sem e-mail na demonstração.** O cadastro entra direto (sem confirmar e-mail), o convite do proprietário fica desligado e a recuperação de senha mostra um aviso. As notificações aparecem só no painel e no portal.

## Como funciona o modo demo

Liga quando a variável `DEMO_PASSWORD` existe no servidor (mínimo 12 caracteres). Então:

- **Entrada sem senha:** a página inicial e a tela de login mostram **"Ver como corretor"** e **"Ver como proprietário"**. Os botões entram nas contas `demo@imobpro.test` e `proprietario.demo@imobpro.test`; a senha fica só no servidor.
- **Restauração diária:** o cron diário (`/api/cron/diario`) esvazia e recria a carteira de demonstração. São 6 imóveis com imagens ilustrativas, 4 proprietários, 5 interessados com histórico e notificações. A vitrine fica em `/c/demonstracao`.
- **Autocorreção:** se um visitante trocar a senha da conta demo, o próximo clique no botão devolve a senha padrão e entra.
- **Proteção:** a função `private.reset_demo_broker` (migração `0018`) só aceita corretores listados em `private.demo_accounts`, que o app preenche apenas para a conta demo. Ela não roda em conta real, e nenhuma role do app tem permissão de executá-la.

## Passo a passo

### 1. Supabase

1. Rode `supabase/0018_demo_reset.sql` no SQL Editor (se ainda não rodou).
2. **Authentication → Sign In / Providers → Email:** desligue **Confirm email**.
3. **Authentication → URL Configuration:** em **Site URL**, coloque o endereço da Vercel (ex.: `https://imobpro-demo.vercel.app`). Adicione o mesmo endereço em **Redirect URLs**.

### 2. Vercel

1. Crie a conta em vercel.com com o GitHub, plano **Hobby**.
2. **Add New → Project**, importe `ThiagoTDS/imobpro`. O framework (Next.js) é detectado sozinho.
3. Em **Environment Variables**, cadastre as mesmas chaves do `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`: do Supabase;
   - `NEXT_PUBLIC_SITE_URL`: o endereço da Vercel;
   - `RATE_LIMIT_SECRET`, `CRON_SECRET`, `DEMO_PASSWORD`: valores aleatórios novos. Gere cada um com:
     ```
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
   - `RESEND_API_KEY` e `EMAIL_FROM`: deixe **em branco**.
4. **Deploy.** O `vercel.json` já agenda o cron diário (9h UTC, 6h em Brasília).

### 3. Primeira restauração

O cron só roda no dia seguinte. Para criar os dados da demonstração na hora, chame a rotina uma vez:

```
curl -H "Authorization: Bearer SEU_CRON_SECRET" https://SEU-ENDERECO.vercel.app/api/cron/diario
```

A resposta termina com `"demo":{"properties":6,"photos":12,"owners":4,"leads":5}`.

## Limites e cuidados

- **Dados compartilhados:** todos os visitantes usam a mesma conta demo. Um visitante pode mudar o nome do corretor ou o endereço da vitrine; isso aparece para os outros até a restauração do dia seguinte.
- **Mesmo projeto do teste:** a demonstração usa o Supabase de teste, então as vitrines das contas de teste (A e B) também ficam públicas no endereço da Vercel. Se preferir separar, o plano gratuito permite um segundo projeto: rode as migrações nele e aponte a Vercel para ele.
- **Sem backup automático** no Supabase Free. Para guardar uma cópia, use `supabase db dump` (CLI do Supabase).
- **Limites gratuitos** (conferir nas páginas oficiais, eles mudam): Supabase com 500 MB de banco e 1 GB de arquivos; Vercel Hobby com limite de execução por função e de otimização de imagens. Para uma demonstração, sobra.
- **Para sair do modo demo:** apague `DEMO_PASSWORD` da Vercel e publique de novo. Os botões somem e o cron para de restaurar.
