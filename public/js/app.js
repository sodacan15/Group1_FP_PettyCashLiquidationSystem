/* Front-end SPA (vanilla JS + Bootstrap 5). Every mutation re-fetches from the API and
   re-renders the table, so the UI always reflects the database (no stale state). */
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => Number(n).toLocaleString('en-PH', { style: 'currency', currency: 'PHP' });
const today = () => {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};

/* ---------- inline icons (stroke, inherit currentColor) ---------- */
const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  reopen: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
  alert: '<path d="M12 9v5"/><path d="M12 17h.01"/><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6Z"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><path d="M16 15h2"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
  scale: '<path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 7 2 14a4 4 0 0 0 6 0Z"/><path d="M19 7l-3 7a4 4 0 0 0 6 0Z"/>',
  receipt: '<path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21Z"/><path d="M9 8h6M9 12h6"/>',
  building: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9Z"/><circle cx="8" cy="8" r="1.5"/>'
};
const icon = (name, cls = '') => `<svg class="icon${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ---------- API client ---------- */
class ApiError extends Error { constructor(status, e) { super(e.message); this.status = status; this.code = e.code; this.fields = e.fields || {}; } }

async function api(method, url, body) {
  let res;
  try {
    res = await fetch('/api' + url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  } catch (e) { throw new ApiError(0, { message: 'Network error: cannot reach the server.', code: 'NETWORK' }); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && url !== '/auth/login') { showLogin(); throw new ApiError(401, data.error || { message: 'Session expired.' }); }
  if (!res.ok) throw new ApiError(res.status, data.error || { message: 'Request failed.' });
  return data;
}

/* ---------- toast ---------- */
function toast(msg, isErr) {
  const t = $('#toast');
  t.innerHTML = `${icon(isErr ? 'alert' : 'check')}<span>${esc(msg)}</span>`;
  t.className = 'app-toast' + (isErr ? ' err' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.add('hidden'), 4000);
}

/* ---------- Bootstrap modal helpers ---------- */
function clearModal() {
  document.querySelectorAll('.modal-backdrop').forEach((b) => b.remove());
  document.body.classList.remove('modal-open');
  document.body.style.removeProperty('overflow');
  document.body.style.removeProperty('padding-right');
  $('#modal-root').innerHTML = '';
}

function openModal(html) {
  clearModal();
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal fade" tabindex="-1">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable"><div class="modal-content">${html}</div></div>
  </div>`;
  const el = root.querySelector('.modal');
  const inst = new bootstrap.Modal(el);
  el.addEventListener('hidden.bs.modal', () => {
    inst.dispose();
    if (root.querySelector('.modal') === el) clearModal();
  }, { once: true });
  inst.show();
  return el;
}

function closeModal() {
  const el = document.querySelector('#modal-root .modal');
  if (el) bootstrap.Modal.getOrCreateInstance(el).hide();
}

function confirmBox(message, okLabel = 'Delete') {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const el = openModal(`
      <div class="modal-body">
        <div class="confirm-icon">${icon('alert')}</div>
        <h2 class="h5 mb-2">Please confirm</h2>
        <p class="mb-0 text-secondary">${esc(message)}</p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-soft" id="c-no" type="button">Cancel</button>
        <button class="btn btn-danger-soft" id="c-yes" type="button">${esc(okLabel)}</button>
      </div>`);
    el.addEventListener('hidden.bs.modal', () => finish(false), { once: true });
    el.querySelector('#c-no').onclick = () => { closeModal(); finish(false); };
    el.querySelector('#c-yes').onclick = () => { closeModal(); finish(true); };
  });
}

/* fields: [{name,label,type,options,required,step,disabled,hint}] ; onSubmit(data) returns promise */
function formModal({ title, fields, values = {}, onSubmit, onMount }) {
  const input = (f) => {
    const v = values[f.name] ?? f.default ?? '';
    const required = f.required ? 'required' : '';
    const disabled = f.disabled ? 'disabled' : '';
    const describedBy = `aria-describedby="err-${f.name}"`;
    if (f.type === 'select') {
      return `<select id="field-${f.name}" name="${f.name}" class="form-select" ${required} ${disabled} ${describedBy}>
        <option value="">Choose an option</option>
        ${f.options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
      </select>`;
    }
    return `<input id="field-${f.name}" name="${f.name}" class="form-control" type="${f.type || 'text'}" value="${esc(v)}" ${required} ${f.step ? `step="${f.step}"` : ''} ${f.type === 'number' ? 'min="0.01" inputmode="decimal"' : ''} ${disabled} ${describedBy}>`;
  };
  const el = openModal(`
    <form novalidate autocomplete="off">
      <div class="modal-header">
        <h2 class="modal-title h5">${esc(title)}</h2>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body">
        <div class="alert alert-danger hidden" id="form-alert" role="alert"></div>
        ${fields.map((f) => `<div class="mb-3">
          <label class="form-label" for="field-${f.name}">${esc(f.label)}${f.required ? ' <span class="req" aria-hidden="true">*</span>' : ''}</label>
          ${input(f)}
          <div class="invalid-feedback" id="err-${f.name}" data-err="${f.name}"></div>
          ${f.hint !== undefined ? `<div class="form-text" data-hint="${f.name}">${esc(f.hint)}</div>` : ''}
        </div>`).join('')}
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-soft" id="f-cancel" data-bs-dismiss="modal">Cancel</button>
        <button class="btn btn-brand" type="submit">Save</button>
      </div>
    </form>`);
  const form = el.querySelector('form');
  el.addEventListener('shown.bs.modal', () => form.querySelector('input:not(:disabled), select:not(:disabled)')?.focus(), { once: true });
  $('#f-cancel').onclick = closeModal;
  form.onsubmit = async (e) => {
    e.preventDefault();
    form.querySelectorAll('.invalid-feedback').forEach((x) => (x.textContent = ''));
    form.querySelectorAll('.is-invalid').forEach((x) => x.classList.remove('is-invalid'));
    $('#form-alert').classList.add('hidden');
    if (!form.reportValidity()) return;
    const data = {};
    fields.forEach((f) => { data[f.name] = f.disabled ? values[f.name] : form.elements[f.name].value; });
    const btn = form.querySelector('button[type=submit]');
    const originalLabel = btn.textContent;
    btn.disabled = true; btn.textContent = 'Saving...';
    try { await onSubmit(data); closeModal(); }
    catch (err) {
      Object.entries(err.fields || {}).forEach(([k, m]) => {
        const msg = form.querySelector(`[data-err="${k}"]`); if (msg) msg.textContent = m;
        if (form.elements[k]) form.elements[k].classList.add('is-invalid');
      });
      const a = $('#form-alert'); a.textContent = err.message; a.classList.remove('hidden');
    } finally { btn.disabled = false; btn.textContent = originalLabel; }
  };
  if (onMount) onMount(el);
}

/* ---------- shared view pieces ---------- */
const STATUSES = ['Pending', 'Approved', 'Partially Liquidated', 'Liquidated', 'Reconciled'];

const pageHead = (title, sub, actions = '') => `<div class="page-head">
  <div><h1 class="page-title">${esc(title)}</h1><p class="page-sub">${esc(sub)}</p></div>
  ${actions ? `<div class="page-actions">${actions}</div>` : ''}
</div>`;

const emptyState = (title, hint) => `<div class="empty-state">
  <div class="empty-icon">${icon('inbox')}</div>
  <h3>${esc(title)}</h3>
  <p>${esc(hint)}</p>
</div>`;

/* ---------- state + views ---------- */
const state = { view: 'dashboard', departments: [], categories: [], filters: { advances: {}, liquidations: {}, departments: {}, categories: {} } };
const main = () => $('#main');

async function loadLookups() {
  [state.departments, state.categories] = await Promise.all([api('GET', '/departments'), api('GET', '/categories')]);
}
const deptOpts = () => state.departments.map((d) => ({ value: d.id, label: `${d.code} - ${d.name}` }));
const catOpts = () => state.categories.map((c) => ({ value: c.id, label: c.name }));
const qs = (o) => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v)); return p.toString() ? '?' + p : ''; };

async function render() {
  const viewTitles = { dashboard: 'Dashboard', advances: 'Cash Advances', liquidations: 'Liquidations', departments: 'Departments', categories: 'Categories' };
  document.title = `${viewTitles[state.view] || 'Dashboard'} · PettyCash`;
  document.querySelectorAll('#nav button').forEach((b) => {
    const active = b.dataset.view === state.view;
    b.classList.toggle('active', active);
    if (active) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  try {
    await loadLookups();
    await views[state.view]();
  } catch (e) { main().innerHTML = `<div class="alert alert-danger">${esc(e.message)}</div>`; }
}

const views = {
  async dashboard() {
    const [d, advances] = await Promise.all([api('GET', '/dashboard'), api('GET', '/advances')]);
    const byStatus = (s) => (d.by_status.find((x) => x.status === s) || { count: 0 }).count;
    const stat = (chip, iconName, label, value) => `<div class="col-6 col-xl-3">
      <div class="card stat-card h-100">
        <span class="stat-chip ${chip}">${icon(iconName)}</span>
        <span class="stat-label">${esc(label)}</span>
        <b class="stat-value">${value}</b>
      </div>
    </div>`;
    main().innerHTML = `
      ${pageHead('Dashboard', 'Overview of petty cash advances and liquidations.')}
      <div class="row g-3">
        ${stat('chip-aqua', 'wallet', 'Total advances', esc(d.total_advances))}
        ${stat('chip-steel', 'cash', 'Total issued', money(d.total_issued))}
        ${stat('chip-lavender', 'receipt', 'Total liquidated', money(d.total_liquidated))}
        ${stat('chip-mauve', 'scale', 'Outstanding balance', money(d.outstanding_balance))}
      </div>
      <div class="row g-3">
        <div class="col-xl-5">
          <div class="card panel h-100">
            <div class="panel-head"><h2 class="panel-title">Advance status</h2><span class="panel-sub">Workflow snapshot</span></div>
            <ul class="status-list">
              ${STATUSES.map((s) => `<li><span class="badge ${s}">${esc(s)}</span><span class="status-count">${byStatus(s)}</span></li>`).join('')}
            </ul>
            <p class="panel-foot text-secondary">Status moves automatically as expenses are recorded; use Approve, Reconcile and Reopen for the manual steps.</p>
          </div>
        </div>
        <div class="col-xl-7">
          <div class="card panel h-100">
            <div class="panel-head"><h2 class="panel-title">By department</h2><span class="panel-sub">Liquidated vs issued</span></div>
            <div class="table-responsive">
              <table class="table table-hover table-striped align-middle mb-0">
                <thead><tr><th scope="col">Dept</th><th class="text-end">Issued</th><th class="text-end">Liquidated</th><th class="progress-col">Progress</th></tr></thead>
                <tbody>
                  ${d.by_department.map((x) => `<tr>
                    <td><span class="dept-chip">${esc(x.code)}</span></td>
                    <td class="text-end num">${money(x.issued)}</td>
                    <td class="text-end num">${money(x.liquidated)}</td>
                    <td class="progress-col"><div class="progress" role="progressbar" aria-label="Liquidated share" aria-valuenow="${x.issued ? Math.round(Math.min(100, (x.liquidated / x.issued) * 100)) : 0}" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar" style="width:${x.issued ? Math.min(100, (x.liquidated / x.issued) * 100) : 0}%"></div></div></td>
                  </tr>`).join('') || `<tr><td colspan="4" class="text-secondary">No departments yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      <div class="card panel">
        <div class="panel-head">
          <h2 class="panel-title">Latest advances</h2>
          <button class="btn btn-sm btn-soft" id="view-all-adv" type="button">View all</button>
        </div>
        ${advances.length ? `<div class="table-responsive">
          <table class="table table-hover table-striped align-middle mb-0">
            <thead><tr><th scope="col">Voucher</th><th scope="col">Custodian</th><th scope="col">Department</th><th scope="col" class="text-end">Amount</th><th scope="col" class="text-end">Balance</th><th scope="col">Status</th></tr></thead>
            <tbody>${advances.slice(0, 5).map((a) => `<tr>
              <td><span class="voucher">${esc(a.voucher_no)}</span></td>
              <td>${esc(a.custodian)}</td>
              <td><span class="dept-chip">${esc(a.department_code)}</span></td>
              <td class="text-end num">${money(a.amount)}</td>
              <td class="text-end num fw-semibold">${money(a.remaining_balance)}</td>
              <td><span class="badge ${a.status}">${esc(a.status)}</span></td>
            </tr>`).join('')}</tbody>
          </table>
        </div>` : emptyState('No advances yet', 'Create your first cash advance to get started.')}
      </div>`;
    $('#view-all-adv').onclick = () => { state.view = 'advances'; render(); };
  },

  async advances() {
    const f = state.filters.advances;
    main().innerHTML = `
      ${pageHead('Cash Advances', 'Issue petty cash advances and track their balances.', `<button class="btn btn-brand" id="add">${icon('plus')} New advance</button>`)}
      <div class="card panel filter-bar">
        <div class="row g-2 align-items-center">
          <div class="col-lg-6">
            <div class="input-group search-group">
              <span class="input-group-text">${icon('search')}</span>
              <input id="q" class="form-control" placeholder="Search voucher, custodian, purpose" value="${esc(f.q || '')}" aria-label="Search advances">
            </div>
          </div>
          <div class="col-sm-6 col-lg-3">
            <select id="fs" class="form-select" aria-label="Filter by status">
              <option value="">All statuses</option>
              ${STATUSES.map((s) => `<option ${f.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-6 col-lg-3">
            <select id="fd" class="form-select" aria-label="Filter by department">
              <option value="">All departments</option>
              ${deptOpts().map((o) => `<option value="${o.value}" ${String(f.department_id) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>
      <div class="card panel table-card" id="tbl"></div>`;

    const rowTpl = (r) => {
      const locked = r.status === 'Reconciled';
      const hasLiq = Number(r.liquidated_total) > 0;
      const flowBtn =
        r.status === 'Pending' ? `<button class="btn btn-sm btn-soft" data-act="approve" data-id="${r.id}">${icon('check')}<span>Approve</span></button>` :
        r.status === 'Liquidated' ? `<button class="btn btn-sm btn-soft" data-act="reconcile" data-id="${r.id}">${icon('lock')}<span>Reconcile</span></button>` :
        r.status === 'Reconciled' ? `<button class="btn btn-sm btn-soft" data-act="reopen" data-id="${r.id}">${icon('reopen')}<span>Reopen</span></button>` : '';
      return `<tr>
        <td><span class="voucher">${esc(r.voucher_no)}</span></td>
        <td><span class="dept-chip">${esc(r.department_code)}</span></td>
        <td>${esc(r.custodian)}</td>
        <td class="purpose-cell" title="${esc(r.purpose)}">${esc(r.purpose)}</td>
        <td class="text-nowrap">${esc(r.date_issued)}</td>
        <td class="text-end num">${money(r.amount)}</td>
        <td class="text-end num">${money(r.liquidated_total)}</td>
        <td class="text-end num fw-semibold">${money(r.remaining_balance)}</td>
        <td><span class="badge ${r.status}">${esc(r.status)}</span></td>
        <td>
          <div class="row-actions">
            ${flowBtn}
            <button class="btn btn-sm btn-ghost" data-act="edit" data-id="${r.id}" ${locked ? 'disabled' : ''} title="${locked ? 'Reconciled advances are locked' : 'Edit'}">${icon('edit')}<span class="visually-hidden">Edit</span></button>
            <button class="btn btn-sm btn-ghost-danger" data-act="del" data-id="${r.id}" data-label="${esc(r.voucher_no)}" ${locked || hasLiq ? 'disabled' : ''} title="${locked ? 'Reconciled advances are locked' : hasLiq ? 'Delete the liquidation entries first' : 'Delete'}">${icon('trash')}<span class="visually-hidden">Delete</span></button>
          </div>
        </td>
      </tr>`;
    };

    const draw = async () => {
      const rows = await api('GET', '/advances' + qs(f));
      $('#tbl').innerHTML = rows.length ? `<div class="table-responsive">
        <table class="table table-hover table-striped align-middle mb-0">
          <thead><tr>
            <th scope="col">Voucher</th><th scope="col">Dept</th><th scope="col">Custodian</th><th scope="col">Purpose</th><th scope="col">Issued</th>
            <th scope="col" class="text-end">Amount</th><th scope="col" class="text-end">Liquidated</th><th scope="col" class="text-end">Balance</th>
            <th scope="col">Status</th><th scope="col" class="text-end">Actions</th>
          </tr></thead>
          <tbody>${rows.map(rowTpl).join('')}</tbody>
        </table>
      </div>
      <div class="table-foot">${rows.length} advance${rows.length === 1 ? '' : 's'}</div>`
      : emptyState('No cash advances match your search', 'Adjust the filters, or create a new advance.');
      $('#tbl').dataset.rows = JSON.stringify(rows);
    };

    const advForm = (title, values, onSubmit) => formModal({ title, values, onSubmit, fields: [
      { name: 'voucher_no', label: 'Voucher No.', required: true },
      { name: 'department_id', label: 'Department', type: 'select', options: deptOpts(), required: true },
      { name: 'custodian', label: 'Custodian', required: true },
      { name: 'purpose', label: 'Purpose', required: true },
      { name: 'amount', label: 'Amount (PHP)', type: 'number', step: '0.01', required: true },
      { name: 'date_issued', label: 'Date issued', type: 'date', required: true, default: today() },
      { name: 'remarks', label: 'Remarks' }] });

    $('#add').onclick = () => advForm('New cash advance', {}, async (d) => { await api('POST', '/advances', d); toast('Cash advance created.'); draw(); });
    let timer;
    $('#q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { f.q = e.target.value; draw(); }, 250); };
    $('#fs').onchange = (e) => { f.status = e.target.value; draw(); };
    $('#fd').onchange = (e) => { f.department_id = e.target.value; draw(); };
    $('#tbl').onclick = async (e) => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const id = b.dataset.id, rows = JSON.parse($('#tbl').dataset.rows), row = rows.find((r) => String(r.id) === id);
      try {
        if (b.dataset.act === 'edit') advForm(`Edit ${row.voucher_no}`, row, async (d) => { await api('PUT', `/advances/${id}`, d); toast('Cash advance updated.'); draw(); });
        else if (b.dataset.act === 'del') { if (await confirmBox(`Delete cash advance ${b.dataset.label}? This cannot be undone.`)) { await api('DELETE', `/advances/${id}`); toast('Cash advance deleted.'); draw(); } }
        else { const target = { approve: 'Approved', reconcile: 'Reconciled', reopen: 'Liquidated' }[b.dataset.act]; await api('PATCH', `/advances/${id}/status`, { status: target }); toast(`Status changed to ${target}.`); draw(); }
      } catch (err) { toast(err.message, true); draw(); }
    };
    draw();
  },

  async liquidations() {
    const f = state.filters.liquidations;
    const advances = await api('GET', '/advances');
    const open = advances.filter((a) => ['Approved', 'Partially Liquidated', 'Liquidated'].includes(a.status));
    const advOpts = open.map((a) => ({ value: a.id, label: `${a.voucher_no} - ${a.custodian} (balance ${money(a.remaining_balance)})` }));
    main().innerHTML = `
      ${pageHead('Expense Liquidations', 'Record the expenses that account for each cash advance.', `<button class="btn btn-brand" id="add">${icon('plus')} Record expense</button>`)}
      <div class="card panel filter-bar">
        <div class="row g-2 align-items-center">
          <div class="col-lg-6">
            <div class="input-group search-group">
              <span class="input-group-text">${icon('search')}</span>
              <input id="q" class="form-control" placeholder="Search OR no., description, voucher" value="${esc(f.q || '')}" aria-label="Search liquidations">
            </div>
          </div>
          <div class="col-sm-6 col-lg-3">
            <select id="fa" class="form-select" aria-label="Filter by advance">
              <option value="">All advances</option>
              ${advances.map((a) => `<option value="${a.id}" ${String(f.advance_id) === String(a.id) ? 'selected' : ''}>${esc(a.voucher_no)}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-6 col-lg-3">
            <select id="fc" class="form-select" aria-label="Filter by category">
              <option value="">All categories</option>
              ${catOpts().map((o) => `<option value="${o.value}" ${String(f.category_id) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>
      <div class="card panel table-card">
        <div class="table-card-head"><span id="sum" class="panel-sub"></span></div>
        <div id="tbl"></div>
      </div>`;

    const draw = async () => {
      const rows = await api('GET', '/liquidations' + qs(f));
      const total = rows.reduce((s, r) => s + r.amount, 0);
      $('#sum').textContent = `${rows.length} entr${rows.length === 1 ? 'y' : 'ies'} - total ${money(total)}`;
      $('#tbl').innerHTML = rows.length ? `<div class="table-responsive">
        <table class="table table-hover table-striped align-middle mb-0">
          <thead><tr><th scope="col">Date</th><th scope="col">Voucher</th><th scope="col">OR No.</th><th scope="col">Category</th><th scope="col">Description</th><th scope="col" class="text-end">Amount</th><th scope="col" class="text-end">Actions</th></tr></thead>
          <tbody>${rows.map((r) => `<tr>
            <td class="text-nowrap">${esc(r.expense_date)}</td>
            <td><span class="voucher">${esc(r.voucher_no)}</span><div class="cell-sub">${esc(r.department_code)}</div></td>
            <td><code>${esc(r.or_number)}</code></td>
            <td>${esc(r.category_name)}</td>
            <td class="purpose-cell" title="${esc(r.description)}">${esc(r.description)}</td>
            <td class="text-end num">${money(r.amount)}</td>
            <td><div class="row-actions">
              <button class="btn btn-sm btn-ghost" data-act="edit" data-id="${r.id}" title="Edit">${icon('edit')}<span class="visually-hidden">Edit</span></button>
              <button class="btn btn-sm btn-ghost-danger" data-act="del" data-id="${r.id}" data-label="${esc(r.or_number)}" title="Delete">${icon('trash')}<span class="visually-hidden">Delete</span></button>
            </div></td>
          </tr>`).join('')}</tbody>
        </table>
      </div>` : emptyState('No liquidation entries found', 'Record an expense against an approved advance.');
      $('#tbl').dataset.rows = JSON.stringify(rows);
    };

    const liqForm = (title, values, lockAdvance, onSubmit) => formModal({
      title, values, onSubmit,
      fields: [
        { name: 'advance_id', label: 'Cash advance', type: 'select', options: lockAdvance ? advances.map((a) => ({ value: a.id, label: a.voucher_no })) : advOpts, required: true, disabled: lockAdvance, hint: '' },
        { name: 'category_id', label: 'Category', type: 'select', options: catOpts(), required: true },
        { name: 'or_number', label: 'OR / receipt no.', required: true },
        { name: 'description', label: 'Description', required: true },
        { name: 'amount', label: 'Amount (PHP)', type: 'number', step: '0.01', required: true },
        { name: 'expense_date', label: 'Expense date', type: 'date', required: true, default: today() }],
      onMount: (el) => {
        const sel = el.querySelector('#field-advance_id');
        const hint = el.querySelector('[data-hint="advance_id"]');
        if (!sel || !hint) return;
        const update = () => {
          const a = advances.find((x) => String(x.id) === String(sel.value));
          hint.textContent = a ? `Remaining balance: ${money(a.remaining_balance)} of ${money(a.amount)}` : 'Choose an approved advance to see its remaining balance.';
        };
        sel.addEventListener('change', update);
        update();
      }
    });

    $('#add').onclick = () => liqForm('Record expense', {}, false, async (d) => { const r = await api('POST', '/liquidations', d); toast(`Expense recorded. Advance status: ${r.advance.status}.`); render(); });
    let timer;
    $('#q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { f.q = e.target.value; draw(); }, 250); };
    $('#fa').onchange = (e) => { f.advance_id = e.target.value; draw(); };
    $('#fc').onchange = (e) => { f.category_id = e.target.value; draw(); };
    $('#tbl').onclick = async (e) => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const id = b.dataset.id, row = JSON.parse($('#tbl').dataset.rows).find((r) => String(r.id) === id);
      try {
        if (b.dataset.act === 'edit') liqForm(`Edit ${row.or_number}`, row, true, async (d) => { await api('PUT', `/liquidations/${id}`, d); toast('Liquidation updated.'); render(); });
        else if (await confirmBox(`Delete liquidation entry ${b.dataset.label}? The advance balance will be restored.`)) { const r = await api('DELETE', `/liquidations/${id}`); toast(`Entry deleted. Advance status: ${r.advance.status}.`); render(); }
      } catch (err) { toast(err.message, true); draw(); }
    };
    draw();
  },

  async departments() {
    lookupView('departments', 'Departments', 'department', [
      { name: 'code', label: 'Code', required: true },
      { name: 'name', label: 'Department name', required: true }],
      [['code', 'Code'], ['name', 'Name']]);
    await lookupDraw('departments');
  },
  async categories() {
    lookupView('categories', 'Expense Categories', 'category', [
      { name: 'name', label: 'Category name', required: true },
      { name: 'description', label: 'Description' }],
      [['name', 'Name'], ['description', 'Description']]);
    await lookupDraw('categories');
  }
};

/* shared UI for the two lookup tables */
const lookupCfg = {};
function lookupView(path, title, noun, fields, cols) {
  lookupCfg[path] = { path, noun, fields, cols };
  main().innerHTML = `
    ${pageHead(title, `Maintain the ${title.toLowerCase()} used across the system.`, `<button class="btn btn-brand" id="add">${icon('plus')} New ${noun}</button>`)}
    <div class="card panel filter-bar">
      <div class="input-group search-group search-narrow">
        <span class="input-group-text">${icon('search')}</span>
        <input id="q" class="form-control" placeholder="Search ${title.toLowerCase()}" value="${esc(state.filters[path].q || '')}" aria-label="Search ${title.toLowerCase()}">
      </div>
    </div>
    <div class="card panel table-card" id="tbl"></div>`;
  const open = (t, v, submit) => formModal({ title: t, fields, values: v, onSubmit: submit });
  $('#add').onclick = () => open(`New ${noun}`, {}, async (d) => { await api('POST', '/' + path, d); toast(`${noun} created.`); render(); });
  let timer;
  $('#q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { state.filters[path].q = e.target.value; lookupDraw(path); }, 250); };
  $('#tbl').onclick = async (e) => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const id = b.dataset.id, row = JSON.parse($('#tbl').dataset.rows).find((r) => String(r.id) === id);
    try {
      if (b.dataset.act === 'edit') open(`Edit ${noun}`, row, async (d) => { await api('PUT', `/${path}/${id}`, d); toast(`${noun} updated.`); render(); });
      else if (await confirmBox(`Delete ${noun} "${row[cols[0][0]]}"?`)) { await api('DELETE', `/${path}/${id}`); toast(`${noun} deleted.`); render(); }
    } catch (err) { toast(err.message, true); lookupDraw(path); }
  };
}
async function lookupDraw(path) {
  const { cols } = lookupCfg[path];
  const rows = await api('GET', `/${path}` + qs(state.filters[path]));
  $('#tbl').innerHTML = rows.length ? `<div class="table-responsive">
    <table class="table table-hover table-striped align-middle mb-0">
      <thead><tr>${cols.map((c) => `<th scope="col">${c[1]}</th>`).join('')}<th scope="col" class="text-center">In use</th><th scope="col" class="text-end">Actions</th></tr></thead>
      <tbody>${rows.map((r) => `<tr>
        ${cols.map((c) => `<td>${esc(r[c[0]])}</td>`).join('')}
        <td class="text-center"><span class="badge usage${r.usage_count > 0 ? ' in-use' : ''}">${r.usage_count}</span></td>
        <td><div class="row-actions justify-content-end">
          <button class="btn btn-sm btn-ghost" data-act="edit" data-id="${r.id}" title="Edit">${icon('edit')}<span class="visually-hidden">Edit</span></button>
          <button class="btn btn-sm btn-ghost-danger" data-act="del" data-id="${r.id}" ${r.usage_count > 0 ? 'disabled' : ''} title="${r.usage_count > 0 ? 'In use - cannot delete' : 'Delete'}">${icon('trash')}<span class="visually-hidden">Delete</span></button>
        </div></td>
      </tr>`).join('')}</tbody>
    </table>
  </div>` : emptyState('No records found', 'Try a different search or create a new record.');
  $('#tbl').dataset.rows = JSON.stringify(rows);
}

/* ---------- auth + boot ---------- */
function showLogin() { $('#app-view').classList.add('hidden'); $('#login-view').classList.remove('hidden'); }
function initials(name) {
  return String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'PC';
}
function showApp(user) {
  $('#login-view').classList.add('hidden');
  $('#app-view').classList.remove('hidden');
  $('#whoami').textContent = user.full_name;
  $('#who-role').textContent = user.role === 'admin' ? 'Administrator' : 'Custodian';
  $('#avatar-initials').textContent = initials(user.full_name);
  render();
}

/* Password field accessibility: show/hide toggle and Caps Lock warning. */
const pwInput = $('#login-password');
$('#toggle-password').onclick = () => {
  const btn = $('#toggle-password');
  const show = pwInput.type === 'password';
  pwInput.type = show ? 'text' : 'password';
  btn.setAttribute('aria-pressed', String(show));
  btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  btn.title = show ? 'Hide password' : 'Show password';
  btn.querySelector('.eye-show').classList.toggle('d-none', show);
  btn.querySelector('.eye-hide').classList.toggle('d-none', !show);
  pwInput.focus();
};
const updateCapsHint = (e) => {
  if (typeof e.getModifierState !== 'function') return;
  $('#caps-hint').classList.toggle('hidden', !e.getModifierState('CapsLock'));
};
pwInput.addEventListener('keydown', updateCapsHint);
pwInput.addEventListener('keyup', updateCapsHint);
pwInput.addEventListener('blur', () => $('#caps-hint').classList.add('hidden'));

$('#login-form').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target, box = $('#login-error');
  const btn = f.querySelector('button[type="submit"]');
  const label = btn.textContent;
  box.classList.add('hidden');
  btn.disabled = true; btn.textContent = 'Logging in...';
  try { showApp(await api('POST', '/auth/login', { username: f.username.value, password: f.password.value })); f.reset(); }
  catch (err) { box.textContent = Object.values(err.fields || {})[0] || err.message; box.classList.remove('hidden'); }
  finally { btn.disabled = false; btn.textContent = label; }
};
$('#logout').onclick = async () => { await api('POST', '/auth/logout'); showLogin(); };
$('#nav').onclick = (e) => { const b = e.target.closest('button'); if (b) { state.view = b.dataset.view; render(); } };
$('.brand').onclick = (e) => { e.preventDefault(); state.view = 'dashboard'; render(); };

(async () => {
  try { showApp(await api('GET', '/auth/me')); } catch { showLogin(); }
})();
