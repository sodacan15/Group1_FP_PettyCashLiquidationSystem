/* Front-end SPA (vanilla JS). Every mutation re-fetches from the API and re-renders the table,
   so the UI always reflects the database (no stale state). */
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => Number(n).toLocaleString('en-PH', { style: 'currency', currency: 'PHP' });
const today = () => {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};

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

function toast(msg, isErr) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (isErr ? ' err' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 3500);
}

/* ---------- modal helpers ---------- */
function closeModal() { $('#modal-root').innerHTML = ''; }

function confirmBox(message, okLabel = 'Delete') {
  return new Promise((resolve) => {
    $('#modal-root').innerHTML = `<div class="modal-bg"><div class="modal"><h3>Please confirm</h3><p>${esc(message)}</p>
      <div class="footer"><button class="btn" id="c-no">Cancel</button><button class="btn danger" id="c-yes">${esc(okLabel)}</button></div></div></div>`;
    $('#c-no').onclick = () => { closeModal(); resolve(false); };
    $('#c-yes').onclick = () => { closeModal(); resolve(true); };
  });
}

/* fields: [{name,label,type,options,required,step}] ; onSubmit(data) returns promise */
function formModal({ title, fields, values = {}, onSubmit }) {
  const input = (f) => {
    const v = values[f.name] ?? f.default ?? '';
    const required = f.required ? 'required' : '';
    const disabled = f.disabled ? 'disabled' : '';
    const describedBy = `aria-describedby="err-${f.name}"`;
    if (f.type === 'select') return `<select id="field-${f.name}" name="${f.name}" ${required} ${disabled} ${describedBy}><option value="">Choose an option</option>${f.options.map((o) => `<option value="${o.value}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
    return `<input id="field-${f.name}" name="${f.name}" type="${f.type || 'text'}" value="${esc(v)}" ${required} ${f.step ? `step="${f.step}"` : ''} ${f.type === 'number' ? 'min="0.01"' : ''} ${disabled} ${describedBy}>`;
  };
  $('#modal-root').innerHTML = `<div class="modal-bg"><form class="modal" novalidate><h3>${esc(title)}</h3>
    <div class="alert hidden" id="form-alert"></div>
    ${fields.map((f) => `<label for="field-${f.name}">${esc(f.label)}${f.required ? ' <span aria-hidden="true">*</span>' : ''}${input(f)}<span class="field-error" id="err-${f.name}" data-err="${f.name}"></span></label>`).join('')}
    <div class="footer"><button type="button" class="btn" id="f-cancel">Cancel</button><button class="btn primary" type="submit">Save</button></div></form></div>`;
  const form = $('#modal-root form');
  form.querySelector('input:not(:disabled), select:not(:disabled)')?.focus();
  $('#f-cancel').onclick = closeModal;
  form.onsubmit = async (e) => {
    e.preventDefault();
    form.querySelectorAll('.field-error').forEach((x) => (x.textContent = ''));
    form.querySelectorAll('.invalid').forEach((x) => x.classList.remove('invalid'));
    form.querySelectorAll('[aria-invalid="true"]').forEach((x) => x.removeAttribute('aria-invalid'));
    $('#form-alert').classList.add('hidden');
    if (!form.reportValidity()) return;
    const data = {};
    fields.forEach((f) => { if (!f.disabled) data[f.name] = form.elements[f.name].value; else data[f.name] = values[f.name]; });
    const btn = form.querySelector('button[type=submit]'); const originalLabel = btn.textContent; btn.disabled = true; btn.textContent = 'Saving...';
    try { await onSubmit(data); closeModal(); }
    catch (err) {
      Object.entries(err.fields || {}).forEach(([k, m]) => {
        const el = form.querySelector(`[data-err="${k}"]`); if (el) el.textContent = m;
        if (form.elements[k]) { form.elements[k].classList.add('invalid'); form.elements[k].setAttribute('aria-invalid', 'true'); }
      });
      const a = $('#form-alert'); a.textContent = err.message; a.classList.remove('hidden');
    } finally { btn.disabled = false; btn.textContent = originalLabel; }
  };
}

/* ---------- views ---------- */
const state = { view: 'dashboard', departments: [], categories: [], filters: { advances: {}, liquidations: {}, departments: {}, categories: {} } };
const main = () => $('#main');

async function loadLookups() {
  [state.departments, state.categories] = await Promise.all([api('GET', '/departments'), api('GET', '/categories')]);
}
const deptOpts = () => state.departments.map((d) => ({ value: d.id, label: `${d.code} - ${d.name}` }));
const catOpts = () => state.categories.map((c) => ({ value: c.id, label: c.name }));
const qs = (o) => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v)); return p.toString() ? '?' + p : ''; };

async function render() {
  const viewTitles = {
    dashboard: 'Dashboard',
    advances: 'Cash Advances',
    liquidations: 'Liquidations',
    departments: 'Departments',
    categories: 'Categories'
  };
  document.title = `${viewTitles[state.view] || 'Dashboard'} | Petty Cash & Expense Liquidation`;
  document.querySelectorAll('#nav button').forEach((b) => {
    const active = b.dataset.view === state.view;
    b.classList.toggle('active', active);
    if (active) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  try {
    await loadLookups();
    await views[state.view]();
  } catch (e) { main().innerHTML = `<div class="alert">${esc(e.message)}</div>`; }
}

const views = {
  async dashboard() {
    const d = await api('GET', '/dashboard');
    main().innerHTML = `<h2>Dashboard</h2>
      <div class="stats">
        <div class="card stat"><span class="muted">Total advances</span><b>${d.total_advances}</b></div>
        <div class="card stat"><span class="muted">Total issued</span><b>${money(d.total_issued)}</b></div>
        <div class="card stat"><span class="muted">Total liquidated</span><b>${money(d.total_liquidated)}</b></div>
        <div class="card stat"><span class="muted">Outstanding balance</span><b>${money(d.outstanding_balance)}</b></div>
      </div>
      <div class="card"><h3>By status</h3><div>${d.by_status.map((s) => `<span class="badge ${s.status}">${esc(s.status)}: ${s.count}</span> `).join('') || '<span class="muted">No data yet.</span>'}</div></div>
      <div class="card table-wrap"><h3>By department</h3><table><thead><tr><th>Dept</th><th class="num">Issued</th><th class="num">Liquidated</th><th>Progress</th></tr></thead><tbody>
      ${d.by_department.map((x) => `<tr><td>${esc(x.code)}</td><td class="num">${money(x.issued)}</td><td class="num">${money(x.liquidated)}</td>
        <td><div class="bar"><i style="width:${x.issued ? Math.min(100, (x.liquidated / x.issued) * 100) : 0}%"></i></div></td></tr>`).join('')}</tbody></table></div>`;
  },

  async advances() {
    const f = state.filters.advances;
    main().innerHTML = `<div class="toolbar"><h2 class="grow">Cash Advances</h2><button class="btn primary" id="add">+ New advance</button></div>
      <div class="toolbar"><input id="q" placeholder="Search voucher, custodian, purpose" value="${esc(f.q || '')}">
        <select id="fs"><option value="">All statuses</option>${['Pending', 'Approved', 'Partially Liquidated', 'Liquidated', 'Reconciled'].map((s) => `<option ${f.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <select id="fd"><option value="">All departments</option>${deptOpts().map((o) => `<option value="${o.value}" ${String(f.department_id) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>
      <div class="card table-wrap" id="tbl"></div>`;
    const draw = async () => {
      const rows = await api('GET', '/advances' + qs(f));
      $('#tbl').innerHTML = rows.length ? `<table><thead><tr><th>Voucher</th><th>Dept</th><th>Custodian</th><th>Purpose</th><th>Issued</th><th class="num">Amount</th><th class="num">Liquidated</th><th class="num">Balance</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td>${esc(r.voucher_no)}</td><td>${esc(r.department_code)}</td><td>${esc(r.custodian)}</td><td>${esc(r.purpose)}</td><td>${esc(r.date_issued)}</td>
        <td class="num">${money(r.amount)}</td><td class="num">${money(r.liquidated_total)}</td><td class="num">${money(r.remaining_balance)}</td>
        <td><span class="badge ${r.status}">${esc(r.status)}</span></td>
        <td class="actions">
          ${r.status === 'Pending' ? `<button class="btn small" data-act="approve" data-id="${r.id}">Approve</button>` : ''}
          ${r.status === 'Liquidated' ? `<button class="btn small" data-act="reconcile" data-id="${r.id}">Reconcile</button>` : ''}
          ${r.status === 'Reconciled' ? `<button class="btn small" data-act="reopen" data-id="${r.id}">Reopen</button>` : ''}
          <button class="btn small" data-act="edit" data-id="${r.id}">Edit</button>
          <button class="btn small danger" data-act="del" data-id="${r.id}" data-label="${esc(r.voucher_no)}">Delete</button></td></tr>`).join('')}</tbody></table>`
        : '<div class="empty">No cash advances match your search/filter.</div>';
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
    let timer; $('#q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { f.q = e.target.value; draw(); }, 250); };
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
    main().innerHTML = `<div class="toolbar"><h2 class="grow">Expense Liquidations</h2><button class="btn primary" id="add">+ Record expense</button></div>
      <div class="toolbar"><input id="q" placeholder="Search OR no., description, voucher" value="${esc(f.q || '')}">
        <select id="fa"><option value="">All advances</option>${advances.map((a) => `<option value="${a.id}" ${String(f.advance_id) === String(a.id) ? 'selected' : ''}>${esc(a.voucher_no)}</option>`).join('')}</select>
        <select id="fc"><option value="">All categories</option>${catOpts().map((o) => `<option value="${o.value}" ${String(f.category_id) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>
      <div id="sum" class="muted"></div><div class="card table-wrap" id="tbl"></div>`;
    const draw = async () => {
      const rows = await api('GET', '/liquidations' + qs(f));
      const total = rows.reduce((s, r) => s + r.amount, 0);
      $('#sum').textContent = `${rows.length} entr${rows.length === 1 ? 'y' : 'ies'} - total ${money(total)}`;
      $('#tbl').innerHTML = rows.length ? `<table><thead><tr><th>Date</th><th>Voucher</th><th>OR No.</th><th>Category</th><th>Description</th><th class="num">Amount</th><th>Actions</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td>${esc(r.expense_date)}</td><td>${esc(r.voucher_no)}</td><td>${esc(r.or_number)}</td><td>${esc(r.category_name)}</td><td>${esc(r.description)}</td><td class="num">${money(r.amount)}</td>
        <td class="actions"><button class="btn small" data-act="edit" data-id="${r.id}">Edit</button><button class="btn small danger" data-act="del" data-id="${r.id}" data-label="${esc(r.or_number)}">Delete</button></td></tr>`).join('')}</tbody></table>`
        : '<div class="empty">No liquidation entries found.</div>';
      $('#tbl').dataset.rows = JSON.stringify(rows);
    };
    const liqForm = (title, values, lockAdvance, onSubmit) => formModal({ title, values, onSubmit, fields: [
      { name: 'advance_id', label: 'Cash advance', type: 'select', options: lockAdvance ? advances.map((a) => ({ value: a.id, label: a.voucher_no })) : advOpts, required: true, disabled: lockAdvance },
      { name: 'category_id', label: 'Category', type: 'select', options: catOpts(), required: true },
      { name: 'or_number', label: 'OR / receipt no.', required: true },
      { name: 'description', label: 'Description', required: true },
      { name: 'amount', label: 'Amount (PHP)', type: 'number', step: '0.01', required: true },
      { name: 'expense_date', label: 'Expense date', type: 'date', required: true, default: today() }] });
    $('#add').onclick = () => liqForm('Record expense', {}, false, async (d) => { const r = await api('POST', '/liquidations', d); toast(`Expense recorded. Advance status: ${r.advance.status}.`); render(); });
    let timer; $('#q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { f.q = e.target.value; draw(); }, 250); };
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

  async departments() { lookupView('departments', 'Departments', 'department', [
    { name: 'code', label: 'Code', required: true }, { name: 'name', label: 'Department name', required: true }],
    [['code', 'Code'], ['name', 'Name']], 'advances'); await lookupDraw('departments'); },
  async categories() { lookupView('categories', 'Expense Categories', 'category', [
    { name: 'name', label: 'Category name', required: true }, { name: 'description', label: 'Description' }],
    [['name', 'Name'], ['description', 'Description']], 'liquidations'); await lookupDraw('categories'); }
};

/* shared UI for the two lookup tables */
const lookupCfg = {};
function lookupView(path, title, noun, fields, cols, usedLabel) {
  lookupCfg[path] = { path, noun, fields, cols };
  main().innerHTML = `<div class="toolbar"><h2 class="grow">${title}</h2><button class="btn primary" id="add">+ New ${noun}</button></div>
    <div class="toolbar"><input id="q" placeholder="Search ${title.toLowerCase()}" value="${esc(state.filters[path].q || '')}"></div>
    <div class="card table-wrap" id="tbl"></div>`;
  const open = (t, v, submit) => formModal({ title: t, fields, values: v, onSubmit: submit });
  $('#add').onclick = () => open(`New ${noun}`, {}, async (d) => { await api('POST', '/' + path, d); toast(`${noun} created.`); render(); });
  let timer; $('#q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { state.filters[path].q = e.target.value; lookupDraw(path); }, 250); };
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
  $('#tbl').innerHTML = rows.length ? `<table><thead><tr>${cols.map((c) => `<th>${c[1]}</th>`).join('')}<th class="num">In use</th><th>Actions</th></tr></thead><tbody>
    ${rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(r[c[0]])}</td>`).join('')}<td class="num">${r.usage_count}</td>
    <td class="actions"><button class="btn small" data-act="edit" data-id="${r.id}">Edit</button><button class="btn small danger" data-act="del" data-id="${r.id}">Delete</button></td></tr>`).join('')}</tbody></table>`
    : '<div class="empty">No records found.</div>';
  $('#tbl').dataset.rows = JSON.stringify(rows);
}

/* ---------- auth + boot ---------- */
function showLogin() { $('#app-view').classList.add('hidden'); $('#login-view').classList.remove('hidden'); }
function showApp(user) { $('#login-view').classList.add('hidden'); $('#app-view').classList.remove('hidden'); $('#whoami').textContent = user.full_name; render(); }

$('#login-form').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target, box = $('#login-error'); box.classList.add('hidden');
  const btn = f.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Logging in...';
  try { showApp(await api('POST', '/auth/login', { username: f.username.value, password: f.password.value })); f.reset(); }
  catch (err) { box.textContent = Object.values(err.fields || {})[0] || err.message; box.classList.remove('hidden'); }
  finally { btn.disabled = false; btn.textContent = 'Log in'; }
};
$('#logout').onclick = async () => { await api('POST', '/auth/logout'); showLogin(); };
$('#nav').onclick = (e) => { const b = e.target.closest('button'); if (b) { state.view = b.dataset.view; render(); } };
$('.brand').onclick = (e) => { e.preventDefault(); state.view = 'dashboard'; render(); };

(async () => {
  try { showApp(await api('GET', '/auth/me')); } catch { showLogin(); }
})();
