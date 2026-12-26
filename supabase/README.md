# Configuração do Supabase

Como preparar o banco e a autenticação do My Finance browser. Toda a estrutura está em [`schema.sql`](schema.sql).

## 1. Aplicar o banco

1. Abra o projeto em <https://supabase.com/dashboard> (ou crie um novo).
2. Entre em **SQL Editor → New query**.
3. Cole todo o conteúdo de `schema.sql` e clique em **Run**.

O script serve para um projeto vazio e para o banco que já existe. Ele não apaga tabelas nem registros, pode ser executado mais de uma vez e, se algo falhar, nada é aplicado. Se o banco já tiver dados importantes, exporte antes um backup JSON pelo próprio app.

O editor pode avisar sobre "operações destrutivas" por causa dos comandos `drop policy`, `drop constraint` e `drop trigger`. Eles apenas recriam regras, sem tocar nos dados.

## 2. Configurar a autenticação

No painel, em **Authentication**:

| Onde | O que definir |
|---|---|
| Sign In / Providers → Email | Provedor **Email** ativo e **Confirm email** ligado |
| Sign In / Providers → Email | Tamanho mínimo da senha: **6**, o mesmo valor informado na tela de cadastro |
| URL Configuration → Site URL | `https://nomadsiqueira-hue.github.io/my-finance-browser/` |
| URL Configuration → Redirect URLs | A mesma URL e, para testes, a do seu servidor local (ex.: `http://localhost:5500/**`) |
| SMTP Settings | Um servidor SMTP próprio, antes de abrir o app ao público |

- **Site URL:** o link do e-mail de confirmação leva para esse endereço. Se ele estiver errado, o usuário cai em uma página que não abre.
- **SMTP:** o envio padrão do Supabase só entrega e-mails a membros da equipe do projeto e tem limite baixo por hora. Sem SMTP próprio, outras pessoas não conseguem confirmar o cadastro. Veja a [documentação](https://supabase.com/docs/guides/auth/auth-smtp).
- **Senhas vazadas (opcional):** se o seu plano permitir, ative também **Leaked password protection**.

## 3. Conferir as chaves no frontend

Em **Project Settings → API Keys**, copie a URL do projeto e a chave **publishable** para o início do `app.js`:

```js
const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_...';
```

A chave publishable pode ficar no navegador, porque quem protege os dados é o RLS. **Nunca** coloque no frontend ou no repositório a chave `sb_secret_...`, a antiga `service_role` ou a senha do banco: as duas chaves ignoram o RLS.

## 4. Testar

1. Crie uma conta pelo app e confirme o e-mail.
2. Cadastre um lançamento, um ativo, uma meta e um limite de orçamento. Recarregue a página e veja se continuam lá.
3. Crie uma segunda conta: ela deve começar vazia.
4. Em **Advisors → Security**, confirme que não há alertas de RLS.

## Estrutura

### Usadas pelo app hoje

| Tabela | Conteúdo |
|---|---|
| `profiles` | Nome do usuário |
| `transactions` | Receitas (`income`) e despesas (`expense`) |
| `investments` | Ativos da carteira |
| `goals` | Metas do Plano de Economia |
| `budgets` | Limite mensal por categoria |

### Prontas no banco, ainda sem tela

| Tabela | Conteúdo |
|---|---|
| `accounts` | Contas do usuário e saldo inicial |
| `transfers` | Transferências entre duas contas do mesmo usuário |
| `categories` | Categorias por usuário, criadas com as mesmas listas do `app.js` |
| `recurrences` | Modelos de lançamentos mensais |

`transactions` também tem `account_id` e `recurrence_id`, opcionais.

### Relacionamentos

- Todas as tabelas pertencem a um usuário de `auth.users`. Excluir o usuário apaga todos os seus dados.
- `transactions` e `recurrences` podem apontar para uma conta. Excluir a conta mantém o registro, sem o vínculo.
- `transfers` exige duas contas diferentes. Uma conta com transferências não pode ser excluída.
- As categorias se relacionam **pelo nome**, porque é assim que o frontend as grava.

## Segurança

- **Visitantes** não têm acesso a nenhuma tabela.
- **Usuários logados** só leem, criam, alteram e excluem as próprias linhas.
- **Vínculos entre tabelas** incluem o `user_id`, então não é possível apontar para a conta de outra pessoa.
- **No cadastro**, um trigger cria o perfil e as categorias padrão.

## Limitações atuais

- **Recorrência:** marcar "Lançamento recorrente" só grava a marcação. Nenhum lançamento futuro é criado.
- **Categorias:** o app ainda usa listas fixas. Alterar a tabela `categories` não muda as telas.
- **Limpar registros:** o botão do app apaga lançamentos, ativos, metas e orçamentos, mas não as quatro tabelas ainda sem tela. O backup JSON também não as inclui.