-- =============================================================================
-- My Finance browser - estrutura do banco (Supabase / PostgreSQL 15+)
--
-- * Pode ser executado em um projeto vazio ou sobre o banco já existente.
-- * Pode ser executado mais de uma vez: não apaga tabelas nem registros.
-- * Roda em uma única transação: se algo falhar, nada é aplicado.
--
-- Parte 1: tabelas usadas hoje pelo app.js
-- Parte 2: tabelas de suporte, ainda sem tela no frontend
-- Parte 3: privilégios e Row Level Security
-- Parte 4: integração com o Supabase Auth
-- =============================================================================

begin;

-- =============================================================================
-- PARTE 1 - Tabelas usadas pelo app.js
-- =============================================================================

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Receitas (income) e despesas (expense).
-- "category" e "payment" são texto livre porque a importação de backup JSON
-- aceita qualquer valor.
create table if not exists public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  type        text not null check (type in ('income', 'expense')),
  description text not null,
  amount      numeric(14,2) not null check (amount > 0),
  category    text not null,
  date        date not null,
  payment     text not null default 'Pix',
  recurring   boolean not null default false,
  essential   boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists idx_transactions_user_date
  on public.transactions (user_id, date desc);

create table if not exists public.investments (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  name          text not null,
  label         text not null default '',
  type          text not null,
  qty           numeric(18,6) not null check (qty > 0),
  avg_price     numeric(14,4) not null default 0 check (avg_price >= 0),
  current_price numeric(14,4) not null default 0 check (current_price >= 0),
  date          date not null,
  created_at    timestamptz not null default now()
);

create index if not exists idx_investments_user_id
  on public.investments (user_id);

create table if not exists public.goals (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  title      text not null,
  horizon    text not null check (horizon in ('Curto Prazo', 'Médio Prazo')),
  target     numeric(14,2) not null check (target > 0),
  saved      numeric(14,2) not null default 0 check (saved >= 0),
  deadline   date not null,
  notes      text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_goals_user_id
  on public.goals (user_id);

-- Limite mensal por categoria. A chave composta é exigida pelo
-- upsert(..., { onConflict: 'user_id,category' }) do app.js.
create table if not exists public.budgets (
  user_id      uuid not null references auth.users (id) on delete cascade,
  category     text not null,
  limit_amount numeric(14,2) not null default 0 check (limit_amount >= 0),
  updated_at   timestamptz not null default now(),
  primary key (user_id, category)
);

-- =============================================================================
-- PARTE 2 - Tabelas de suporte (ainda sem tela no frontend)
--
-- As chaves estrangeiras incluem user_id de propósito: a checagem de FK ignora
-- RLS, e a chave composta impede apontar para uma conta de outro usuário.
-- =============================================================================

create table if not exists public.accounts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name            text not null,
  initial_balance numeric(14,2) not null default 0,
  created_at      timestamptz not null default now(),
  unique (user_id, id)
);

-- Relaciona-se por nome com transactions.category e budgets.category, sem FK,
-- pois o frontend grava o nome da categoria e não um id.
create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type       text not null check (type in ('income', 'expense')),
  name       text not null,
  created_at timestamptz not null default now(),
  unique (user_id, type, name)
);

-- Modelo de um lançamento mensal (o frontend só prevê recorrência mensal).
-- O dia do vencimento é o dia de start_date. Nada é lançado automaticamente.
create table if not exists public.recurrences (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id  uuid,
  type        text not null check (type in ('income', 'expense')),
  description text not null,
  amount      numeric(14,2) not null check (amount > 0),
  category    text not null,
  payment     text not null default 'Pix',
  essential   boolean not null default false,
  start_date  date not null,
  end_date    date,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (user_id, id),
  check (end_date is null or end_date >= start_date),
  constraint recurrences_account_fkey
    foreign key (user_id, account_id) references public.accounts (user_id, id)
    on delete set null (account_id)
);

create index if not exists idx_recurrences_user_account
  on public.recurrences (user_id, account_id);

-- Transferência entre contas próprias: não é receita nem despesa, por isso fica
-- fora de transactions (a tela atual a exibiria como "Saída").
-- Uma conta com transferências não pode ser excluída, para preservar o histórico.
create table if not exists public.transfers (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  from_account_id uuid not null,
  to_account_id   uuid not null,
  amount          numeric(14,2) not null check (amount > 0),
  date            date not null,
  description     text not null default '',
  created_at      timestamptz not null default now(),
  check (from_account_id <> to_account_id),
  constraint transfers_from_account_fkey
    foreign key (user_id, from_account_id) references public.accounts (user_id, id),
  constraint transfers_to_account_fkey
    foreign key (user_id, to_account_id) references public.accounts (user_id, id)
);

create index if not exists idx_transfers_user_date
  on public.transfers (user_id, date desc);
create index if not exists idx_transfers_user_from
  on public.transfers (user_id, from_account_id);
create index if not exists idx_transfers_user_to
  on public.transfers (user_id, to_account_id);

-- Vínculos opcionais em transactions. O app.js não envia essas colunas, então
-- elas precisam aceitar nulo.
alter table public.transactions add column if not exists account_id uuid;
alter table public.transactions add column if not exists recurrence_id uuid;

alter table public.transactions drop constraint if exists transactions_account_fkey;
alter table public.transactions add constraint transactions_account_fkey
  foreign key (user_id, account_id) references public.accounts (user_id, id)
  on delete set null (account_id);

alter table public.transactions drop constraint if exists transactions_recurrence_fkey;
alter table public.transactions add constraint transactions_recurrence_fkey
  foreign key (user_id, recurrence_id) references public.recurrences (user_id, id)
  on delete set null (recurrence_id);

create index if not exists idx_transactions_user_account
  on public.transactions (user_id, account_id);
create index if not exists idx_transactions_user_recurrence
  on public.transactions (user_id, recurrence_id);

-- =============================================================================
-- PARTE 3 - Privilégios e Row Level Security
--
-- Para cada tabela: visitantes (anon) sem acesso algum; usuários logados
-- (authenticated) só com leitura e escrita, e apenas nas próprias linhas.
-- O "revoke all" também retira TRUNCATE, que não respeita RLS.
-- =============================================================================

do $$
declare
  t     text;
  owner text;
begin
  foreach t in array array[
    'profiles', 'transactions', 'investments', 'goals', 'budgets',
    'accounts', 'categories', 'recurrences', 'transfers'
  ] loop
    -- Em profiles o dono é a própria chave primária.
    owner := case when t = 'profiles' then 'id' else 'user_id' end;

    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
    execute format(
      'create policy %I on public.%I for select to authenticated
         using ((select auth.uid()) = %I)', t || '_select_own', t, owner);

    execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated
         with check ((select auth.uid()) = %I)', t || '_insert_own', t, owner);

    execute format('drop policy if exists %I on public.%I', t || '_update_own', t);
    execute format(
      'create policy %I on public.%I for update to authenticated
         using ((select auth.uid()) = %I)
         with check ((select auth.uid()) = %I)', t || '_update_own', t, owner, owner);

    execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated
         using ((select auth.uid()) = %I)', t || '_delete_own', t, owner);
  end loop;
end
$$;

-- =============================================================================
-- PARTE 4 - Integração com o Supabase Auth
--
-- Ao criar a conta, gera o perfil e as categorias padrão do usuário. As funções
-- ficam no schema "private", que não é exposto pela API.
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Mesmas listas INCOME_CATEGORIES e EXPENSE_CATEGORIES do app.js.
create or replace function private.seed_categories(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.categories (user_id, type, name)
  values
    (p_user_id, 'income',  'Salário'),
    (p_user_id, 'income',  'Freelance'),
    (p_user_id, 'income',  'Dividendos'),
    (p_user_id, 'income',  'Vendas'),
    (p_user_id, 'income',  'Reembolso'),
    (p_user_id, 'income',  'Outros'),
    (p_user_id, 'expense', 'Moradia'),
    (p_user_id, 'expense', 'Alimentação'),
    (p_user_id, 'expense', 'Transporte'),
    (p_user_id, 'expense', 'Saúde'),
    (p_user_id, 'expense', 'Lazer'),
    (p_user_id, 'expense', 'Educação'),
    (p_user_id, 'expense', 'Assinaturas'),
    (p_user_id, 'expense', 'Outros')
  on conflict (user_id, type, name) do nothing;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;

  perform private.seed_categories(new.id);
  return new;
end;
$$;

revoke all on function private.seed_categories(uuid) from public, anon, authenticated;
revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Usuários cadastrados antes deste script.
insert into public.profiles (id, full_name)
select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', '')
from auth.users u
on conflict (id) do nothing;

select private.seed_categories(u.id)
from auth.users u
where not exists (select 1 from public.categories c where c.user_id = u.id);

commit;
