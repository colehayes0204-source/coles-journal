'use strict';
window.addEventListener('error', (ev) => console.log('[renderer]', ev.message, ev.filename, ev.lineno));
window.addEventListener('unhandledrejection', (ev) => console.log('[renderer] rejection', ev.reason && (ev.reason.stack || ev.reason.message) || ev.reason));

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const math = window.journalMathApi;
const desk = window.deskMathApi;
const book = window.accuratePlaybookApi;
const erik = window.eriksChecklistApi;
const PAGES = [['title', 'Title'], ['today', 'Today'], ['log', 'Log'], ['education', 'Education'], ['rules', 'My Rules'], ['settings', 'Settings']];
const SUGGESTED = [
  { text: 'Max two trades a day.', source: 'Accurate Tradez, M 12:33' },
  { text: 'Only trade a one-sided market with a clear bias.', source: 'Accurate Tradez, M 13:06' },
  { text: 'No sequence, no trade.', source: 'Accurate Tradez, M 14:14' },
  { text: 'Demand SMT and a V-shape at the entry.', source: 'Accurate Tradez, M 14:14' },
  { text: 'If wrong twice, stop for the day.', source: 'Accurate Tradez, M 12:33' },
];
const GATES = ['onesided', 'hunt'];
const state = { page: 'title', logs: [], flow: [], rules: [], notes: { text: '' }, shots: [], settings: null, fresh: null, cal: null };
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
function prepFailed(day) { return GATES.some(id => day.answers && day.answers[id] === 'no'); }

function renderNav() {
  $('#nav').innerHTML = PAGES.map(([id, label]) => `<button type="button" data-go="${id}" class="${state.page === id ? 'on' : ''}">${label}</button>`).join('');
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
}
function go(page) {
  state.page = PAGES.some(p => p[0] === page) ? page : 'title';
  renderNav();
  const view = $('#view');
  view.classList.remove('enter');
  try { renderPage(view); }
  catch (err) { console.log('[renderer] page', err && err.stack || err); view.innerHTML = '<div class="card">This screen hit an error. It was logged.</div>'; }
  void view.offsetWidth;
  view.classList.add('enter');
}
function renderPage(view) {
  if (state.page === 'title') renderTitle(view);
  else if (state.page === 'today') renderToday(view);
  else if (state.page === 'log') renderLog(view);
  else if (state.page === 'education') renderEducation(view);
  else if (state.page === 'rules') renderRules(view);
  else renderSettings(view);
}

function countUp(el, value, suffix) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !Number.isFinite(value)) { el.textContent = (Number.isFinite(value) ? value : '—') + (suffix || ''); return; }
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / 420);
    const shown = Math.round(value * t * 100) / 100;
    el.textContent = shown + (suffix || '');
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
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

function renderTitle(view) {
  const rules = desk.ruleStreak(state.logs, state.flow);
  const wins = desk.winStreak(state.logs);
  const month = desk.monthReport(state.logs);
  const xp = desk.processXp(state.logs, state.flow);
  const next = nextAction();
  const fresh = state.fresh || {};
  view.innerHTML = `${fresh.status === 'failed' ? `<div class="card" style="margin-bottom:16px">The backup failed, so the old journal was left alone. ${esc(fresh.error || '')}</div>` : ''}
    <div class="kicker">Cole's Journal</div>
    <h1>Follow the plan.</h1>
    <p class="sub">Level ${xp.level} · ${xp.xp} process XP. Profit does not earn XP.</p>
    <div class="hero">
      <div class="stat"><div class="kicker">Rule streak</div><b id="ruleN">0</b><span>Best ${rules.best}. A broken rule resets it.</span></div>
      <div class="stat"><div class="kicker">Winning-day streak</div><b id="winN">0</b><span>Best ${wins.best}. Days without trades do not count.</span></div>
      <div class="stat"><div class="kicker">Month R</div><b id="monthN">0</b><span>${month.flagged.length ? month.flagged.length + ' trade' + (month.flagged.length === 1 ? '' : 's') + ' left out, no valid risk' : 'New York month, valid risk only'}</span></div>
    </div>
    <div class="card next"><div class="kicker">Next</div><h2 style="margin-top:8px">${esc(next.label)}</h2><button type="button" class="btn primary" id="nextBtn">${esc(next.label)}</button></div>
    <p class="tiny" style="margin-top:18px">A rule day counts when the review is done and every trade followed the rules. A no-trade day with a finished review counts. Weekends and market holidays never break a streak. Winning days are trading days with net P&amp;L above zero.</p>`;
  countUp($('#ruleN'), rules.current, '');
  countUp($('#winN'), wins.current, '');
  countUp($('#monthN'), month.r, 'R');
  $('#nextBtn').onclick = () => { if (next.form) openTrade(); else go(next.page); };
}

function renderToday(view) {
  const date = today();
  const day = flowOn(date);
  const failed = prepFailed(day);
  const steps = book.CHECKLIST;
  view.innerHTML = `<div class="kicker">Today · ${esc(date)}</div><h1>The day.</h1>
    <div class="steps">
      <div class="step ${!day.prepDone ? 'on' : ''}">1 · Prep</div>
      <div class="step ${day.prepDone && !failed ? 'on' : ''} ${!day.prepDone ? 'locked' : ''}">2 · Trade or no trade</div>
      <div class="step ${day.prepDone ? 'on' : 'locked'}">3 · Log</div>
      <div class="step ${day.reviewDone ? 'on' : ''} ${!day.prepDone ? 'locked' : ''}">4 · Review</div>
    </div>
    <div class="card">${steps.map((step, i) => `<div class="answer"><div><b>${i + 1}. ${esc(step.title)}</b><div class="tiny">${esc(step.detail)}</div></div>
      <div class="choice"><button type="button" data-step="${step.id}" data-ans="yes" class="${day.answers[step.id] === 'yes' ? 'on' : ''}">Yes</button><button type="button" data-step="${step.id}" data-ans="no" class="${day.answers[step.id] === 'no' ? 'on' : ''}">No</button></div></div>`).join('')}
      <div class="row" style="margin-top:16px"><button type="button" class="btn primary" id="finishPrep">Finish prep</button></div>
    </div>
    ${day.prepDone && failed ? `<div class="card" style="margin-top:14px"><h2>No trade</h2><p>A required condition failed. The plan for today is no trade. Finish the review and the day still counts as following the plan.</p><button type="button" class="btn" id="markNo">Mark no trade</button></div>` : ''}
    ${day.prepDone && !failed ? `<div class="card" style="margin-top:14px"><h2>Trade</h2><p class="tiny">Prep is clear. Log the trade from the plan, or mark no trade if you stood aside.</p><div class="row"><button type="button" class="btn primary" id="logFromPlan">Log a trade</button><button type="button" class="btn" id="markNo">No trade</button></div></div>` : ''}
    <div class="card" style="margin-top:14px"><h2>Review</h2>
      <label class="f">What happened<textarea id="reviewNote" rows="3">${esc(day.reviewNote || '')}</textarea></label>
      <button type="button" class="btn primary" id="finishReview" style="margin-top:12px" ${day.prepDone ? '' : 'disabled'}>Finish review</button>
    </div>`;
  $$('[data-step]', view).forEach(b => b.onclick = async () => {
    const answers = { ...day.answers, [b.dataset.step]: b.dataset.ans };
    await saveFlow({ ...day, answers, prepDone: false });
    renderToday(view);
  });
  $('#finishPrep').onclick = async () => {
    if (steps.some(s => !day.answers[s.id])) { toast('Answer every step'); return; }
    const noTrade = prepFailed({ answers: day.answers });
    await saveFlow({ ...day, prepDone: true, noTrade });
    moment(noTrade ? 'No trade' : 'Prep done');
    renderToday(view);
  };
  const no = $('#markNo');
  if (no) no.onclick = async () => { await saveFlow({ ...day, noTrade: true }); renderToday(view); };
  const log = $('#logFromPlan');
  if (log) log.onclick = () => openTrade();
  $('#finishReview').onclick = async () => {
    if (!day.prepDone) { toast('Finish prep first'); return; }
    const before = desk.ruleStreak(state.logs, state.flow).current;
    const levelBefore = desk.processXp(state.logs, state.flow).level;
    await saveFlow({ ...day, reviewDone: true, reviewNote: $('#reviewNote').value, noTrade: day.noTrade || prepFailed(day) || !tradesOn(date).length });
    const after = desk.ruleStreak(state.logs, state.flow).current;
    const levelAfter = desk.processXp(state.logs, state.flow).level;
    if (levelAfter > levelBefore) moment('Level ' + levelAfter);
    else if (after > before) moment('Rule streak ' + after);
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
  moment.t = setTimeout(() => { el.hidden = true; }, 1100);
}

function renderLog(view) {
  const cursor = state.cal || new Date();
  const y = cursor.getFullYear(), m = cursor.getMonth();
  const first = new Date(y, m, 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const by = {};
  for (const t of state.logs) {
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
    cells += `<button type="button" class="day ${cell ? pnlClass(cell.pnl) : ''}"><div class="tiny">${d.getDate()}</div>${cell ? `<div class="pnl ${pnlClass(cell.pnl)}">${money(cell.pnl)}</div>` : ''}</button>`;
  }
  const on = state.logs.filter(t => t.followedPlan === true);
  const off = state.logs.filter(t => t.followedPlan === false || t.offPlan);
  const sum = (list) => list.reduce((s, t) => s + (math.tradePnl(t) || 0), 0);
  view.innerHTML = `<div class="kicker">Log</div><h1>Trades.</h1>
    <div class="hero"><div class="stat"><div class="kicker">On plan</div><b>${on.length}</b><span class="pnl ${pnlClass(sum(on))}">${money(sum(on))}</span></div>
    <div class="stat"><div class="kicker">Off plan</div><b>${off.length}</b><span class="pnl ${pnlClass(sum(off))}">${money(sum(off))}</span></div>
    <div class="stat"><div class="kicker">Month R</div><b>${desk.monthReport(state.logs).r}R</b><span>${desk.monthReport(state.logs).flagged.length} without valid risk</span></div></div>
    <div class="row" style="margin-bottom:12px"><button type="button" class="btn" id="prevM">←</button><b>${cursor.toLocaleString(undefined, { month: 'long', year: 'numeric' })}</b><button type="button" class="btn" id="nextM">→</button><button type="button" class="btn primary" id="newTrade">Log a trade</button></div>
    <div class="cal">${cells}</div>
    <div class="card" style="margin-top:16px"><table><thead><tr><th>Date</th><th>Market</th><th>Side</th><th>R</th><th>P&amp;L</th><th>Plan</th></tr></thead><tbody>
    ${state.logs.map(t => { const r = desk.validR(t); const pnl = math.tradePnl(t); return `<tr class="click" data-id="${esc(t.id)}"><td>${esc(t.date)} ${esc(t.time || '')}</td><td>${esc(t.instrument)}</td><td>${esc(t.direction)}</td><td>${r == null ? '—' : r + 'R'}</td><td class="pnl ${pnlClass(pnl)}">${money(pnl)}</td><td>${t.followedPlan === true ? 'On plan' : t.followedPlan === false || t.offPlan ? 'Off plan' : '—'}</td></tr>`; }).join('') || '<tr><td colspan="6">No trades yet.</td></tr>'}
    </tbody></table></div>`;
  $('#prevM').onclick = () => { state.cal = new Date(y, m - 1, 1); renderLog(view); };
  $('#nextM').onclick = () => { state.cal = new Date(y, m + 1, 1); renderLog(view); };
  $('#newTrade').onclick = () => openTrade();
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
    <div style="margin-top:12px"><div class="kicker">Rules</div>${state.rules.map(r => { const prev = (t.ruleChecks || []).find(x => x.id === r.id); return `<label class="row" style="margin-top:8px"><input type="checkbox" data-rule="${esc(r.id)}" ${prev && prev.ok === false ? '' : 'checked'}> ${esc(r.text)}</label>`; }).join('') || '<p class="tiny">No rules yet. Add them in My Rules.</p>'}</div>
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
  paint();
  $('#closeForm').onclick = closeModal;
  $('#fShots').onclick = async () => { shots.push(...await gon.shots.pick()); paint(); };
  $('#saveTrade').onclick = async () => {
    const draft = readTrade(shots, off || !!t.offPlan, t);
    try {
      const saved = existing ? await gon.logs.update(existing.id, draft) : await gon.logs.create(draft);
      state.logs = existing ? state.logs.map(x => x.id === saved.id ? saved : x) : [saved, ...state.logs];
      closeModal();
      go('log');
      toast(draft.offPlan ? 'Saved as off plan' : 'Trade saved');
    } catch (err) { toast(err.message || String(err)); }
  };
  const del = $('#delTrade');
  if (del) del.onclick = async () => { await gon.logs.remove(existing.id); state.logs = state.logs.filter(x => x.id !== existing.id); closeModal(); go('log'); };
}
function readTrade(shots, off, prev) {
  const checks = state.rules.map(r => ({ id: r.id, text: r.text, ok: !!$(`[data-rule="${r.id}"]`) && $(`[data-rule="${r.id}"]`).checked }));
  const broken = checks.some(c => c.ok === false);
  return {
    date: $('#fDate').value, time: $('#fTime').value, instrument: $('#fInst').value, direction: $('#fSide').value,
    qty: $('#fQty').value, entry: $('#fEntry').value, stop: $('#fStop').value, target: $('#fTarget').value, exit: $('#fExit').value,
    setup: $('#fSetup').value, session: $('#fSession').value, notes: $('#fNotes').value, screenshots: shots,
    ruleChecks: checks, followedPlan: state.rules.length ? !broken && !off : (off ? false : null), offPlan: !!off,
  };
}
function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
function openLight(src) { $('#lightboxImg').src = src; $('#lightbox').hidden = false; }

function refs(list) {
  return (list || []).map(([tag, stamp]) => `<button type="button" class="stamp" data-url="${esc(book.videoUrl(tag, stamp))}">${esc(tag)} ${esc(stamp)}</button>`).join('');
}
function candle(id) {
  const c = (x, o, h, l, cl) => { const top = Math.min(o, cl), bot = Math.max(o, cl); return `<line x1="${x}" y1="${h}" x2="${x}" y2="${l}" stroke="currentColor"/><rect x="${x - 7}" y="${top}" width="14" height="${Math.max(2, bot - top)}" fill="${cl < o ? 'currentColor' : 'none'}" stroke="currentColor"/>`; };
  if (id === 'sweep') return `<svg class="diagram" viewBox="0 0 360 180"><line x1="20" y1="58" x2="340" y2="58" stroke="currentColor" stroke-dasharray="3 4"/><text x="20" y="50" font-size="11" fill="currentColor">prior high</text><g class="draw">${c(70, 110, 96, 124, 100)}${c(120, 100, 88, 112, 92)}${c(170, 92, 28, 100, 40)}${c(220, 48, 40, 78, 70)}${c(270, 72, 64, 96, 90)}</g><text x="150" y="24" font-size="11" fill="currentColor">stop hunt</text></svg>`;
  if (id === 'smt') return `<svg class="diagram" viewBox="0 0 360 180"><text x="16" y="18" font-size="11" fill="currentColor">Asset A takes the high</text><g class="draw">${c(60, 90, 70, 104, 78)}${c(110, 78, 36, 88, 48)}${c(160, 52, 44, 70, 66)}</g><text x="16" y="108" font-size="11" fill="currentColor">Asset B does not</text><g class="draw">${c(60, 140, 124, 150, 132)}${c(110, 132, 118, 144, 124)}${c(160, 124, 116, 138, 130)}</g></svg>`;
  if (id === 'wick') return `<svg class="diagram" viewBox="0 0 360 180"><g class="draw">${c(110, 100, 78, 112, 86)}${c(240, 108, 28, 120, 96)}</g><text x="78" y="150" font-size="11" fill="currentColor">small wick</text><text x="206" y="150" font-size="11" fill="currentColor">large wick</text></svg>`;
  if (id === 'daytype') return `<svg class="diagram" viewBox="0 0 360 180"><g class="draw">${c(80, 70, 58, 120, 108)}${c(140, 104, 96, 118, 100)}${c(230, 64, 22, 130, 112)}${c(290, 108, 100, 122, 104)}</g><text x="60" y="160" font-size="11" fill="currentColor">small wick</text><text x="214" y="160" font-size="11" fill="currentColor">large wick</text></svg>`;
  if (id === 'sequence') return `<svg class="diagram" viewBox="0 0 360 180"><g class="draw">${c(50, 120, 108, 132, 112)}${c(100, 110, 70, 118, 78)}${c(150, 80, 72, 96, 90)}${c(200, 88, 60, 98, 68)}${c(250, 66, 40, 74, 48)}${c(300, 50, 42, 64, 58)}</g><text x="84" y="160" font-size="11" fill="currentColor">stop hunt</text><text x="236" y="160" font-size="11" fill="currentColor">draw</text></svg>`;
  if (id === 'search') return `<svg class="diagram" viewBox="0 0 360 180"><g class="draw">${c(60, 90, 78, 130, 120)}${c(120, 116, 40, 124, 52)}${c(180, 56, 48, 128, 118)}${c(240, 114, 36, 122, 48)}${c(300, 52, 44, 126, 116)}</g><text x="20" y="20" font-size="11" fill="currentColor">lows, highs, lows</text></svg>`;
  return '';
}
function lesson(title, items) {
  return `<div class="card" style="margin-top:14px"><h2>${esc(title)}</h2>${items.map(item => `<div class="note ${item.inference ? 'inference' : ''}">${item.inference ? '<div class="kicker">Inference</div>' : ''}<p>${esc(item.text)}</p><div>${refs(item.refs)}</div></div>`).join('')}</div>`;
}
function renderEducation(view) {
  const shots = state.shots;
  view.innerHTML = `<div class="kicker">Education</div><h1>Top down.</h1><p class="sub">${esc(book.attribution)}</p>
    <div class="row" style="margin-top:12px">${Object.keys(book.VIDEOS).map(tag => `<button type="button" class="stamp" data-url="${esc(book.videoUrl(tag))}">${esc(tag)} · ${esc(book.VIDEOS[tag].title)}</button>`).join('')}</div>
    ${lesson('Monthly and weekly', book.CHECKLIST.filter(s => s.id === 'htf').map(s => ({ text: s.title + ' ' + s.detail, refs: s.refs })))}
    ${lesson('Daily', book.CHECKLIST.filter(s => ['daily', 'reaction', 'draw', 'daytype'].includes(s.id)).map(s => ({ text: s.title + ' ' + s.detail, refs: s.refs })))}
    ${lesson('Six-hour', book.CHECKLIST.filter(s => ['profile', 'wick', 'key'].includes(s.id)).map(s => ({ text: s.title + ' ' + s.detail, refs: s.refs })))}
    ${lesson('Entry', book.CHECKLIST.filter(s => ['entry', 'stop', 'target', 'risk', 'onesided', 'hunt'].includes(s.id)).map(s => ({ text: s.title + ' ' + s.detail, refs: s.refs })))}
    ${lesson('No-trade conditions', book.NO_TRADE)}
    <div class="card" style="margin-top:14px"><h2>Sequences</h2><table><thead><tr><th>Draw</th><th>Stop hunt</th></tr></thead><tbody>${book.SEQUENCES.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table></div>
    ${lesson('Main model', book.MODEL)}
    ${lesson('Examples', book.EXAMPLES)}
    ${lesson('Weekly recap', book.RECAP)}
    ${lesson('Backtesting', book.BACKTEST.concat([book.BACKTEST_LOG]))}
    ${lesson('Conflicts and captions', book.CONFLICTS)}
    <div class="card" style="margin-top:14px"><h2>Erik's checklist</h2><p class="tiny">How to Stop Pattern Trading. Separate from the Accurate Tradez notes.</p>${erik.checklist.steps.map(step => `<div class="note"><b>${esc(step.title)}</b><p class="tiny">${esc(step.question)}</p><ul>${(step.items || (step.groups || []).flatMap(g => g.items)).map(i => `<li>${esc(i.text)}</li>`).join('')}</ul></div>`).join('')}</div>
    <div class="card" style="margin-top:14px"><h2>Diagrams</h2>${book.DIAGRAMS.map(d => `<div style="margin-top:16px"><div class="kicker">Simplified illustration</div><h2>${esc(d.title)}</h2>${candle(d.id)}<p class="tiny">${esc(d.note)}</p><button type="button" class="btn" data-add="${esc(d.id)}">Add chart screenshot</button><div class="shots">${shots.filter(s => s.concept === d.id).map(s => `<img src="gon://concept/${encodeURIComponent(s.file)}" alt="">`).join('')}</div></div>`).join('')}
      <div class="note inference" style="margin-top:16px"><div class="kicker">Left out</div><p>No V-shape or CISD diagram. The notes name a V-shape and a CSD, and the backtest says "change in state," but they do not define the candle geometry. No gap diagram: a higher-timeframe gap is named as a key level, not drawn. Add your own screenshot beside the lessons if you want one there.</p><button type="button" class="btn" data-add="vshape">Add a V-shape screenshot</button><div class="shots">${shots.filter(s => s.concept === 'vshape').map(s => `<img src="gon://concept/${encodeURIComponent(s.file)}" alt="">`).join('')}</div></div>
    </div>
    <div class="card" style="margin-top:14px"><h2>Your notes</h2><textarea id="eduNotes" rows="4">${esc(state.notes.text || '')}</textarea><button type="button" class="btn" id="saveNotes" style="margin-top:10px">Save notes</button></div>`;
  $$('[data-url]', view).forEach(b => b.onclick = () => gon.app.openExternal(b.dataset.url));
  $$('[data-add]', view).forEach(b => b.onclick = async () => { state.shots = await gon.concept.add(b.dataset.add); renderEducation(view); });
  $$('.shots img', view).forEach(img => img.onclick = () => openLight(img.src));
  $('#saveNotes').onclick = async () => { state.notes = await gon.playbookNotes.save($('#eduNotes').value); toast('Notes saved'); };
}

function renderRules(view) {
  const broken = desk.brokenRuleCounts(state.logs);
  view.innerHTML = `<div class="kicker">My Rules</div><h1>The plan.</h1>
    <div class="card">${state.rules.map(r => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><span>${esc(r.text)}<div class="tiny">${esc(r.source || 'Your rule')}</div></span><button type="button" class="btn" data-del="${esc(r.id)}">Remove</button></div>`).join('') || '<p class="tiny">No rules yet.</p>'}
      <label class="f" style="margin-top:12px">Add a rule<input id="ruleText" placeholder="Write the rule"></label>
      <button type="button" class="btn primary" id="addRule" style="margin-top:10px">Add</button></div>
    <div class="card" style="margin-top:14px"><h2>Suggestions</h2><p class="tiny">From the Accurate Tradez notes. Nothing is added until you choose it.</p>
      ${SUGGESTED.map((s, i) => `<div class="row" style="justify-content:space-between;margin-top:8px"><span>${esc(s.text)}<div class="tiny">${esc(s.source)}</div></span><button type="button" class="btn" data-sug="${i}">Add</button></div>`).join('')}</div>
    <div class="card" style="margin-top:14px"><h2>Broken most</h2>${broken.length ? broken.map(([text, n]) => `<p>${esc(text)} · ${n}</p>`).join('') : '<p class="tiny">No broken rules logged.</p>'}</div>`;
  $('#addRule').onclick = async () => {
    const text = $('#ruleText').value.trim();
    if (!text) return;
    state.rules = await gon.rules.save(state.rules.concat([{ text, source: 'Your rule' }]));
    renderRules(view);
  };
  $$('[data-del]', view).forEach(b => b.onclick = async () => { state.rules = await gon.rules.save(state.rules.filter(r => r.id !== b.dataset.del)); renderRules(view); });
  $$('[data-sug]', view).forEach(b => b.onclick = async () => {
    const s = SUGGESTED[Number(b.dataset.sug)];
    if (state.rules.some(r => r.text === s.text)) return;
    state.rules = await gon.rules.save(state.rules.concat([s]));
    renderRules(view);
  });
}

function renderSettings(view) {
  const fresh = state.fresh || {};
  view.innerHTML = `<div class="kicker">Settings</div><h1>This computer.</h1>
    <div class="card"><p>Version <span id="ver"></span></p>
      <p class="tiny">Backup: ${esc(fresh.backup || 'none yet')}</p>
      <div class="row" style="margin-top:12px"><button type="button" class="btn" id="openBackup">Open backup folder</button><button type="button" class="btn" id="restoreBtn">Restore backup</button><button type="button" class="btn" id="themeBtn">Dark or light</button><button type="button" class="btn" id="openData">Open data folder</button></div>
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
  $('#themeBtn').onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
  };
}

$('#logBtn').onclick = () => openTrade();
$('#lightboxClose').onclick = () => { $('#lightbox').hidden = true; };
$('#updateRestart').onclick = () => gon.updater.install();
gon.updater.onStatus(s => { $('#updatePill').hidden = !s || s.status !== 'ready'; });

(async function boot() {
  try {
    document.documentElement.dataset.theme = 'light';
    const [logs, flow, rules, settings, fresh, notes, shots] = await Promise.all([
      gon.logs.list(), gon.flow.list(), gon.rules.list(), gon.settings.get(), gon.fresh.status(), gon.playbookNotes.get(), gon.concept.list(),
    ]);
    state.logs = logs; state.flow = flow; state.rules = rules; state.settings = settings; state.fresh = fresh; state.notes = notes; state.shots = shots;
    go(params.get('tab') || 'title');
  } catch (err) {
    console.log('[renderer] boot', err && err.stack || err);
    $('#view').innerHTML = '<div class="card">The journal could not finish opening. Your files were not deleted.</div>';
  }
})();
window.cj = { go, openTrade };
