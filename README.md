# My Finance browser

Aplicação web minimalista para controle financeiro (preto, branco e verde), com **contas reais de usuário** e dados salvos na nuvem via **Supabase** (PostgreSQL + Auth + Row Level Security).

## Funcionalidades

- **Área de Usuário (Login / Criar Conta / Perfil):** cada usuário cria sua conta com e-mail e senha, edita seu perfil e acessa apenas os próprios dados (sem dados mocados).
- **Controle de Gasto (`1`):** Visão geral com saldo do mês, KPIs, gráfico de fluxo de caixa dos últimos 6 meses e próximos 3, limites de orçamento por categoria e movimentações recentes.
- **Entrada de Caixa (`2`):** Gestão de receitas com busca, filtros por categoria e recorrência.
- **Saídas / Gastos (`3`):** Controle de despesas por categoria, forma de pagamento e marcação essencial/variável.
- **Previsões:** lançamentos com data futura aparecem como "Previsto" e só entram no saldo, nos totais e no orçamento quando a data chega.
- **Investimentos (`4`):** Carteira separada entre **Ações** e **Outros Investimentos** (FIIs, Renda Fixa, Tesouro Direto, ETFs, Cripto) com cálculo automático de rentabilidade.
- **Plano de Economia (`5`):** Objetivos financeiros de **Curto Prazo** e **Médio Prazo** com aporte mensal sugerido e botão rápido **+ Aportar**.

## Segurança e Banco de Dados

- Autenticação real via Supabase Auth.
- Isolamento total por usuário com **Row Level Security (RLS)** em todas as tabelas.
- Tabelas usadas pelo app: `profiles`, `transactions`, `investments`, `goals`, `budgets`.
- Tabelas prontas no banco, ainda sem tela: `accounts`, `transfers`, `categories`, `recurrences`.
- Exportação/Importação de backup em **JSON** e exportação de lançamentos em **CSV**.
- Tema claro e escuro.
- Atalhos de teclado: `1`–`5` para abas, `N` para novo lançamento e `Esc` para fechar modais.

## Site Publicado

https://nomadsiqueira-hue.github.io/my-finance-browser/
