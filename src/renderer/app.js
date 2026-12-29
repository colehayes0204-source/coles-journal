'use strict';
window.addEventListener('error', (ev) => console.log('[renderer]', ev.message, ev.filename, ev.lineno));
window.addEventListener('unhandledrejection', (ev) => console.log('[renderer] rejection', ev.reason && (ev.reason.stack || ev.reason.message) || ev.reason));

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const math = window.journalMathApi;
const desk = window.deskMathApi;
const book = window.accuratePlaybookApi;
const cash = window.cashMathApi;
const PAGES = [['title', 'Title'], ['today', 'Today'], ['log', 'Log'], ['accounts', 'Accounts'], ['education', 'Education'], ['rules', 'My Rules'], ['settings', 'Settings']];
const SUGGESTED = [
  { text: 'Max two trades a day.', source: 'Accurate Tradez, M 12:33' },
  { text: 'Only trade a one-sided market with a clear bias.', source: 'Accurate Tradez, M 13:06' },
  { text: 'No sequence, no trade.', source: 'Accurate Tradez, M 14:14' },
  { text: 'Demand SMT and a V-shape at the entry.', source: 'Accurate Tradez, M 14:14' },
  { text: 'If wrong twice, stop for the day.', source: 'Accurate Tradez, M 12:33' },
];
const GATES = ['onesided', 'hunt'];
const state = { page: 'title', logs: [], flow: [], rules: [], notes: { text: '' }, shots: [], settings: null, fresh: null, cal: null, logDay: '', accounts: [], expenses: [], payouts: [], fees: [], logAccount: 'all', lesson: 0, backupAccounts: false, todayFocus: '', seenRule: null, seenWin: null, seenMonth: null, streakCue: '' };
const params = new URLSearchParams(location.search);

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 1600);
}
function today() { return desk.nyParts(new Date()).ymd; }
function flowOn(date) { return state.flow.find(d => d.date === date) || { date, answers: {}, prepDone: false, noTrade: false, reviewDone: false, reviewNote: '' }; }
function tradesOn(date) { return state.logs.filter(t => t.date === date); }
function money(n) {
  if (n == null || Number.isNaN(n)) return '—';
  const v = Number(n);
  return (v < 0 ? '-' : v > 0 ? '+' : '') + '$' + Math.abs(v).toLocaleString(undefined, { maximumFractionDigits: 2 });
}
function pnlClass(n) { return n > 0 ? 'up' : n < 0 ? 'down' : ''; }
function cashMoney(n) {
  const v = Number(n) || 0;
  return (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString(undefined, { maximumFractionDigits: 2 });
}
function prepFailed(day) { return GATES.some(id => day.answers && day.answers[id] === 'no'); }
function failedGates(day) { return book.CHECKLIST.filter(step => GATES.includes(step.id) && day.answers && day.answers[step.id] === 'no'); }

function motionMode() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'off';
  const mode = (state.settings && state.settings.motion) || 'full';
  return mode === 'calm' || mode === 'off' ? mode : 'full';
}
function applyMotion() { document.body.dataset.motion = motionMode(); }
function currentAccounts() { return state.accounts.filter(a => a.current); }
function moveNavInk() {
  const nav = $('#nav');
  const ink = $('#navInk');
  const on = nav && nav.querySelector('button.on');
  if (!nav || !ink || !on) return;
  const nr = nav.getBoundingClientRect();
  const br = on.getBoundingClientRect();
  ink.style.width = Math.max(0, br.width) + 'px';
  ink.style.transform = 'translateX(' + Math.max(0, br.left - nr.left) + 'px)';
}
function renderNav() {
  const nav = $('#nav');
  const ink = $('#navInk');
  nav.innerHTML = PAGES.map(([id, label]) => `<button type="button" data-go="${id}" class="${state.page === id ? 'on' : ''}">${label}</button>`).join('');
  if (ink) nav.appendChild(ink);
  else nav.insertAdjacentHTML('beforeend', '<i id="navInk" aria-hidden="true"></i>');
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  moveNavInk();
  requestAnimationFrame(moveNavInk);
  setTimeout(moveNavInk, 40);
}
function go(page) {
  state.page = PAGES.some(p => p[0] === page) ? page : 'title';
  if (state.page !== 'today') state.todayFocus = '';
  document.body.classList.toggle('on-title', state.page === 'title');
  renderNav();
  const view = $('#view');
  view.classList.remove('enter');
  try { renderPage(view); }
  catch (err) { console.log('[renderer] page', err && err.stack || err); view.innerHTML = '<div class="card">This screen hit an error. It was logged.</div>'; }
  void view.offsetWidth;
  view.classList.add('enter');
  stagger(view);
}
function renderPage(view) {
  if (state.page === 'title') renderTitle(view);
  else if (state.page === 'today') renderToday(view);
  else if (state.page === 'log') renderLog(view);
  else if (state.page === 'accounts') renderAccounts(view);
  else if (state.page === 'education') renderEducation(view);
  else if (state.page === 'rules') renderRules(view);
  else renderSettings(view);
}

function countUp(el, value, suffix, from) {
  if (!el) return;
  const startVal = Number.isFinite(from) ? from : 0;
  if (motionMode() === 'off' || !Number.isFinite(value)) { el.textContent = (Number.isFinite(value) ? value : '—') + (suffix || ''); return; }
  const start = performance.now();
  const dur = motionMode() === 'calm' ? 360 : 720;
  el.textContent = startVal + (suffix || '');
  const tick = (now) => {
    const t = Math.min(1, (now - start) / dur);
    const raw = startVal + (value - startVal) * t;
    const shown = Number.isInteger(startVal) && Number.isInteger(value) ? Math.round(raw) : Math.round(raw * 100) / 100;
    el.textContent = shown + (suffix || '');
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function stagger(root) {
  if (motionMode() === 'off') return;
  $$('.card, .stat, .step-card, .acct-chip, tr.click', root).forEach((el, i) => {
    el.style.animationDelay = (motionMode() === 'calm' ? 0 : Math.min(i, 8) * 0.03) + 's';
    el.classList.add('rise-in');
  });
}

function nextAction() {
  const date = today();
  const day = flowOn(date);
  if (!day.prepDone) return { label: 'Start the checklist', page: 'today' };
  if (prepFailed(day) || day.noTrade) {
    if (!day.reviewDone) return { label: 'Review the day', page: 'today' };
    return { label: 'Day closed', page: 'today' };
  }
  if (!tradesOn(date).length) return { label: 'Log a trade', page: 'log', form: true };
  if (!day.reviewDone) return { label: 'Review the day', page: 'today' };
  return { label: 'Day closed', page: 'today' };
}

function streakMarks() {
  const todayKey = today();
  const marks = [];
  let cursor = todayKey;
  for (let i = 0; i < 40 && marks.length < 14; i++) {
    if (desk.isMarketDay(cursor)) {
      const day = state.flow.find(d => d.date === cursor);
      const trades = tradesOn(cursor);
      const ok = day && day.reviewDone && (trades.length ? trades.every(t => t.followedPlan === true) : true);
      marks.push({ date: cursor, mark: ok ? 'on' : 'miss' });
    }
    const [y, m, d] = cursor.split('-').map(Number);
    const prev = new Date(Date.UTC(y, m - 1, d - 1));
    cursor = prev.toISOString().slice(0, 10);
  }
  return marks.reverse();
}
function streakChain() {
  const ordered = streakMarks();
  const lastOn = ordered.map((row, i) => row.mark === 'on' ? i : -1).filter(i => i >= 0).pop();
  return ordered.map((row, i) => `<span class="chain-day"><i class="${row.mark}${state.streakCue === 'up' && i === lastOn ? ' lit' : ''}"></i><em>${esc(row.date.slice(8))}</em></span>`).join('');
}
function renderTitle(view) {
  const rules = desk.ruleStreak(state.logs, state.flow);
  const wins = desk.winStreak(state.logs);
  const month = desk.monthReport(state.logs);
  const next = nextAction();
  const fresh = state.fresh || {};
  const currents = currentAccounts();
  const empty = !state.logs.length && !state.flow.length;
  if (state.seenRule != null && rules.current > state.seenRule) state.streakCue = 'up';
  else if (state.seenRule != null && rules.current < state.seenRule) state.streakCue = 'down';
  const glow = rules.current <= 0 ? '' : rules.current >= 6 ? 'lit breathe strong' : rules.current >= 3 ? 'lit breathe mid' : 'lit breathe';
  const lead = rules.current <= 0 ? '' : rules.current >= 6 ? 'alive strong' : rules.current >= 3 ? 'alive mid' : 'alive';
  const winGlow = wins.current <= 0 ? '' : 'quiet breathe';
  const winCard = wins.current <= 0 ? '' : ' quiet-alive';
  const cue = state.streakCue === 'up' ? ' flare' : state.streakCue === 'down' ? ' reset' : '';
  view.innerHTML = `<div class="title-screen">${fresh.status === 'failed' ? `<div class="term">The backup failed, so the old journal was left alone. ${esc(fresh.error || '')}</div>` : ''}
    <div class="title-head">
      <div class="kicker">Terminal · ${esc(today())}</div>
      <h1>Follow the plan.</h1>
      <p class="sub">${empty ? 'The journal is empty. Start with the checklist.' : 'Rule streak first. Then the day.'}</p>
    </div>
    <div class="title-core">
      <div class="term lead ${lead}">
        <div class="lead-board">
          <div class="lead-num">
            <div class="kicker">Rule streak</div>
            <b class="rule-num ${glow}${cue}" id="ruleN">0</b>
            <span>Best ${rules.best}</span>
            <span class="tiny">A broken rule resets it.</span>
          </div>
          <div class="lead-run">
            <div class="kicker">Last 14 market days</div>
            <div class="chain">${streakChain()}</div>
            <div class="lead-meta">
              <span>${esc(todayStageLabel())}</span>
              <span class="tiny">${rules.current ? 'A lit day is a finished rule day.' : 'No rule day in the current run.'}</span>
            </div>
          </div>
        </div>
      </div>
      <div class="term side${winCard}"><div class="kicker">Winning-day streak</div><b class="rule-num ${winGlow}" id="winN" style="font-size:40px">0</b><span>Best ${wins.best}. Days without trades do not count.</span><span class="side-foot tiny">${wins.current ? 'Trading days with net P&amp;L above zero.' : 'No winning day in the current run.'}</span></div>
      <div class="term side"><div class="kicker">Month R</div><b id="monthN">0</b><span>${month.counted} trade${month.counted === 1 ? '' : 's'} counted. ${month.flagged.length ? month.flagged.length + ' left out, no valid risk.' : 'New York month, valid risk only.'}</span><span class="side-foot tiny">${esc(month.month)}</span></div>
    </div>
    <div class="title-rail">
      <div class="term"><div class="kicker">Next</div><p>${esc(next.label)} · ${esc(todayStageLabel())} · ${esc(lastClosedLabel())}</p><button type="button" class="btn primary" id="nextBtn" style="margin-top:10px;align-self:flex-start">${esc(next.label)}</button></div>
      <div class="term"><div class="kicker">${currents.length > 1 ? 'Current accounts' : 'Account'}</div>
        ${currents.length ? `<div class="acct-strip">${currents.map(a => `<div class="acct-chip"><b>${esc(a.nickname)}</b><span class="tiny">${esc(a.stage)} · ${cashMoney(a.balance)}</span></div>`).join('')}</div>` : '<p>No current account</p>'}
      </div>
    </div>
    <p class="tiny title-note">A rule day counts when the review is done and every trade followed the rules. A no-trade day with a finished review counts. Weekends and market holidays never break a streak. Winning days are trading days with net P&amp;L above zero.</p></div>`;
  countUp($('#ruleN'), rules.current, '', state.seenRule == null ? 0 : state.seenRule);
  countUp($('#winN'), wins.current, '', state.seenWin == null ? 0 : state.seenWin);
  countUp($('#monthN'), month.r, 'R', state.seenMonth == null ? 0 : state.seenMonth);
  state.seenRule = rules.current;
  state.seenWin = wins.current;
  state.seenMonth = month.r;
  state.streakCue = '';
  $('#nextBtn').onclick = () => { if (next.form) openTrade(); else go(next.page); };
}

function todayStage() {
  const date = today();
  const day = flowOn(date);
  if (state.todayFocus) return state.todayFocus;
  if (!day.prepDone) return 'prep';
  if (prepFailed(day) || day.noTrade) return day.reviewDone ? 'review' : 'notrade';
  if (!tradesOn(date).length) return 'trade';
  if (!day.reviewDone) return 'log';
  return 'review';
}
function todayStageLabel() {
  const stage = todayStage();
  if (stage === 'prep') return 'Prep is still open.';
  if (stage === 'trade') return 'Prep is clear. Trade or stand aside.';
  if (stage === 'notrade') return 'No trade. Finish the review.';
  if (stage === 'log') return 'Trade logged. Review the day.';
  if (flowOn(today()).reviewDone) return 'Day closed.';
  return 'Review the day.';
}
function lastClosedLabel() {
  const closed = state.flow.filter(d => d.reviewDone).map(d => d.date).sort();
  const last = closed[closed.length - 1];
  if (!last) return 'No review yet.';
  const trades = tradesOn(last);
  if (!trades.length) return last + ' · no trade';
  const pnl = trades.reduce((s, t) => s + (math.tradePnl(t) || 0), 0);
  return last + ' · ' + money(pnl);
}
function renderToday(view) {
  const date = today();
  const day = flowOn(date);
  const failed = prepFailed(day);
  const stage = todayStage();
  const steps = book.CHECKLIST;
  const logged = tradesOn(date);
  const stepOn = { prep: 1, trade: 2, notrade: 2, log: 3, review: 4 }[stage] || 1;
  const unlocked = day.prepDone;
  view.innerHTML = `<div class="kicker">Today · ${esc(date)}</div><h1>The day.</h1>
    <div class="steps">
      <button type="button" class="step ${stepOn === 1 ? 'on' : ''}" data-stage="prep">1 · Prep</button>
      <button type="button" class="step ${stepOn === 2 ? 'on' : ''} ${unlocked ? '' : 'locked'}" data-stage="${failed || day.noTrade ? 'notrade' : 'trade'}" ${unlocked ? '' : 'disabled'}>2 · Trade or no trade</button>
      <button type="button" class="step ${stepOn === 3 ? 'on' : ''} ${unlocked && !failed && !day.noTrade ? '' : 'locked'}" data-stage="log" ${unlocked && !failed && !day.noTrade ? '' : 'disabled'}>3 · Log</button>
      <button type="button" class="step ${stepOn === 4 ? 'on' : ''} ${unlocked && (day.noTrade || failed || logged.length) ? '' : 'locked'}" data-stage="review" ${unlocked && (day.noTrade || failed || logged.length) ? '' : 'disabled'}>4 · Review</button>
    </div>
    ${stage === 'prep' ? `<div class="card">${steps.map((step, i) => `<div class="answer"><div><h2>${i + 1}. ${esc(step.title)}</h2><p class="tiny">${esc(step.detail)}</p></div>
      <div class="choice"><button type="button" data-step="${step.id}" data-ans="yes" class="${day.answers[step.id] === 'yes' ? 'on' : ''}">Yes</button><button type="button" data-step="${step.id}" data-ans="no" class="${day.answers[step.id] === 'no' ? 'on' : ''}">No</button></div></div>`).join('')}
      <div class="row" style="margin-top:16px"><button type="button" class="btn primary" id="finishPrep">Finish prep</button></div>
    </div>` : ''}
    ${stage === 'notrade' ? `<div class="card today-panel"><h2>No trade</h2><p>A required condition failed, or you marked no trade. Finish the review and the day still counts as following the plan.</p>
      <div class="today-grid">${failedGates(day).map(step => `<div class="term"><div class="kicker">Failed</div><h2>${esc(step.title)}</h2><p class="tiny">${esc(step.detail)}</p></div>`).join('') || `<div class="term"><div class="kicker">Marked</div><h2>No trade</h2><p class="tiny">Prep was clear. You stood aside.</p></div>`}</div>
      <button type="button" class="btn primary" id="toReview" style="margin-top:16px">Continue to review</button></div>` : ''}
    ${stage === 'trade' ? `<div class="card today-panel"><h2>Trade or no trade</h2><p>Prep is clear. Log the trade from the plan, or mark no trade if you stood aside.</p>
      <div class="today-grid">${book.CHECKLIST.filter(s => GATES.includes(s.id)).map(step => `<div class="term"><div class="kicker">Required</div><h2>${esc(step.title)}</h2><p class="tiny">${day.answers[step.id] === 'yes' ? 'Yes' : 'No'} · ${esc(step.detail)}</p></div>`).join('')}</div>
      <div class="row" style="margin-top:16px"><button type="button" class="btn primary" id="logFromPlan">Log a trade</button><button type="button" class="btn" id="markNo">No trade</button></div></div>` : ''}
    ${stage === 'log' ? `<div class="card today-panel"><h2>Log</h2><p>Today's trades. A trade taken before prep is marked off plan.</p>
      <table><thead><tr><th>Time</th><th>Market</th><th>Side</th><th>R</th><th>P&amp;L</th><th>Plan</th></tr></thead><tbody>
      ${logged.map(t => { const r = desk.validR(t); const pnl = math.tradePnl(t); return `<tr class="click" data-id="${esc(t.id)}"><td>${esc(t.time || '—')}</td><td>${esc(t.instrument)}</td><td>${esc(t.direction)}</td><td>${r == null ? '—' : r + 'R'}</td><td class="pnl ${pnlClass(pnl)}">${money(pnl)}</td><td>${t.followedPlan === true ? 'On plan' : 'Off plan'}</td></tr>`; }).join('') || '<tr><td colspan="6">No trade logged yet.</td></tr>'}
      </tbody></table>
      <div class="today-grid"><div class="term"><div class="kicker">Count</div><p>${logged.length} trade${logged.length === 1 ? '' : 's'} today</p></div><div class="term"><div class="kicker">Day P&amp;L</div><p class="pnl ${pnlClass(logged.reduce((s, t) => s + (math.tradePnl(t) || 0), 0))}">${money(logged.reduce((s, t) => s + (math.tradePnl(t) || 0), 0))}</p></div></div>
      <div class="row" style="margin-top:14px"><button type="button" class="btn" id="logFromPlan">Log another trade</button><button type="button" class="btn primary" id="toReview">Continue to review</button></div></div>` : ''}
    ${stage === 'review' ? `<div class="card today-panel"><h2>Review</h2>
      <p>${logged.length ? logged.length + ' trade' + (logged.length === 1 ? '' : 's') + ' today.' : 'No trade today.'} ${day.reviewDone ? 'Review saved.' : 'Write what happened, then close the day.'}</p>
      <div class="today-grid"><div class="term"><div class="kicker">Prep</div><p>${day.prepDone ? 'Finished' : 'Open'}</p></div><div class="term"><div class="kicker">Plan</div><p>${day.noTrade || failed ? 'No trade' : logged.every(t => t.followedPlan === true) ? 'On plan' : 'Check the trades'}</p></div></div>
      <label class="f" style="margin-top:14px">What happened<textarea id="reviewNote" rows="5">${esc(day.reviewNote || '')}</textarea></label>
      <button type="button" class="btn primary" id="finishReview" style="margin-top:12px">Finish review</button>
    </div>` : ''}`;
  $$('[data-stage]', view).forEach(b => b.onclick = () => { if (b.disabled) return; state.todayFocus = b.dataset.stage; renderToday(view); });
  $$('[data-step]', view).forEach(b => b.onclick = async () => {
    const answers = { ...day.answers, [b.dataset.step]: b.dataset.ans };
    b.classList.add('flash');
    await saveFlow({ ...day, answers, prepDone: false });
    state.todayFocus = 'prep';
    renderToday(view);
  });
  const finishPrep = $('#finishPrep');
  if (finishPrep) finishPrep.onclick = async () => {
    if (steps.some(s => !day.answers[s.id])) { toast('Answer every step'); return; }
    const noTrade = prepFailed({ answers: day.answers });
    await saveFlow({ ...day, prepDone: true, noTrade });
    state.todayFocus = noTrade ? 'notrade' : 'trade';
    moment(noTrade ? 'No trade' : 'Prep done');
    renderToday(view);
    view.classList.add('enter');
  };
  const no = $('#markNo');
  if (no) no.onclick = async () => { await saveFlow({ ...day, noTrade: true }); state.todayFocus = 'notrade'; renderToday(view); };
  const log = $('#logFromPlan');
  if (log) log.onclick = () => openTrade();
  const toReview = $('#toReview');
  if (toReview) toReview.onclick = () => { state.todayFocus = 'review'; renderToday(view); };
  $$('tr.click', view).forEach(tr => tr.onclick = () => openTrade(state.logs.find(t => t.id === tr.dataset.id)));
  const finishReview = $('#finishReview');
  if (finishReview) finishReview.onclick = async () => {
    if (!day.prepDone) { toast('Finish prep first'); return; }
    if (!day.noTrade && !prepFailed(day) && !tradesOn(date).length) { toast('Log a trade or mark no trade first'); return; }
    const before = desk.ruleStreak(state.logs, state.flow).current;
    await saveFlow({ ...day, reviewDone: true, reviewNote: $('#reviewNote').value, noTrade: day.noTrade || prepFailed(day) || !tradesOn(date).length });
    const after = desk.ruleStreak(state.logs, state.flow).current;
    state.todayFocus = 'review';
    if (after > before) moment('Rule streak ' + after);
    else if (after < before) moment('Streak reset. Start the next day clean.');
    else moment('Review saved');
    renderToday(view);
  };
}
async function saveFlow(day) {
  const saved = await gon.flow.save(day);
  state.flow = state.flow.filter(d => d.date !== saved.date).concat(saved);
}
function moment(text) {
  const el = $('#moment');
  el.hidden = false;
  el.innerHTML = `<b>${esc(text)}</b>`;
  clearTimeout(moment.t);
  moment.t = setTimeout(() => { el.hidden = true; }, 1500);
}

function renderLog(view) {
  const cursor = state.cal || new Date();
  const y = cursor.getFullYear(), m = cursor.getMonth();
  const first = new Date(y, m, 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const byAccount = state.logAccount === 'all' ? state.logs : state.logs.filter(t => t.accountId === state.logAccount);
  const shown = state.logDay ? byAccount.filter(t => t.date === state.logDay) : byAccount;
  const by = {};
  for (const t of byAccount) {
    const pnl = math.tradePnl(t);
    by[t.date] = by[t.date] || { pnl: 0, n: 0 };
    if (pnl != null) by[t.date].pnl += pnl;
    by[t.date].n++;
  }
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const cell = by[key];
    cells += `<button type="button" class="day ${cell ? pnlClass(cell.pnl) : ''} ${state.logDay === key ? 'picked' : ''}" data-date="${key}"><div class="tiny">${d.getDate()}</div>${cell ? `<div class="pnl ${pnlClass(cell.pnl)}">${money(cell.pnl)}</div>` : ''}</button>`;
  }
  const on = byAccount.filter(t => t.followedPlan === true);
  const off = byAccount.filter(t => t.followedPlan === false || t.offPlan);
  const sum = (list) => list.reduce((s, t) => s + (math.tradePnl(t) || 0), 0);
  view.innerHTML = `<div class="kicker">Log</div><h1>Trades.</h1>
    <div class="hero"><div class="stat"><div class="kicker">On plan</div><b>${on.length}</b><span class="pnl ${pnlClass(sum(on))}">${money(sum(on))}</span></div>
    <div class="stat"><div class="kicker">Off plan</div><b>${off.length}</b><span class="pnl ${pnlClass(sum(off))}">${money(sum(off))}</span></div>
    <div class="stat"><div class="kicker">Month R</div><b>${desk.monthReport(state.logs).r}R</b><span>${desk.monthReport(state.logs).flagged.length} without valid risk</span></div></div>
    <div class="row" style="margin-bottom:12px"><button type="button" class="btn" id="prevM">←</button><b>${cursor.toLocaleString(undefined, { month: 'long', year: 'numeric' })}</b><button type="button" class="btn" id="nextM">→</button><select id="acctFilter" style="width:auto"><option value="all">All accounts</option>${state.accounts.map(a => `<option value="${esc(a.id)}" ${state.logAccount === a.id ? 'selected' : ''}>${esc(a.nickname)}</option>`).join('')}</select>${state.logDay ? `<button type="button" class="btn" id="clearDay">${esc(state.logDay)}</button>` : ''}<button type="button" class="btn primary" id="newTrade">Log a trade</button></div>
    <div class="cal">${cells}</div>
    <div class="card" style="margin-top:16px"><table><thead><tr><th>Date</th><th>Market</th><th>Side</th><th>R</th><th>P&amp;L</th><th>Plan</th></tr></thead><tbody>
    ${shown.map(t => { const r = desk.validR(t); const pnl = math.tradePnl(t); return `<tr class="click" data-id="${esc(t.id)}"><td>${esc(t.date)} ${esc(t.time || '')}</td><td>${esc(t.instrument)}</td><td>${esc(t.direction)}</td><td>${r == null ? '—' : r + 'R'}</td><td class="pnl ${pnlClass(pnl)}">${money(pnl)}</td><td>${t.followedPlan === true ? 'On plan' : t.followedPlan === false || t.offPlan ? 'Off plan' : '—'}</td></tr>`; }).join('') || '<tr><td colspan="6">No trades yet.</td></tr>'}
    </tbody></table></div>`;
  $('#prevM').onclick = () => { state.cal = new Date(y, m - 1, 1); renderLog(view); };
  $('#nextM').onclick = () => { state.cal = new Date(y, m + 1, 1); renderLog(view); };
  $('#newTrade').onclick = () => openTrade();
  $('#acctFilter').onchange = () => { state.logAccount = $('#acctFilter').value; renderLog(view); };
  const clearDay = $('#clearDay');
  if (clearDay) clearDay.onclick = () => { state.logDay = ''; renderLog(view); };
  $$('.day', view).forEach(b => b.onclick = () => { state.logDay = state.logDay === b.dataset.date ? '' : b.dataset.date; renderLog(view); });
  $$('tr.click', view).forEach(tr => tr.onclick = () => openTrade(state.logs.find(t => t.id === tr.dataset.id)));
}

function openTrade(existing) {
  const t = existing || {};
  const day = flowOn(t.date || today());
  const off = !existing && !day.prepDone;
  const shots = (t.screenshots || []).slice();
  $('#modal').hidden = false;
  $('#modal').innerHTML = `<div class="sheet"><div class="row" style="justify-content:space-between"><h1 style="font-size:32px">${existing ? 'Edit trade' : 'Log a trade'}</h1><button type="button" class="btn" id="closeForm">Close</button></div>
    ${off ? '<p class="sub">Checklist is not finished. This trade will be saved as off plan.</p>' : ''}
    <div class="form" style="margin-top:16px">
      <label class="f">Date<input id="fDate" type="date" value="${esc(t.date || today())}"></label>
      <label class="f">Time<input id="fTime" type="time" value="${esc(t.time || '')}"></label>
      <label class="f">Instrument<input id="fInst" value="${esc(t.instrument || 'MNQ')}"></label>
      <label class="f">Direction<select id="fSide"><option ${t.direction === 'short' ? '' : 'selected'}>long</option><option ${t.direction === 'short' ? 'selected' : ''}>short</option></select></label>
      <label class="f">Size<input id="fQty" value="${esc(t.qty ?? 1)}"></label>
      <label class="f">Entry<input id="fEntry" value="${esc(t.entry ?? '')}"></label>
      <label class="f">Stop<input id="fStop" value="${esc(t.stop ?? '')}"></label>
      <label class="f">Target<input id="fTarget" value="${esc(t.target ?? '')}"></label>
      <label class="f">Exit<input id="fExit" value="${esc(t.exit ?? '')}"></label>
      <label class="f">Setup<input id="fSetup" value="${esc(t.setup || '')}"></label>
      <label class="f">Session<input id="fSession" value="${esc(t.session || '')}" placeholder="auto from time"></label>
    </div>
    <p class="tiny" id="rPreview" style="margin-top:12px"></p>
    <label class="f" style="margin-top:12px">Account<select id="fAcct"><option value="">—</option>${state.accounts.map(a => `<option value="${esc(a.id)}" ${(t.accountId || state.settings && state.settings.lastAccountId) === a.id ? 'selected' : ''}>${esc(a.nickname)}</option>`).join('')}</select></label>
    <div style="margin-top:12px"><div class="kicker">Rules</div>${state.rules.map(r => { const prev = (t.ruleChecks || []).find(x => x.id === r.id); const ans = prev && prev.ok === true ? 'yes' : prev && prev.ok === false ? 'no' : ''; return `<div class="row" style="margin-top:8px;justify-content:space-between"><span>${esc(r.text)}</span><span class="rule-pick"><button type="button" data-rule="${esc(r.id)}" data-ok="yes" class="${ans === 'yes' ? 'on' : ''}">Followed</button><button type="button" data-rule="${esc(r.id)}" data-ok="no" class="${ans === 'no' ? 'on' : ''}">Broken</button></span></div>`; }).join('') || '<p class="tiny">No rules yet. Add them in My Rules.</p>'}</div>
    <label class="f" style="margin-top:12px">Notes<textarea id="fNotes" rows="3">${esc(t.notes || '')}</textarea></label>
    <div class="row" style="margin-top:12px"><button type="button" class="btn" id="fShots">Add screenshots</button></div>
    <div class="shots" id="shotList"></div>
    <div class="row" style="margin-top:16px"><button type="button" class="btn primary" id="saveTrade">Save</button>${existing ? '<button type="button" class="btn" id="delTrade">Delete</button>' : ''}</div>
  </div>`;
  const paint = () => {
    const draft = readTrade(shots, off, t);
    const r = desk.validR(draft);
    const pnl = math.futuresPnl(draft);
    $('#rPreview').textContent = 'P&L ' + money(pnl) + ' · R ' + (r == null ? '— no valid risk' : r + 'R');
    $('#shotList').innerHTML = shots.map(n => `<img src="gon://shots/${encodeURIComponent(n)}" alt="">`).join('');
    $$('#shotList img').forEach(img => img.onclick = () => openLight(img.src));
  };
  $$('#modal input, #modal select').forEach(el => el.oninput = paint);
  $$('.rule-pick button', $('#modal')).forEach(b => b.onclick = () => {
    $$('.rule-pick button[data-rule="' + b.dataset.rule + '"]', $('#modal')).forEach(x => x.classList.remove('on'));
    b.classList.add('on');
  });
  paint();
  $('#closeForm').onclick = closeModal;
  $('#fShots').onclick = async () => { shots.push(...await gon.shots.pick()); paint(); };
  $('#saveTrade').onclick = async () => {
    const draft = readTrade(shots, off || !!t.offPlan, t);
    if (state.rules.length && draft.ruleChecks.some(c => c.ok == null)) { toast('Mark every rule followed or broken'); return; }
    try {
      if (draft.accountId) { state.settings = await gon.settings.save({ lastAccountId: draft.accountId }); }
      const saved = existing ? await gon.logs.update(existing.id, draft) : await gon.logs.create(draft);
      state.logs = existing ? state.logs.map(x => x.id === saved.id ? saved : x) : [saved, ...state.logs];
      closeModal();
      go('log');
      toast(draft.offPlan ? 'Saved as off plan' : 'Trade saved');
      moment('Trade saved');
    } catch (err) { toast(err.message || String(err)); }
  };
  const del = $('#delTrade');
  if (del) del.onclick = async () => { await gon.logs.remove(existing.id); state.logs = state.logs.filter(x => x.id !== existing.id); closeModal(); go('log'); };
}
function readTrade(shots, off, prev) {
  const checks = state.rules.map(r => {
    const on = $(`.rule-pick button.on[data-rule="${r.id}"]`);
    return { id: r.id, text: r.text, ok: !on ? null : on.dataset.ok === 'yes' };
  });
  const broken = checks.some(c => c.ok === false);
  const unanswered = checks.some(c => c.ok == null);
  return {
    date: $('#fDate').value, time: $('#fTime').value, instrument: $('#fInst').value, direction: $('#fSide').value,
    qty: $('#fQty').value, entry: $('#fEntry').value, stop: $('#fStop').value, target: $('#fTarget').value, exit: $('#fExit').value,
    setup: $('#fSetup').value, session: $('#fSession').value, notes: $('#fNotes').value, screenshots: shots,
    accountId: $('#fAcct') ? $('#fAcct').value : '',
    ruleChecks: checks, followedPlan: state.rules.length ? (!unanswered && !broken && !off) : (off ? false : null), offPlan: !!off,
  };
}
function closeModal() {
  const modal = $('#modal');
  if (motionMode() === 'off' || modal.hidden) { modal.hidden = true; modal.innerHTML = ''; modal.classList.remove('closing'); return; }
  modal.classList.add('closing');
  setTimeout(() => { modal.hidden = true; modal.innerHTML = ''; modal.classList.remove('closing'); }, 160);
}
function openLight(src) { $('#lightboxImg').src = src; $('#lightbox').hidden = false; }

function refs(list) {
  return (list || []).map(([tag, stamp]) => `<button type="button" class="stamp" data-url="${esc(book.videoUrl(tag, stamp))}">${esc(tag)} ${esc(stamp)}</button>`).join('');
}
function candle(id) {
  const c = (x, o, h, l, cl) => { const top = Math.min(o, cl), bot = Math.max(o, cl); return `<line x1="${x}" y1="${h}" x2="${x}" y2="${l}" stroke="currentColor" stroke-width="1.8"/><rect x="${x - 10}" y="${top}" width="20" height="${Math.max(4, bot - top)}" fill="${cl < o ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8"/>`; };
  const grid = `<g opacity=".2">${[50, 110, 170, 230, 290].map(y => `<line x1="20" y1="${y}" x2="700" y2="${y}" stroke="currentColor"/>`).join('')}</g>`;
  if (id === 'sweep') return `<svg class="diagram" viewBox="0 0 720 340">${grid}<line x1="28" y1="108" x2="680" y2="108" stroke="currentColor" stroke-dasharray="5 6"/><text x="28" y="96" font-size="16" fill="currentColor">1 · prior high</text><g class="rise-step s1">${c(90, 210, 186, 234, 192)}${c(150, 192, 168, 216, 174)}${c(210, 174, 150, 198, 156)}</g><g class="rise-step s2">${c(290, 156, 48, 176, 78)}</g><g class="rise-step s3">${c(370, 90, 72, 138, 126)}${c(440, 126, 110, 162, 150)}${c(510, 150, 134, 186, 174)}${c(580, 174, 156, 204, 192)}</g><text x="250" y="36" font-size="16" fill="currentColor">2 · stop hunt through the high</text><text x="430" y="318" font-size="16" fill="currentColor">3 · reaction away</text></svg>`;
  if (id === 'smt') return `<svg class="diagram" viewBox="0 0 720 340">${grid}<text x="28" y="32" font-size="16" fill="currentColor">1 · Asset A takes the external high</text><line x1="28" y1="68" x2="340" y2="68" stroke="currentColor" stroke-dasharray="5 6"/><g class="rise-step s1">${c(80, 140, 118, 158, 126)}${c(140, 126, 104, 144, 112)}</g><g class="rise-step s2">${c(210, 112, 40, 128, 62)}${c(280, 70, 56, 108, 98)}</g><text x="28" y="196" font-size="16" fill="currentColor">2 · Asset B does not take that high</text><line x1="28" y1="228" x2="340" y2="228" stroke="currentColor" stroke-dasharray="5 6"/><g class="rise-step s3">${c(80, 280, 256, 300, 266)}${c(140, 266, 244, 286, 252)}${c(210, 252, 236, 276, 260)}${c(280, 260, 242, 282, 250)}</g><text x="380" y="170" font-size="16" fill="currentColor">3 · SMT: one takes it, the other does not</text></svg>`;
  if (id === 'wick') return `<svg class="diagram" viewBox="0 0 720 340">${grid}<text x="28" y="36" font-size="16" fill="currentColor">Daily candle, wick only</text><g class="rise-step s1">${c(200, 180, 148, 204, 156)}</g><g class="rise-step s2">${c(500, 190, 48, 230, 168)}</g><text x="140" y="300" font-size="16" fill="currentColor">1 · small wick</text><text x="440" y="300" font-size="16" fill="currentColor">2 · large wick</text></svg>`;
  if (id === 'daytype') return `<svg class="diagram" viewBox="0 0 720 340">${grid}<g class="rise-step s1">${c(140, 120, 96, 230, 210)}${c(210, 200, 184, 228, 188)}</g><g class="rise-step s2">${c(460, 118, 40, 250, 226)}${c(530, 216, 200, 244, 208)}</g><text x="90" y="310" font-size="16" fill="currentColor">1 · small wick, reversal day</text><text x="400" y="310" font-size="16" fill="currentColor">2 · large wick, wait</text></svg>`;
  if (id === 'sequence') return `<svg class="diagram" viewBox="0 0 720 340">${grid}<g class="rise-step s1">${c(70, 230, 208, 254, 216)}${c(130, 214, 190, 236, 196)}</g><g class="rise-step s2">${c(210, 196, 118, 214, 136)}</g><g class="rise-step s3">${c(300, 140, 122, 168, 156)}${c(370, 154, 134, 180, 142)}${c(440, 142, 108, 164, 116)}</g><g class="rise-step s4">${c(530, 116, 72, 134, 84)}${c(610, 86, 68, 112, 98)}</g><text x="180" y="310" font-size="16" fill="currentColor">1 · stop hunt</text><text x="530" y="310" font-size="16" fill="currentColor">2 · draw</text></svg>`;
  if (id === 'search') return `<svg class="diagram" viewBox="0 0 720 340">${grid}<text x="28" y="36" font-size="16" fill="currentColor">lows, then highs, then lows</text><g class="rise-step s1">${c(100, 150, 128, 230, 214)}</g><g class="rise-step s2">${c(210, 208, 70, 222, 88)}</g><g class="rise-step s3">${c(330, 96, 78, 236, 220)}</g><g class="rise-step s4">${c(460, 210, 64, 226, 82)}${c(580, 90, 74, 232, 216)}</g><text x="80" y="310" font-size="16" fill="currentColor">1 · lows</text><text x="300" y="310" font-size="16" fill="currentColor">2 · highs</text><text x="530" y="310" font-size="16" fill="currentColor">3 · lows</text></svg>`;
  return '';
}
function diagramBlock(id) {
  const d = book.DIAGRAMS.find(x => x.id === id);
  if (!d) return '';
  return `<div class="diagram-block"><div class="kicker">Simplified illustration</div><h2>${esc(d.title)}</h2>${candle(d.id)}<p class="tiny">${esc(d.note)}</p><button type="button" class="btn" data-add="${esc(d.id)}">Add chart screenshot</button><div class="shots">${state.shots.filter(s => s.concept === d.id).map(s => `<img src="gon://concept/${encodeURIComponent(s.file)}" alt="">`).join('')}</div></div>`;
}
function headed(item) {
  const text = String(item.text || '').trim();
  const colon = text.match(/^([^:]{3,56}):\s+(.+)$/);
  if (colon) return { heading: colon[1], text: colon[2], refs: item.refs, inference: item.inference };
  const period = text.match(/^(.+?)\.\s+(.+)$/);
  if (period) return { heading: period[1], text: period[2], refs: item.refs, inference: item.inference };
  return { heading: text.replace(/\.$/, ''), text: '', refs: item.refs, inference: item.inference };
}
function lesson(items) {
  return items.map(item => {
    const row = item.heading ? item : headed(item);
    return `<div class="step-card ${row.inference ? 'inference' : ''}">${row.inference ? '<div class="kicker">Inference</div>' : ''}${row.heading ? `<h2>${esc(row.heading)}</h2>` : ''}${row.text ? `<p>${esc(row.text)}</p>` : ''}<div>${refs(row.refs)}</div></div>`;
  }).join('');
}
function steps(ids) {
  return book.CHECKLIST.filter(s => ids.includes(s.id)).map(s => ({ heading: s.title, text: s.detail, refs: s.refs }));
}
function lessons() {
  return [
    { title: 'Start here', html: `<p class="note">${esc(book.attribution)}</p><div class="row">${Object.keys(book.VIDEOS).map(tag => `<button type="button" class="stamp" data-url="${esc(book.videoUrl(tag))}">${esc(tag)} · ${esc(book.VIDEOS[tag].title)}</button>`).join('')}</div>` },
    { title: 'Monthly and weekly', html: lesson(steps(['htf'])) },
    { title: 'Daily', html: lesson(steps(['daily', 'reaction', 'draw', 'daytype'])) + diagramBlock('wick') + diagramBlock('daytype') + diagramBlock('smt') },
    { title: 'Six-hour', html: lesson(steps(['profile', 'wick', 'key'])) },
    { title: 'Entry', html: lesson(steps(['entry', 'stop', 'target', 'risk', 'onesided', 'hunt'])) + `<div class="note inference" style="margin-top:16px"><div class="kicker">Left out</div><p>No V-shape or CISD diagram, and no gap diagram. The notes name those ideas and do not define the shapes. Add your own screenshot here.</p><button type="button" class="btn" data-add="vshape">Add a V-shape screenshot</button><div class="shots">${state.shots.filter(s => s.concept === 'vshape').map(s => `<img src="gon://concept/${encodeURIComponent(s.file)}" alt="">`).join('')}</div></div>` },
    { title: 'No-trade conditions', html: lesson(book.NO_TRADE) + diagramBlock('search') },
    { title: 'Sequences', html: `<table><thead><tr><th>Draw</th><th>Stop hunt</th></tr></thead><tbody>${book.SEQUENCES.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>` + diagramBlock('sweep') + diagramBlock('sequence') },
    { title: 'Main model', html: lesson(book.MODEL) },
    { title: 'Examples', html: lesson(book.EXAMPLES) },
    { title: 'Weekly recap', html: lesson(book.RECAP) },
    { title: 'Backtesting', html: lesson(book.BACKTEST.concat([book.BACKTEST_LOG])) },
    { title: 'Conflicts and captions', html: lesson(book.CONFLICTS) },
    { title: 'Your notes', html: `<textarea id="eduNotes" rows="5">${esc(state.notes.text || '')}</textarea><button type="button" class="btn" id="saveNotes" style="margin-top:10px">Save notes</button>` },
  ];
}
function renderEducation(view) {
  const all = lessons();
  const i = Math.max(0, Math.min(all.length - 1, state.lesson || 0));
  state.lesson = i;
  const lessonNow = all[i];
  view.innerHTML = `<div class="page-head"><div class="kicker">Education · ${i + 1} of ${all.length}</div><h1>${esc(lessonNow.title)}</h1></div>
    <div class="lesson-nav">${all.map((item, n) => `<button type="button" class="btn ${n === i ? 'on' : ''}" data-lesson="${n}">${esc(item.title)}</button>`).join('')}</div>
    <div class="card" style="margin-top:18px">${lessonNow.html}</div>
    <div class="row" style="margin-top:14px"><button type="button" class="btn" id="prevLesson" ${i === 0 ? 'disabled' : ''}>Previous</button><button type="button" class="btn primary" id="nextLesson" ${i === all.length - 1 ? 'disabled' : ''}>Next</button></div>`;
  const remember = async (n) => { state.lesson = n; gon.settings.save({ eduLesson: n }).catch(() => {}); renderEducation(view); };
  $$('[data-lesson]', view).forEach(b => b.onclick = () => remember(Number(b.dataset.lesson)));
  $('#prevLesson').onclick = () => remember(i - 1);
  $('#nextLesson').onclick = () => remember(i + 1);
  $$('[data-url]', view).forEach(b => b.onclick = () => gon.app.openExternal(b.dataset.url));
  $$('[data-add]', view).forEach(b => b.onclick = async () => { state.shots = await gon.concept.add(b.dataset.add); renderEducation(view); });
  $$('.shots img', view).forEach(img => img.onclick = () => openLight(img.src));
  const save = $('#saveNotes');
  if (save) save.onclick = async () => { state.notes = await gon.playbookNotes.save($('#eduNotes').value); toast('Notes saved'); };
}

function renderRules(view) {
  const broken = desk.brokenRuleCounts(state.logs);
  const open = SUGGESTED.filter(s => !state.rules.some(r => r.text === s.text));
  view.innerHTML = `<div class="page-head"><div class="kicker">My Rules</div><h1>The plan.</h1></div>
    <div class="card">${state.rules.map(r => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><span>${esc(r.text)}<div class="tiny">${esc(r.source || 'Your rule')}</div></span><button type="button" class="btn" data-del="${esc(r.id)}">Remove</button></div>`).join('') || '<p class="tiny">No rules yet.</p>'}
      <label class="f" style="margin-top:12px">Add a rule<input id="ruleText" placeholder="Write the rule"></label>
      <button type="button" class="btn primary" id="addRule" style="margin-top:10px">Add</button></div>
    <div class="card" style="margin-top:14px"><h2>Suggestions</h2><p class="tiny">From the Accurate Tradez notes. Nothing is added until you choose it.</p>
      ${open.map(s => `<div class="row" style="justify-content:space-between;margin-top:8px"><span>${esc(s.text)}<div class="tiny">${esc(s.source)}</div></span><button type="button" class="btn" data-sug="${esc(s.text)}">Add</button></div>`).join('') || '<p class="tiny">Every suggestion is already in your rules.</p>'}</div>
    <div class="card" style="margin-top:14px"><h2>Broken most</h2>${broken.length ? broken.map(([text, n]) => `<p>${esc(text)} · ${n}</p>`).join('') : '<p class="tiny">No broken rules logged.</p>'}</div>`;
  $('#addRule').onclick = async () => {
    const text = $('#ruleText').value.trim();
    if (!text) return;
    state.rules = await gon.rules.save(state.rules.concat([{ text, source: 'Your rule' }]));
    renderRules(view);
  };
  $$('[data-del]', view).forEach(b => b.onclick = async () => { state.rules = await gon.rules.save(state.rules.filter(r => r.id !== b.dataset.del)); renderRules(view); });
  $$('[data-sug]', view).forEach(b => b.onclick = async () => {
    const s = SUGGESTED.find(x => x.text === b.dataset.sug);
    if (state.rules.some(r => r.text === s.text)) return;
    state.rules = await gon.rules.save(state.rules.concat([s]));
    renderRules(view);
  });
}

function renderAccounts(view) {
  const month = desk.nyParts(new Date()).ymd.slice(0, 7);
  const report = cash.cashReport({ expenses: state.expenses, payouts: state.payouts, fees: state.fees }, month);
  const currents = currentAccounts();
  const past = state.accounts.filter(a => !a.current);
  const currentCard = (a) => {
    const progress = cash.accountProgress(a);
    return `<div class="card"><div class="kicker">Currently on</div><h2>${esc(a.nickname)}</h2>
      <p>${esc(a.firm)} · ${esc(a.stage)} · size ${cashMoney(a.size)} · balance ${cashMoney(a.balance)}</p>
      <p class="tiny">${progress && progress.toTarget != null ? 'From your numbers: ' + cashMoney(progress.toTarget) + ' versus a ' + cashMoney(progress.target) + ' target. ' : ''}${progress && progress.room != null ? 'Room to your drawdown line: ' + cashMoney(progress.room) + '. Line at ' + cashMoney(progress.floor) + '.' : ''}</p>
      <p class="tiny">${esc(progress && progress.explain || '')}</p>
      <p>${esc(a.notes || '')}</p>
      <button type="button" class="btn" data-edit="${esc(a.id)}" style="margin-top:10px">Edit</button></div>`;
  };
  view.innerHTML = `<div class="page-head"><div class="kicker">Accounts</div><h1>Funded accounts.</h1><p class="sub">Cash in and out. Separate from trading P&amp;L.</p></div>
    ${state.backupAccounts ? `<div class="card" style="margin-bottom:14px"><p>The backup has old accounts. Import only those accounts, not the old trades.</p><button type="button" class="btn" id="importAcct">Import accounts from backup</button></div>` : ''}
    <div class="hero"><div class="stat"><div class="kicker">Spent</div><b>${cashMoney(report.spent)}</b></div><div class="stat"><div class="kicker">Payouts</div><b>${cashMoney(report.payouts)}</b></div><div class="stat"><div class="kicker">Net cash</div><b>${cashMoney(report.net)}</b></div></div>
    <div class="current-grid">${currents.map(currentCard).join('') || '<div class="card"><p>No current account yet.</p></div>'}</div>
    <div class="row" style="margin-top:12px"><button type="button" class="btn primary" id="addAcct">Add account</button></div>
    <div class="card" style="margin-top:14px"><h2>History</h2>${past.map(a => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><span>${esc(a.nickname)} · ${esc(a.stage)} · ${esc(a.firm)}</span><span><button type="button" class="btn" data-edit="${esc(a.id)}">Edit</button> <button type="button" class="btn" data-del="${esc(a.id)}">Delete</button></span></div>`).join('') || '<p class="tiny">No past accounts.</p>'}</div>
    <div class="cash-forms">
      <div class="card"><h2>Add expense</h2>
        <div class="form"><label class="f">Account<select id="expAcct"><option value="">No account</option>${state.accounts.map(a => `<option value="${esc(a.id)}">${esc(a.nickname)}</option>`).join('')}</select></label>
        <label class="f">Date<input id="expDate" type="date" value="${esc(today())}"></label>
        <label class="f">Category<select id="expCat"><option>evaluation</option><option>reset</option><option>activation</option><option>subscription</option><option>data</option><option>other</option></select></label>
        <label class="f">Amount<input id="expAmt" inputmode="decimal"></label></div>
        <label class="f">Note<input id="expNote"></label>
        <div class="row" style="margin-top:10px"><button type="button" class="btn primary" id="addExp">Add expense</button><button type="button" class="btn" id="addFee">Add monthly fee</button></div>
        <div style="margin-top:12px">${state.expenses.map(e => `<div class="row" style="justify-content:space-between"><span>${esc(e.date)} · ${esc(e.category)} · ${cashMoney(e.amount)} · ${esc(e.accountName || 'No account')}</span><button type="button" class="btn" data-dx="${esc(e.id)}">Delete</button></div>`).join('') || '<p class="tiny">No expenses yet.</p>'}
        ${state.fees.map(f => `<div class="row" style="justify-content:space-between"><span>Monthly ${cashMoney(f.amount)} from ${esc(f.startMonth)}${f.stoppedMonth ? ' to ' + esc(f.stoppedMonth) : ''} · ${esc(f.accountName || 'No account')}</span><span>${f.stoppedMonth ? '' : `<button type="button" class="btn" data-stop="${esc(f.id)}">Stop</button>`} <button type="button" class="btn" data-df="${esc(f.id)}">Delete</button></span></div>`).join('')}</div>
      </div>
      <div class="card"><h2>Add payout</h2>
        <div class="form"><label class="f">Account<select id="payAcct"><option value="">No account</option>${state.accounts.map(a => `<option value="${esc(a.id)}">${esc(a.nickname)}</option>`).join('')}</select></label>
        <label class="f">Date<input id="payDate" type="date" value="${esc(today())}"></label>
        <label class="f">Amount<input id="payAmt" inputmode="decimal"></label></div>
        <label class="f">Note<input id="payNote"></label>
        <div class="row" style="margin-top:10px"><button type="button" class="btn primary" id="addPay">Add payout</button></div>
        <div style="margin-top:12px">${state.payouts.map(p => `<div class="row" style="justify-content:space-between"><span>Payout ${esc(p.date)} · ${cashMoney(p.amount)} · ${esc(p.accountName || 'No account')}</span><button type="button" class="btn" data-dp="${esc(p.id)}">Delete</button></div>`).join('') || '<p class="tiny">No payouts yet.</p>'}</div>
      </div>
    </div>
    <div class="card" style="margin-top:14px"><h2>By account</h2>${state.accounts.map(a => { const row = report.byAccount[a.id] || { spent: 0, payouts: 0, net: 0 }; return `<p>${esc(a.nickname)} · spent ${cashMoney(row.spent)} · payouts ${cashMoney(row.payouts)} · net ${cashMoney(row.net)}</p>`; }).join('') || '<p class="tiny">No accounts yet.</p>'}${report.byAccount[''] ? `<p>No account · spent ${cashMoney(report.byAccount[''].spent)} · payouts ${cashMoney(report.byAccount[''].payouts)} · net ${cashMoney(report.byAccount[''].net)}</p>` : ''}</div>
    <div class="card" style="margin-top:14px"><h2>By month</h2>${Object.keys(report.byMonth).sort().reverse().map(m => `<p>${esc(m)} · spent ${cashMoney(report.byMonth[m].spent)} · payouts ${cashMoney(report.byMonth[m].payouts)} · net ${cashMoney(report.byMonth[m].net)}</p>`).join('') || '<p class="tiny">No cash entries yet.</p>'}</div>`;
  const reload = async () => {
    state.accounts = await gon.accounts.list();
    state.expenses = await gon.expenses.list();
    state.payouts = await gon.payouts.list();
    state.fees = await gon.fees.list();
    renderAccounts(view);
  };
  $('#addAcct').onclick = () => editAccount(null, reload);
  $$('[data-edit]', view).forEach(b => b.onclick = () => editAccount(state.accounts.find(a => a.id === b.dataset.edit), reload));
  $$('[data-del]', view).forEach(b => b.onclick = async () => { await gon.accounts.remove(b.dataset.del); await reload(); });
  const nameOf = (id) => { const a = state.accounts.find(x => x.id === id); return a ? a.nickname : ''; };
  $('#addExp').onclick = async () => { await gon.expenses.save({ accountId: $('#expAcct').value, accountName: nameOf($('#expAcct').value), date: $('#expDate').value, category: $('#expCat').value, amount: $('#expAmt').value, note: $('#expNote').value }); await reload(); };
  $('#addPay').onclick = async () => { await gon.payouts.save({ accountId: $('#payAcct').value, accountName: nameOf($('#payAcct').value), date: $('#payDate').value, amount: $('#payAmt').value, note: $('#payNote').value }); await reload(); };
  $('#addFee').onclick = async () => { await gon.fees.save({ accountId: $('#expAcct').value, accountName: nameOf($('#expAcct').value), startMonth: $('#expDate').value.slice(0, 7), category: $('#expCat').value, amount: $('#expAmt').value, note: $('#expNote').value }); await reload(); };
  $$('[data-dx]', view).forEach(b => b.onclick = async () => { await gon.expenses.remove(b.dataset.dx); await reload(); });
  $$('[data-dp]', view).forEach(b => b.onclick = async () => { await gon.payouts.remove(b.dataset.dp); await reload(); });
  $$('[data-df]', view).forEach(b => b.onclick = async () => { await gon.fees.remove(b.dataset.df); await reload(); });
  $$('[data-stop]', view).forEach(b => b.onclick = async () => { const fee = state.fees.find(f => f.id === b.dataset.stop); await gon.fees.save({ ...fee, stoppedMonth: month }); await reload(); });
  const imp = $('#importAcct');
  if (imp) imp.onclick = async () => { state.accounts = await gon.accounts.importBackup(); state.backupAccounts = false; await reload(); };
}
function editAccount(existing, done) {
  const a = existing || { stage: 'evaluation', current: true };
  $('#modal').hidden = false;
  $('#modal').innerHTML = `<div class="sheet"><h1 style="font-size:32px">${existing ? 'Edit account' : 'Add account'}</h1>
    <div class="form three" style="margin-top:14px">
      <label class="f">Firm<input id="aFirm" value="${esc(a.firm || '')}"></label>
      <label class="f">Nickname<input id="aNick" value="${esc(a.nickname || '')}"></label>
      <label class="f">Size<input id="aSize" value="${esc(a.size ?? '')}"></label>
      <label class="f">Stage<select id="aStage">${['evaluation', 'funded', 'passed', 'blown', 'closed'].map(s => `<option ${a.stage === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label class="f">Start<input id="aStart" type="date" value="${esc(a.startDate || '')}"></label>
      <label class="f">Balance<input id="aBal" value="${esc(a.balance ?? '')}"></label>
      <label class="f">Profit target<input id="aTgt" value="${esc(a.profitTarget ?? '')}"></label>
      <label class="f">Drawdown limit<input id="aDd" value="${esc(a.drawdownLimit ?? '')}"></label>
      <label class="f">Drawdown type<select id="aDdType"><option value="">Not set</option><option value="static" ${a.drawdownType === 'static' ? 'selected' : ''}>Static</option><option value="trailing" ${a.drawdownType === 'trailing' ? 'selected' : ''}>Trailing</option></select></label>
      <label class="f">Highest balance<input id="aHigh" value="${esc(a.highBalance ?? '')}"></label>
      <label class="f">Trailing stops at<input id="aStop" value="${esc(a.trailStop ?? '')}"></label>
    </div>
    <p class="tiny" style="margin-top:10px">Static uses starting size minus the drawdown limit. Trailing uses the highest balance you enter minus the drawdown limit. If you enter a level where trailing stops, the line will not rise above that level. Leave the type not set to show no room figure.</p>
    <label class="f" style="margin-top:10px">Notes<textarea id="aNotes" rows="3">${esc(a.notes || '')}</textarea></label>
    <label class="row" style="margin-top:10px"><input type="checkbox" id="aCur" ${a.current ? 'checked' : ''}> Currently on this account</label>
    <div class="row" style="margin-top:14px"><button type="button" class="btn primary" id="aSave">Save</button><button type="button" class="btn" id="aClose">Close</button></div></div>`;
  $('#aClose').onclick = closeModal;
  $('#aSave').onclick = async () => {
    await gon.accounts.save({ id: existing && existing.id, firm: $('#aFirm').value, nickname: $('#aNick').value, size: $('#aSize').value, stage: $('#aStage').value, startDate: $('#aStart').value, balance: $('#aBal').value, profitTarget: $('#aTgt').value, drawdownLimit: $('#aDd').value, drawdownType: $('#aDdType').value, highBalance: $('#aHigh').value, trailStop: $('#aStop').value, notes: $('#aNotes').value, current: $('#aCur').checked });
    closeModal();
    await done();
  };
}

function renderSettings(view) {
  const fresh = state.fresh || {};
  view.innerHTML = `<div class="page-head"><div class="kicker">Settings</div><h1>This computer.</h1></div>
    <div class="card"><p>Version <span id="ver"></span></p>
      <p class="tiny">Backup: ${esc(fresh.backup || 'none yet')}</p>
      <div class="row" style="margin-top:12px"><button type="button" class="btn" id="openBackup">Open backup folder</button><button type="button" class="btn" id="restoreBtn">Restore backup</button><button type="button" class="btn" id="themeBtn">Dark or light</button><button type="button" class="btn" id="openData">Open data folder</button></div>
      <label class="f" style="margin-top:14px">Animation<select id="motionSel"><option value="full">Full</option><option value="calm">Calm</option><option value="off">Off</option></select></label>
      <p class="tiny" style="margin-top:12px">The backup is never deleted by the app. Restore replaces the current journal with the backup.</p>
    </div>`;
  gon.app.version().then(v => { $('#ver').textContent = v; });
  $('#openBackup').onclick = () => gon.fresh.openBackup();
  $('#openData').onclick = () => gon.app.openDataDir();
  $('#restoreBtn').onclick = async () => {
    const result = await gon.fresh.restore();
    if (!result.ok) { toast(result.error || 'Restore failed'); return; }
    toast('Backup restored. Restart the journal.');
  };
  $('#themeBtn').onclick = async () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    state.settings = await gon.settings.save({ theme: next });
  };
  $('#motionSel').value = (state.settings && state.settings.motion) || 'full';
  $('#motionSel').onchange = async () => {
    state.settings = await gon.settings.save({ motion: $('#motionSel').value });
    applyMotion();
  };
}

$('#logBtn').onclick = () => openTrade();
$('#lightboxClose').onclick = () => { $('#lightbox').hidden = true; };
$('#updateRestart').onclick = () => gon.updater.install();
gon.updater.onStatus(s => { $('#updatePill').hidden = !s || s.status !== 'ready'; });

(async function boot() {
  try {
    document.documentElement.dataset.theme = 'light';
    const [logs, flow, rules, settings, fresh, notes, shots, accounts, expenses, payouts, fees, backupAccounts] = await Promise.all([
      gon.logs.list(), gon.flow.list(), gon.rules.list(), gon.settings.get(), gon.fresh.status(), gon.playbookNotes.get(), gon.concept.list(),
      gon.accounts.list(), gon.expenses.list(), gon.payouts.list(), gon.fees.list(), gon.accounts.backupHas(),
    ]);
    state.logs = logs; state.flow = flow; state.rules = rules; state.settings = settings; state.fresh = fresh; state.notes = notes; state.shots = shots;
    state.accounts = accounts; state.expenses = expenses; state.payouts = payouts; state.fees = fees; state.backupAccounts = !!backupAccounts && !accounts.length;
    state.lesson = Number(settings.eduLesson) || 0;
    applyMotion();
    const reveal = $('#reveal');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!params.get('shot') && !reduce && (settings.motion || 'full') !== 'off' && !sessionStorage.getItem('cj-reveal')) {
      reveal.hidden = false;
      sessionStorage.setItem('cj-reveal', '1');
      const hide = () => { reveal.hidden = true; };
      $('#skipReveal').onclick = hide;
      setTimeout(hide, 4000);
    }
    go(params.get('tab') || 'title');
  } catch (err) {
    console.log('[renderer] boot', err && err.stack || err);
    $('#view').innerHTML = '<div class="card">The journal could not finish opening. Your files were not deleted.</div>';
  }
})();
window.cj = {
  go,
  openTrade,
  focusToday(stage) { state.todayFocus = stage || ''; go('today'); },
  setTheme(theme) { document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light'; },
  setMotion(mode) { state.settings = { ...(state.settings || {}), motion: mode }; applyMotion(); },
  skipReveal() { const reveal = $('#reveal'); if (reveal) reveal.hidden = true; },
};
