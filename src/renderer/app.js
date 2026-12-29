'use strict';
window.addEventListener('error', (ev) => {
  console.log('[renderer]', ev.message, ev.filename, ev.lineno);
});
window.addEventListener('unhandledrejection', (ev) => {
  const reason = ev.reason;
  console.log('[renderer] rejection', reason && (reason.stack || reason.message) || reason);
});

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const math = window.journalMathApi;
const PAGES = [
  ['home', 'Office'], ['checklist', 'Checklist'], ['playbook', 'Playbook'], ['trades', 'Trades'], ['calendar', 'Calendar'], ['analytics', 'Analytics'], ['gym', 'Gym'],
  ['erik', "Erik's Checklist"], ['journal', 'Daily journal'], ['education', 'Education'], ['motivation', 'Motivation'],
  ['accounts', 'Accounts'], ['import', 'Import'], ['settings', 'Settings'],
];
const MISTAKES = ['Revenge', 'No setup', 'Chased', 'Early entry', 'Moved stop', 'Oversize', 'FOMO'];
const EMOTIONS = ['Calm', 'Patient', 'Anxious', 'Frustrated', 'Confident', 'Tilt'];
const state = {
  page: 'home', logs: [], accounts: [], playbook: [], days: [], gym: [], education: [], motivation: [], recaps: [],
  erik: { checks: {}, red: {} },
  checklist: [], conceptShots: [], playbookNotes: { text: '' }, checkDate: null,
  settings: null, accountId: 'all', q: '', detail: null, form: null, day: null, importText: '', importMap: null,
  update: { status: 'idle' },
};
const params = new URLSearchParams(location.search);

function money(v) {
  if (v == null || Number.isNaN(v)) return '—';
  const n = Number(v);
  const sign = n < 0 ? '-' : n > 0 ? '+' : '';
  return sign + '$' + Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 2 });
}
function rTxt(v) {
  if (v == null || Number.isNaN(Number(v))) return '—';
  const n = Number(v);
  return (n > 0 ? '+' : '') + n.toFixed(2).replace(/\.00$/, '') + 'R';
}
function tone(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v === 0) return '';
  return v > 0 ? 'pos' : 'neg';
}
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 1600);
}
function filteredLogs() {
  return state.logs.filter(l => {
    if (state.accountId !== 'all' && l.accountId !== state.accountId) return false;
    if (state.q) {
      const blob = [l.instrument, l.setup, l.notes, l.direction, (l.mistakes || []).join(' ')].join(' ').toLowerCase();
      if (!blob.includes(state.q)) return false;
    }
    return true;
  });
}
function acctName(id) {
  const a = state.accounts.find(x => x.id === id);
  return a ? a.name : '—';
}

function renderNav() {
  $('#nav').innerHTML = PAGES.map(([id, label]) => `<button type="button" data-page="${id}" class="${state.page === id ? 'on' : ''}"><span>${label}</span></button>`).join('');
  $$('#nav button').forEach(b => b.onclick = () => go(b.dataset.page));
  const acct = state.accounts.find(a => a.id === state.accountId);
  const label = state.accountId === 'all' ? 'All accounts' : (acct ? acct.name : 'Account');
  $('#sideAcct').textContent = label;
  $('#acctBtn').textContent = label;
}
function go(page) {
  state.page = PAGES.some(p => p[0] === page) ? page : 'home';
  state.detail = null;
  $$('.drawer').forEach(n => n.remove());
  renderNav();
  const view = $('#view');
  view.onclick = null;
  view.innerHTML = '';
  view.classList.remove('enter');
  try { renderPage(view); }
  catch (err) { console.log('[renderer] page', err && err.stack || err); view.innerHTML = `<div class="empty">This page hit an error. It was logged, and the rest of the app is still open.</div>`; }
  void view.offsetWidth;
  view.classList.add('enter');
}
function renderPage(view) {
  if (state.page === 'home') renderOffice(view);
  else if (state.page === 'checklist') renderChecklist(view);
  else if (state.page === 'trades') renderTrades(view);
  else if (state.page === 'analytics') renderAnalytics(view);
  else if (state.page === 'calendar') renderCalendar(view);
  else if (state.page === 'gym') renderGym(view);
  else if (state.page === 'playbook') renderModel(view);
  else if (state.page === 'erik') renderErik(view);
  else if (state.page === 'journal') renderJournal(view);
  else if (state.page === 'education') renderEducation(view);
  else if (state.page === 'motivation') renderMotivation(view);
  else if (state.page === 'accounts') renderAccounts(view);
  else if (state.page === 'import') renderImport(view);
  else if (state.page === 'settings') renderSettings(view);
}

function guardBanner(logs) {
  const maxT = state.settings?.goals?.maxTrades || 0;
  const today = math.todayKey();
  const todays = logs.filter(l => l.date === today);
  const bits = [];
  if (maxT && todays.length >= maxT) bits.push(`Daily trade cap reached (${todays.length}/${maxT}).`);
  if (state.accountId !== 'all') {
    const acct = state.accounts.find(a => a.id === state.accountId);
    if (acct) {
      const prop = math.propStatus(acct, logs);
      if (prop.breachedDaily) bits.push('Daily loss limit is hit.');
      if (prop.breachedDrawdown) bits.push('Trailing drawdown is hit.');
    }
  }
  return bits.length ? `<div class="banner">${bits.map(esc).join(' ')}</div>` : '';
}

function renderHome(view) {
  const logs = filteredLogs();
  const rep = math.report(logs);
  const quote = (state.motivation || []).find(m => m.kind === 'quote' && m.pinned);
  const acct = state.accountId === 'all' ? null : state.accounts.find(a => a.id === state.accountId);
  const prop = acct ? math.propStatus(acct, state.logs) : null;
  view.innerHTML = `
    <div class="page-head"><div><div class="kicker">// dashboard</div><h1>Read the day.</h1><div class="sub">${esc(state.settings?.profile?.name || 'Cole')} · ${logs.length} trades in view</div></div></div>
    ${guardBanner(logs)}
    ${quote ? `<div class="card" style="margin-bottom:12px"><div class="tiny muted">Pinned</div><div>${esc(quote.text)}</div>${quote.author ? `<div class="tiny muted">— ${esc(quote.author)}</div>` : ''}</div>` : ''}
    <div class="kpis">
      ${kpi('Net P&L', money(rep.net), rep.net)}
      ${kpi('Win rate', rep.winRate == null ? '—' : rep.winRate + '%')}
      ${kpi('Profit factor', rep.profitFactor == null ? '—' : String(rep.profitFactor))}
      ${kpi('Expectancy', money(rep.expectancy), rep.expectancy)}
      ${kpi('Avg R', rTxt(rep.avgR), rep.avgR)}
      ${kpi('Max drawdown', money(-(rep.maxDrawdown || 0)), rep.maxDrawdown ? -1 : 0)}
    </div>
    <div class="grid-2">
      <div class="card"><h2>Equity</h2>${curveSvg(rep.curve)}</div>
      <div class="card"><h2>${acct ? esc(acct.name) : 'Accounts'}</h2>${acct ? propHtml(acct, prop) : state.accounts.map(a => {
        const p = math.propStatus(a, state.logs);
        return `<div class="row between" style="margin-bottom:8px"><span>${esc(a.name)}</span><b class="mono ${tone(p.totalPnl)}">${money(p.totalPnl)}</b></div>`;
      }).join('') || '<div class="empty">No accounts yet.</div>'}</div>
    </div>
    <div class="card" style="margin-top:12px"><h2>Recent trades</h2>${tradeTable(logs.slice(0, 8))}</div>`;
  bindTradeRows(view);
}
function kpi(label, value, tone) {
  const cls = typeof tone === 'number' ? (tone > 0 ? 'pos' : tone < 0 ? 'neg' : '') : '';
  return `<div class="card kpi"><div class="label">${label}</div><div class="value ${cls}">${value}</div></div>`;
}
function curveSvg(curve) {
  if (!curve || curve.length < 2) return `<div class="empty">The equity curve appears after two closed trades.</div>`;
  const w = 640, h = 180, pad = 8;
  const min = Math.min(0, ...curve), max = Math.max(0, ...curve), span = max - min || 1;
  const X = i => pad + i * (w - pad * 2) / (curve.length - 1);
  const Y = v => h - pad - (v - min) * (h - pad * 2) / span;
  const pts = [];
  for (let i = 0; i < curve.length; i++) {
    const v = curve[i];
    if (i > 0) {
      const prev = curve[i - 1];
      if ((prev > 0 && v < 0) || (prev < 0 && v > 0)) {
        const t = prev / (prev - v);
        pts.push({ x: X(i - 1) + (X(i) - X(i - 1)) * t, y: Y(0), v: 0 });
      }
    }
    pts.push({ x: X(i), y: Y(v), v });
  }
  const zy = Y(0);
  const fmt = n => n.toFixed(1);
  const runs = [];
  let run = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    run.push(pts[i]);
    if (pts[i].v === 0 && i < pts.length - 1) { runs.push(run); run = [pts[i]]; }
  }
  runs.push(run);
  let body = `<line x1="${pad}" y1="${fmt(zy)}" x2="${w - pad}" y2="${fmt(zy)}" stroke="var(--line)" stroke-width="1"/>`;
  for (const r of runs) {
    if (r.length < 2) continue;
    const sample = r.find(p => p.v !== 0);
    if (!sample) continue;
    const col = sample.v > 0 ? 'var(--pos)' : 'var(--neg)';
    const line = r.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');
    const fill = `${line} L${fmt(r[r.length - 1].x)} ${fmt(zy)} L${fmt(r[0].x)} ${fmt(zy)} Z`;
    body += `<path d="${fill}" fill="${col}" fill-opacity="0.22" stroke="none"/>`;
    body += `<path d="${line}" fill="none" stroke="${col}" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  return `<svg class="curve" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;
}
function propHtml(acct, prop) {
  const bar = (label, left, limit, bad) => {
    if (!limit) return '';
    const used = Math.max(0, Math.min(1, 1 - (left / limit)));
    return `<div style="margin:8px 0"><div class="row between tiny"><span>${label}</span><span class="mono">${money(left)} left</span></div><div class="meter ${bad || used > .8 ? 'warn' : 'ok'}"><span style="width:${Math.round(used * 100)}%"></span></div></div>`;
  };
  return `<div class="tiny muted">Equity ${money(prop.equity)}</div>
    ${bar('Daily loss', prop.dailyLeft, Number(acct.dailyLoss) || 0, prop.breachedDaily)}
    ${bar('Trailing drawdown', prop.ddLeft, Number(acct.trailingDrawdown) || 0, prop.breachedDrawdown)}
    ${acct.profitTarget ? `<div class="tiny">Profit target left <b class="mono">${money(prop.targetLeft)}</b></div>` : ''}
    ${acct.consistency ? `<div class="tiny">Best day ${prop.consistencyRatio == null ? '—' : Math.round(prop.consistencyRatio * 100) + '% of profits'} ${prop.consistencyOk === false ? '· over the consistency cap' : ''}</div>` : ''}`;
}

function tradeTable(logs) {
  if (!logs.length) return `<div class="empty">No trades yet. Press N to log one.</div>`;
  return `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Account</th><th>Market</th><th>Side</th><th>Setup</th><th>Session</th><th class="num">P&L</th><th class="num">R</th></tr></thead><tbody>` +
    logs.map(l => `<tr class="click" data-id="${l.id}"><td class="mono">${esc(l.date)} ${esc(l.time || '')}</td><td>${esc(acctName(l.accountId))}</td><td class="mono">${esc(l.instrument)} ×${l.qty || 1}</td><td>${esc(l.direction)}</td><td>${esc(l.setup || '—')}</td><td>${esc(l.session || '')}</td><td class="num ${tone(math.tradePnl(l))}">${money(math.tradePnl(l))}</td><td class="num ${tone(math.tradeR(l))}">${rTxt(math.tradeR(l))}</td></tr>`).join('') +
    `</tbody></table></div>`;
}
function bindTradeRows(root) {
  $$('tr.click', root).forEach(tr => tr.onclick = () => openTrade(tr.dataset.id));
}
function renderTrades(view) {
  const logs = filteredLogs();
  view.innerHTML = `<div class="page-head"><div><div class="kicker">// tape</div><h1>Trades</h1><div class="sub">${logs.length} shown</div></div><button type="button" class="btn" id="exportBtn">Export CSV</button></div>
    <div class="filters"><input id="tradeQ" placeholder="Filter instrument, setup, notes" value="${esc(state.q)}"></div>
    ${tradeTable(logs)}`;
  $('#tradeQ').oninput = () => { state.q = $('#tradeQ').value.trim().toLowerCase(); renderTrades(view); };
  $('#exportBtn').onclick = exportCsv;
  bindTradeRows(view);
  if (state.detail) mountDetail(state.logs.find(l => l.id === state.detail));
}
function openTrade(id) {
  state.detail = id;
  if (state.page !== 'trades') { state.page = 'trades'; go('trades'); return; }
  mountDetail(state.logs.find(l => l.id === id));
}
function mountDetail(l) {
  $$('.drawer').forEach(n => n.remove());
  if (!l) return;
  const shots = (l.screenshots || []).map(n => `<button type="button" class="shot-open" data-full="gon://shots/${encodeURIComponent(n)}"><img class="shot" src="gon://shots/${encodeURIComponent(n)}" alt=""></button>`).join('');
  const el = document.createElement('aside');
  el.className = 'drawer';
  el.innerHTML = `<div class="row between"><h1 style="font-size:18px">${esc(l.instrument)} ${esc(l.direction)}</h1><button type="button" class="icon-btn" id="closeDetail">✕</button></div>
    <div class="sub">${esc(l.date)} ${esc(l.time || '')} · ${esc(acctName(l.accountId))}</div>
    <div class="kpis" style="grid-template-columns:1fr 1fr;margin-top:12px">${kpi('P&L', money(math.tradePnl(l)), math.tradePnl(l))}${kpi('R', rTxt(math.tradeR(l)), math.tradeR(l))}</div>
    <p>${fieldLine('Qty', l.qty || 1)} ${fieldLine('Entry', l.entry)} ${fieldLine('Exit', l.exit)} ${fieldLine('Stop', l.stop)} ${fieldLine('Target', l.target)}</p>
    <p>${fieldLine('Fees', l.fees)} ${fieldLine('MAE', l.mae)} ${fieldLine('MFE', l.mfe)} ${fieldLine('Session', l.session)} ${fieldLine('Confidence', l.confidence)}</p>
    <p><b>Setup</b> ${esc(l.setup || '—')}</p>
    <p><b>Sequence</b> ${esc(l.sequence || '—')}</p>
    <p><b>Plan</b> ${l.followedPlan === true ? 'Followed' : l.followedPlan === false ? 'Not followed' : '—'}</p>
    <p><b>Checklist</b> ${l.checklist ? esc(l.checklist.date) + ' · ' + Object.keys(l.checklist.checks || {}).length + ' ticked' + (l.checklist.noTrade ? ' · no trade' : '') : '—'}</p>
    <p><b>Erik</b> ${esc(l.erikVerdict || '—')}</p>
    <p><b>Mistakes</b> ${(l.mistakes || []).map(esc).join(', ') || '—'}</p>
    <p><b>Emotions</b> ${(l.emotions || []).map(esc).join(', ') || '—'}</p>
    <p>${esc(l.notes || '')}</p>
    ${shots}
    <div class="row" style="margin-top:12px"><button type="button" class="btn" id="editTrade">Edit</button><button type="button" class="btn danger" id="delTrade">Delete</button></div>`;
  document.body.appendChild(el);
  $('#closeDetail').onclick = () => { state.detail = null; el.remove(); };
  $$('[data-full]', el).forEach(b => b.onclick = () => openLightbox(b.dataset.full));
  $('#editTrade').onclick = () => openTradeForm(l);
  $('#delTrade').onclick = async () => {
    await gon.logs.remove(l.id);
    state.logs = state.logs.filter(x => x.id !== l.id);
    state.detail = null;
    el.remove();
    go('trades');
    toast('Trade deleted');
  };
}
function fieldLine(k, v) { return `<span class="tiny muted">${k}</span> <span class="mono">${esc(v ?? '—')}</span> `; }

let formDraft = { shots: [], checklist: null };
function openTradeForm(existing) {
  const l = existing || {};
  formDraft = { shots: (l.screenshots || []).slice(), checklist: l.checklist || null };
  const accounts = state.accounts.map(a => `<option value="${esc(a.id)}" ${a.id === l.accountId ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
  const setups = state.playbook.map(p => `<option ${p.name === l.setup ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  $('#modal').hidden = false;
  $('#modal').innerHTML = `<div class="sheet log-sheet"><div class="kicker">// ${existing ? 'edit trade' : 'log a trade'}</div><div class="row between"><h1>${existing ? 'Edit the trade.' : 'Log a trade.'}</h1><button type="button" class="btn ghost" id="closeForm">close</button></div>
    <p class="lede">Same fields. Prices in points. P&amp;L is calculated from the contract.</p>
    <div class="hair"></div>
    <div class="kicker">when / where</div>
    <div class="form-grid">
      <label class="f">date<input id="fDate" type="date" value="${esc(l.date || math.todayKey())}"></label>
      <label class="f">time<input id="fTime" type="time" value="${esc(l.time || '')}"></label>
      <label class="f">account<select id="fAcct"><option value="">—</option>${accounts}</select></label>
      <label class="f">instrument<input id="fInst" list="instList" value="${esc(l.instrument || 'MNQ')}"></label>
    </div>
    <div class="form-block"><div class="kicker">position</div>
    <div class="form-grid">
      <label class="f">side<select id="fSide"><option ${l.direction === 'short' ? '' : 'selected'}>long</option><option ${l.direction === 'short' ? 'selected' : ''}>short</option></select></label>
      <label class="f">contracts<input id="fQty" inputmode="decimal" value="${esc(l.qty ?? 1)}"></label>
      <label class="f">entry<input id="fEntry" inputmode="decimal" value="${esc(l.entry ?? '')}"></label>
      <label class="f">exit<input id="fExit" inputmode="decimal" value="${esc(l.exit ?? '')}"></label>
      <label class="f">stop<input id="fStop" inputmode="decimal" value="${esc(l.stop ?? '')}"></label>
      <label class="f">target<input id="fTarget" inputmode="decimal" value="${esc(l.target ?? '')}"></label>
      <label class="f">fees<input id="fFees" inputmode="decimal" value="${esc(l.fees ?? '')}"></label>
      <label class="f">p&amp;l override<input id="fPnl" inputmode="decimal" value="${esc(l.pnl ?? '')}" placeholder="auto from prices"></label>
    </div></div>
    <div class="form-block"><div class="kicker">read</div>
    <div class="form-grid">
      <label class="f">mae<input id="fMae" inputmode="decimal" value="${esc(l.mae ?? '')}"></label>
      <label class="f">mfe<input id="fMfe" inputmode="decimal" value="${esc(l.mfe ?? '')}"></label>
      <label class="f">confidence<select id="fConf">${[1, 2, 3, 4, 5].map(n => `<option ${Number(l.confidence) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="f">setup<input id="fSetup" list="setupList" value="${esc(l.setup || '')}"></label>
      <label class="f">sequence<select id="fSeq"><option value="">—</option>${(window.accuratePlaybookApi ? window.accuratePlaybookApi.SEQUENCES : []).map(r => { const v = r[0] + ' after ' + r[1]; return `<option ${l.sequence === v ? 'selected' : ''}>${esc(v)}</option>`; }).join('')}</select></label>
      <label class="f">followed the plan<select id="fPlan"><option value="">—</option><option value="yes" ${l.followedPlan === true ? 'selected' : ''}>yes</option><option value="no" ${l.followedPlan === false ? 'selected' : ''}>no</option></select></label>
    </div></div>
    <datalist id="instList">${['MNQ', 'MES', 'NQ', 'ES', 'MYM', 'YM', 'MGC', 'GC'].map(s => `<option value="${s}">`).join('')}</datalist>
    <datalist id="setupList">${setups}</datalist>
    <div class="form-block"><div class="kicker">mistakes</div><div class="chips" id="fMist">${MISTAKES.map(m => `<button type="button" data-m="${esc(m)}" class="${(l.mistakes || []).includes(m) ? 'on' : ''}">${esc(m)}</button>`).join('')}</div></div>
    <div class="form-block"><div class="kicker">emotions</div><div class="chips" id="fEmo">${EMOTIONS.map(m => `<button type="button" data-e="${esc(m)}" class="${(l.emotions || []).includes(m) ? 'on' : ''}">${esc(m)}</button>`).join('')}</div></div>
    <div class="form-block"><div class="row between" style="align-items:flex-end">
      <label class="f" style="max-width:280px">erik checklist<select id="fErik"><option value="">—</option>${['SKIP', 'Worth a shot', 'A+'].map(v => `<option value="${v}" ${l.erikVerdict === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <button type="button" class="btn sm" id="fErikFill">Use current</button>
    </div></div>
    <div class="form-block"><div class="kicker">checklist and screenshots</div>
      <div class="row"><button type="button" class="btn sm" id="fAttach">Attach checklist for this date</button><span class="tiny muted" id="fCheckState">${l.checklist ? esc(l.checklist.date) + ' attached' : 'none attached'}</span></div>
      <div class="row" style="margin-top:10px"><button type="button" class="btn sm" id="fShots">Add screenshots</button></div>
      <div class="shots" id="fShotList"></div>
    </div>
    <label class="f" style="margin-top:18px">notes<textarea id="fNotes" rows="3">${esc(l.notes || '')}</textarea></label>
    <div id="fPreview" class="kicker" style="margin-top:14px"></div>
    <div class="row" style="margin-top:22px"><button type="button" class="btn primary" id="saveTrade">Save trade</button><button type="button" class="btn ghost" id="cancelTrade">Cancel</button></div>
  </div>`;
  const preview = () => {
    const draft = readForm();
    const pnl = math.futuresPnl(draft);
    const r = math.rMultiple(draft);
    const pnlBit = pnl == null ? '—' : `<span class="${tone(pnl)}">${money(pnl)}</span>`;
    const rBit = r == null ? '—' : `<span class="${tone(r)}">${rTxt(r)}</span>`;
    $('#fPreview').innerHTML = 'Auto P&L ' + pnlBit + ' · R ' + rBit + (draft.session ? ' · ' + esc(draft.session) : '');
  };
  $$('#modal input, #modal select').forEach(el => el.oninput = preview);
  const paintShots = () => {
    $('#fShotList').innerHTML = formDraft.shots.map(n => `<span><button type="button" data-full="gon://shots/${encodeURIComponent(n)}"><img src="gon://shots/${encodeURIComponent(n)}" alt=""></button> <button type="button" class="btn ghost sm" data-drop="${esc(n)}">remove</button></span>`).join('');
    $$('[data-full]', $('#fShotList')).forEach(b => b.onclick = () => openLightbox(b.dataset.full));
    $$('[data-drop]', $('#fShotList')).forEach(b => b.onclick = () => { formDraft.shots = formDraft.shots.filter(n => n !== b.dataset.drop); paintShots(); });
  };
  paintShots();
  $('#fShots').onclick = async () => {
    const names = await gon.shots.pick();
    formDraft.shots = formDraft.shots.concat(names || []);
    paintShots();
  };
  $('#fAttach').onclick = () => {
    const date = $('#fDate').value;
    const day = (state.checklist || []).find(d => d.date === date);
    if (!day) { toast('No checklist saved for that date'); return; }
    formDraft.checklist = { date: day.date, checks: day.checks || {}, noTrade: !!day.noTrade, reason: day.reason || '' };
    $('#fCheckState').textContent = date + ' attached';
  };
  $('#fErikFill').onclick = () => {
    const api = window.eriksChecklistApi;
    if (!api) return;
    $('#fErik').value = api.verdict(state.erik && state.erik.checks);
  };
  $$('#fMist button').forEach(b => b.onclick = () => b.classList.toggle('on'));
  $$('#fEmo button').forEach(b => b.onclick = () => b.classList.toggle('on'));
  preview();
  const close = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; };
  $('#closeForm').onclick = close;
  $('#cancelTrade').onclick = close;
  $('#saveTrade').onclick = async () => {
    const draft = readForm();
    try {
      if (existing) {
        const saved = await gon.logs.update(existing.id, draft);
        state.logs = state.logs.map(x => x.id === saved.id ? saved : x);
      } else {
        const saved = await gon.logs.create(draft);
        state.logs.unshift(saved);
      }
      close();
      go('trades');
      toast('Trade saved');
    } catch (err) { toast(err.message || String(err)); }
  };
}
function readForm() {
  const mistakes = $$('#fMist button.on').map(b => b.dataset.m);
  const emotions = $$('#fEmo button.on').map(b => b.dataset.e);
  const pnlRaw = $('#fPnl').value.trim();
  return {
    date: $('#fDate').value, time: $('#fTime').value, accountId: $('#fAcct').value, instrument: $('#fInst').value.trim(),
    direction: $('#fSide').value, qty: $('#fQty').value, entry: $('#fEntry').value, exit: $('#fExit').value,
    stop: $('#fStop').value, target: $('#fTarget').value, fees: $('#fFees').value, mae: $('#fMae').value, mfe: $('#fMfe').value,
    confidence: $('#fConf').value, setup: $('#fSetup').value.trim(), notes: $('#fNotes').value, mistakes, emotions,
    erikVerdict: $('#fErik').value,
    sequence: $('#fSeq').value, screenshots: formDraft.shots.slice(), checklist: formDraft.checklist,
    pnl: pnlRaw, followedPlan: $('#fPlan').value === 'yes' ? true : $('#fPlan').value === 'no' ? false : null, rulesBroken: mistakes,
  };
}

function renderAnalytics(view) {
  const rep = math.report(filteredLogs());
  const block = (title, rows) => `<div class="card"><h2>${title}</h2>${rows.length ? `<table>${rows.slice(0, 8).map(r => `<tr><td>${esc(r.name)}</td><td class="num">${r.trades}</td><td class="num ${tone(r.pnl)}">${money(r.pnl)}</td></tr>`).join('')}</table>` : '<div class="empty">No data</div>'}</div>`;
  view.innerHTML = `<div class="page-head"><div><div class="kicker">// reports</div><h1>Analytics</h1><div class="sub">where the money is made and given back</div></div></div>
    <div class="kpis">
      ${kpi('Profit factor', rep.profitFactor == null ? '—' : String(rep.profitFactor))}
      ${kpi('Expectancy', money(rep.expectancy), rep.expectancy)}
      ${kpi('Avg win', money(rep.avgWin), 1)}
      ${kpi('Avg loss', money(rep.avgLoss), -1)}
      ${kpi('Largest win', money(rep.largestWin), 1)}
      ${kpi('Largest loss', money(rep.largestLoss), -1)}
    </div>
    <div class="grid-3">
      ${block('By setup', rep.bySetup)}
      ${block('By market', rep.byInstrument)}
      ${block('By session', rep.bySession)}
      ${block('By weekday', rep.byWeekday)}
      ${block('By hour', rep.byHour)}
      ${block('Cost of mistakes', rep.byMistake)}
    </div>`;
}

function renderCalendar(view) {
  const logs = filteredLogs();
  const cursor = state.cal || new Date();
  const y = cursor.getFullYear(), m = cursor.getMonth();
  const label = cursor.toLocaleString(undefined, { month: 'long', year: 'numeric' });
  const first = new Date(y, m, 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const by = {};
  for (const l of logs) {
    const p = math.tradePnl(l);
    by[l.date] = by[l.date] || { pnl: 0, n: 0 };
    if (p != null) by[l.date].pnl += p;
    by[l.date].n++;
  }
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = math.todayKey(d);
    const cell = by[key];
    const recap = state.recaps.some(r => r.date === key);
    const on = state.day === key ? ' on' : '';
    const tint = cell && cell.pnl > 0 ? ' up' : cell && cell.pnl < 0 ? ' down' : '';
    cells += `<button type="button" class="day${tint}${on}" data-date="${key}"><div class="n">${d.getDate()}${recap ? ' ●' : ''}</div>${cell ? `<div class="mono ${tone(cell.pnl)}">${money(cell.pnl)}</div>` : ''}</button>`;
  }
  const dayLogs = state.day ? logs.filter(l => l.date === state.day) : [];
  const dayRecaps = state.day ? state.recaps.filter(r => r.date === state.day) : [];
  view.innerHTML = `<div class="page-head"><div><div class="kicker">// calendar</div><h1>The month.</h1><div class="sub">daily net and video recaps</div></div>
    <div class="row"><button type="button" class="btn sm" id="calPrev">←</button><b>${label}</b><button type="button" class="btn sm" id="calNext">→</button></div></div>
    <div class="cal">${cells}</div>
    <div id="dayPanel" style="margin-top:14px">${state.day ? dayPanel(state.day, dayLogs, dayRecaps) : ''}</div>`;
  $('#calPrev').onclick = () => { state.cal = new Date(y, m - 1, 1); renderCalendar(view); };
  $('#calNext').onclick = () => { state.cal = new Date(y, m + 1, 1); renderCalendar(view); };
  $$('.day', view).forEach(b => b.onclick = () => { state.day = b.dataset.date; renderCalendar(view); });
  const add = $('#addRecap');
  if (add) add.onclick = () => addRecap(state.day);
}
function dayPanel(date, logs, recaps) {
  const net = math.report(logs).net;
  const videos = recaps.map(r => {
    let src = '';
    try { if (r.file) src = recapFileUrl(r.date, r.file); } catch (e) { src = ''; }
    const media = src ? `<video class="player" controls src="${esc(src)}"></video>` : (r.url ? `<a href="${esc(r.url)}">${esc(r.url)}</a>` : '');
    return `<div class="card" style="margin-top:8px"><b>${esc(r.title || 'Recap')}</b>${media}</div>`;
  }).join('');
  return `<div class="card"><div class="row between"><h2>${esc(date)} · <span class="${tone(net)}">${money(net)}</span></h2><button type="button" class="btn sm" id="addRecap">Add recap</button></div>
    ${logs.map(l => `<div class="row between"><span class="mono">${esc(l.instrument)} ${esc(l.direction)}</span><span class="${tone(math.tradePnl(l))}">${money(math.tradePnl(l))}</span></div>`).join('') || '<div class="tiny muted">No trades</div>'}
    ${videos}</div>`;
}
function hoursTxt(n) {
  const v = Math.round(Number(n) * 100) / 100;
  if (!Number.isFinite(v) || v <= 0) return '';
  return String(v) + 'h';
}
function renderGym(view) {
  const cursor = state.gymCal || new Date();
  const y = cursor.getFullYear(), m = cursor.getMonth();
  const label = cursor.toLocaleString(undefined, { month: 'long', year: 'numeric' });
  const prefix = y + '-' + String(m + 1).padStart(2, '0');
  const monthRows = state.gym.filter(g => String(g.date || '').startsWith(prefix));
  const sessions = monthRows.filter(g => Number(g.hours) > 0);
  const totalHours = Math.round(sessions.reduce((s, g) => s + Number(g.hours), 0) * 100) / 100;
  const mealCount = monthRows.reduce((s, g) => s + ((g.meals || []).length), 0);
  const avg = sessions.length ? Math.round((totalHours / sessions.length) * 100) / 100 : null;
  const first = new Date(y, m, 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const by = Object.fromEntries(state.gym.map(g => [g.date, g]));
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = math.todayKey(d);
    const cell = by[key];
    const hours = cell ? Number(cell.hours) : 0;
    const meals = cell ? (cell.meals || []).length : 0;
    const on = state.gymDay === key ? ' on' : '';
    const tint = hours > 0 ? ' up' : '';
    const bits = [];
    if (hours > 0) bits.push(`<div class="mono pos">${hoursTxt(hours)}</div>`);
    if (meals) bits.push(`<div class="tiny muted">${meals} meal${meals === 1 ? '' : 's'}</div>`);
    cells += `<button type="button" class="day${tint}${on}" data-date="${key}"><div class="n">${d.getDate()}</div>${bits.join('')}</button>`;
  }
  view.innerHTML = `<div class="page-head"><div><div class="kicker">// gym</div><h1>The gym.</h1><div class="sub">hours, meals, and the month</div></div>
    <div class="row"><button type="button" class="btn sm" id="gymPrev">←</button><b>${label}</b><button type="button" class="btn sm" id="gymNext">→</button></div></div>
    <div class="kpis quad">
      ${kpi('Hours', hoursTxt(totalHours) || '0h')}
      ${kpi('Sessions', String(sessions.length))}
      ${kpi('Avg hours', avg == null ? '—' : hoursTxt(avg))}
      ${kpi('Meals', String(mealCount))}
    </div>
    <div class="cal">${cells}</div>
    <div id="gymDay" style="margin-top:14px">${state.gymDay ? gymPanel(state.gymDay) : ''}</div>`;
  $('#gymPrev').onclick = () => { state.gymCal = new Date(y, m - 1, 1); renderGym(view); };
  $('#gymNext').onclick = () => { state.gymCal = new Date(y, m + 1, 1); renderGym(view); };
  $$('.day', view).forEach(b => b.onclick = () => { state.gymDay = b.dataset.date; renderGym(view); });
  if (state.gymDay) bindGymPanel(view);
}
function gymMealRow(m) {
  m = m || {};
  return `<div class="meal-row" data-id="${esc(m.id || '')}">
    <label class="f">meal<input class="m-name" value="${esc(m.name || '')}" placeholder="eggs and rice"></label>
    <label class="f">time<input class="m-time" type="time" value="${esc(m.time || '')}"></label>
    <label class="f">calories<input class="m-cal" inputmode="decimal" value="${m.calories ?? ''}"></label>
    <label class="f">protein<input class="m-pro" inputmode="decimal" value="${m.protein ?? ''}"></label>
    <button type="button" class="btn ghost sm m-del">delete</button>
  </div>`;
}
function gymPanel(date) {
  const row = state.gym.find(g => g.date === date) || { date, hours: '', start: '', end: '', notes: '', meals: [] };
  const hours = row.hours == null || row.hours === '' ? '' : row.hours;
  return `<div class="card">
    <div class="kicker">// ${esc(date)}</div>
    <h2 style="margin-top:8px">Log the day.</h2>
    <div class="form-grid" style="grid-template-columns:repeat(3,1fr)">
      <label class="f">hours<input id="gHours" inputmode="decimal" value="${esc(hours)}" placeholder="1.5"></label>
      <label class="f">start<input id="gStart" type="time" value="${esc(row.start || '')}"></label>
      <label class="f">end<input id="gEnd" type="time" value="${esc(row.end || '')}"></label>
    </div>
    <div class="tiny muted" style="margin:8px 0 18px">Start and end fill the hours.</div>
    <div class="kicker">meals</div>
    <div id="gMeals" style="margin-top:12px">${(row.meals || []).map(gymMealRow).join('')}</div>
    <button type="button" class="btn sm" id="gAddMeal">Add meal</button>
    <label class="f" style="margin-top:18px">notes<textarea id="gNotes" rows="3">${esc(row.notes || '')}</textarea></label>
    <div class="row" style="margin-top:18px"><button type="button" class="btn primary" id="gSave">Save day</button></div>
  </div>`;
}
function readGymMeals(root) {
  return $$('.meal-row', root).map(row => ({
    id: row.dataset.id,
    name: $('.m-name', row).value,
    time: $('.m-time', row).value,
    calories: $('.m-cal', row).value,
    protein: $('.m-pro', row).value,
  }));
}
function bindGymPanel(view) {
  const fillHours = () => {
    const start = $('#gStart').value, end = $('#gEnd').value;
    if (!start || !end) return;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    let mins = (eh * 60 + em) - (sh * 60 + sm);
    if (mins < 0) mins += 24 * 60;
    $('#gHours').value = String(Math.round((mins / 60) * 100) / 100);
  };
  $('#gStart').oninput = fillHours;
  $('#gEnd').oninput = fillHours;
  $('#gAddMeal').onclick = () => { $('#gMeals').insertAdjacentHTML('beforeend', gymMealRow({})); };
  $('#gMeals').onclick = (e) => {
    const btn = e.target.closest('.m-del');
    if (btn) btn.closest('.meal-row').remove();
  };
  $('#gSave').onclick = async () => {
    try {
      const saved = await gon.gym.save({
        date: state.gymDay,
        hours: $('#gHours').value,
        start: $('#gStart').value,
        end: $('#gEnd').value,
        notes: $('#gNotes').value,
        meals: readGymMeals(view),
      });
      state.gym = state.gym.filter(g => g.date !== state.gymDay);
      if (!saved.removed) state.gym.push(saved);
      toast('Gym day saved');
      renderGym(view);
    } catch (err) { toast(err.message || String(err)); }
  };
}
async function addRecap(date) {
  const paths = await gon.recap.pick();
  if (!paths || !paths.length) return;
  state.recaps = await gon.recap.add({ date, srcPaths: paths });
  go('calendar');
  toast('Recap added');
}

function renderErik(view) {
  const api = window.eriksChecklistApi;
  if (!api) { view.innerHTML = '<div class="empty">The checklist did not load.</div>'; return; }
  const pack = api.checklist;
  const checks = (state.erik && state.erik.checks) || {};
  const red = (state.erik && state.erik.red) || {};
  const verdict = api.verdict(checks);
  const toneCls = verdict === 'SKIP' ? 'neg' : verdict === 'A+' ? 'pos' : '';
  const redOn = api.redFlagOn(red);
  const scroll = view.scrollTop;
  const steps = pack.steps.map((step, index) => {
    const open = api.stepOpen(index, checks);
    const items = api.itemsOf(step);
    const done = items.filter(item => checks[api.itemKey(step.id, item.id)]).length;
    const body = step.groups
      ? step.groups.map(group => `<div class="step-group"><div class="kicker">${esc(group.title)}</div>${group.note ? `<div class="tiny muted" style="margin-top:6px">${esc(group.note)}</div>` : ''}${group.items.map(item => erikCheck(step, item, open, checks, api)).join('')}</div>`).join('')
      : items.map(item => erikCheck(step, item, open, checks, api)).join('');
    return `<section class="card step${open ? '' : ' locked'}" data-step="${esc(step.id)}">
      <div class="row between"><div class="kicker">step ${step.n} · ${esc(step.kicker)}${open ? '' : ' · [locked]'}</div><div class="kicker">${done}/${items.length}</div></div>
      <h2 style="margin-top:8px">${esc(step.title)}</h2>
      <div class="tiny muted" style="margin-bottom:8px">${esc(step.question)}</div>
      ${body}
    </section>`;
  }).join('');
  const reds = pack.redFlags.map(flag => `<button type="button" class="flag${red[flag.id] ? ' on' : ''}" data-flag="${esc(flag.id)}">${esc(flag.text)}</button>`).join('');
  const greens = pack.greenFlags.map(flag => `<div class="green-flag">${esc(flag.text)}</div>`).join('');
  const rules = pack.rules.map(rule => `<li>${esc(rule)}</li>`).join('');
  view.innerHTML = `<div class="page-head"><div><div class="kicker">// ${esc(pack.subtitle.toLowerCase())}</div><h1>${esc(pack.title)}.</h1><div class="sub">Never move on until the current step is fully present. No objective or no framework is a skip.</div></div>
    <div class="row"><button type="button" class="btn sm" id="erikSource">Source</button><button type="button" class="btn sm" id="erikReset">Reset</button></div></div>
    <div class="verdict"><div class="kicker">verdict</div><b class="${toneCls}">${esc(verdict)}</b>${redOn ? '<div class="warn mono">[red flag] a toggled red flag means don\'t trade</div>' : ''}</div>
    ${steps}
    <div class="grid-2 flag-grid" style="margin-top:8px">
      <div class="card"><div class="kicker">don\'t trade · low probability</div><h2 style="margin-top:8px">Red flags</h2>${reds}</div>
      <div class="card"><div class="kicker">high probability</div><h2 style="margin-top:8px">Green flags</h2>${greens}</div>
    </div>
    <div class="card" style="margin-top:16px"><div class="kicker">reference</div><h2 style="margin-top:8px">Key rules</h2><ul>${rules}</ul></div>
    <div class="card" style="margin-top:16px"><div class="kicker">probabilities</div><p style="margin:10px 0 0">${esc(pack.probabilities)}</p></div>`;
  view.scrollTop = scroll;
  $('#erikSource').onclick = () => gon.app.openExternal(pack.source);
  $('#erikReset').onclick = () => { state.erik = { checks: {}, red: {} }; renderErik(view); saveErik(); };
  view.onclick = (e) => {
    const check = e.target.closest('.check');
    if (check && !check.closest('.step.locked')) {
      state.erik = { checks: flipBool(checks, check.dataset.key), red: { ...red } };
      renderErik(view);
      saveErik();
      return;
    }
    const flag = e.target.closest('.flag');
    if (flag) {
      state.erik = { checks: { ...checks }, red: flipBool(red, flag.dataset.flag) };
      renderErik(view);
      saveErik();
    }
  };
}
function erikCheck(step, item, open, checks, api) {
  const key = api.itemKey(step.id, item.id);
  const on = checks[key] ? ' on' : '';
  return `<button type="button" class="check${on}" data-key="${esc(key)}" ${open ? '' : 'tabindex="-1"'}><span class="box"></span><span>${esc(item.text)}</span></button>`;
}
function flipBool(map, key) {
  const next = { ...map };
  if (next[key]) delete next[key];
  else next[key] = true;
  return next;
}
function saveErik() {
  gon.erik.save(state.erik).catch(err => toast(err.message || String(err)));
}
function renderPlaybook(view) {
  const cards = state.playbook.map(p => {
    const logs = filteredLogs().filter(l => (l.setup || '').toLowerCase() === p.name.toLowerCase());
    const rep = math.report(logs);
    return `<div class="card"><div class="row between"><h2>${esc(p.name)}</h2><button type="button" class="btn sm" data-edit="${esc(p.id)}">Edit</button></div>
      <div class="tiny muted">${logs.length} trades · <span class="${tone(rep.net)}">${money(rep.net)}</span> · win ${rep.winRate == null ? '—' : rep.winRate + '%'}</div>
      <p>${esc(p.notes || '')}</p>
      <ul>${(p.rules || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>`;
  }).join('');
  view.innerHTML = `<div class="page-head"><div><h1>Playbook</h1><div class="sub">Setups and the stats behind them</div></div><button type="button" class="btn primary" id="addPlay">New setup</button></div><div class="grid-2">${cards}</div>`;
  $('#addPlay').onclick = () => editPlay(null);
  $$('[data-edit]', view).forEach(b => b.onclick = () => editPlay(state.playbook.find(p => p.id === b.dataset.edit)));
}
function editPlay(existing) {
  const p = existing || { name: '', notes: '', rules: [] };
  $('#modal').hidden = false;
  $('#modal').innerHTML = `<div class="sheet"><h1 style="font-size:18px">${existing ? 'Edit setup' : 'New setup'}</h1>
    <label class="f">Name<input id="pName" value="${esc(p.name)}"></label>
    <label class="f">Rules, one per line<textarea id="pRules" rows="5">${esc((p.rules || []).join('\n'))}</textarea></label>
    <label class="f">Notes<textarea id="pNotes" rows="3">${esc(p.notes || '')}</textarea></label>
    <div class="row" style="margin-top:10px"><button type="button" class="btn primary" id="pSave">Save</button><button type="button" class="btn ghost" id="pCancel">Cancel</button>${existing ? '<button type="button" class="btn danger" id="pDel">Delete</button>' : ''}</div></div>`;
  const close = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; };
  $('#pCancel').onclick = close;
  $('#pSave').onclick = async () => {
    const saved = await gon.playbook.save({ id: existing && existing.id, name: $('#pName').value, rules: $('#pRules').value, notes: $('#pNotes').value });
    const i = state.playbook.findIndex(x => x.id === saved.id);
    if (i >= 0) state.playbook[i] = saved; else state.playbook.push(saved);
    close(); go('playbook');
  };
  const del = $('#pDel');
  if (del) del.onclick = async () => { state.playbook = await gon.playbook.remove(existing.id); close(); go('playbook'); };
}

function renderJournal(view) {
  const date = state.journalDate || math.todayKey();
  const day = state.days.find(d => d.date === date) || { date };
  const logs = filteredLogs().filter(l => l.date === date);
  view.innerHTML = `<div class="page-head"><div><h1>Daily journal</h1><div class="sub">Plan, then review</div></div><input id="jDate" type="date" value="${esc(date)}" style="width:auto"></div>
    <div class="grid-2">
      <div class="card"><h2>Pre-market</h2>
        <label class="f">Bias<textarea id="jBias" rows="3">${esc(day.bias || '')}</textarea></label>
        <label class="f">Key levels<textarea id="jLevels" rows="3">${esc(day.levels || '')}</textarea></label>
        <label class="f">News<textarea id="jNews" rows="2">${esc(day.news || '')}</textarea></label>
      </div>
      <div class="card"><h2>Review</h2>
        <label class="f">What happened<textarea id="jReview" rows="4">${esc(day.review || '')}</textarea></label>
        <div class="form-grid" style="grid-template-columns:repeat(4,1fr)">
          <label class="f">Mood<select id="jMood">${scoreOpts(day.mood)}</select></label>
          <label class="f">Sleep<select id="jSleep">${scoreOpts(day.sleep)}</select></label>
          <label class="f">Discipline<select id="jDisc">${scoreOpts(day.discipline)}</select></label>
          <label class="f">Grade<select id="jGrade">${['', 'A', 'B', 'C', 'D', 'F'].map(g => `<option ${day.grade === g ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
        </div>
        <div class="tiny muted" style="margin-top:8px">${logs.length} trades · <span class="${tone(math.report(logs).net)}">${money(math.report(logs).net)}</span></div>
        <button type="button" class="btn primary" id="jSave" style="margin-top:10px">Save day</button>
      </div>
    </div>`;
  $('#jDate').onchange = () => { state.journalDate = $('#jDate').value; renderJournal(view); };
  $('#jSave').onclick = async () => {
    const saved = await gon.days.save({
      date: $('#jDate').value, bias: $('#jBias').value, levels: $('#jLevels').value, news: $('#jNews').value,
      review: $('#jReview').value, mood: $('#jMood').value, sleep: $('#jSleep').value, discipline: $('#jDisc').value, grade: $('#jGrade').value,
    });
    state.days = state.days.filter(d => d.date !== saved.date).concat(saved);
    toast('Day saved');
  };
}
function scoreOpts(cur) {
  return ['', 1, 2, 3, 4, 5].map(n => `<option value="${n}" ${String(cur || '') === String(n) ? 'selected' : ''}>${n || '—'}</option>`).join('');
}

function renderEducation(view) {
  const mentors = state.settings?.eduMentors || [];
  view.innerHTML = `<div class="page-head"><div><h1>Education</h1><div class="sub">Lessons by mentor</div></div><button type="button" class="btn primary" id="eduAdd">Add video</button></div>
    <div class="grid-3">${state.education.map(v => `<button type="button" class="card" data-edu="${v.id}" style="text-align:left"><div class="tiny">${esc(v.mentor || 'Unsorted')}</div><b>${esc(v.title)}</b><div class="tiny muted">${esc(v.date || '')}</div></button>`).join('') || '<div class="empty">No lessons yet.</div>'}</div>`;
  $('#eduAdd').onclick = () => eduForm(null);
  $$('[data-edu]', view).forEach(b => b.onclick = () => eduForm(state.education.find(v => v.id === b.dataset.edu)));
}
function eduForm(existing) {
  const v = existing || {};
  const opts = (state.settings.eduMentors || []).map(m => `<option ${m.name === v.mentor ? 'selected' : ''}>${esc(m.name)}</option>`).join('');
  $('#modal').hidden = false;
  $('#modal').innerHTML = `<div class="sheet"><h1 style="font-size:18px">${existing ? 'Lesson' : 'Add a lesson'}</h1>
    <label class="f">Title<input id="eTitle" value="${esc(v.title || '')}"></label>
    <label class="f">Mentor<select id="eMentor"><option value="">Unsorted</option>${opts}</select></label>
    <label class="f">Link<input id="eUrl" value="${esc(v.url || '')}" placeholder="https://"></label>
    <div class="row"><button type="button" class="btn sm" id="ePick">Choose a video file</button><span class="tiny muted" id="eFile">${v.file ? 'File attached' : ''}</span></div>
    <label class="f">Notes<textarea id="eNotes" rows="3">${esc(v.notes || '')}</textarea></label>
    <div class="row" style="margin-top:8px"><button class="btn primary" id="eSave" type="button">Save</button><button class="btn ghost" id="eCancel" type="button">Cancel</button></div></div>`;
  let src = null;
  const close = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; };
  $('#eCancel').onclick = close;
  $('#ePick').onclick = async () => { src = await gon.edu.pick(); if (src) $('#eFile').textContent = src.split(/[/\\]/).pop(); };
  $('#eSave').onclick = async () => {
    const payload = { title: $('#eTitle').value, mentor: $('#eMentor').value, url: $('#eUrl').value, notes: $('#eNotes').value, date: math.todayKey() };
    try {
      let saved;
      if (existing) saved = await gon.edu.update(existing.id, payload);
      else { if (src) payload.srcPath = src; saved = await gon.edu.create(payload); }
      state.education = existing ? state.education.map(x => x.id === saved.id ? saved : x) : [saved, ...state.education];
      close(); go('education');
    } catch (err) { toast(err.message || String(err)); }
  };
}

function renderMotivation(view) {
  view.innerHTML = `<div class="page-head"><div><h1>Motivation</h1><div class="sub">Quotes and videos</div></div>
    <div class="row"><button type="button" class="btn" id="addQuote">Quote</button><button type="button" class="btn primary" id="addVid">Video</button></div></div>
    <div class="grid-3">${state.motivation.map(m => `<div class="card"><div>${m.kind === 'quote' ? esc(m.text) : esc(m.title)}</div><div class="tiny muted">${m.author ? '— ' + esc(m.author) : esc(m.kind)}${m.pinned ? ' · pinned' : ''}</div>
      <button type="button" class="btn sm" data-pin="${m.id}">${m.pinned ? 'Unpin' : 'Pin'}</button></div>`).join('') || '<div class="empty">Nothing saved yet.</div>'}</div>`;
  $('#addQuote').onclick = () => motiveForm('quote');
  $('#addVid').onclick = () => motiveForm('video');
  $$('[data-pin]', view).forEach(b => b.onclick = async () => {
    const m = state.motivation.find(x => x.id === b.dataset.pin);
    const saved = await gon.motivation.update(m.id, { pinned: !m.pinned });
    state.motivation = state.motivation.map(x => x.id === saved.id ? saved : x);
    go('motivation');
  });
}
function motiveForm(kind) {
  $('#modal').hidden = false;
  $('#modal').innerHTML = `<div class="sheet"><h1 style="font-size:18px">${kind === 'quote' ? 'New quote' : 'New video'}</h1>
    ${kind === 'quote' ? '<label class="f">Quote<textarea id="mText" rows="3"></textarea></label><label class="f">Author<input id="mAuthor"></label>' : '<label class="f">Title<input id="mTitle"></label><label class="f">Link<input id="mUrl" placeholder="https://"></label><button type="button" class="btn sm" id="mPick">Choose a file</button>'}
    <div class="row" style="margin-top:8px"><button class="btn primary" id="mSave" type="button">Save</button><button class="btn ghost" id="mCancel" type="button">Cancel</button></div></div>`;
  let src = null;
  const close = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; };
  $('#mCancel').onclick = close;
  const pick = $('#mPick');
  if (pick) pick.onclick = async () => { src = await gon.motivation.pick(); };
  $('#mSave').onclick = async () => {
    const payload = kind === 'quote'
      ? { kind, text: $('#mText').value, author: $('#mAuthor').value, pinned: false }
      : { kind, title: $('#mTitle').value || 'Video', url: $('#mUrl').value, pinned: false };
    try {
      if (src) payload.srcPath = src;
      const saved = await gon.motivation.create(payload);
      state.motivation.push(saved);
      close(); go('motivation');
    } catch (err) { toast(err.message || String(err)); }
  };
}

function renderAccounts(view) {
  const cards = state.accounts.map(a => {
    const prop = math.propStatus(a, state.logs);
    return `<div class="card"><div class="row between"><h2>${esc(a.name)}</h2><span class="tiny muted">${esc(a.broker || a.kind)}</span></div>
      ${propHtml(a, prop)}
      <div class="form-grid" style="margin-top:8px">
        <label class="f">Balance<input data-k="balance" data-id="${a.id}" value="${a.balance}"></label>
        <label class="f">Daily loss<input data-k="dailyLoss" data-id="${a.id}" value="${a.dailyLoss || ''}"></label>
        <label class="f">Trailing DD<input data-k="trailingDrawdown" data-id="${a.id}" value="${a.trailingDrawdown || ''}"></label>
        <label class="f">Profit target<input data-k="profitTarget" data-id="${a.id}" value="${a.profitTarget || ''}"></label>
        <label class="f">Consistency (0-1)<input data-k="consistency" data-id="${a.id}" value="${a.consistency || ''}"></label>
      </div>
      <button type="button" class="btn sm" data-save="${a.id}" style="margin-top:8px">Save</button>
    </div>`;
  }).join('');
  view.innerHTML = `<div class="page-head"><div><h1>Accounts</h1><div class="sub">Prop rules and personal balances</div></div><button type="button" class="btn primary" id="addAcct">Add account</button></div><div class="grid-2">${cards}</div>`;
  $$('[data-save]', view).forEach(b => b.onclick = async () => {
    const id = b.dataset.save;
    const acct = { ...state.accounts.find(a => a.id === id) };
    $$('[data-id="' + id + '"]', view).forEach(input => { acct[input.dataset.k] = input.value; });
    const saved = await gon.accounts.save(acct);
    state.accounts = state.accounts.map(a => a.id === saved.id ? saved : a);
    toast('Account saved');
    go('accounts');
  });
  $('#addAcct').onclick = async () => {
    const saved = await gon.accounts.save({ name: 'New account', kind: 'personal', balance: 0 });
    state.accounts.push(saved);
    go('accounts');
  };
}

const SAMPLE_CSV = 'date,time,symbol,side,qty,entry price,exit price,pnl,fees,setup\n2026-11-10,09:35,MNQ,Buy,2,21450.00,21470.00,76,4,GxT\n2026-11-10,13:05,MES,Sell,1,5800,5792,38,2.5,Accurate Trades\n';
function renderImport(view) {
  if (!state.importText) state.importText = SAMPLE_CSV;
  const parsed = math.parseCsv(state.importText);
  if (!state.importMap) state.importMap = math.suggestMap(parsed.headers);
  const fields = math.CSV_FIELDS.map(f => `<label class="f">${f}<select data-map="${f}">${[''].concat(parsed.headers).map(h => `<option ${state.importMap[f] === h ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label>`).join('');
  const preview = parsed.rows.slice(0, 4).map(r => `<tr>${parsed.headers.slice(0, 6).map(h => `<td>${esc(r[h])}</td>`).join('')}</tr>`).join('');
  view.innerHTML = `<div class="page-head"><div><h1>Import</h1><div class="sub">Tradovate or TopstepX CSV. Map the columns, then import. Existing trades stay.</div></div>
    <div class="row"><button type="button" class="btn" id="csvOpen">Open CSV</button><button type="button" class="btn primary" id="csvGo">Import rows</button></div></div>
    <label class="f">Account<select id="csvAcct">${state.accounts.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></label>
    <div class="form-grid">${fields}</div>
    <div class="table-wrap" style="margin-top:12px"><table><thead><tr>${parsed.headers.slice(0, 6).map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${preview}</tbody></table></div>
    <label class="f" style="margin-top:12px">CSV<textarea id="csvText" rows="6">${esc(state.importText)}</textarea></label>`;
  $$('[data-map]', view).forEach(sel => sel.onchange = () => { state.importMap[sel.dataset.map] = sel.value; });
  $('#csvText').onchange = () => { state.importText = $('#csvText').value; state.importMap = null; renderImport(view); };
  $('#csvOpen').onclick = async () => {
    const text = await gon.csv.open();
    if (!text) return;
    state.importText = text;
    state.importMap = null;
    renderImport(view);
  };
  $('#csvGo').onclick = async () => {
    const parsedNow = math.parseCsv($('#csvText').value);
    const map = {};
    $$('[data-map]').forEach(sel => map[sel.dataset.map] = sel.value);
    const { trades, errors } = math.applyCsvMap(parsedNow.rows, map, $('#csvAcct').value);
    let n = 0;
    for (const t of trades) {
      try { const saved = await gon.logs.create(t); state.logs.unshift(saved); n++; }
      catch (err) { console.log('[import]', err && err.message || err); }
    }
    toast('Imported ' + n + ' trades' + (errors.length ? ' · ' + errors.length + ' skipped' : ''));
    go('trades');
  };
}

function renderSettings(view) {
  const s = state.settings || { profile: {}, themeSong: {}, goals: {}, rules: [] };
  view.innerHTML = `<div class="page-head"><div><h1>Settings</h1><div class="sub">Stored on this computer</div></div></div>
    <div class="grid-2">
      <div class="card"><h2>Profile</h2>
        <label class="f">Name<input id="sName" value="${esc(s.profile.name || '')}"></label>
        <label class="f">Handle<input id="sHandle" value="${esc(s.profile.handle || '')}"></label>
        <label class="f">Account label<input id="sAcct" value="${esc(s.profile.account || '')}"></label>
        <label class="f">Max trades / day<input id="sMax" inputmode="decimal" value="${esc(s.goals.maxTrades || 3)}"></label>
      </div>
      <div class="card"><h2>Rules</h2>
        <label class="f">One per line<textarea id="sRules" rows="6">${esc((s.rules || []).join('\n'))}</textarea></label>
        <h2 style="margin-top:12px">Theme song</h2>
        <label class="row"><input type="checkbox" id="sSong" ${s.themeSong.enabled !== false ? 'checked' : ''}> Play when the app opens</label>
        <div class="tiny muted" id="songName">${esc(s.themeSong.name || 'No file. A short chime plays instead.')}</div>
        <div class="row"><button type="button" class="btn sm" id="pickSong">Choose audio</button><button type="button" class="btn sm ghost" id="clearSong">Remove</button></div>
      </div>
    </div>
    <div class="row" style="margin-top:12px"><button type="button" class="btn primary" id="saveSettings">Save</button><button type="button" class="btn" id="openData">Open data folder</button><span class="tiny muted" id="ver"></span></div>`;
  $('#saveSettings').onclick = async () => {
    state.settings = await gon.settings.save({
      profile: { name: $('#sName').value.trim(), handle: $('#sHandle').value.trim(), account: $('#sAcct').value.trim() },
      rules: $('#sRules').value.split('\n'),
      goals: { maxTrades: $('#sMax').value },
      themeSong: { enabled: $('#sSong').checked },
    });
    toast('Saved');
  };
  $('#pickSong').onclick = async () => { const s2 = await gon.song.pick(); if (s2) { state.settings = s2; toast('Theme song saved'); go('settings'); } };
  $('#clearSong').onclick = async () => { state.settings = await gon.song.clear(); go('settings'); };
  $('#openData').onclick = () => gon.app.openDataDir();
  gon.app.version().then(v => { const el = $('#ver'); if (el) el.textContent = 'v' + v; }).catch(() => {});
}

async function exportCsv() {
  const ok = await gon.csv.save(math.toCsv(filteredLogs()));
  if (ok) toast('Exported');
}

function openPalette() {
  const items = PAGES.map(([id, label]) => ({ id, label })).concat([
    { id: 'new', label: 'Log a trade' },
    { id: 'theme', label: 'Toggle light and dark' },
    { id: 'import', label: 'Import CSV' },
  ]);
  $('#palette').hidden = false;
  const draw = () => {
    const q = $('#paletteQ').value.trim().toLowerCase();
    const list = items.filter(i => i.label.toLowerCase().includes(q));
    $('#paletteList').innerHTML = list.map((i, n) => `<button type="button" data-id="${i.id}" class="${n === 0 ? 'on' : ''}">${esc(i.label)}</button>`).join('');
    $$('#paletteList button').forEach(b => b.onclick = () => runPalette(b.dataset.id));
  };
  $('#paletteQ').value = '';
  $('#paletteQ').oninput = draw;
  $('#paletteQ').onkeydown = (e) => {
    if (e.key === 'Enter') { const first = $('#paletteList button'); if (first) runPalette(first.dataset.id); }
    if (e.key === 'Escape') closePalette();
  };
  draw();
  $('#paletteQ').focus();
}
function closePalette() { $('#palette').hidden = true; }
function runPalette(id) {
  closePalette();
  if (id === 'new') openTradeForm(null);
  else if (id === 'theme') toggleTheme();
  else go(id);
}
async function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  state.settings = await gon.settings.save({ theme: next });
}
function applyTheme(choice) {
  const dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
function playOpenSong() {
  try {
    const song = state.settings && state.settings.themeSong;
    if (!song || song.enabled === false) return;
    let url = '';
    if (song.file && typeof themeSongFileUrl === 'function') {
      try { url = themeSongFileUrl(song.file); } catch (e) { console.log('[theme-song]', e.message || e); url = ''; }
    }
    if (url) {
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, Number(song.volume) || 0.7));
      audio.play().catch(err => console.log('[theme-song]', err && err.name));
      return;
    }
    const ctx = new AudioContext();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 660; o.type = 'sine'; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    o.start(); o.stop(ctx.currentTime + 0.5);
  } catch (err) { console.log('[theme-song]', err && err.message || err); }
}
function paintSession() {
  try {
    if (typeof tradingSessions !== 'function') return;
    const status = tradingSessions(new Date());
    const names = status.sessions.filter(s => s.active).map(s => s.name);
    const clock = $('#topClock');
    if (clock) clock.textContent = 'time ' + new Date().toLocaleTimeString('en-GB', { hour12: false });
    const el = $('#topSession');
    if (el) el.textContent = status.closed ? '[market closed]' : '[' + (names.join(' · ') || 'between sessions').toLowerCase() + ']';
  } catch (err) { console.log('[clock]', err && err.message || err); }
}

$('#newTradeBtn').onclick = () => openTradeForm(null);
$('#themeBtn').onclick = toggleTheme;
$('#searchBtn').onclick = () => { state.q = ''; go('trades'); const q = $('#tradeQ'); if (q) q.focus(); };
$('#acctBtn').onclick = () => {
  const ids = ['all', ...state.accounts.map(a => a.id)];
  const i = ids.indexOf(state.accountId);
  state.accountId = ids[(i + 1) % ids.length];
  go(state.page);
};
$('#palette').addEventListener('click', (e) => { if (e.target.id === 'palette') closePalette(); });
document.addEventListener('keydown', (e) => {
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement && document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'w') { e.preventDefault(); gon.app.minimize(); return; }
  if (e.key === 'Escape') {
    if (!$('#palette').hidden) { closePalette(); return; }
    if (!$('#modal').hidden) { $('#modal').hidden = true; $('#modal').innerHTML = ''; return; }
    if (state.detail) { state.detail = null; $$('.drawer').forEach(n => n.remove()); return; }
    gon.app.minimize();
    return;
  }
  if (typing) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); openTradeForm(null); }
  if (e.key === '/') { e.preventDefault(); $('#searchBtn').click(); }
});

window.cj = {
  go,
  openFirst() { const id = state.logs[0] && state.logs[0].id; if (id) openTrade(id); },
  openForm() { openTradeForm(null); },
};

(async function boot() {
  try {
    state.settings = await gon.settings.get();
    applyTheme(state.settings.theme || 'light');
    const [logs, accounts, playbook, days, gym, education, motivation, recaps, erik, checklist, conceptShots, playbookNotes] = await Promise.all([
      gon.logs.list(), gon.accounts.list(), gon.playbook.list(), gon.days.list(), gon.gym.list(), gon.edu.list(), gon.motivation.list(), gon.recap.list(), gon.erik.get(),
      gon.checklist.list(), gon.concept.list(), gon.playbookNotes.get(),
    ]);
    state.logs = logs; state.accounts = accounts; state.playbook = playbook; state.days = days; state.gym = gym;
    state.erik = erik && erik.checks ? erik : { checks: {}, red: {} };
    state.checklist = checklist || []; state.conceptShots = conceptShots || []; state.playbookNotes = playbookNotes || { text: '' };
    state.education = education; state.motivation = motivation; state.recaps = recaps;
    gon.app.version().then(v => { const el = $('#sideVer'); if (el) el.textContent = 'v' + v; }).catch(() => {});
    gon.updater.onStatus(s => { state.update = s; const pill = $('#updatePill'); if (pill) pill.hidden = s.status !== 'ready'; });
    gon.updater.state().then(s => { if (s && s.status === 'ready') $('#updatePill').hidden = false; }).catch(() => {});
    $('#updateRestart').onclick = () => { if (state.update.status === 'ready') gon.updater.install(); };
    paintSession();
    setInterval(paintSession, 1000);
    playOpenSong();
    go(params.get('tab') || 'home');
  } catch (err) {
    console.log('[renderer] boot', err && err.stack || err);
    $('#view').innerHTML = `<div class="empty">The journal could not finish opening. The error was logged. Your files were not deleted.</div>`;
  }
})();
