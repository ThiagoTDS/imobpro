# Configuração do Supabase

Passos feitos no painel do Supabase (https://supabase.com/dashboard), uma vez por projeto.

## 1. Variáveis de ambiente

Copie `.env.example` para `.env.local` na raiz do projeto e preencha:

| Variável | Onde encontrar |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings > Data API > Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings > API Keys > Publishable key (`sb_publishable_...`) |
| `SUPABASE_SECRET_KEY` | Project Settings > API Keys > Secret key (`sb_secret_...`). Só servidor. |
| `DATABASE_URL` | Botão **Connect** > Transaction pooler (porta 6543). Troque `[YOUR-PASSWORD]` pela senha do banco. |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` em desenvolvimento |
| `RATE_LIMIT_SECRET` | Segredo do limite de envios do formulário público (Spec 13), com pelo menos 32 caracteres. Gere com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Só servidor. |

`SUPABASE_SECRET_KEY` e `DATABASE_URL` só são usadas a partir da Spec 03 e da Spec 05. Sem as duas primeiras variáveis o app não abre, porque o proxy precisa delas em toda página.

## 2. Authentication > Sign In / Providers > Email

- **Confirm email**: ligado em produção (critério de aceite da Spec 02). Em desenvolvimento pode ficar desligado para não esbarrar no limite de e-mails: o cadastro entra direto no painel.
- **Minimum password length**: 8, igual à validação do formulário.

## 3. Authentication > URL Configuration

- **Site URL**: `http://localhost:3000` (em produção, o domínio real).
- **Redirect URLs**: adicione `http://localhost:3000/**`.

## 4. Authentication > Emails > Templates

Os links precisam passar por `/auth/confirm` com `token_hash`. O link padrão (`{{ .ConfirmationURL }}`) não funciona com este app. Troque o link de cada template:

**Confirm signup**

```html
<h2>Confirme seu e-mail</h2>
<p>Clique no link para ativar sua conta no ImobiPro:</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/painel">Confirmar e-mail</a></p>
```

**Reset password**

```html
<h2>Criar nova senha</h2>
<p>Clique no link para criar uma nova senha no ImobiPro:</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/redefinir-senha">Criar nova senha</a></p>
```

**Invite user** (convite do portal para quem ainda não tem conta; Spec 05)

```html
<h2>Você foi convidado para o ImobiPro</h2>
<p>Seu corretor convidou você para consultar os seus imóveis no portal do proprietário. O portal é só de consulta.</p>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=invite">Aceitar convite e criar senha</a></p>
<p>O link vale por 7 dias.</p>
```

**Magic link** (convite do portal para quem já tem conta no ImobiPro; Spec 05)

```html
<h2>Convite para o portal do proprietário</h2>
<p>Seu corretor convidou você para consultar os seus imóveis no ImobiPro.</p>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=magiclink">Aceitar convite</a></p>
```

Nos dois, o `{{ .RedirectTo }}` já traz `/convite/aceitar?token=...`, por isso o link continua com `&`. Se o `RedirectTo` não estiver liberado em **Redirect URLs** (item 3), o Supabase troca pelo Site URL e o link quebra.

## 5. Limite de e-mails

O serviço de e-mail nativo do Supabase envia poucos e-mails por hora e serve só para testes. Antes do lançamento, configure um SMTP próprio (ex.: Resend) em Authentication > Emails > SMTP Settings.

## 6. Arquivos SQL

Os arquivos em `supabase/` são executados em ordem no **SQL Editor**, conforme cada spec pede (veja `docs/plano-fases-1-3.md` e `docs/plano-fases-4-6.md`).

O `0010_rls_hardening.sql` deixa a API do Supabase (publishable key) só com as leituras do corretor sobre a própria carteira: nenhuma escrita e nenhuma leitura do proprietário por ela. O app não depende dessas permissões, porque tudo passa pelo servidor. Não recrie políticas de escrita nas tabelas.

### Contas criadas antes do `0002_brokers.sql`

O trigger só cria o corretor para cadastros feitos **depois** que o `0002` foi executado. Se uma conta de corretor foi criada antes, ela entra no painel e é mandada para o portal. Para corrigir, rode uma vez no SQL Editor (pode repetir sem efeito colateral):

```sql
insert into public.brokers (id, full_name, phone)
select
  u.id,
  left(coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(u.email, '@', 1)), 120),
  nullif(substring(regexp_replace(coalesce(u.raw_user_meta_data ->> 'phone', ''), '[^0-9]', '', 'g') from '^[0-9]{10,11}$'), '')
from auth.users u
where u.raw_user_meta_data ->> 'signup_as' = 'broker'
on conflict (id) do nothing;
```
