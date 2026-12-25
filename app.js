(() => {
  'use strict';

  const STORAGE_KEY = 'my_finance_browser_v1';
  const THEME_KEY = 'my_finance_browser_theme';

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
    const [y, m, d] = isoDate.split('-');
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

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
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

  function dateInMonth(monthKey, day) {
    const [y, m] = monthKey.split('-').map(Number);
    const maxDay = new Date(y, m, 0).getDate();
    return `${y}-${pad2(m)}-${pad2(Math.min(day, maxDay))}`;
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

  // ---------- Seed Data ----------
  function createSeedState() {
    const cur = toMonthKey(new Date());
    const prev1 = shiftMonth(cur, -1);
    const prev2 = shiftMonth(cur, -2);
    const prev3 = shiftMonth(cur, -3);
    const prev4 = shiftMonth(cur, -4);
    const prev5 = shiftMonth(cur, -5);

    const transactions = [
      // Current month incomes
      { id: uid('tx'), type: 'income', description: 'Salário Mensal', amount: 6800, category: 'Salário', date: dateInMonth(cur, 5), payment: 'Pix', recurring: true, essential: false },
      { id: uid('tx'), type: 'income', description: 'Projeto Freelance UI', amount: 1650, category: 'Freelance', date: dateInMonth(cur, 12), payment: 'Pix', recurring: false, essential: false },
      { id: uid('tx'), type: 'income', description: 'Dividendos & Proventos', amount: 245.5, category: 'Dividendos', date: dateInMonth(cur, 15), payment: 'Pix', recurring: true, essential: false },

      // Current month expenses
      { id: uid('tx'), type: 'expense', description: 'Aluguel Apartamento', amount: 1950, category: 'Moradia', date: dateInMonth(cur, 6), payment: 'Pix', recurring: true, essential: true, costType: 'fixo' },
      { id: uid('tx'), type: 'expense', description: 'Supermercado Mensal', amount: 980.4, category: 'Alimentação', date: dateInMonth(cur, 8), payment: 'Débito', recurring: true, essential: true, costType: 'reajustavel' },
      { id: uid('tx'), type: 'expense', description: 'Combustível & Uber', amount: 420, category: 'Transporte', date: dateInMonth(cur, 11), payment: 'Crédito', recurring: false, essential: true, costType: 'reajustavel' },
      { id: uid('tx'), type: 'expense', description: 'Energia & Internet', amount: 318.9, category: 'Moradia', date: dateInMonth(cur, 14), payment: 'Boleto', recurring: true, essential: true, costType: 'fixo' },
      { id: uid('tx'), type: 'expense', description: 'Plano de Saúde', amount: 460, category: 'Saúde', date: dateInMonth(cur, 16), payment: 'Boleto', recurring: true, essential: true, costType: 'fixo' },
      { id: uid('tx'), type: 'expense', description: 'Restaurante Fim de Semana', amount: 215, category: 'Lazer', date: dateInMonth(cur, 18), payment: 'Crédito', recurring: false, essential: false },
      { id: uid('tx'), type: 'expense', description: 'Curso Online TypeScript', amount: 149.9, category: 'Educação', date: dateInMonth(cur, 19), payment: 'Crédito', recurring: false, essential: false },
      { id: uid('tx'), type: 'expense', description: 'Streaming & Cloud', amount: 89.9, category: 'Assinaturas', date: dateInMonth(cur, 20), payment: 'Crédito', recurring: true, essential: false, costType: 'reajustavel' },

      // History for 6-month chart
      { id: uid('tx'), type: 'income', description: 'Salário + Bônus', amount: 7400, category: 'Salário', date: dateInMonth(prev1, 5), payment: 'Pix', recurring: true },
      { id: uid('tx'), type: 'expense', description: 'Despesas do Mês', amount: 4920, category: 'Moradia', date: dateInMonth(prev1, 10), payment: 'Pix', recurring: true },

      { id: uid('tx'), type: 'income', description: 'Salário Mensal', amount: 6800, category: 'Salário', date: dateInMonth(prev2, 5), payment: 'Pix', recurring: true },
      { id: uid('tx'), type: 'income', description: 'Consultoria Rápida', amount: 900, category: 'Freelance', date: dateInMonth(prev2, 18), payment: 'Pix', recurring: false },
      { id: uid('tx'), type: 'expense', description: 'Despesas do Mês', amount: 5380, category: 'Alimentação', date: dateInMonth(prev2, 12), payment: 'Crédito', recurring: true },

      { id: uid('tx'), type: 'income', description: 'Salário Mensal', amount: 6800, category: 'Salário', date: dateInMonth(prev3, 5), payment: 'Pix', recurring: true },
      { id: uid('tx'), type: 'expense', description: 'Despesas do Mês', amount: 4450, category: 'Moradia', date: dateInMonth(prev3, 14), payment: 'Pix', recurring: true },

      { id: uid('tx'), type: 'income', description: 'Salário + Vendas', amount: 7250, category: 'Salário', date: dateInMonth(prev4, 5), payment: 'Pix', recurring: true },
      { id: uid('tx'), type: 'expense', description: 'Despesas do Mês', amount: 4780, category: 'Transporte', date: dateInMonth(prev4, 15), payment: 'Débito', recurring: true },

      { id: uid('tx'), type: 'income', description: 'Salário Mensal', amount: 6500, category: 'Salário', date: dateInMonth(prev5, 5), payment: 'Pix', recurring: true },
      { id: uid('tx'), type: 'expense', description: 'Despesas do Mês', amount: 4620, category: 'Moradia', date: dateInMonth(prev5, 11), payment: 'Pix', recurring: true },
    ];

    const investments = [
      { id: uid('inv'), name: 'PETR4', label: 'Petrobras PN', type: 'Ação', qty: 120, avgPrice: 34.2, currentPrice: 38.75, date: dateInMonth(prev2, 10) },
      { id: uid('inv'), name: 'ITUB4', label: 'Itaú Unibanco PN', type: 'Ação', qty: 100, avgPrice: 29.8, currentPrice: 33.4, date: dateInMonth(prev1, 7) },
      { id: uid('inv'), name: 'VALE3', label: 'Vale ON', type: 'Ação', qty: 60, avgPrice: 64.5, currentPrice: 60.9, date: dateInMonth(prev3, 14) },
      { id: uid('inv'), name: 'MXRF11', label: 'Maxi Renda FII', type: 'FII', qty: 350, avgPrice: 10.05, currentPrice: 10.32, date: dateInMonth(prev2, 22) },
      { id: uid('inv'), name: 'Tesouro Selic 2029', label: 'Reserva de Liquidez', type: 'Tesouro Direto', qty: 1, avgPrice: 12000, currentPrice: 12680, date: dateInMonth(prev4, 3) },
      { id: uid('inv'), name: 'CDB 110% CDI', label: 'Banco Digital', type: 'Renda Fixa', qty: 1, avgPrice: 8000, currentPrice: 8420, date: dateInMonth(prev1, 18) },
    ];

    const goals = [
      {
        id: uid('goal'),
        title: 'Reserva de Emergência',
        horizon: 'Curto Prazo',
        target: 20000,
        saved: 12680,
        deadline: addMonthsISO(8),
        notes: 'Equivalente a 4 meses de despesas essenciais em liquidez diária.',
      },
      {
        id: uid('goal'),
        title: 'Viagem de Férias',
        horizon: 'Curto Prazo',
        target: 6500,
        saved: 3900,
        deadline: addMonthsISO(6),
        notes: 'Passagens, hospedagem e passeios.',
      },
      {
        id: uid('goal'),
        title: 'Entrada do Apartamento',
        horizon: 'Médio Prazo',
        target: 80000,
        saved: 28500,
        deadline: addMonthsISO(36),
        notes: 'Aportes mensais consistentes em renda fixa e FIIs.',
      },
      {
        id: uid('goal'),
        title: 'Troca de Veículo',
        horizon: 'Médio Prazo',
        target: 35000,
        saved: 14000,
        deadline: addMonthsISO(24),
        notes: 'Planejamento sem financiamento alto.',
      },
    ];

    const budgets = {
      Moradia: 2500,
      Alimentação: 1200,
      Transporte: 550,
      Saúde: 500,
      Lazer: 400,
      Educação: 300,
      Assinaturas: 150,
      Outros: 300,
    };

    return { transactions, investments, goals, budgets };
  }

  // ---------- State ----------
  let state = null;
  let activeTab = 'overview';
  let overviewSubtab = 'summary';
  let fixedFilter = 'ALL';
  let currentMonth = toMonthKey(new Date());
  let invFilter = 'ALL';
  let goalsFilter = 'ALL';
  state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions)) {
          return {
            transactions: parsed.transactions || [],
            investments: parsed.investments || [],
            goals: parsed.goals || [],
            budgets: parsed.budgets || createSeedState().budgets,
          };
        }
      }
    } catch (e) {
      console.warn('Erro ao carregar dados locais:', e);
    }
    const seed = createSeedState();
    saveState(seed);
    return seed;
  }

  function saveState(next = state) {
    state = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Erro ao salvar dados locais:', e);
    }
  }

  // ---------- Theme ----------
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') {
      document.body.classList.add('theme-dark');
    }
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
    if (label) {
      label.textContent = isDark ? 'Tema Claro' : 'Tema Escuro';
    }
  }

  // ---------- Toast ----------
  function showToast(message) {
    const stack = document.getElementById('toastStack');
    // Replace existing identical toast to avoid stacking on rapid actions
    stack.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2400);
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

  function renderKpiCard({ label, value, sub, highlight = false, positive = false }) {
    return `
      <div class="kpi-card${highlight ? ' kpi-highlight' : ''}">
        <span class="kpi-label">${escapeHtml(label)}</span>
        <strong class="kpi-value${positive ? ' positive' : ''}">${escapeHtml(value)}</strong>
        ${sub ? `<span class="kpi-sub">${escapeHtml(sub)}</span>` : ''}
      </div>
    `;
  }

  function getCostType(tx) {
    if (tx.costType === 'fixo' || tx.costType === 'reajustavel') return tx.costType;
    return tx.essential && tx.recurring ? 'fixo' : 'reajustavel';
  }

  function switchOverviewSubtab(subtab) {
    overviewSubtab = subtab === 'fixed' ? 'fixed' : 'summary';
    document.querySelectorAll('.subtab-btn').forEach((btn) => {
      const isActive = btn.dataset.subtab === overviewSubtab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
    document.querySelectorAll('.subtab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `subtab-${overviewSubtab}`);
    });
    if (overviewSubtab === 'fixed') renderFixedCosts();
  }

  // TAB 1: Overview
  function renderOverview() {
    const incomes = monthTransactions(currentMonth, 'income');
    const expenses = monthTransactions(currentMonth, 'expense');
    const fixedItems = expenses.filter((tx) => tx.essential || tx.recurring);
    const totalIn = sumAmount(incomes);
    const totalOut = sumAmount(expenses);
    const balance = totalIn - totalOut;
    const inv = investmentTotals();
    const savingsRate = totalIn > 0 ? ((balance / totalIn) * 100).toFixed(1) : '0.0';

    const countBadge = document.getElementById('fixedCostCount');
    if (countBadge) countBadge.textContent = String(fixedItems.length);

    document.getElementById('overviewKpis').innerHTML = [
      renderKpiCard({
        label: 'Saldo do Mês',
        value: formatBRL(balance),
        sub: `Taxa de economia: ${savingsRate}%`,
        highlight: true,
      }),
      renderKpiCard({
        label: 'Entrada de Caixa',
        value: formatBRL(totalIn),
        sub: `${incomes.length} lançamento(s)`,
        positive: true,
      }),
      renderKpiCard({
        label: 'Saídas (Gastos)',
        value: formatBRL(totalOut),
        sub: `${expenses.length} lançamento(s)`,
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
    renderFixedCosts();
  }

  function renderFixedCosts() {
    const incomes = monthTransactions(currentMonth, 'income');
    const expenses = monthTransactions(currentMonth, 'expense');
    const eligible = expenses.filter((tx) => tx.essential || tx.recurring);
    const fixedOnly = eligible.filter((tx) => getCostType(tx) === 'fixo');
    const adjustableOnly = eligible.filter((tx) => getCostType(tx) === 'reajustavel');

    const totalIn = sumAmount(incomes);
    const totalCommitted = sumAmount(eligible);
    const totalFixed = sumAmount(fixedOnly);
    const totalAdjustable = sumAmount(adjustableOnly);
    const freeMargin = totalIn - totalCommitted;
    const committedPct = totalIn > 0 ? ((totalCommitted / totalIn) * 100).toFixed(1) : '0.0';

    const fixedShare = totalCommitted > 0 ? (totalFixed / totalCommitted) * 100 : 0;
    const adjShare = totalCommitted > 0 ? (totalAdjustable / totalCommitted) * 100 : 0;

    document.getElementById('fixedCostKpis').innerHTML = [
      renderKpiCard({
        label: 'Total Comprometido',
        value: formatBRL(totalCommitted),
        sub: `${committedPct}% da Entrada de Caixa`,
        highlight: true,
      }),
      renderKpiCard({
        label: 'Custo Fixo',
        value: formatBRL(totalFixed),
        sub: `${fixedOnly.length} gasto(s) obrigatório(s)`,
      }),
      renderKpiCard({
        label: 'Custo Reajustável',
        value: formatBRL(totalAdjustable),
        sub: `${adjustableOnly.length} gasto(s) ajustável(is)`,
        positive: true,
      }),
      renderKpiCard({
        label: 'Margem Livre',
        value: formatBRL(freeMargin),
        sub: 'Após essenciais e recorrentes',
        positive: freeMargin >= 0,
      }),
    ].join('');

    document.getElementById('fixedCostSplit').innerHTML = `
      <div class="allocation-bar" aria-label="Proporção entre Custo Fixo e Reajustável">
        <div class="alloc-seg-other" style="width: ${fixedShare.toFixed(1)}%"></div>
        <div class="alloc-seg-stocks" style="width: ${adjShare.toFixed(1)}%"></div>
      </div>
      <div class="alloc-legend">
        <div class="alloc-stat">
          <div class="alloc-stat-head"><i class="dot dot-dark"></i> Custo Fixo (Obrigatório / Rígido)</div>
          <strong>${formatBRL(totalFixed)}</strong>
          <small>${fixedShare.toFixed(1)}% dos custos listados · difícil reduzir no curto prazo</small>
        </div>
        <div class="alloc-stat">
          <div class="alloc-stat-head"><i class="dot dot-green"></i> Custo Reajustável (Otimizável)</div>
          <strong>${formatBRL(totalAdjustable)}</strong>
          <small>${adjShare.toFixed(1)}% dos custos listados · pode renegociar ou reduzir</small>
        </div>
      </div>
    `;

    const q = (document.getElementById('fixedSearch')?.value || '').trim().toLowerCase();
    const filtered = eligible.filter((tx) => {
      const cType = getCostType(tx);
      const matchesFilter =
        fixedFilter === 'ALL' ||
        (fixedFilter === 'fixo' && cType === 'fixo') ||
        (fixedFilter === 'reajustavel' && cType === 'reajustavel') ||
        (fixedFilter === 'essential' && tx.essential) ||
        (fixedFilter === 'recurring' && tx.recurring);
      const matchesQuery =
        !q ||
        tx.description.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });

    const wrap = document.getElementById('fixedCostTableWrap');
    if (!filtered.length) {
      wrap.innerHTML = `<div class="empty-state"><strong>Nenhum custo essencial ou recorrente encontrado</strong>Marque uma saída como "Essencial" ou "Recorrente" para que ela apareça aqui automaticamente.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Data</th>
            <th>Descrição</th>
            <th>Categoria</th>
            <th>Critério</th>
            <th>Classificação</th>
            <th class="text-right">Valor</th>
            <th class="text-right">Ações</th>
          </tr>
        </thead>
        <tbody>
          ${filtered
            .map((tx) => {
              const cType = getCostType(tx);
              const isFixo = cType === 'fixo';
              return `
                <tr>
                  <td class="num">${formatDateBR(tx.date)}</td>
                  <td><strong>${escapeHtml(tx.description)}</strong></td>
                  <td><span class="tag">${escapeHtml(tx.category)}</span></td>
                  <td>
                    <div class="criteria-tags">
                      ${tx.essential ? '<span class="tag">Essencial</span>' : ''}
                      ${tx.recurring ? '<span class="tag">Recorrente</span>' : ''}
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      class="cost-toggle-btn ${isFixo ? 'is-fixo' : 'is-reajustavel'}"
                      data-toggle-cost="${tx.id}"
                      title="Clique para alternar entre Fixo e Reajustável"
                    >
                      ${isFixo ? 'Fixo' : 'Reajustável'} ⇄
                    </button>
                  </td>
                  <td class="text-right amount-expense">− ${formatBRL(tx.amount)}</td>
                  <td class="text-right">
                    <div class="row-actions">
                      <button class="table-action-btn" data-edit-tx="${tx.id}" title="Editar">✎</button>
                      <button class="table-action-btn" data-delete-tx="${tx.id}" title="Excluir">✕</button>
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

  function renderCashflowChart() {
    const container = document.getElementById('cashflowChart');
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const key = shiftMonth(currentMonth, -i);
      const inc = sumAmount(monthTransactions(key, 'income'));
      const exp = sumAmount(monthTransactions(key, 'expense'));
      months.push({ key, label: formatMonthShort(key), inc, exp });
    }

    const maxVal = Math.max(1000, ...months.flatMap((m) => [m.inc, m.exp])) * 1.12;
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

    const bars = months
      .map((m, idx) => {
        const cx = padL + groupW * idx + groupW / 2;
        const incH = (m.inc / maxVal) * chartH;
        const expH = (m.exp / maxVal) * chartH;
        const incY = padT + chartH - incH;
        const expY = padT + chartH - expH;
        const isCurrent = m.key === currentMonth;

        return `
          <g>
            <rect x="${cx - barW - 2}" y="${incY}" width="${barW}" height="${Math.max(2, incH)}" rx="4" fill="var(--green)">
              <title>${m.label} — Entradas: ${formatBRL(m.inc)}</title>
            </rect>
            <rect x="${cx + 2}" y="${expY}" width="${barW}" height="${Math.max(2, expH)}" rx="4" fill="var(--black)">
              <title>${m.label} — Saídas: ${formatBRL(m.exp)}</title>
            </rect>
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

    const categories = Object.keys(state.budgets);
    const items = categories
      .filter((c) => (spendByCat[c] || 0) > 0 || (state.budgets[c] || 0) > 0)
      .slice(0, 6);

    if (!items.length) {
      document.getElementById('budgetList').innerHTML =
        `<div class="empty-state"><strong>Sem limites definidos</strong>Clique em "Editar Limites" para configurar.</div>`;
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
    const list = monthTransactions(currentMonth).slice(0, 8);
    const wrap = document.getElementById('recentTransactions');
    if (!list.length) {
      wrap.innerHTML = `<div class="empty-state"><strong>Nenhuma movimentação neste mês</strong>Use "Novo Lançamento" para registrar sua primeira entrada ou saída.</div>`;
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
    const total = sumAmount(allMonth);
    const avg = allMonth.length ? total / allMonth.length : 0;
    const biggest = allMonth.reduce((max, tx) => Math.max(max, Number(tx.amount) || 0), 0);

    document.getElementById('incomeKpis').innerHTML = [
      renderKpiCard({
        label: 'Total de Entradas',
        value: formatBRL(total),
        sub: formatMonthLabel(currentMonth),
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
        value: String(allMonth.length),
        sub: 'Registros neste mês',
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
      wrap.innerHTML = `<div class="empty-state"><strong>Nenhuma entrada encontrada</strong>Clique em "Nova Entrada" ou ajuste os filtros.</div>`;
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
              <td><strong>${escapeHtml(tx.description)}</strong></td>
              <td><span class="tag tag-green">${escapeHtml(tx.category)}</span></td>
              <td>${tx.recurring ? '<span class="tag">Recorrente</span>' : '<span class="tag">Pontual</span>'}</td>
              <td class="text-right amount-positive">+ ${formatBRL(tx.amount)}</td>
              <td class="text-right">
                <div class="row-actions">
                  <button class="table-action-btn" data-edit-tx="${tx.id}" title="Editar">✎</button>
                  <button class="table-action-btn" data-delete-tx="${tx.id}" title="Excluir">✕</button>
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
    const total = sumAmount(allMonth);
    const totalBudget = Object.values(state.budgets).reduce((a, b) => a + (Number(b) || 0), 0);
    const usedPct = totalBudget > 0 ? ((total / totalBudget) * 100).toFixed(1) : '0.0';
    const avg = allMonth.length ? total / allMonth.length : 0;
    const biggest = allMonth.reduce((max, tx) => Math.max(max, Number(tx.amount) || 0), 0);

    document.getElementById('expenseKpis').innerHTML = [
      renderKpiCard({
        label: 'Total de Saídas',
        value: formatBRL(total),
        sub: formatMonthLabel(currentMonth),
        highlight: true,
      }),
      renderKpiCard({
        label: 'Orçamento Usado',
        value: `${usedPct}%`,
        sub: `Limite total: ${formatBRL(totalBudget)}`,
      }),
      renderKpiCard({
        label: 'Gasto Médio',
        value: formatBRL(avg),
        sub: `${allMonth.length} despesa(s) no mês`,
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
      wrap.innerHTML = `<div class="empty-state"><strong>Nenhuma saída encontrada</strong>Clique em "Nova Saída" ou ajuste os filtros.</div>`;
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
              <td><strong>${escapeHtml(tx.description)}</strong></td>
              <td><span class="tag">${escapeHtml(tx.category)}</span></td>
              <td>${escapeHtml(tx.payment || '—')}</td>
              <td>${tx.essential ? '<span class="tag tag-black">Essencial</span>' : '<span class="tag">Variável</span>'}</td>
              <td class="text-right amount-expense">− ${formatBRL(tx.amount)}</td>
              <td class="text-right">
                <div class="row-actions">
                  <button class="table-action-btn" data-edit-tx="${tx.id}" title="Editar">✎</button>
                  <button class="table-action-btn" data-delete-tx="${tx.id}" title="Excluir">✕</button>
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
      : `<div class="empty-state"><strong>Carteira vazia</strong>Adicione seu primeiro ativo.</div>`;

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
                      <button class="table-action-btn" data-edit-inv="${inv.id}" title="Editar">✎</button>
                      <button class="table-action-btn" data-delete-inv="${inv.id}" title="Excluir">✕</button>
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
      grid.innerHTML = `<div class="card empty-state" style="grid-column:1/-1"><strong>Nenhum objetivo neste filtro</strong>Clique em "Nova Meta" para planejar seu próximo objetivo financeiro.</div>`;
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
                <button class="table-action-btn" data-edit-goal="${g.id}" title="Editar">✎</button>
                <button class="table-action-btn" data-delete-goal="${g.id}" title="Excluir">✕</button>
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

  // ---------- Modals & Forms ----------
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
            <div class="form-field full" id="txCostTypeWrap">
              <label for="txCostType">Classificação na aba Custo Fixo</label>
              <select id="txCostType" class="input">
                <option value="fixo" ${tx && getCostType(tx) === 'fixo' ? 'selected' : ''}>Custo Fixo (obrigatório / valor rígido)</option>
                <option value="reajustavel" ${tx && getCostType(tx) === 'reajustavel' ? 'selected' : ''}>Custo Reajustável (pode negociar ou reduzir)</option>
              </select>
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
    const essentialChk = document.getElementById('txEssential');
    const recurringChk = document.getElementById('txRecurring');
    const essentialWrap = document.getElementById('txEssentialWrap');
    const costTypeWrap = document.getElementById('txCostTypeWrap');
    const costTypeSel = document.getElementById('txCostType');

    function syncCostTypeVisibility() {
      const show = typeSel.value === 'expense' && (essentialChk.checked || recurringChk.checked);
      costTypeWrap.style.display = show ? 'flex' : 'none';
    }

    function syncTypeFields() {
      const t = typeSel.value;
      const list = t === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      catSel.innerHTML = list.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
      essentialWrap.style.display = t === 'expense' ? 'flex' : 'none';
      syncCostTypeVisibility();
    }

    essentialWrap.style.display = type === 'expense' ? 'flex' : 'none';
    syncCostTypeVisibility();
    typeSel.addEventListener('change', syncTypeFields);
    essentialChk.addEventListener('change', syncCostTypeVisibility);
    recurringChk.addEventListener('change', syncCostTypeVisibility);

    document.getElementById('txForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const isExpense = typeSel.value === 'expense';
      const isEssential = isExpense && essentialChk.checked;
      const isRecurring = recurringChk.checked;
      const record = {
        id: tx ? tx.id : uid('tx'),
        type: typeSel.value,
        description: document.getElementById('txDesc').value.trim(),
        amount: parseFloat(document.getElementById('txAmount').value),
        date: document.getElementById('txDate').value,
        category: catSel.value,
        payment: document.getElementById('txPayment').value,
        recurring: isRecurring,
        essential: isEssential,
        ...(isExpense && (isEssential || isRecurring) ? { costType: costTypeSel.value } : {}),
      };

      const nextTx = isEdit
        ? state.transactions.map((item) => (item.id === tx.id ? record : item))
        : [record, ...state.transactions];
      saveState({ ...state, transactions: nextTx });
      closeModal();
      renderAll();
      showToast(isEdit ? 'Lançamento atualizado.' : 'Lançamento adicionado.');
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
              <input id="invDate" class="input" type="date" value="${inv?.date || todayISO()}" />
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

    document.getElementById('invForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const record = {
        id: inv ? inv.id : uid('inv'),
        name: document.getElementById('invName').value.trim(),
        type: document.getElementById('invType').value,
        label: document.getElementById('invLabel').value.trim(),
        qty: parseFloat(document.getElementById('invQty').value),
        avgPrice: parseFloat(document.getElementById('invAvg').value),
        currentPrice: parseFloat(document.getElementById('invCur').value),
        date: document.getElementById('invDate').value,
      };
      const next = isEdit
        ? state.investments.map((i) => (i.id === inv.id ? record : i))
        : [record, ...state.investments];
      saveState({ ...state, investments: next });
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

    document.getElementById('goalForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const record = {
        id: goal ? goal.id : uid('goal'),
        title: document.getElementById('goalTitle').value.trim(),
        horizon: document.getElementById('goalHorizon').value,
        deadline: document.getElementById('goalDeadline').value,
        target: parseFloat(document.getElementById('goalTarget').value),
        saved: parseFloat(document.getElementById('goalSaved').value),
        notes: document.getElementById('goalNotes').value.trim(),
      };
      const next = isEdit
        ? state.goals.map((g) => (g.id === goal.id ? record : g))
        : [record, ...state.goals];
      saveState({ ...state, goals: next });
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

    document.getElementById('depositForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = parseFloat(document.getElementById('depositAmount').value);
      if (!val || val <= 0) return;
      const next = state.goals.map((g) =>
        g.id === goal.id ? { ...g, saved: (Number(g.saved) || 0) + val } : g
      );
      saveState({ ...state, goals: next });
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

    document.getElementById('budgetsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const nextBudgets = {};
      modalBody.querySelectorAll('input[data-cat]').forEach((inp) => {
        nextBudgets[inp.dataset.cat] = parseFloat(inp.value) || 0;
      });
      saveState({ ...state, budgets: nextBudgets });
      closeModal();
      renderAll();
      showToast('Limites de orçamento atualizados.');
    });
  }

  function openDataManageModal() {
    openModal(
      'Gerenciar Dados Locais',
      `
        <p class="card-subtitle" style="margin-bottom:16px">
          Seus dados ficam salvos localmente no navegador (localStorage). Use backup em JSON antes de limpar.
        </p>
        <div class="data-manage-actions">
          <button class="btn btn-ghost" id="restoreDemoBtn">Restaurar Dados de Exemplo</button>
          <button class="btn btn-dark" id="clearAllDataBtn">Limpar Todos os Registros</button>
        </div>
      `
    );

    document.getElementById('restoreDemoBtn').addEventListener('click', () => {
      saveState(createSeedState());
      closeModal();
      renderAll();
      showToast('Dados de exemplo restaurados.');
    });

    document.getElementById('clearAllDataBtn').addEventListener('click', () => {
      saveState({
        transactions: [],
        investments: [],
        goals: [],
        budgets: { ...state.budgets },
      });
      closeModal();
      renderAll();
      showToast('Todos os registros foram limpos.');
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
    const header = 'Data,Tipo,Descricao,Categoria,Pagamento,Essencial,Recorrente,Valor\n';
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
        ].join(',')
      )
      .join('\n');
    downloadFile(`my-finance-lancamentos-${todayISO()}.csv`, '\uFEFF' + header + rows, 'text/csv;charset=utf-8');
    showToast('Planilha CSV exportada.');
  }

  function importJSON(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.transactions)) {
          showToast('Arquivo JSON inválido.');
          return;
        }
        saveState({
          transactions: parsed.transactions || [],
          investments: parsed.investments || [],
          goals: parsed.goals || [],
          budgets: parsed.budgets || state.budgets,
        });
        renderAll();
        showToast('Backup importado com sucesso.');
      } catch {
        showToast('Não foi possível ler o arquivo.');
      }
    };
    reader.readAsText(file);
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
    // Sidebar tabs
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Jump shortcut buttons
    document.body.addEventListener('click', (e) => {
      const jumpSubtab = e.target.closest('[data-jump-subtab]');
      if (jumpSubtab) {
        switchTab('overview');
        switchOverviewSubtab(jumpSubtab.dataset.jumpSubtab);
        return;
      }

      const subtabBtn = e.target.closest('[data-subtab]');
      if (subtabBtn) {
        switchOverviewSubtab(subtabBtn.dataset.subtab);
        return;
      }

      const toggleCost = e.target.closest('[data-toggle-cost]');
      if (toggleCost) {
        const txId = toggleCost.dataset.toggleCost;
        const nextTx = state.transactions.map((t) => {
          if (t.id !== txId) return t;
          const nextType = getCostType(t) === 'fixo' ? 'reajustavel' : 'fixo';
          return { ...t, costType: nextType };
        });
        saveState({ ...state, transactions: nextTx });
        renderAll();
        showToast('Classificação de custo atualizada.');
        return;
      }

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
        saveState({
          ...state,
          transactions: state.transactions.filter((t) => t.id !== delTx.dataset.deleteTx),
        });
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
        saveState({
          ...state,
          investments: state.investments.filter((i) => i.id !== delInv.dataset.deleteInv),
        });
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
        saveState({
          ...state,
          goals: state.goals.filter((x) => x.id !== delGoal.dataset.deleteGoal),
        });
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
    document.getElementById('fixedSearch').addEventListener('input', renderFixedCosts);
    document.getElementById('incomeSearch').addEventListener('input', renderIncome);
    document.getElementById('incomeCategoryFilter').addEventListener('change', renderIncome);
    document.getElementById('expenseSearch').addEventListener('input', renderExpenses);
    document.getElementById('expenseCategoryFilter').addEventListener('change', renderExpenses);
    document.getElementById('expensePaymentFilter').addEventListener('change', renderExpenses);

    // Segmented controls
    document.getElementById('fixedSegment').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      fixedFilter = btn.dataset.filter;
      document.querySelectorAll('#fixedSegment .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderFixedCosts();
    });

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
  initTheme();
  bindEvents();
  renderAll();
})();
