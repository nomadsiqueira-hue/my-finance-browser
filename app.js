(() => {
  'use strict';

  // ---------- Supabase Config (Publishable Key - safe with RLS) ----------
  const SUPABASE_URL = 'https://rulhgvsmmfgnjenpmzaw.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_piSqI4tfpcS21J0mzXdpSw_OAr_iDlT';
  const THEME_KEY = 'my_finance_browser_theme';

  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

  const INCOME_CATEGORIES = [
    'Salário',
    'Freelance',
    'Dividendos',
    'Vendas',
    'Reembolso',
    'Outros',
  ];

  const EXPENSE_CATEGORIES = [
    'Moradia',
    'Alimentação',
    'Transporte',
    'Saúde',
    'Lazer',
    'Educação',
    'Assinaturas',
    'Outros',
  ];

  const PAYMENT_METHODS = ['Pix', 'Crédito', 'Débito', 'Dinheiro', 'Boleto'];

  const INVESTMENT_TYPES = [
    'Ação',
    'FII',
    'Renda Fixa',
    'Tesouro Direto',
    'ETF',
    'Cripto',
    'Outros',
  ];

  const TAB_META = {
    overview: {
      eyebrow: 'VISÃO GERAL',
      title: 'Controle de Gasto',
      action: 'Novo Lançamento',
      showMonth: true,
    },
    income: {
      eyebrow: 'RECEITAS',
      title: 'Entrada de Caixa',
      action: 'Nova Entrada',
      showMonth: true,
    },
    expenses: {
      eyebrow: 'DESPESAS',
      title: 'Saídas (Gastos)',
      action: 'Nova Saída',
      showMonth: true,
    },
    investments: {
      eyebrow: 'PATRIMÔNIO',
      title: 'Investimentos',
      action: 'Novo Ativo',
      showMonth: false,
    },
    goals: {
      eyebrow: 'OBJETIVOS FINANCEIROS',
      title: 'Plano de Economia',
      action: 'Nova Meta',
      showMonth: false,
    },
  };

  function emptyBudgets() {
    const obj = {};
    EXPENSE_CATEGORIES.forEach((c) => { obj[c] = 0; });
    return obj;
  }

  function createEmptyState() {
    return {
      transactions: [],
      investments: [],
      goals: [],
      budgets: emptyBudgets(),
    };
  }

  // ---------- App State ----------
  let currentUser = null;
  let userProfile = null;
  let authMode = 'login';
  let loadedUserId = null;

  let state = createEmptyState();
  let activeTab = 'overview';
  let currentMonth = toMonthKey(new Date());
  let invFilter = 'ALL';
  let goalsFilter = 'ALL';

  // ---------- Helpers ----------
  const brl = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

  const numFmt = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  });

  function formatBRL(value) {
    return brl.format(Number(value) || 0);
  }

  function formatDateBR(isoDate) {
    if (!isoDate) return '—';
    const [y, m, d] = String(isoDate).split('-');
    if (!y || !m || !d) return isoDate;
    return `${d}/${m}/${y}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toMonthKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
  }

  function shiftMonth(monthKey, delta) {
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return toMonthKey(d);
  }

  function formatMonthLabel(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    const raw = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  function formatMonthShort(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    return d
      .toLocaleDateString('pt-BR', { month: 'short' })
      .replace('.', '')
      .toUpperCase();
  }

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function addMonthsISO(monthsAhead) {
    const d = new Date();
    d.setMonth(d.getMonth() + monthsAhead);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function monthsUntil(isoDate) {
    if (!isoDate) return 1;
    const now = new Date();
    const target = new Date(`${isoDate}T00:00:00`);
    const diff =
      (target.getFullYear() - now.getFullYear()) * 12 +
      (target.getMonth() - now.getMonth());
    return Math.max(1, diff);
  }

  function getInitials(name, email) {
    const base = (name || email || 'U').trim();
    const parts = base.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return base.slice(0, 2).toUpperCase();
  }

  // ---------- Theme ----------
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') document.body.classList.add('theme-dark');
    syncThemeButton();
  }

  function toggleTheme() {
    document.body.classList.toggle('theme-dark');
    const isDark = document.body.classList.contains('theme-dark');
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    syncThemeButton();
  }

  function syncThemeButton() {
    const isDark = document.body.classList.contains('theme-dark');
    const label = document.getElementById('themeLabel');
    if (label) label.textContent = isDark ? 'Tema Claro' : 'Tema Escuro';
  }

  // ---------- Sync Indicator & Toast ----------
  function setSyncStatus(mode, text) {
    const el = document.getElementById('syncStatus');
    if (!el) return;
    el.classList.remove('is-syncing', 'is-error');
    if (mode === 'syncing') el.classList.add('is-syncing');
    if (mode === 'error') el.classList.add('is-error');
    el.innerHTML = `<i class="dot ${mode === 'error' ? 'dot-dark' : 'dot-green'}"></i>${escapeHtml(text)}`;
  }

  function showToast(message) {
    const stack = document.getElementById('toastStack');
    stack.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2500);
  }

  // ---------- Auth UI ----------
  function showAuthView() {
    document.getElementById('authLoading').hidden = true;
    document.getElementById('appShell').hidden = true;
    document.getElementById('authView').hidden = false;
  }

  function showAppShell() {
    document.getElementById('authLoading').hidden = true;
    document.getElementById('authView').hidden = true;
    document.getElementById('appShell').hidden = false;
  }

  function setAuthAlert(message, type = 'error') {
    const el = document.getElementById('authAlert');
    if (!message) {
      el.hidden = true;
      el.textContent = '';
      el.className = 'auth-alert';
      return;
    }
    el.hidden = false;
    el.textContent = message;
    el.className = `auth-alert ${type === 'success' ? 'is-success' : 'is-error'}`;
  }

  function setAuthMode(mode) {
    authMode = mode === 'signup' ? 'signup' : 'login';
    document.getElementById('authModeLogin').classList.toggle('active', authMode === 'login');
    document.getElementById('authModeSignup').classList.toggle('active', authMode === 'signup');
    document.getElementById('authNameField').hidden = authMode !== 'signup';
    document.getElementById('authName').required = authMode === 'signup';
    document.getElementById('authPassword').autocomplete =
      authMode === 'signup' ? 'new-password' : 'current-password';
    document.getElementById('authSubmitBtn').textContent =
      authMode === 'signup' ? 'Criar minha conta' : 'Entrar na conta';
    setAuthAlert('');
  }

  function translateAuthError(msg) {
    const m = String(msg || '').toLowerCase();
    if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
    if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar (verifique sua caixa de entrada).';
    if (m.includes('user already registered')) return 'Este e-mail já está cadastrado. Tente entrar.';
    if (m.includes('password should be at least')) return 'A senha deve ter pelo menos 6 caracteres.';
    if (m.includes('unable to validate email')) return 'Digite um e-mail válido.';
    return msg || 'Não foi possível autenticar. Tente novamente.';
  }

  function updateUserCard() {
    if (!currentUser) return;
    const displayName =
      (userProfile && userProfile.full_name) ||
      (currentUser.user_metadata && currentUser.user_metadata.full_name) ||
      currentUser.email?.split('@')[0] ||
      'Minha Conta';
    const email = currentUser.email || '—';

    document.getElementById('userDisplayName').textContent = displayName;
    document.getElementById('userDisplayEmail').textContent = email;
    document.getElementById('userAvatar').textContent = getInitials(displayName, email);
  }

  // ---------- Supabase Data Layer ----------
  function mapTxFromDb(row) {
    return {
      id: row.id,
      type: row.type,
      description: row.description,
      amount: Number(row.amount) || 0,
      category: row.category,
      date: row.date,
      payment: row.payment || 'Pix',
      recurring: Boolean(row.recurring),
      essential: Boolean(row.essential),
    };
  }

  function mapInvFromDb(row) {
    return {
      id: row.id,
      name: row.name,
      label: row.label || '',
      type: row.type,
      qty: Number(row.qty) || 0,
      avgPrice: Number(row.avg_price) || 0,
      currentPrice: Number(row.current_price) || 0,
      date: row.date,
    };
  }

  function mapGoalFromDb(row) {
    return {
      id: row.id,
      title: row.title,
      horizon: row.horizon,
      target: Number(row.target) || 0,
      saved: Number(row.saved) || 0,
      deadline: row.deadline,
      notes: row.notes || '',
    };
  }

  async function ensureProfile(user) {
    const { data, error } = await sb
      .from('profiles')
      .select('id, full_name, created_at')
      .eq('id', user.id)
      .maybeSingle();

    if (!error && data) return data;

    const initialName = (user.user_metadata && user.user_metadata.full_name) || '';
    const { data: created, error: insertErr } = await sb
      .from('profiles')
      .upsert({ id: user.id, full_name: initialName }, { onConflict: 'id' })
      .select('id, full_name, created_at')
      .single();

    if (insertErr) {
      console.warn('Erro ao criar perfil:', insertErr);
      return { id: user.id, full_name: initialName, created_at: user.created_at };
    }
    return created;
  }

  // A API limita as linhas por resposta (1.000 por padrão), então busca em
  // páginas até alcançar o total. A ordem precisa ser única para não repetir
  // nem pular linhas entre as páginas.
  async function fetchAllTransactions() {
    const rows = [];
    let total = 0;
    do {
      const { data, error, count } = await sb
        .from('transactions')
        .select('*', { count: 'exact' })
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id')
        .range(rows.length, rows.length + 999);
      if (error) return { data: null, error };
      if (!data.length) break;
      rows.push(...data);
      total = count ?? 0;
    } while (rows.length < total);
    return { data: rows, error: null };
  }

  async function loadUserData(user) {
    if (!user) return;
    currentUser = user;
    setSyncStatus('syncing', 'Sincronizando...');

    try {
      const [profile, txRes, invRes, goalRes, budRes] = await Promise.all([
        ensureProfile(user),
        fetchAllTransactions(),
        sb.from('investments').select('*').order('created_at', { ascending: false }),
        sb.from('goals').select('*').order('created_at', { ascending: false }),
        sb.from('budgets').select('*'),
      ]);

      if (txRes.error) throw txRes.error;
      if (invRes.error) throw invRes.error;
      if (goalRes.error) throw goalRes.error;
      if (budRes.error) throw budRes.error;

      userProfile = profile;
      const budgets = emptyBudgets();
      (budRes.data || []).forEach((b) => {
        budgets[b.category] = Number(b.limit_amount) || 0;
      });

      state = {
        transactions: (txRes.data || []).map(mapTxFromDb),
        investments: (invRes.data || []).map(mapInvFromDb),
        goals: (goalRes.data || []).map(mapGoalFromDb),
        budgets,
      };

      loadedUserId = user.id;
      updateUserCard();
      showAppShell();
      renderAll();
      setSyncStatus('ok', 'Salvo na conta');
    } catch (err) {
      console.error('Erro ao carregar dados do usuário:', err);
      setSyncStatus('error', 'Erro de conexão');
      showAppShell();
      renderAll();
      showToast('Erro ao carregar seus dados da nuvem.');
    }
  }

  // ---------- Modal ----------
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');

  function openModal(title, html) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
    const firstInput = modalBody.querySelector('input, select, textarea');
    if (firstInput) setTimeout(() => firstInput.focus(), 40);
  }

  function closeModal() {
    modalBackdrop.hidden = true;
    modalBody.innerHTML = '';
  }

  // ---------- Navigation ----------
  function switchTab(tab) {
    if (!TAB_META[tab]) return;
    activeTab = tab;

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tab}`);
    });

    const meta = TAB_META[tab];
    document.getElementById('pageEyebrow').textContent = meta.eyebrow;
    document.getElementById('pageTitle').textContent = meta.title;
    document.getElementById('primaryActionLabel').textContent = meta.action;
    document.getElementById('monthSwitcher').style.display = meta.showMonth ? 'inline-flex' : 'none';

    closeMobileSidebar();
    renderActiveTab();
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');
  }

  // ---------- Calculations ----------
  function monthTransactions(monthKey, type = null) {
    return state.transactions
      .filter((tx) => tx.date && tx.date.startsWith(monthKey) && (!type || tx.type === type))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  function sumAmount(list) {
    return list.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
  }

  // Data até hoje = realizado; data posterior a hoje = previsto. Calculado na
  // hora, então a previsão vira realizada sozinha quando a data chega.
  function isPlanned(tx, today = todayISO()) {
    return (tx.date || '') > today;
  }

  function splitByStatus(list) {
    const today = todayISO();
    return {
      realized: list.filter((tx) => !isPlanned(tx, today)),
      planned: list.filter((tx) => isPlanned(tx, today)),
    };
  }

  function formatSignedBRL(value) {
    return `${value < 0 ? '−' : '+'} ${formatBRL(Math.abs(value))}`;
  }

  function plannedTag(tx) {
    return isPlanned(tx) ? ' <span class="tag">Previsto</span>' : '';
  }

  function investmentTotals() {
    let invested = 0;
    let current = 0;
    let stocksCurrent = 0;
    let otherCurrent = 0;
    const byClass = {};

    for (const inv of state.investments) {
      const qty = Number(inv.qty) || 0;
      const avg = Number(inv.avgPrice) || 0;
      const cur = Number(inv.currentPrice) || 0;
      const costVal = qty * avg;
      const curVal = qty * cur;
      invested += costVal;
      current += curVal;
      if (inv.type === 'Ação') stocksCurrent += curVal;
      else otherCurrent += curVal;
      byClass[inv.type] = (byClass[inv.type] || 0) + curVal;
    }

    const profit = current - invested;
    const profitPct = invested > 0 ? (profit / invested) * 100 : 0;
    return { invested, current, profit, profitPct, stocksCurrent, otherCurrent, byClass };
  }

  // ---------- Renderers ----------
  function renderAll() {
    document.getElementById('currentMonthLabel').textContent = formatMonthLabel(currentMonth);
    populateFilterSelects();
    renderActiveTab();
  }

  function renderActiveTab() {
    if (activeTab === 'overview') renderOverview();
    else if (activeTab === 'income') renderIncome();
    else if (activeTab === 'expenses') renderExpenses();
    else if (activeTab === 'investments') renderInvestments();
    else if (activeTab === 'goals') renderGoals();
  }

  function populateFilterSelects() {
    const incSel = document.getElementById('incomeCategoryFilter');
    const incVal = incSel.value || 'ALL';
    incSel.innerHTML =
      `<option value="ALL">Todas categorias</option>` +
      INCOME_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    incSel.value = incVal;

    const expSel = document.getElementById('expenseCategoryFilter');
    const expVal = expSel.value || 'ALL';
    expSel.innerHTML =
      `<option value="ALL">Todas categorias</option>` +
      EXPENSE_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    expSel.value = expVal;
  }

  function renderKpiCard({ label, value, sub, planned = '', highlight = false, positive = false }) {
    return `
      <div class="kpi-card${highlight ? ' kpi-highlight' : ''}">
        <span class="kpi-label">${escapeHtml(label)}</span>
        <strong class="kpi-value${positive ? ' positive' : ''}">${escapeHtml(value)}</strong>
        ${sub ? `<span class="kpi-sub">${escapeHtml(sub)}</span>` : ''}
        ${planned ? `<span class="kpi-sub">Previsto: ${escapeHtml(planned)}</span>` : ''}
      </div>
    `;
  }

  // TAB 1: Overview
  function renderOverview() {
    const { realized: incomes, planned: plannedIncomes } = splitByStatus(monthTransactions(currentMonth, 'income'));
    const { realized: expenses, planned: plannedExpenses } = splitByStatus(monthTransactions(currentMonth, 'expense'));
    const totalIn = sumAmount(incomes);
    const totalOut = sumAmount(expenses);
    const plannedIn = sumAmount(plannedIncomes);
    const plannedOut = sumAmount(plannedExpenses);
    const hasPlanned = plannedIncomes.length + plannedExpenses.length > 0;
    const balance = totalIn - totalOut;
    const inv = investmentTotals();
    const savingsRate = totalIn > 0 ? ((balance / totalIn) * 100).toFixed(1) : '0.0';

    document.getElementById('overviewKpis').innerHTML = [
      renderKpiCard({
        label: 'Saldo do Mês',
        value: formatBRL(balance),
        sub: `Taxa de economia: ${savingsRate}%`,
        planned: hasPlanned ? formatSignedBRL(plannedIn - plannedOut) : '',
        highlight: true,
      }),
      renderKpiCard({
        label: 'Entrada de Caixa',
        value: formatBRL(totalIn),
        sub: `${incomes.length} lançamento(s)`,
        planned: plannedIncomes.length ? formatSignedBRL(plannedIn) : '',
        positive: true,
      }),
      renderKpiCard({
        label: 'Saídas (Gastos)',
        value: formatBRL(totalOut),
        sub: `${expenses.length} lançamento(s)`,
        planned: plannedExpenses.length ? formatSignedBRL(-plannedOut) : '',
      }),
      renderKpiCard({
        label: 'Total Investido',
        value: formatBRL(inv.current),
        sub: `${inv.profitPct >= 0 ? '+' : ''}${inv.profitPct.toFixed(2)}% de rentabilidade`,
        positive: inv.profit >= 0,
      }),
    ].join('');

    renderCashflowChart();
    renderBudgetList(expenses);
    renderRecentTransactions();
  }

  function renderCashflowChart() {
    const container = document.getElementById('cashflowChart');
    const months = [];
    for (let i = -5; i <= 3; i++) {
      const key = shiftMonth(currentMonth, i);
      const income = splitByStatus(monthTransactions(key, 'income'));
      const expense = splitByStatus(monthTransactions(key, 'expense'));
      months.push({
        key,
        label: formatMonthShort(key),
        inc: sumAmount(income.realized),
        incPlanned: sumAmount(income.planned),
        exp: sumAmount(expense.realized),
        expPlanned: sumAmount(expense.planned),
      });
    }

    const maxVal =
      Math.max(1000, ...months.flatMap((m) => [m.inc + m.incPlanned, m.exp + m.expPlanned])) * 1.12;
    const width = 620;
    const height = 240;
    const padL = 56;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const groupW = chartW / months.length;
    const barW = Math.min(22, groupW * 0.28);

    const gridLines = [0, 0.25, 0.5, 0.75, 1]
      .map((ratio) => {
        const y = padT + chartH - ratio * chartH;
        const val = maxVal * ratio;
        const shortVal =
          val >= 1000 ? `${(val / 1000).toFixed(1).replace('.0', '')}k` : Math.round(val);
        return `
          <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="3 3" />
          <text x="${padL - 10}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--text-muted)">${shortVal}</text>
        `;
      })
      .join('');

    // Realizado em cor cheia; previsto empilhado acima, claro e tracejado.
    const renderBar = (x, color, title, realized, planned) => {
      const realH = (realized / maxVal) * chartH;
      const planH = (planned / maxVal) * chartH;
      const realY = padT + chartH - realH;
      const realBar =
        realized > 0 || !planned
          ? `<rect x="${x}" y="${realY}" width="${barW}" height="${Math.max(2, realH)}" rx="4" fill="${color}">
              <title>${title}: ${formatBRL(realized)}</title>
            </rect>`
          : '';
      const planBar = planned
        ? `<rect x="${x}" y="${realY - planH}" width="${barW}" height="${Math.max(2, planH)}" rx="4" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-dasharray="3 2">
              <title>${title} previstas: ${formatBRL(planned)}</title>
            </rect>`
        : '';
      return realBar + planBar;
    };

    const bars = months
      .map((m, idx) => {
        const cx = padL + groupW * idx + groupW / 2;
        const isCurrent = m.key === currentMonth;

        return `
          <g>
            ${renderBar(cx - barW - 2, 'var(--green)', `${m.label} — Entradas`, m.inc, m.incPlanned)}
            ${renderBar(cx + 2, 'var(--black)', `${m.label} — Saídas`, m.exp, m.expPlanned)}
            <text x="${cx}" y="${height - 10}" text-anchor="middle" font-size="11" font-weight="${isCurrent ? '700' : '500'}" fill="${isCurrent ? 'var(--text)' : 'var(--text-muted)'}">${m.label}</text>
          </g>
        `;
      })
      .join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Gráfico de fluxo de caixa">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  function renderBudgetList(expenses) {
    const spendByCat = {};
    for (const tx of expenses) {
      spendByCat[tx.category] = (spendByCat[tx.category] || 0) + (Number(tx.amount) || 0);
    }

    const items = EXPENSE_CATEGORIES
      .filter((c) => (spendByCat[c] || 0) > 0 || (state.budgets[c] || 0) > 0)
      .slice(0, 6);

    if (!items.length) {
      document.getElementById('budgetList').innerHTML =
        `<div class="empty-state"><strong>Sem limites definidos</strong>Clique em "Editar Limites" para configurar seu orçamento mensal.</div>`;
      return;
    }

    document.getElementById('budgetList').innerHTML = items
      .map((cat) => {
        const spent = spendByCat[cat] || 0;
        const limit = Number(state.budgets[cat]) || 0;
        const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
        const over = limit > 0 && spent > limit;
        return `
          <div class="budget-item">
            <div class="budget-top">
              <strong>${escapeHtml(cat)}</strong>
              <span class="${over ? 'over-limit' : ''}">${formatBRL(spent)} / ${formatBRL(limit)}${over ? ' (acima)' : ''}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill${over ? ' fill-dark' : ''}" style="width: ${pct.toFixed(1)}%"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderRecentTransactions() {
    const { realized, planned } = splitByStatus(monthTransactions(currentMonth));
    const list = realized.slice(0, 8);
    const wrap = document.getElementById('recentTransactions');
    if (!list.length && planned.length) {
      wrap.innerHTML = `<div class="empty-state"><strong>Nenhuma movimentação realizada neste mês</strong>Veja as previsões em "Ver Entradas" e "Ver Saídas".</div>`;
      return;
    }
    if (!list.length) {
      wrap.innerHTML = `<div class="empty-state"><strong>Sua conta está pronta!</strong>Clique em "Novo Lançamento" para registrar sua primeira entrada ou saída real.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Data</th>
            <th>Descrição</th>
            <th>Categoria</th>
            <th>Tipo</th>
            <th class="text-right">Valor</th>
          </tr>
        </thead>
        <tbody>
          ${list
            .map(
              (tx) => `
            <tr>
              <td class="num">${formatDateBR(tx.date)}</td>
              <td><strong>${escapeHtml(tx.description)}</strong></td>
              <td><span class="tag">${escapeHtml(tx.category)}</span></td>
              <td>
                <span class="tag ${tx.type === 'income' ? 'tag-green' : 'tag-black'}">
                  ${tx.type === 'income' ? 'Entrada' : 'Saída'}
                </span>
              </td>
              <td class="text-right ${tx.type === 'income' ? 'amount-positive' : 'amount-expense'}">
                ${tx.type === 'income' ? '+' : '−'} ${formatBRL(tx.amount)}
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  // TAB 2: Income
  function renderIncome() {
    const allMonth = monthTransactions(currentMonth, 'income');
    const { realized, planned } = splitByStatus(allMonth);
    const total = sumAmount(realized);
    const avg = realized.length ? total / realized.length : 0;
    const biggest = realized.reduce((max, tx) => Math.max(max, Number(tx.amount) || 0), 0);

    document.getElementById('incomeKpis').innerHTML = [
      renderKpiCard({
        label: 'Total de Entradas',
        value: formatBRL(total),
        sub: formatMonthLabel(currentMonth),
        planned: planned.length ? formatSignedBRL(sumAmount(planned)) : '',
        highlight: true,
      }),
      renderKpiCard({
        label: 'Média por Entrada',
        value: formatBRL(avg),
        sub: 'Valor médio no mês',
      }),
      renderKpiCard({
        label: 'Maior Entrada',
        value: formatBRL(biggest),
        sub: 'Maior receita individual',
        positive: true,
      }),
      renderKpiCard({
        label: 'Quantidade',
        value: String(realized.length),
        sub: 'Registros neste mês',
        planned: planned.length ? `${planned.length} registro(s)` : '',
      }),
    ].join('');

    const q = (document.getElementById('incomeSearch').value || '').trim().toLowerCase();
    const cat = document.getElementById('incomeCategoryFilter').value || 'ALL';
    const filtered = allMonth.filter(
      (tx) =>
        (cat === 'ALL' || tx.category === cat) &&
        (!q || tx.description.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q))
    );

    const wrap = document.getElementById('incomeTableWrap');
    if (!filtered.length) {
      wrap.innerHTML = `<div class="empty-state"><strong>Nenhuma entrada encontrada</strong>Clique em "Nova Entrada" para registrar sua receita.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Data</th>
            <th>Descrição</th>
            <th>Categoria</th>
            <th>Recorrência</th>
            <th class="text-right">Valor</th>
            <th class="text-right">Ações</th>
          </tr>
        </thead>
        <tbody>
          ${filtered
            .map(
              (tx) => `
            <tr>
              <td class="num">${formatDateBR(tx.date)}</td>
              <td><strong>${escapeHtml(tx.description)}</strong>${plannedTag(tx)}</td>
              <td><span class="tag tag-green">${escapeHtml(tx.category)}</span></td>
              <td>${tx.recurring ? '<span class="tag">Recorrente</span>' : '<span class="tag">Pontual</span>'}</td>
              <td class="text-right amount-positive">+ ${formatBRL(tx.amount)}</td>
              <td class="text-right">
                <div class="row-actions">
                  <button class="table-action-btn" data-edit-tx="${tx.id}" title="Editar" aria-label="Editar">✎</button>
                  <button class="table-action-btn" data-delete-tx="${tx.id}" title="Excluir" aria-label="Excluir">✕</button>
                </div>
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  // TAB 3: Expenses
  function renderExpenses() {
    const allMonth = monthTransactions(currentMonth, 'expense');
    const { realized, planned } = splitByStatus(allMonth);
    const total = sumAmount(realized);
    const plannedTotal = sumAmount(planned);
    const totalBudget = Object.values(state.budgets).reduce((a, b) => a + (Number(b) || 0), 0);
    const usedPct = totalBudget > 0 ? ((total / totalBudget) * 100).toFixed(1) : '0.0';
    const avg = realized.length ? total / realized.length : 0;
    const biggest = realized.reduce((max, tx) => Math.max(max, Number(tx.amount) || 0), 0);

    document.getElementById('expenseKpis').innerHTML = [
      renderKpiCard({
        label: 'Total de Saídas',
        value: formatBRL(total),
        sub: formatMonthLabel(currentMonth),
        planned: planned.length ? formatSignedBRL(-plannedTotal) : '',
        highlight: true,
      }),
      renderKpiCard({
        label: 'Orçamento Usado',
        value: `${usedPct}%`,
        sub: `Limite total: ${formatBRL(totalBudget)}`,
        planned:
          planned.length && totalBudget > 0
            ? `+ ${((plannedTotal / totalBudget) * 100).toFixed(1)}%`
            : '',
      }),
      renderKpiCard({
        label: 'Gasto Médio',
        value: formatBRL(avg),
        sub: `${realized.length} despesa(s) no mês`,
        planned: planned.length ? `${planned.length} despesa(s)` : '',
      }),
      renderKpiCard({
        label: 'Maior Gasto',
        value: formatBRL(biggest),
        sub: 'Maior saída individual',
      }),
    ].join('');

    const q = (document.getElementById('expenseSearch').value || '').trim().toLowerCase();
    const cat = document.getElementById('expenseCategoryFilter').value || 'ALL';
    const pay = document.getElementById('expensePaymentFilter').value || 'ALL';
    const filtered = allMonth.filter(
      (tx) =>
        (cat === 'ALL' || tx.category === cat) &&
        (pay === 'ALL' || tx.payment === pay) &&
        (!q || tx.description.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q))
    );

    const wrap = document.getElementById('expenseTableWrap');
    if (!filtered.length) {
      wrap.innerHTML = `<div class="empty-state"><strong>Nenhuma saída encontrada</strong>Clique em "Nova Saída" para registrar um gasto.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Data</th>
            <th>Descrição</th>
            <th>Categoria</th>
            <th>Pagamento</th>
            <th>Tipo</th>
            <th class="text-right">Valor</th>
            <th class="text-right">Ações</th>
          </tr>
        </thead>
        <tbody>
          ${filtered
            .map(
              (tx) => `
            <tr>
              <td class="num">${formatDateBR(tx.date)}</td>
              <td><strong>${escapeHtml(tx.description)}</strong>${plannedTag(tx)}</td>
              <td><span class="tag">${escapeHtml(tx.category)}</span></td>
              <td>${escapeHtml(tx.payment || '—')}</td>
              <td>${tx.essential ? '<span class="tag tag-black">Essencial</span>' : '<span class="tag">Variável</span>'}</td>
              <td class="text-right amount-expense">− ${formatBRL(tx.amount)}</td>
              <td class="text-right">
                <div class="row-actions">
                  <button class="table-action-btn" data-edit-tx="${tx.id}" title="Editar" aria-label="Editar">✎</button>
                  <button class="table-action-btn" data-delete-tx="${tx.id}" title="Excluir" aria-label="Excluir">✕</button>
                </div>
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  // TAB 4: Investments
  function renderInvestments() {
    const totals = investmentTotals();
    const stocksPct = totals.current > 0 ? (totals.stocksCurrent / totals.current) * 100 : 0;
    const otherPct = totals.current > 0 ? (totals.otherCurrent / totals.current) * 100 : 0;

    document.getElementById('investmentKpis').innerHTML = [
      renderKpiCard({
        label: 'Patrimônio Investido',
        value: formatBRL(totals.current),
        sub: `${state.investments.length} ativo(s) na carteira`,
        highlight: true,
      }),
      renderKpiCard({
        label: 'Total Aportado',
        value: formatBRL(totals.invested),
        sub: 'Custo médio acumulado',
      }),
      renderKpiCard({
        label: 'Rentabilidade Total',
        value: `${totals.profit >= 0 ? '+' : ''}${formatBRL(totals.profit)}`,
        sub: `${totals.profitPct >= 0 ? '+' : ''}${totals.profitPct.toFixed(2)}% sobre aportes`,
        positive: totals.profit >= 0,
      }),
      renderKpiCard({
        label: 'Ações vs. Outros',
        value: `${stocksPct.toFixed(0)}% / ${otherPct.toFixed(0)}%`,
        sub: 'Distribuição da carteira',
      }),
    ].join('');

    document.getElementById('investmentAllocation').innerHTML = `
      <div class="allocation-bar" aria-label="Alocação entre Ações e Outros">
        <div class="alloc-seg-stocks" style="width: ${stocksPct.toFixed(1)}%"></div>
        <div class="alloc-seg-other" style="width: ${otherPct.toFixed(1)}%"></div>
      </div>
      <div class="alloc-legend">
        <div class="alloc-stat">
          <div class="alloc-stat-head"><i class="dot dot-green"></i> Ações</div>
          <strong>${formatBRL(totals.stocksCurrent)}</strong>
          <small>${stocksPct.toFixed(1)}% da carteira</small>
        </div>
        <div class="alloc-stat">
          <div class="alloc-stat-head"><i class="dot dot-dark"></i> Outros Investimentos</div>
          <strong>${formatBRL(totals.otherCurrent)}</strong>
          <small>${otherPct.toFixed(1)}% da carteira</small>
        </div>
      </div>
    `;

    const classes = Object.entries(totals.byClass).sort((a, b) => b[1] - a[1]);
    document.getElementById('investmentClasses').innerHTML = classes.length
      ? classes
          .map(([cls, val]) => {
            const pct = totals.current > 0 ? (val / totals.current) * 100 : 0;
            return `
              <div class="budget-item">
                <div class="budget-top">
                  <strong>${escapeHtml(cls)}</strong>
                  <span>${formatBRL(val)} (${pct.toFixed(1)}%)</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill${cls === 'Ação' ? '' : ' fill-dark'}" style="width: ${pct.toFixed(1)}%"></div>
                </div>
              </div>
            `;
          })
          .join('')
      : `<div class="empty-state"><strong>Carteira vazia</strong>Adicione seu primeiro ativo para acompanhar rentabilidade.</div>`;

    const filtered = state.investments.filter((inv) => {
      if (invFilter === 'ALL') return true;
      if (invFilter === 'Ação') return inv.type === 'Ação';
      return inv.type !== 'Ação';
    });

    const wrap = document.getElementById('investmentTableWrap');
    if (!filtered.length) {
      wrap.innerHTML = `<div class="empty-state"><strong>Nenhum ativo neste filtro</strong>Clique em "Novo Ativo" para adicionar.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Ativo</th>
            <th>Classe</th>
            <th class="text-right">Qtd.</th>
            <th class="text-right">Preço Médio</th>
            <th class="text-right">Preço Atual</th>
            <th class="text-right">Posição</th>
            <th class="text-right">Resultado</th>
            <th class="text-right">Ações</th>
          </tr>
        </thead>
        <tbody>
          ${filtered
            .map((inv) => {
              const cost = (Number(inv.qty) || 0) * (Number(inv.avgPrice) || 0);
              const pos = (Number(inv.qty) || 0) * (Number(inv.currentPrice) || 0);
              const res = pos - cost;
              const pct = cost > 0 ? (res / cost) * 100 : 0;
              return `
                <tr>
                  <td>
                    <strong>${escapeHtml(inv.name)}</strong>
                    ${inv.label ? `<div style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(inv.label)}</div>` : ''}
                  </td>
                  <td><span class="tag ${inv.type === 'Ação' ? 'tag-green' : ''}">${escapeHtml(inv.type)}</span></td>
                  <td class="text-right num">${numFmt.format(Number(inv.qty) || 0)}</td>
                  <td class="text-right num">${formatBRL(inv.avgPrice)}</td>
                  <td class="text-right num">${formatBRL(inv.currentPrice)}</td>
                  <td class="text-right num"><strong>${formatBRL(pos)}</strong></td>
                  <td class="text-right ${res >= 0 ? 'amount-positive' : 'amount-expense'}">
                    ${res >= 0 ? '+' : ''}${formatBRL(res)}
                    <div style="font-size:0.72rem">${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%</div>
                  </td>
                  <td class="text-right">
                    <div class="row-actions">
                      <button class="table-action-btn" data-edit-inv="${inv.id}" title="Editar" aria-label="Editar">✎</button>
                      <button class="table-action-btn" data-delete-inv="${inv.id}" title="Excluir" aria-label="Excluir">✕</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    `;
  }

  // TAB 5: Goals (Plano de Economia)
  function renderGoals() {
    const totalSaved = state.goals.reduce((a, g) => a + (Number(g.saved) || 0), 0);
    const totalTarget = state.goals.reduce((a, g) => a + (Number(g.target) || 0), 0);
    const shortCount = state.goals.filter((g) => g.horizon === 'Curto Prazo').length;
    const medCount = state.goals.filter((g) => g.horizon === 'Médio Prazo').length;
    const overallPct = totalTarget > 0 ? ((totalSaved / totalTarget) * 100).toFixed(1) : '0.0';

    document.getElementById('goalsKpis').innerHTML = [
      renderKpiCard({
        label: 'Total Guardado',
        value: formatBRL(totalSaved),
        sub: `${overallPct}% da meta global`,
        highlight: true,
      }),
      renderKpiCard({
        label: 'Meta Global',
        value: formatBRL(totalTarget),
        sub: `Falta: ${formatBRL(Math.max(0, totalTarget - totalSaved))}`,
      }),
      renderKpiCard({
        label: 'Curto Prazo',
        value: `${shortCount} meta(s)`,
        sub: 'Horizonte até 1 ano',
        positive: true,
      }),
      renderKpiCard({
        label: 'Médio Prazo',
        value: `${medCount} meta(s)`,
        sub: 'Horizonte de 1 a 5 anos',
      }),
    ].join('');

    const filtered = state.goals.filter((g) => {
      const done = (Number(g.saved) || 0) >= (Number(g.target) || 0);
      if (goalsFilter === 'ALL') return true;
      if (goalsFilter === 'DONE') return done;
      return g.horizon === goalsFilter;
    });

    const grid = document.getElementById('goalsGrid');
    if (!filtered.length) {
      grid.innerHTML = `<div class="card empty-state" style="grid-column:1/-1"><strong>Nenhum objetivo cadastrado</strong>Clique em "Nova Meta" para planejar seu próximo objetivo financeiro.</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((g) => {
        const saved = Number(g.saved) || 0;
        const target = Math.max(1, Number(g.target) || 1);
        const remaining = Math.max(0, target - saved);
        const pct = Math.min(100, (saved / target) * 100);
        const done = saved >= target;
        const months = monthsUntil(g.deadline);
        const monthlySuggested = remaining / months;

        return `
          <article class="goal-card${done ? ' goal-done' : ''}">
            <div class="goal-head">
              <div>
                <span class="tag ${g.horizon === 'Curto Prazo' ? 'tag-green' : 'tag-black'}">${escapeHtml(g.horizon)}</span>
                ${done ? '<span class="tag tag-green" style="margin-left:4px">Concluído</span>' : ''}
                <h4>${escapeHtml(g.title)}</h4>
              </div>
              <div class="row-actions">
                <button class="table-action-btn" data-edit-goal="${g.id}" title="Editar" aria-label="Editar">✎</button>
                <button class="table-action-btn" data-delete-goal="${g.id}" title="Excluir" aria-label="Excluir">✕</button>
              </div>
            </div>

            ${g.notes ? `<p class="card-subtitle" style="margin:0">${escapeHtml(g.notes)}</p>` : ''}

            <div class="goal-values">
              <strong>${formatBRL(saved)}</strong>
              <span>de ${formatBRL(target)} (${pct.toFixed(1)}%)</span>
            </div>

            <div class="progress-track">
              <div class="progress-fill" style="width:${pct.toFixed(1)}%"></div>
            </div>

            <div class="goal-meta">
              <div class="goal-meta-item">
                <small>Faltante</small>
                <strong>${formatBRL(remaining)}</strong>
              </div>
              <div class="goal-meta-item">
                <small>Prazo alvo</small>
                <strong>${formatDateBR(g.deadline)}</strong>
              </div>
              <div class="goal-meta-item">
                <small>Aporte/mês</small>
                <strong>${done ? 'Meta batida' : formatBRL(monthlySuggested)}</strong>
              </div>
            </div>

            <div class="goal-footer">
              <span style="font-size:0.78rem;color:var(--text-muted)">${done ? 'Objetivo alcançado' : `${months} mês(es) restantes`}</span>
              <button class="btn btn-primary btn-sm" data-deposit-goal="${g.id}">+ Aportar</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // ---------- Modals & Forms (Supabase Synced) ----------
  function openProfileModal() {
    if (!currentUser) return;
    const name =
      (userProfile && userProfile.full_name) ||
      (currentUser.user_metadata && currentUser.user_metadata.full_name) ||
      '';
    const createdAt = currentUser.created_at
      ? new Date(currentUser.created_at).toLocaleDateString('pt-BR')
      : '—';

    openModal(
      'Meu Perfil',
      `
        <form id="profileForm">
          <div class="form-grid">
            <div class="form-field full">
              <label for="profileName">Nome completo</label>
              <input id="profileName" class="input" required placeholder="Seu nome" value="${escapeHtml(name)}" />
            </div>
            <div class="form-field full">
              <label>E-mail da conta</label>
              <input class="input" value="${escapeHtml(currentUser.email || '')}" disabled />
            </div>
            <div class="form-field">
              <label>Lançamentos salvos</label>
              <input class="input" value="${state.transactions.length}" disabled />
            </div>
            <div class="form-field">
              <label>Ativos / Metas</label>
              <input class="input" value="${state.investments.length} ativos · ${state.goals.length} metas" disabled />
            </div>
            <div class="form-field full">
              <label>Membro desde</label>
              <input class="input" value="${escapeHtml(createdAt)}" disabled />
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>Fechar</button>
            <button type="submit" class="btn btn-primary">Salvar Perfil</button>
          </div>
        </form>
      `
    );

    document.getElementById('profileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fullName = document.getElementById('profileName').value.trim();
      setSyncStatus('syncing', 'Salvando...');
      const { data, error } = await sb
        .from('profiles')
        .upsert(
          { id: currentUser.id, full_name: fullName, updated_at: new Date().toISOString() },
          { onConflict: 'id' }
        )
        .select('id, full_name, created_at')
        .single();

      if (error) {
        setSyncStatus('error', 'Erro ao salvar');
        showToast('Erro ao atualizar perfil.');
        return;
      }

      userProfile = data;
      updateUserCard();
      setSyncStatus('ok', 'Salvo na conta');
      closeModal();
      showToast('Perfil atualizado.');
    });
  }

  function openTransactionModal(tx = null, defaultType = 'expense') {
    const isEdit = Boolean(tx);
    const type = tx ? tx.type : defaultType;
    const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

    openModal(
      isEdit ? 'Editar Lançamento' : type === 'income' ? 'Nova Entrada de Caixa' : 'Nova Saída (Gasto)',
      `
        <form id="txForm">
          <div class="form-grid">
            <div class="form-field full">
              <label for="txType">Tipo</label>
              <select id="txType" class="input">
                <option value="income" ${type === 'income' ? 'selected' : ''}>Entrada de Caixa (Receita)</option>
                <option value="expense" ${type === 'expense' ? 'selected' : ''}>Saída (Gasto)</option>
              </select>
            </div>
            <div class="form-field full">
              <label for="txDesc">Descrição</label>
              <input id="txDesc" class="input" required placeholder="Ex: Salário, Supermercado..." value="${escapeHtml(tx?.description || '')}" />
            </div>
            <div class="form-field">
              <label for="txAmount">Valor (R$)</label>
              <input id="txAmount" class="input" type="number" step="0.01" min="0.01" required placeholder="0,00" value="${tx?.amount ?? ''}" />
            </div>
            <div class="form-field">
              <label for="txDate">Data</label>
              <input id="txDate" class="input" type="date" required value="${tx?.date || todayISO()}" />
            </div>
            <div class="form-field">
              <label for="txCategory">Categoria</label>
              <select id="txCategory" class="input">
                ${categories.map((c) => `<option value="${escapeHtml(c)}" ${tx?.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
              </select>
            </div>
            <div class="form-field" id="txPayWrap">
              <label for="txPayment">Forma de Pagamento</label>
              <select id="txPayment" class="input">
                ${PAYMENT_METHODS.map((p) => `<option value="${escapeHtml(p)}" ${tx?.payment === p ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('')}
              </select>
            </div>
            <div class="form-field full">
              <label class="checkbox-row">
                <input type="checkbox" id="txRecurring" ${tx?.recurring ? 'checked' : ''} />
                Lançamento recorrente (mensal)
              </label>
              <label class="checkbox-row" id="txEssentialWrap">
                <input type="checkbox" id="txEssential" ${tx?.essential ? 'checked' : ''} />
                Despesa essencial
              </label>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar Alterações' : 'Adicionar'}</button>
          </div>
        </form>
      `
    );

    const typeSel = document.getElementById('txType');
    const catSel = document.getElementById('txCategory');
    const essentialWrap = document.getElementById('txEssentialWrap');

    function syncTypeFields() {
      const t = typeSel.value;
      const list = t === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      catSel.innerHTML = list.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
      essentialWrap.style.display = t === 'expense' ? 'flex' : 'none';
    }

    essentialWrap.style.display = type === 'expense' ? 'flex' : 'none';
    typeSel.addEventListener('change', syncTypeFields);

    document.getElementById('txForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser) return;
      const payload = {
        user_id: currentUser.id,
        type: typeSel.value,
        description: document.getElementById('txDesc').value.trim(),
        amount: parseFloat(document.getElementById('txAmount').value),
        date: document.getElementById('txDate').value,
        category: catSel.value,
        payment: document.getElementById('txPayment').value,
        recurring: document.getElementById('txRecurring').checked,
        essential: typeSel.value === 'expense' && document.getElementById('txEssential').checked,
      };

      setSyncStatus('syncing', 'Salvando...');
      const res = isEdit
        ? await sb.from('transactions').update(payload).eq('id', tx.id).select().single()
        : await sb.from('transactions').insert(payload).select().single();

      if (res.error) {
        console.error(res.error);
        setSyncStatus('error', 'Erro ao salvar');
        showToast('Erro ao salvar lançamento.');
        return;
      }

      const mapped = mapTxFromDb(res.data);
      state.transactions = isEdit
        ? state.transactions.map((item) => (item.id === tx.id ? mapped : item))
        : [mapped, ...state.transactions];
      setSyncStatus('ok', 'Salvo na conta');
      closeModal();
      renderAll();
      if (isPlanned(mapped)) {
        showToast(`Previsão salva em ${formatMonthLabel(mapped.date.slice(0, 7))}.`);
      } else {
        showToast(isEdit ? 'Lançamento atualizado.' : 'Lançamento adicionado.');
      }
    });
  }

  function openInvestmentModal(inv = null) {
    const isEdit = Boolean(inv);
    openModal(
      isEdit ? 'Editar Ativo' : 'Novo Investimento',
      `
        <form id="invForm">
          <div class="form-grid">
            <div class="form-field">
              <label for="invName">Ticker / Nome</label>
              <input id="invName" class="input" required placeholder="Ex: PETR4, CDB 110%" value="${escapeHtml(inv?.name || '')}" />
            </div>
            <div class="form-field">
              <label for="invType">Classe</label>
              <select id="invType" class="input">
                ${INVESTMENT_TYPES.map((t) => `<option value="${escapeHtml(t)}" ${inv?.type === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
              </select>
            </div>
            <div class="form-field full">
              <label for="invLabel">Descrição (opcional)</label>
              <input id="invLabel" class="input" placeholder="Ex: Petrobras PN, Banco X..." value="${escapeHtml(inv?.label || '')}" />
            </div>
            <div class="form-field">
              <label for="invQty">Quantidade</label>
              <input id="invQty" class="input" type="number" step="0.0001" min="0.0001" required value="${inv?.qty ?? 1}" />
            </div>
            <div class="form-field">
              <label for="invDate">Data do Aporte</label>
              <input id="invDate" class="input" type="date" required value="${inv?.date || todayISO()}" />
            </div>
            <div class="form-field">
              <label for="invAvg">Preço Médio (R$)</label>
              <input id="invAvg" class="input" type="number" step="0.01" min="0" required value="${inv?.avgPrice ?? ''}" />
            </div>
            <div class="form-field">
              <label for="invCur">Preço Atual (R$)</label>
              <input id="invCur" class="input" type="number" step="0.01" min="0" required value="${inv?.currentPrice ?? ''}" />
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar Alterações' : 'Adicionar Ativo'}</button>
          </div>
        </form>
      `
    );

    document.getElementById('invForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser) return;
      const payload = {
        user_id: currentUser.id,
        name: document.getElementById('invName').value.trim(),
        type: document.getElementById('invType').value,
        label: document.getElementById('invLabel').value.trim(),
        qty: parseFloat(document.getElementById('invQty').value),
        avg_price: parseFloat(document.getElementById('invAvg').value),
        current_price: parseFloat(document.getElementById('invCur').value),
        date: document.getElementById('invDate').value,
      };

      setSyncStatus('syncing', 'Salvando...');
      const res = isEdit
        ? await sb.from('investments').update(payload).eq('id', inv.id).select().single()
        : await sb.from('investments').insert(payload).select().single();

      if (res.error) {
        console.error(res.error);
        setSyncStatus('error', 'Erro ao salvar');
        showToast('Erro ao salvar ativo.');
        return;
      }

      const mapped = mapInvFromDb(res.data);
      state.investments = isEdit
        ? state.investments.map((i) => (i.id === inv.id ? mapped : i))
        : [mapped, ...state.investments];
      setSyncStatus('ok', 'Salvo na conta');
      closeModal();
      renderAll();
      showToast(isEdit ? 'Ativo atualizado.' : 'Ativo adicionado à carteira.');
    });
  }

  function openGoalModal(goal = null) {
    const isEdit = Boolean(goal);
    openModal(
      isEdit ? 'Editar Objetivo' : 'Nova Meta de Economia',
      `
        <form id="goalForm">
          <div class="form-grid">
            <div class="form-field full">
              <label for="goalTitle">Nome do Objetivo</label>
              <input id="goalTitle" class="input" required placeholder="Ex: Reserva de Emergência" value="${escapeHtml(goal?.title || '')}" />
            </div>
            <div class="form-field">
              <label for="goalHorizon">Prazo</label>
              <select id="goalHorizon" class="input">
                <option value="Curto Prazo" ${goal?.horizon === 'Curto Prazo' ? 'selected' : ''}>Curto Prazo (até 1 ano)</option>
                <option value="Médio Prazo" ${goal?.horizon === 'Médio Prazo' ? 'selected' : ''}>Médio Prazo (1 a 5 anos)</option>
              </select>
            </div>
            <div class="form-field">
              <label for="goalDeadline">Data Alvo</label>
              <input id="goalDeadline" class="input" type="date" required value="${goal?.deadline || addMonthsISO(12)}" />
            </div>
            <div class="form-field">
              <label for="goalTarget">Valor da Meta (R$)</label>
              <input id="goalTarget" class="input" type="number" step="0.01" min="1" required value="${goal?.target ?? ''}" />
            </div>
            <div class="form-field">
              <label for="goalSaved">Valor Já Guardado (R$)</label>
              <input id="goalSaved" class="input" type="number" step="0.01" min="0" required value="${goal?.saved ?? 0}" />
            </div>
            <div class="form-field full">
              <label for="goalNotes">Observações (opcional)</label>
              <textarea id="goalNotes" class="input" rows="2" placeholder="Estratégia para alcançar essa meta...">${escapeHtml(goal?.notes || '')}</textarea>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar Alterações' : 'Criar Meta'}</button>
          </div>
        </form>
      `
    );

    document.getElementById('goalForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser) return;
      const payload = {
        user_id: currentUser.id,
        title: document.getElementById('goalTitle').value.trim(),
        horizon: document.getElementById('goalHorizon').value,
        deadline: document.getElementById('goalDeadline').value,
        target: parseFloat(document.getElementById('goalTarget').value),
        saved: parseFloat(document.getElementById('goalSaved').value),
        notes: document.getElementById('goalNotes').value.trim(),
      };

      setSyncStatus('syncing', 'Salvando...');
      const res = isEdit
        ? await sb.from('goals').update(payload).eq('id', goal.id).select().single()
        : await sb.from('goals').insert(payload).select().single();

      if (res.error) {
        console.error(res.error);
        setSyncStatus('error', 'Erro ao salvar');
        showToast('Erro ao salvar meta.');
        return;
      }

      const mapped = mapGoalFromDb(res.data);
      state.goals = isEdit
        ? state.goals.map((g) => (g.id === goal.id ? mapped : g))
        : [mapped, ...state.goals];
      setSyncStatus('ok', 'Salvo na conta');
      closeModal();
      renderAll();
      showToast(isEdit ? 'Meta atualizada.' : 'Nova meta criada.');
    });
  }

  function openDepositGoalModal(goal) {
    openModal(
      `Aportar em "${goal.title}"`,
      `
        <form id="depositForm">
          <p class="card-subtitle" style="margin-bottom:14px">
            Atual: <strong>${formatBRL(goal.saved)}</strong> de ${formatBRL(goal.target)}
          </p>
          <div class="form-field">
            <label for="depositAmount">Valor do aporte (R$)</label>
            <input id="depositAmount" class="input" type="number" step="0.01" min="0.01" required placeholder="500,00" />
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">Confirmar Aporte</button>
          </div>
        </form>
      `
    );

    document.getElementById('depositForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = parseFloat(document.getElementById('depositAmount').value);
      if (!val || val <= 0 || !currentUser) return;
      const nextSaved = (Number(goal.saved) || 0) + val;

      setSyncStatus('syncing', 'Salvando...');
      const { data, error } = await sb
        .from('goals')
        .update({ saved: nextSaved })
        .eq('id', goal.id)
        .select()
        .single();

      if (error) {
        setSyncStatus('error', 'Erro ao salvar');
        showToast('Erro ao registrar aporte.');
        return;
      }

      const mapped = mapGoalFromDb(data);
      state.goals = state.goals.map((g) => (g.id === goal.id ? mapped : g));
      setSyncStatus('ok', 'Salvo na conta');
      closeModal();
      renderAll();
      showToast(`Aporte de ${formatBRL(val)} registrado.`);
    });
  }

  function openBudgetsModal() {
    openModal(
      'Limites de Orçamento Mensal',
      `
        <form id="budgetsForm">
          <div class="form-grid">
            ${EXPENSE_CATEGORIES.map(
              (cat) => `
              <div class="form-field">
                <label for="budget_${cat}">${escapeHtml(cat)} (R$)</label>
                <input id="budget_${cat}" data-cat="${escapeHtml(cat)}" class="input" type="number" step="10" min="0" value="${state.budgets[cat] ?? 0}" />
              </div>
            `
            ).join('')}
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">Salvar Limites</button>
          </div>
        </form>
      `
    );

    document.getElementById('budgetsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser) return;
      const rows = [];
      const nextBudgets = {};
      modalBody.querySelectorAll('input[data-cat]').forEach((inp) => {
        const limit = parseFloat(inp.value) || 0;
        nextBudgets[inp.dataset.cat] = limit;
        rows.push({
          user_id: currentUser.id,
          category: inp.dataset.cat,
          limit_amount: limit,
          updated_at: new Date().toISOString(),
        });
      });

      setSyncStatus('syncing', 'Salvando...');
      const { error } = await sb
        .from('budgets')
        .upsert(rows, { onConflict: 'user_id,category' });

      if (error) {
        console.error(error);
        setSyncStatus('error', 'Erro ao salvar');
        showToast('Erro ao salvar limites.');
        return;
      }

      state.budgets = nextBudgets;
      setSyncStatus('ok', 'Salvo na conta');
      closeModal();
      renderAll();
      showToast('Limites de orçamento atualizados.');
    });
  }

  function openDataManageModal() {
    openModal(
      'Gerenciar Dados da Conta',
      `
        <p class="card-subtitle" style="margin-bottom:16px">
          Seus dados ficam salvos com segurança na sua conta na nuvem. Exporte um backup JSON antes de limpar.
        </p>
        <div class="data-manage-actions">
          <button class="btn btn-dark" id="clearAllDataBtn">Limpar Todos os Registros da Conta</button>
        </div>
      `
    );

    document.getElementById('clearAllDataBtn').addEventListener('click', async () => {
      if (!currentUser) return;
      setSyncStatus('syncing', 'Limpando...');
      const uid = currentUser.id;
      const [r1, r2, r3, r4] = await Promise.all([
        sb.from('transactions').delete().eq('user_id', uid),
        sb.from('investments').delete().eq('user_id', uid),
        sb.from('goals').delete().eq('user_id', uid),
        sb.from('budgets').delete().eq('user_id', uid),
      ]);

      if (r1.error || r2.error || r3.error || r4.error) {
        setSyncStatus('error', 'Erro ao limpar');
        showToast('Erro ao limpar dados da conta.');
        return;
      }

      state = createEmptyState();
      setSyncStatus('ok', 'Salvo na conta');
      closeModal();
      renderAll();
      showToast('Todos os registros da sua conta foram limpos.');
    });
  }

  // ---------- Import / Export ----------
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportJSON() {
    downloadFile(
      `my-finance-backup-${todayISO()}.json`,
      JSON.stringify(state, null, 2),
      'application/json'
    );
    showToast('Backup JSON exportado.');
  }

  function exportCSV() {
    const header = 'Data,Tipo,Descricao,Categoria,Pagamento,Essencial,Recorrente,Valor,Situação\n';
    const rows = state.transactions
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .map((tx) =>
        [
          tx.date,
          tx.type === 'income' ? 'Entrada' : 'Saída',
          `"${String(tx.description || '').replace(/"/g, '""')}"`,
          `"${String(tx.category || '').replace(/"/g, '""')}"`,
          `"${String(tx.payment || '').replace(/"/g, '""')}"`,
          tx.essential ? 'Sim' : 'Não',
          tx.recurring ? 'Sim' : 'Não',
          String(Number(tx.amount || 0).toFixed(2)),
          isPlanned(tx) ? 'Previsto' : 'Realizado',
        ].join(',')
      )
      .join('\n');
    downloadFile(`my-finance-lancamentos-${todayISO()}.csv`, '\uFEFF' + header + rows, 'text/csv;charset=utf-8');
    showToast('Planilha CSV exportada.');
  }

  async function importJSON(file) {
    if (!currentUser) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.transactions)) {
        showToast('Arquivo JSON inválido.');
        return;
      }

      setSyncStatus('syncing', 'Importando...');
      const uid = currentUser.id;

      if (parsed.transactions.length) {
        const txRows = parsed.transactions.map((t) => ({
          user_id: uid,
          type: t.type === 'income' ? 'income' : 'expense',
          description: String(t.description || 'Lançamento'),
          amount: Math.max(0.01, Number(t.amount) || 0.01),
          category: String(t.category || 'Outros'),
          date: t.date || todayISO(),
          payment: String(t.payment || 'Pix'),
          recurring: Boolean(t.recurring),
          essential: Boolean(t.essential),
        }));
        const { error } = await sb.from('transactions').insert(txRows);
        if (error) throw error;
      }

      if (Array.isArray(parsed.investments) && parsed.investments.length) {
        const invRows = parsed.investments.map((i) => ({
          user_id: uid,
          name: String(i.name || 'Ativo'),
          label: String(i.label || ''),
          type: String(i.type || 'Outros'),
          qty: Math.max(0.0001, Number(i.qty) || 1),
          avg_price: Math.max(0, Number(i.avgPrice ?? i.avg_price) || 0),
          current_price: Math.max(0, Number(i.currentPrice ?? i.current_price) || 0),
          date: i.date || todayISO(),
        }));
        const { error } = await sb.from('investments').insert(invRows);
        if (error) throw error;
      }

      if (Array.isArray(parsed.goals) && parsed.goals.length) {
        const goalRows = parsed.goals.map((g) => ({
          user_id: uid,
          title: String(g.title || 'Meta'),
          horizon: g.horizon === 'Médio Prazo' ? 'Médio Prazo' : 'Curto Prazo',
          target: Math.max(1, Number(g.target) || 1),
          saved: Math.max(0, Number(g.saved) || 0),
          deadline: g.deadline || addMonthsISO(12),
          notes: String(g.notes || ''),
        }));
        const { error } = await sb.from('goals').insert(goalRows);
        if (error) throw error;
      }

      if (parsed.budgets && typeof parsed.budgets === 'object') {
        const budRows = Object.entries(parsed.budgets).map(([category, val]) => ({
          user_id: uid,
          category,
          limit_amount: Math.max(0, Number(val) || 0),
          updated_at: new Date().toISOString(),
        }));
        if (budRows.length) {
          const { error } = await sb
            .from('budgets')
            .upsert(budRows, { onConflict: 'user_id,category' });
          if (error) throw error;
        }
      }

      await loadUserData(currentUser);
      showToast('Backup importado para sua conta!');
    } catch (err) {
      console.error(err);
      setSyncStatus('error', 'Erro ao importar');
      showToast('Não foi possível importar o arquivo JSON.');
    }
  }

  // ---------- Primary Action ----------
  function triggerPrimaryAction() {
    if (activeTab === 'income') openTransactionModal(null, 'income');
    else if (activeTab === 'expenses') openTransactionModal(null, 'expense');
    else if (activeTab === 'investments') openInvestmentModal(null);
    else if (activeTab === 'goals') openGoalModal(null);
    else openTransactionModal(null, 'expense');
  }

  // ---------- Events ----------
  function bindEvents() {
    // Auth mode toggle
    document.getElementById('authModeLogin').addEventListener('click', () => setAuthMode('login'));
    document.getElementById('authModeSignup').addEventListener('click', () => setAuthMode('signup'));

    // Auth submit
    document.getElementById('authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      setAuthAlert('');
      const email = document.getElementById('authEmail').value.trim();
      const password = document.getElementById('authPassword').value;
      const fullName = document.getElementById('authName').value.trim();
      const btn = document.getElementById('authSubmitBtn');
      const originalLabel = btn.textContent;
      btn.disabled = true;
      btn.textContent = authMode === 'signup' ? 'Criando conta...' : 'Entrando...';

      try {
        if (authMode === 'signup') {
          const { data, error } = await sb.auth.signUp({
            email,
            password,
            options: { data: { full_name: fullName } },
          });
          if (error) throw error;

          if (!data.session) {
            setAuthAlert(
              'Conta criada! Enviamos um e-mail de confirmação para ' + email + '. Confirme seu e-mail para entrar.',
              'success'
            );
            setAuthMode('login');
          } else {
            await loadUserData(data.user);
            showToast('Bem-vindo ao My Finance browser!');
          }
        } else {
          const { data, error } = await sb.auth.signInWithPassword({ email, password });
          if (error) throw error;
          await loadUserData(data.user);
          showToast('Sessão iniciada com sucesso.');
        }
      } catch (err) {
        setAuthAlert(translateAuthError(err.message), 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = originalLabel;
      }
    });

    // Profile & Sign out
    document.getElementById('openProfileBtn').addEventListener('click', openProfileModal);
    document.getElementById('signOutBtn').addEventListener('click', async () => {
      await sb.auth.signOut();
      currentUser = null;
      userProfile = null;
      loadedUserId = null;
      state = createEmptyState();
      closeMobileSidebar();
      showAuthView();
      setAuthMode('login');
      document.getElementById('authPassword').value = '';
    });

    // Sidebar tabs
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Delegated click handlers
    document.body.addEventListener('click', async (e) => {
      const jump = e.target.closest('[data-jump]');
      if (jump) {
        switchTab(jump.dataset.jump);
        return;
      }

      if (e.target.closest('[data-close-modal]')) {
        closeModal();
        return;
      }

      const editTx = e.target.closest('[data-edit-tx]');
      if (editTx) {
        const tx = state.transactions.find((t) => t.id === editTx.dataset.editTx);
        if (tx) openTransactionModal(tx);
        return;
      }

      const delTx = e.target.closest('[data-delete-tx]');
      if (delTx) {
        const id = delTx.dataset.deleteTx;
        setSyncStatus('syncing', 'Excluindo...');
        const { error } = await sb.from('transactions').delete().eq('id', id);
        if (error) {
          setSyncStatus('error', 'Erro ao excluir');
          showToast('Erro ao excluir lançamento.');
          return;
        }
        state.transactions = state.transactions.filter((t) => t.id !== id);
        setSyncStatus('ok', 'Salvo na conta');
        renderAll();
        showToast('Lançamento excluído.');
        return;
      }

      const editInv = e.target.closest('[data-edit-inv]');
      if (editInv) {
        const inv = state.investments.find((i) => i.id === editInv.dataset.editInv);
        if (inv) openInvestmentModal(inv);
        return;
      }

      const delInv = e.target.closest('[data-delete-inv]');
      if (delInv) {
        const id = delInv.dataset.deleteInv;
        setSyncStatus('syncing', 'Excluindo...');
        const { error } = await sb.from('investments').delete().eq('id', id);
        if (error) {
          setSyncStatus('error', 'Erro ao excluir');
          showToast('Erro ao excluir ativo.');
          return;
        }
        state.investments = state.investments.filter((i) => i.id !== id);
        setSyncStatus('ok', 'Salvo na conta');
        renderAll();
        showToast('Ativo removido da carteira.');
        return;
      }

      const editGoal = e.target.closest('[data-edit-goal]');
      if (editGoal) {
        const g = state.goals.find((x) => x.id === editGoal.dataset.editGoal);
        if (g) openGoalModal(g);
        return;
      }

      const delGoal = e.target.closest('[data-delete-goal]');
      if (delGoal) {
        const id = delGoal.dataset.deleteGoal;
        setSyncStatus('syncing', 'Excluindo...');
        const { error } = await sb.from('goals').delete().eq('id', id);
        if (error) {
          setSyncStatus('error', 'Erro ao excluir');
          showToast('Erro ao excluir meta.');
          return;
        }
        state.goals = state.goals.filter((x) => x.id !== id);
        setSyncStatus('ok', 'Salvo na conta');
        renderAll();
        showToast('Meta excluída.');
        return;
      }

      const depGoal = e.target.closest('[data-deposit-goal]');
      if (depGoal) {
        const g = state.goals.find((x) => x.id === depGoal.dataset.depositGoal);
        if (g) openDepositGoalModal(g);
      }
    });

    // Month switcher
    document.getElementById('prevMonthBtn').addEventListener('click', () => {
      currentMonth = shiftMonth(currentMonth, -1);
      renderAll();
    });
    document.getElementById('nextMonthBtn').addEventListener('click', () => {
      currentMonth = shiftMonth(currentMonth, 1);
      renderAll();
    });

    // Actions
    document.getElementById('primaryActionBtn').addEventListener('click', triggerPrimaryAction);
    document.getElementById('mobileQuickAddBtn').addEventListener('click', triggerPrimaryAction);
    document.getElementById('editBudgetsBtn').addEventListener('click', openBudgetsModal);
    document.getElementById('exportJsonBtn').addEventListener('click', exportJSON);
    document.getElementById('exportCsvBtn').addEventListener('click', exportCSV);
    document.getElementById('themeToggleBtn').addEventListener('click', toggleTheme);
    document.getElementById('resetDataBtn').addEventListener('click', openDataManageModal);

    document.getElementById('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) importJSON(file);
      e.target.value = '';
    });

    // Filters
    document.getElementById('incomeSearch').addEventListener('input', renderIncome);
    document.getElementById('incomeCategoryFilter').addEventListener('change', renderIncome);
    document.getElementById('expenseSearch').addEventListener('input', renderExpenses);
    document.getElementById('expenseCategoryFilter').addEventListener('change', renderExpenses);
    document.getElementById('expensePaymentFilter').addEventListener('change', renderExpenses);

    // Segmented controls
    document.getElementById('invSegment').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      invFilter = btn.dataset.filter;
      document.querySelectorAll('#invSegment .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderInvestments();
    });

    document.getElementById('goalsSegment').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      goalsFilter = btn.dataset.filter;
      document.querySelectorAll('#goalsSegment .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderGoals();
    });

    // Mobile drawer
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebarBackdrop').classList.add('open');
    });
    document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileSidebar);

    // Modal close
    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (!currentUser) return;
      if (e.key === 'Escape') {
        closeModal();
        closeMobileSidebar();
        return;
      }
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || !modalBackdrop.hidden) return;

      if (e.key === '1') switchTab('overview');
      else if (e.key === '2') switchTab('income');
      else if (e.key === '3') switchTab('expenses');
      else if (e.key === '4') switchTab('investments');
      else if (e.key === '5') switchTab('goals');
      else if (e.key.toLowerCase() === 'n') triggerPrimaryAction();
    });
  }

  // ---------- Init ----------
  // Se o app ficar aberto na virada do dia, reclassifica as previsões vencidas.
  function watchDayChange() {
    let lastDay = todayISO();
    setInterval(() => {
      const today = todayISO();
      if (today === lastDay) return;
      lastDay = today;
      if (currentUser) renderAll();
    }, 60000);
  }

  async function init() {
    initTheme();
    bindEvents();
    watchDayChange();

    const { data, error } = await sb.auth.getSession();
    if (error || !data.session || !data.session.user) {
      showAuthView();
    } else {
      await loadUserData(data.session.user);
    }

    sb.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_OUT' || !session || !session.user) {
        currentUser = null;
        userProfile = null;
        loadedUserId = null;
        state = createEmptyState();
        showAuthView();
      } else if (event === 'SIGNED_IN' && session.user.id !== loadedUserId) {
        await loadUserData(session.user);
      }
    });
  }

  init();
})();
