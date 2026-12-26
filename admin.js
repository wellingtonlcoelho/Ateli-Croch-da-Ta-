(() => {
  const token = localStorage.getItem('auth_token');
  let user = {};
  try { user = JSON.parse(localStorage.getItem('user') || '{}'); } catch { user = {}; }
  if (!token || user.role !== 'admin') location.replace('login-admin.html');

  const $ = (id) => document.getElementById(id);
  const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const date = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  let sales = [];
  let products = [];
  let toastTimer;
  const unknownPartialMarker = '[PARCIAL_SEM_VALOR_RECEBIDO]';
  const overduePendingMs = 7 * 24 * 60 * 60 * 1000;

  $('admin-name').textContent = user.nome || 'Administradora';
  $('today-label').textContent = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).toUpperCase();

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }
  function saleTotal(sale) { return Number(sale.total ?? Number(sale.quantidade) * Number(sale.valor_unitario) ?? 0); }
  function receivedAmount(sale) {
    if (String(sale.observacoes || '').includes(unknownPartialMarker)) {
      return Math.round((saleTotal(sale) / 2 + Number.EPSILON) * 100) / 100;
    }
    return Number(sale.valor_recebido || 0);
  }
  function paymentStatus(sale) {
    const total = saleTotal(sale), received = receivedAmount(sale);
    if (received > 0 && received < total) return 'parcial';
    if (total > 0 && received >= total) return 'pago';
    return received > 0 ? 'parcial' : 'pendente';
  }
  function paymentLabel(status) { return ({ pago: 'Pago', parcial: 'Parcial', pendente: 'Pendente' })[status]; }
  function dateLabel(value) {
    if (!value) return '—';
    const parsed = new Date(`${value}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? '—' : date.format(parsed);
  }
  function paymentBadge(sale) {
    const status = paymentStatus(sale);
    const pending = status === 'pendente' ? ' pending-flash' : '';
    return `<span class="status-pill ${status}${pending}">${paymentLabel(status)}</span>`;
  }
  function createdTimestamp(sale) {
    const value = String(sale.criado_em || '').trim();
    if (!value) return null;
    const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(value) ? `${value.replace(' ', 'T')}Z` : value;
    const timestamp = Date.parse(normalized);
    return Number.isFinite(timestamp) ? timestamp : null;
  }
  function deliveryTimestamp(sale) {
    const value = String(sale.data_entrega || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const timestamp = Date.parse(`${value}T12:00:00`);
    return Number.isFinite(timestamp) ? timestamp : null;
  }
  function pendingDaysLabel(timestamp) {
    const days = Math.max(0, Math.floor((Date.now() - timestamp) / 86400000));
    return `${days} ${days === 1 ? 'dia' : 'dias'}`;
  }
  function pendingAgeMarkup(sale, label) {
    const timestamp = createdTimestamp(sale);
    if (timestamp === null) return `<small class="pending-age" aria-label="${escapeHtml(label)}: data indisponível">—</small>`;
    const days = pendingDaysLabel(timestamp);
    return `<small class="pending-age" data-created-at="${new Date(timestamp).toISOString()}" data-age-label="${escapeHtml(label)}" title="${escapeHtml(label)} há ${days}" aria-label="${escapeHtml(label)} há ${days}">${days}</small>`;
  }
  function paymentCell(sale) {
    const age = paymentStatus(sale) === 'pendente' ? pendingAgeMarkup(sale, 'Pagamento pendente') : '';
    return `<div class="payment-cell">${paymentBadge(sale)}${age}</div>`;
  }
  function productionBadge(value) {
    const status = value || 'Pendente';
    const classes = { 'Pendente': 'producao-pendente', 'Em produção': 'producao', 'Concluído': 'concluido', 'Falta material': 'falta-material' };
    const pending = status === 'Pendente' ? ' pending-flash' : '';
    return `<span class="status-pill ${classes[status] || ''}${pending}">${escapeHtml(status)}</span>`;
  }
  function productionCell(sale) {
    const status = sale.status_producao || 'Pendente';
    const age = status === 'Pendente' ? pendingAgeMarkup(sale, 'Produção pendente') : '';
    return `<div class="production-cell">${productionBadge(status)}${age}</div>`;
  }
  function prioritizeSales(list) {
    return [...list].sort((a, b) => {
      const statusA = paymentStatus(a), statusB = paymentStatus(b);
      const productionA = a.status_producao || 'Pendente';
      const productionB = b.status_producao || 'Pendente';
      const pendingA = statusA === 'pendente' || productionA === 'Pendente';
      const pendingB = statusB === 'pendente' || productionB === 'Pendente';
      const rankA = pendingA ? 0 : statusA === 'pago' && productionA === 'Concluído' ? 2 : 1;
      const rankB = pendingB ? 0 : statusB === 'pago' && productionB === 'Concluído' ? 2 : 1;
      const rankDifference = rankA - rankB;
      if (rankDifference) return rankDifference;

      const deliveryA = deliveryTimestamp(a), deliveryB = deliveryTimestamp(b);
      if (deliveryA === null && deliveryB !== null) return 1;
      if (deliveryB === null && deliveryA !== null) return -1;
      if (deliveryA !== null && deliveryB !== null && deliveryA !== deliveryB) return deliveryA - deliveryB;

      const createdA = createdTimestamp(a), createdB = createdTimestamp(b);
      if (pendingA) {
        if (createdA === null) return createdB === null ? 0 : 1;
        if (createdB === null) return -1;
        return createdA - createdB || Number(a.id) - Number(b.id);
      }
      return (createdB ?? 0) - (createdA ?? 0) || Number(b.id) - Number(a.id);
    });
  }
  function updatePendingAges() {
    document.querySelectorAll('.pending-age[data-created-at]').forEach((element) => {
      const timestamp = Date.parse(element.dataset.createdAt);
      if (!Number.isFinite(timestamp)) return;
      const overdue = Date.now() - timestamp >= overduePendingMs;
      const label = element.dataset.ageLabel || 'Pendente';
      const days = pendingDaysLabel(timestamp);
      element.textContent = days;
      element.title = `${label} há ${days}`;
      element.setAttribute('aria-label', `${label} há ${days}`);
      element.classList.toggle('pending-age-overdue', overdue);
    });
  }
  function deliveryBadge(value) {
    const status = value || 'Pendente';
    const labels = { 'Entregue': 'Entregue', 'Em produção': 'Preparando', 'Pendente': 'Pendente de entrega' };
    const classes = { 'Entregue': 'entregue', 'Em produção': 'entrega-preparando', 'Pendente': 'entrega-pendente' };
    return `<span class="status-pill ${classes[status] || ''}">${escapeHtml(labels[status] || status)}</span>`;
  }
  function deliveryCell(sale) {
    const date = sale.data_entrega ? `<span class="delivery-date">${dateLabel(sale.data_entrega)}</span>` : '';
    return `<div class="delivery-cell">${date}${deliveryBadge(sale.status_entrega)}</div>`;
  }
  function showToast(message) {
    const box = $('toast');
    box.textContent = message;
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), 2600);
  }
  const compactMoney = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });
  const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
  function chartMonthKey(sale) {
    const source = sale.data_entrega || sale.criado_em;
    if (!source) return null;
    const match = String(source).match(/^(\d{4})-(\d{2})/);
    return match ? `${match[1]}-${match[2]}` : null;
  }
  function monthlySeries() {
    const current = new Date();
    const months = Array.from({ length: 6 }, (_, index) => {
      const month = new Date(current.getFullYear(), current.getMonth() - 5 + index, 1, 12);
      return { key: `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`, label: monthName.format(month).replace('.', '') };
    });
    const buckets = new Map(months.map((month) => [month.key, { total: 0, received: 0, due: 0, units: 0 }]));
    sales.forEach((sale) => {
      const bucket = buckets.get(chartMonthKey(sale));
      if (!bucket) return;
      const total = saleTotal(sale), received = receivedAmount(sale);
      bucket.total += total;
      bucket.received += received;
      bucket.due += Math.max(0, total - received);
      bucket.units += Number(sale.quantidade || 0);
    });
    return months.map((month) => ({ ...month, ...buckets.get(month.key) }));
  }
  function renderReceivedChart(series) {
    const element = $('received-chart');
    const values = series.map((month) => month.received);
    const width = 680, height = 245, left = 66, right = 18, top = 22, bottom = 42;
    const plotWidth = width - left - right, plotHeight = height - top - bottom;
    const max = Math.max(100, ...values) * 1.15;
    const points = values.map((value, index) => ({
      x: left + (series.length === 1 ? plotWidth / 2 : index * plotWidth / (series.length - 1)),
      y: top + plotHeight - (value / max) * plotHeight
    }));
    const grid = [0, 1, 2, 3].map((step) => {
      const y = top + step * plotHeight / 3, value = max * (1 - step / 3);
      return `<line class="chart-gridline" x1="${left}" y1="${y}" x2="${width-right}" y2="${y}"/><text class="chart-axis-label" x="${left-9}" y="${y+4}" text-anchor="end">${escapeHtml(compactMoney.format(value))}</text>`;
    }).join('');
    const path = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
    const baseline = top + plotHeight;
    const area = `${path} L ${points[points.length-1].x} ${baseline} L ${points[0].x} ${baseline} Z`;
    const markers = points.map((point, index) => `<circle class="received-point" cx="${point.x}" cy="${point.y}" r="5"><title>${escapeHtml(series[index].label)}: ${escapeHtml(money.format(values[index]))}</title></circle><text class="chart-month-label" x="${point.x}" y="${height-12}" text-anchor="middle">${escapeHtml(series[index].label)}</text>`).join('');
    element.innerHTML = `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" focusable="false" aria-hidden="true"><defs><linearGradient id="received-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" class="received-fill-top"/><stop offset="100%" class="received-fill-bottom"/></linearGradient></defs>${grid}<path class="received-area" d="${area}"/><path class="received-line" d="${path}"/>${markers}</svg>`;
    const previous = values[values.length - 2] || 0, currentValue = values[values.length - 1] || 0;
    const trend = $('received-trend');
    if (!previous && !currentValue) {
      trend.textContent = 'Sem entradas'; trend.className = 'chart-trend neutral';
    } else if (!previous) {
      trend.textContent = 'Novo neste mês'; trend.className = 'chart-trend positive';
    } else {
      const delta = ((currentValue - previous) / previous) * 100;
      trend.textContent = `${delta >= 0 ? '↑' : '↓'} ${Math.abs(delta).toFixed(0)}%`;
      trend.className = `chart-trend ${delta >= 0 ? 'positive' : 'negative'}`;
      trend.setAttribute('aria-label', `${Math.abs(delta).toFixed(0)} por cento ${delta >= 0 ? 'a mais' : 'a menos'} que no mês anterior`);
    }
    $('received-chart-caption').textContent = `${money.format(currentValue)} neste mês · ${money.format(previous)} no mês anterior.`;
  }
  function renderComparisonChart(series) {
    const element = $('comparison-chart');
    const width = 680, height = 245, left = 66, right = 18, top = 22, bottom = 42;
    const plotWidth = width - left - right, plotHeight = height - top - bottom;
    const max = Math.max(100, ...series.map((month) => month.total)) * 1.15;
    const groupWidth = plotWidth / series.length, barWidth = Math.min(24, groupWidth * .24);
    const grid = [0, 1, 2, 3].map((step) => {
      const y = top + step * plotHeight / 3, value = max * (1 - step / 3);
      return `<line class="chart-gridline" x1="${left}" y1="${y}" x2="${width-right}" y2="${y}"/><text class="chart-axis-label" x="${left-9}" y="${y+4}" text-anchor="end">${escapeHtml(compactMoney.format(value))}</text>`;
    }).join('');
    const bars = series.map((month, index) => {
      const center = left + index * groupWidth + groupWidth / 2;
      const soldHeight = (month.total / max) * plotHeight, receivedHeight = (month.received / max) * plotHeight;
      return `<rect class="bar-sold" x="${center-barWidth-3}" y="${top+plotHeight-soldHeight}" width="${barWidth}" height="${soldHeight}" rx="5"><title>${escapeHtml(month.label)} · vendido ${escapeHtml(money.format(month.total))}</title></rect><rect class="bar-received" x="${center+3}" y="${top+plotHeight-receivedHeight}" width="${barWidth}" height="${receivedHeight}" rx="5"><title>${escapeHtml(month.label)} · recebido ${escapeHtml(money.format(month.received))}</title></rect><text class="chart-month-label" x="${center}" y="${height-12}" text-anchor="middle">${escapeHtml(month.label)}</text>`;
    }).join('');
    element.innerHTML = `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" focusable="false" aria-hidden="true">${grid}${bars}</svg>`;
  }
  function renderMonthlyCharts() {
    const series = monthlySeries();
    renderReceivedChart(series);
    renderComparisonChart(series);
  }
  const savedTheme = localStorage.getItem('admin_theme') === 'dark' ? 'dark' : 'light';
  function applyTheme(theme) {
    document.body.dataset.theme = theme;
    const dark = theme === 'dark';
    $('theme-toggle').setAttribute('aria-pressed', String(dark));
    $('theme-toggle').setAttribute('aria-label', dark ? 'Ativar modo claro' : 'Ativar modo escuro');
    $('theme-toggle').querySelector('[aria-hidden="true"]').textContent = dark ? '☀' : '☾';
    $('theme-toggle-label').textContent = dark ? 'Modo claro' : 'Modo escuro';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#17141b' : '#f8f5f1';
  }
  applyTheme(savedTheme);
  $('theme-toggle').addEventListener('click', () => {
    const theme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('admin_theme', theme);
    applyTheme(theme);
  });
  function applySidebarState(collapsed) {
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    const toggle = $('sidebar-toggle');
    const label = collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral';
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.querySelector('[aria-hidden="true"]').textContent = collapsed ? '›' : '‹';
  }
  applySidebarState(localStorage.getItem('admin_sidebar_collapsed') === 'true');
  $('sidebar-toggle').addEventListener('click', () => {
    const collapsed = !document.body.classList.contains('sidebar-collapsed');
    localStorage.setItem('admin_sidebar_collapsed', String(collapsed));
    applySidebarState(collapsed);
  });
  async function request(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: { 'Authorization': `Bearer ${token}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
    });
    const result = await response.json().catch(() => ({}));
    if (response.status === 401 || response.status === 403) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
      location.replace('login-admin.html');
      throw new Error('Sua sessão expirou. Entre novamente.');
    }
    if (!response.ok) throw new Error(result.erro || 'Não foi possível concluir a operação.');
    return result;
  }

  function renderDashboard() {
    const units = sales.reduce((sum, sale) => sum + Number(sale.quantidade || 0), 0);
    const legacyPartial = sales.filter((sale) => String(sale.observacoes || '').includes(unknownPartialMarker));
    const totalReceived = sales.reduce((sum, sale) => sum + receivedAmount(sale), 0);
    const due = sales.reduce((sum, sale) => sum + Math.max(0, saleTotal(sale) - receivedAmount(sale)), 0);
    const paidCount = sales.filter((sale) => paymentStatus(sale) === 'pago').length;
    $('stat-units').textContent = units.toLocaleString('pt-BR');
    $('stat-due').textContent = money.format(due);
    $('stat-due-note').textContent = legacyPartial.length
      ? `${legacyPartial.length} pagamento(s) parcial(is) considerado(s) como 50% pago.`
      : 'saldo pendente das vendas';
    $('stat-received').textContent = money.format(totalReceived);
    $('stat-paid-count').textContent = paidCount.toLocaleString('pt-BR');
    $('stat-sales').textContent = sales.length.toLocaleString('pt-BR');
    renderMonthlyCharts();

    const rows = prioritizeSales(sales).slice(0, 6).map((sale) => `<tr>
      <td data-label="Produto" class="product-cell">${escapeHtml(sale.produto)}</td>
      <td data-label="Comprador" class="buyer-cell">${escapeHtml(sale.comprador || '—')}</td>
      <td data-label="Entrega">${dateLabel(sale.data_entrega)}</td>
      <td data-label="Pagamento">${paymentCell(sale)}</td>
      <td data-label="Total" class="money-cell">${money.format(saleTotal(sale))}</td>
    </tr>`).join('');
    $('recent-rows').innerHTML = rows;
    $('recent-empty').hidden = sales.length > 0;
    updatePendingAges();
  }

  function renderSales() {
    const query = $('search-sales').value.trim().toLocaleLowerCase('pt-BR');
    const filter = $('filter-payment').value;
    const productionFilter = $('filter-production').value;
    const filtered = prioritizeSales(sales.filter((sale) => {
      const text = [sale.produto, sale.comprador, sale.contato, sale.endereco].join(' ').toLocaleLowerCase('pt-BR');
      return (!query || text.includes(query)) && (filter === 'todos' || paymentStatus(sale) === filter) && (productionFilter === 'todos' || (sale.status_producao || 'Pendente') === productionFilter);
    }));
    $('sales-rows').innerHTML = filtered.map((sale, index) => `<tr style="--row-index:${Math.min(index, 12)}">
      <td data-label="Produto" class="product-cell">${escapeHtml(sale.produto)}</td>
      <td data-label="Comprador" class="buyer-cell">${escapeHtml(sale.comprador || '—')}</td>
      <td data-label="Contato / endereço" class="contact-cell">${sale.contato ? `<span>${escapeHtml(sale.contato)}</span>` : ''}${sale.endereco ? `<span>${escapeHtml(sale.endereco)}</span>` : ''}${!sale.contato && !sale.endereco ? '—' : ''}</td>
      <td data-label="Quantidade">${Number(sale.quantidade).toLocaleString('pt-BR')}</td>
      <td data-label="Valor unitário">${money.format(Number(sale.valor_unitario || 0))}</td>
      <td data-label="Total" class="money-cell">${money.format(saleTotal(sale))}</td>
      <td data-label="Recebido">${money.format(receivedAmount(sale))}</td>
      <td data-label="Produção">${productionCell(sale)}</td>
      <td data-label="Entrega">${deliveryCell(sale)}</td>
      <td data-label="Pagamento">${paymentCell(sale)}</td>
      <td data-label="Ações"><div class="row-actions"><button class="icon-btn" title="Editar venda" aria-label="Editar venda" data-edit="${Number(sale.id)}">✎</button><button class="icon-btn" title="Excluir venda" aria-label="Excluir venda" data-delete="${Number(sale.id)}">×</button></div></td>
    </tr>`).join('');
    $('sales-empty').hidden = filtered.length > 0;
    $('sales-empty').querySelector('p').textContent = sales.length ? 'Nenhuma venda corresponde aos filtros.' : 'Nenhuma venda por aqui ainda.';
    updatePendingAges();
  }

  async function loadSales() {
    try {
      const [salesResult, productsResult] = await Promise.allSettled([
        request('/api/admin/vendas'), request('/api/admin/catalogo')
      ]);
      if (salesResult.status === 'rejected') throw salesResult.reason;
      sales = salesResult.value;
      products = productsResult.status === 'fulfilled' ? productsResult.value : [];
      $('product-options').innerHTML = products.map((product) => `<option value="${escapeHtml(product.nome)}"></option>`).join('');
      renderDashboard();
      renderSales();
    } catch (error) {
      showToast(error.message);
    }
  }

  function setView(name) {
    document.querySelectorAll('.view').forEach((view) => view.classList.toggle('active', view.id === `view-${name}`));
    document.querySelectorAll('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.view === name));
    $('page-title').textContent = name === 'sales' ? 'Controle de vendas' : 'Seu ateliê em foco';
  }
  document.querySelectorAll('.nav-item').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
  document.querySelectorAll('[data-go-sales]').forEach((button) => button.addEventListener('click', () => setView('sales')));

  function updateFormTotal() {
    const quantity = Number($('quantity').value || 0), unit = Number($('unit-price').value || 0);
    $('form-total').textContent = money.format(quantity * unit);
  }
  function openForm(sale = null) {
    $('sale-form').reset();
    $('sale-id').value = sale?.id || '';
    $('dialog-title').textContent = sale ? 'Editar venda' : 'Registrar venda';
    $('product').value = sale?.produto || '';
    $('quantity').value = sale?.quantidade ?? 1;
    $('unit-price').value = sale?.valor_unitario ?? '';
    $('amount-received').value = sale ? receivedAmount(sale) : 0;
    $('delivery-date').value = sale?.data_entrega || '';
    $('delivery-status').value = sale?.status_entrega || 'Pendente';
    $('production-status').value = sale?.status_producao || 'Pendente';
    $('buyer').value = sale?.comprador || '';
    $('contact').value = sale?.contato || '';
    $('address').value = sale?.endereco || '';
    $('notes').value = String(sale?.observacoes || '').replace(unknownPartialMarker, '').trim();
    $('form-error').textContent = '';
    updateFormTotal();
    $('sale-dialog').showModal();
  }
  document.querySelectorAll('[data-open-form]').forEach((button) => button.addEventListener('click', () => openForm()));
  $('quantity').addEventListener('input', updateFormTotal);
  $('unit-price').addEventListener('input', updateFormTotal);
  $('product').addEventListener('change', () => {
    const selected = products.find((product) => product.nome.toLocaleLowerCase('pt-BR') === $('product').value.trim().toLocaleLowerCase('pt-BR'));
    if (selected) $('unit-price').value = Number(selected.preco).toFixed(2);
    updateFormTotal();
  });
  $('close-dialog').addEventListener('click', () => $('sale-dialog').close());
  $('cancel-dialog').addEventListener('click', () => $('sale-dialog').close());

  $('sale-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    $('form-error').textContent = '';
    const id = $('sale-id').value;
    let observacoes = $('notes').value.trim();
    const valorRecebido = Number($('amount-received').value || 0);
    const existingSale = sales.find((sale) => Number(sale.id) === Number(id));
    if (valorRecebido > 0) observacoes = observacoes.replace(unknownPartialMarker, '').trim();
    else if (String(existingSale?.observacoes || '').includes(unknownPartialMarker) && !observacoes.includes(unknownPartialMarker)) {
      observacoes = `${observacoes}${observacoes ? '\n' : ''}${unknownPartialMarker}`;
    }
    const payload = {
      produto: $('product').value.trim(), quantidade: Number($('quantity').value),
      valor_unitario: Number($('unit-price').value), valor_recebido: valorRecebido,
      data_entrega: $('delivery-date').value || null, status_entrega: $('delivery-status').value,
      status_producao: $('production-status').value,
      comprador: $('buyer').value.trim(), contato: $('contact').value.trim(),
      endereco: $('address').value.trim(), observacoes
    };
    try {
      await request('/api/admin/vendas', { method: id ? 'PUT' : 'POST', body: JSON.stringify(id ? { ...payload, id: Number(id) } : payload) });
      $('sale-dialog').close();
      await loadSales();
      showToast(id ? 'Venda atualizada.' : 'Venda registrada.');
    } catch (error) {
      $('form-error').textContent = error.message;
    }
  });

  $('sales-rows').addEventListener('click', async (event) => {
    const edit = event.target.closest('[data-edit]');
    if (edit) {
      const sale = sales.find((item) => Number(item.id) === Number(edit.dataset.edit));
      if (sale) openForm(sale);
      return;
    }
    const remove = event.target.closest('[data-delete]');
    if (remove) {
      const sale = sales.find((item) => Number(item.id) === Number(remove.dataset.delete));
      if (!sale || !confirm(`Excluir a venda de “${sale.produto}”${sale.comprador ? ` para ${sale.comprador}` : ''}?`)) return;
      try {
        await request(`/api/admin/vendas?id=${encodeURIComponent(sale.id)}`, { method: 'DELETE' });
        await loadSales();
        showToast('Venda excluída.');
      } catch (error) { showToast(error.message); }
    }
  });
  $('search-sales').addEventListener('input', renderSales);
  $('filter-payment').addEventListener('change', renderSales);
  $('filter-production').addEventListener('change', renderSales);
  $('logout-btn').addEventListener('click', () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user');
    location.href = 'login-admin.html';
  });

  window.setInterval(updatePendingAges, 60_000);
  loadSales();
})();
