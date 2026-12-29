'use strict';
// Office, playbook notes, daily checklist, and concept diagrams.
// Uses state and helpers from app.js. Does not declare `api`.

function book() { return window.accuratePlaybookApi; }

function refLinks(refs) {
  const pack = book();
  return (refs || []).map(([tag, stamp]) => {
    const url = pack.videoUrl(tag, stamp);
    return `<button type="button" class="stamp" data-url="${esc(url)}">${esc(tag)} ${esc(stamp)}</button>`;
  }).join('');
}
function bindLinks(root) {
  $$('.stamp', root).forEach(b => b.onclick = () => gon.app.openExternal(b.dataset.url));
}
function noteBlock(item) {
  const inf = item.inference ? '<div class="kicker">inference</div>' : '';
  return `<div class="note${item.inference ? ' inference' : ''}">${inf}<p>${esc(item.text)}</p><div>${refLinks(item.refs)}</div></div>`;
}

function diagramCaption(id) {
  return ({
    sweep: 'Line: the prior high. The spike through it is the stop hunt, then price leaves.',
    smt: 'Top line: asset A takes the high. Bottom line: asset B does not.',
    wick: 'Left: small wick. Right: large wick.',
    daytype: 'Left: small wick after the level. Right: large wick, wait for continuation.',
    sequence: 'First mark: the stop hunt one level down. Second mark: the draw.',
    search: 'Lows, then highs, then lows.',
  })[id] || '';
}
function diagramSvg(id) {
  const stroke = 'currentColor';
  const common = `fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"`;
  if (id === 'sweep') {
    return `<svg class="diagram" viewBox="0 0 320 120" role="img" aria-label="Stop hunt illustration"><path ${common} d="M18 78 H78 L108 78 L132 28 L154 70 L190 64 L230 92 L302 84"/><path ${common} d="M18 48 H168"/></svg>`;
  }
  if (id === 'smt') {
    return `<svg class="diagram" viewBox="0 0 320 120" role="img" aria-label="SMT illustration"><path ${common} d="M16 52 H70 L96 18 L118 46 L170 42 L230 54 L304 48"/><path ${common} d="M16 34 H110"/><path ${common} d="M16 100 H80 L112 82 L150 90 L210 86 L304 94"/><path ${common} d="M16 74 H130"/></svg>`;
  }
  if (id === 'wick') {
    return `<svg class="diagram" viewBox="0 0 320 120" role="img" aria-label="Wick size illustration"><line ${common} x1="90" y1="28" x2="90" y2="46"/><rect x="74" y="46" width="32" height="46" fill="none" stroke="currentColor" stroke-width="1.6"/><line ${common} x1="90" y1="92" x2="90" y2="104"/><line ${common} x1="230" y1="14" x2="230" y2="62"/><rect x="214" y="62" width="32" height="28" fill="none" stroke="currentColor" stroke-width="1.6"/><line ${common} x1="230" y1="90" x2="230" y2="104"/></svg>`;
  }
  if (id === 'daytype') {
    return `<svg class="diagram" viewBox="0 0 320 120" role="img" aria-label="Reversal and continuation illustration"><path ${common} d="M16 36 H64 L86 92 L112 70 L156 76"/><path ${common} d="M176 32 H214 L232 100 L254 86 L304 92"/></svg>`;
  }
  if (id === 'sequence') {
    return `<svg class="diagram" viewBox="0 0 320 120" role="img" aria-label="Sequence illustration"><path ${common} d="M18 86 H88 L118 40 L148 62 L200 54 L252 28 L304 40"/><circle cx="118" cy="40" r="3.5" fill="currentColor"/><circle cx="252" cy="28" r="3.5" fill="currentColor"/></svg>`;
  }
  if (id === 'search') {
    return `<svg class="diagram" viewBox="0 0 320 120" role="img" aria-label="Search and destroy illustration"><path ${common} d="M16 58 L62 96 L108 28 L154 100 L200 24 L246 92 L304 52"/></svg>`;
  }
  return '';
}

function openLightbox(src) {
  const box = $('#lightbox');
  $('#lightboxImg').src = src;
  box.hidden = false;
}
function closeLightbox() {
  $('#lightbox').hidden = true;
  $('#lightboxImg').src = '';
}

function renderOffice(view) {
  const pack = book();
  const today = math.todayKey();
  const day = (state.checklist || []).find(d => d.date === today) || { checks: {} };
  const done = pack.CHECKLIST.filter(s => day.checks && day.checks[s.id]).length;
  const logs = filteredLogs();
  const todays = logs.filter(l => l.date === today);
  const rep = math.report(logs);
  const name = (state.settings && state.settings.profile && state.settings.profile.name) || 'Cole';
  view.innerHTML = `<div class="page-head"><div><div class="kicker">office</div><h1>The desk.</h1><div class="sub">${esc(name)} · ${esc(today)} · ${todays.length} trade${todays.length === 1 ? '' : 's'} today</div></div></div>
    <div class="office-grid stagger">
      <button type="button" class="route" data-go="checklist"><b>Checklist</b><span>${done} of ${pack.CHECKLIST.length} today</span></button>
      <button type="button" class="route" data-go="playbook"><b>Playbook</b><span>Model notes and your setups</span></button>
      <button type="button" class="route" data-go="trades"><b>Trade log</b><span>${logs.length} trades in view</span></button>
      <button type="button" class="route" data-go="calendar"><b>Calendar</b><span>Daily net</span></button>
    </div>
    <div class="desk stagger">
      <div class="card"><h2>Today</h2>
        <p class="note">${day.noTrade ? 'Marked no trade' + (day.reason ? ': ' + esc(day.reason) : '') + '.' : 'The checklist starts fresh each day. Yesterday stays in history.'}</p>
        <button type="button" class="btn" data-go="checklist">Open today's checklist</button>
      </div>
      <div class="card"><h2>In view</h2>
        <p class="mono ${tone(rep.net)}">${money(rep.net)}</p>
        <p class="tiny muted">win ${rep.winRate == null ? '—' : rep.winRate + '%'} · ${rep.trades || logs.length} trades</p>
        <div class="row" style="margin-top:12px"><button type="button" class="btn sm" data-go="analytics">Analytics</button><button type="button" class="btn sm" data-go="journal">Journal</button><button type="button" class="btn sm" data-go="erik">Erik</button></div>
      </div>
    </div>
    <div class="card" style="margin-top:16px"><h2>Recent trades</h2>${tradeTable(logs.slice(0, 6))}</div>`;
  $$('[data-go]', view).forEach(b => b.onclick = () => go(b.dataset.go));
  bindTradeRows(view);
}

function checklistDay(date) {
  return (state.checklist || []).find(d => d.date === date) || { date, checks: {}, noTrade: false, reason: '' };
}
function renderChecklist(view) {
  const pack = book();
  const date = state.checkDate || math.todayKey();
  const day = checklistDay(date);
  const done = pack.CHECKLIST.filter(s => day.checks && day.checks[s.id]).length;
  const history = (state.checklist || []).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  view.innerHTML = `<div class="page-head"><div><div class="kicker">daily checklist</div><h1>Today's pass.</h1><div class="sub">${done} of ${pack.CHECKLIST.length} · saves as you tick · a new day starts empty</div></div>
    <input id="checkDate" type="date" value="${esc(date)}" style="width:auto"></div>
    <div class="card stagger">${pack.CHECKLIST.map((step, i) => `<label class="check-row"><input type="checkbox" data-step="${esc(step.id)}" ${day.checks && day.checks[step.id] ? 'checked' : ''}><span><b>${i + 1}. ${esc(step.title)}</b><div class="tiny muted">${esc(step.detail)}</div><div>${refLinks(step.refs)}</div></span></label>`).join('')}
      <label class="row" style="margin-top:16px"><input type="checkbox" id="checkNo" ${day.noTrade ? 'checked' : ''}> No trade today</label>
      <label class="f" style="margin-top:10px">reason<input id="checkReason" value="${esc(day.reason || '')}" placeholder="optional"></label>
    </div>
    <div class="card" style="margin-top:16px"><h2>History</h2><div class="history">${history.map(d => `<button type="button" class="btn sm" data-day="${esc(d.date)}">${esc(d.date)} · ${pack.CHECKLIST.filter(s => d.checks && d.checks[s.id]).length}/${pack.CHECKLIST.length}${d.noTrade ? ' · no trade' : ''}</button>`).join('') || '<div class="tiny muted">No saved days yet.</div>'}</div></div>`;
  bindLinks(view);
  const persist = async () => {
    const checks = {};
    $$('[data-step]', view).forEach(box => { if (box.checked) checks[box.dataset.step] = true; });
    const saved = await gon.checklist.save({ date, checks, noTrade: $('#checkNo').checked, reason: $('#checkReason').value });
    state.checklist = (state.checklist || []).filter(d => d.date !== date).concat(saved);
  };
  $$('[data-step], #checkNo', view).forEach(el => el.onchange = () => persist().catch(err => toast(err.message || String(err))));
  $('#checkReason').onchange = () => persist().catch(err => toast(err.message || String(err)));
  $('#checkDate').onchange = () => { state.checkDate = $('#checkDate').value; renderChecklist(view); };
  $$('[data-day]', view).forEach(b => b.onclick = () => { state.checkDate = b.dataset.day; renderChecklist(view); });
}

function conceptBlock(diagram) {
  const shots = (state.conceptShots || []).filter(s => s.concept === diagram.id);
  return `<div class="concept" data-concept="${esc(diagram.id)}"><div class="kicker">simplified illustration</div><h2 style="margin-top:6px">${esc(diagram.title)}</h2>
    ${diagramSvg(diagram.id)}
    <p class="tiny muted">${esc(diagramCaption(diagram.id))}</p>
    <p class="tiny muted">${esc(diagram.note)}</p>
    <div class="row"><button type="button" class="btn sm" data-addshot="${esc(diagram.id)}">Add chart screenshot</button></div>
    <div class="shots">${shots.map(s => `<span><button type="button" data-full="gon://concept/${encodeURIComponent(s.file)}"><img src="gon://concept/${encodeURIComponent(s.file)}" alt=""></button> <button type="button" class="btn ghost sm" data-rmshot="${esc(s.id)}">remove</button></span>`).join('')}</div>
  </div>`;
}

function renderModel(view) {
  const pack = book();
  const notes = (state.playbookNotes && state.playbookNotes.text) || '';
  const setups = state.playbook.map(p => {
    const logs = filteredLogs().filter(l => (l.setup || '').toLowerCase() === p.name.toLowerCase());
    const rep = math.report(logs);
    return `<div class="card"><div class="row between"><h2>${esc(p.name)}</h2><button type="button" class="btn sm" data-edit="${esc(p.id)}">Edit</button></div>
      <div class="tiny muted">${logs.length} trades · <span class="${tone(rep.net)}">${money(rep.net)}</span> · win ${rep.winRate == null ? '—' : rep.winRate + '%'}</div>
      <p>${esc(p.notes || '')}</p>
      <ul>${(p.rules || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>`;
  }).join('');
  view.innerHTML = `<div class="page-head"><div><div class="kicker">accurate tradez</div><h1>Playbook.</h1><div class="sub">Notes on the videos, not trade calls. Your own setups stay below.</div></div><button type="button" class="btn primary" id="addPlay">New setup</button></div>
    <div class="card"><p class="note">${esc(pack.attribution)}</p>
      <div class="row">${Object.keys(pack.VIDEOS).map(tag => `<button type="button" class="stamp" data-url="${esc(pack.videoUrl(tag))}">${esc(tag)} · ${esc(pack.VIDEOS[tag].title)}</button>`).join('')}</div>
    </div>
    <div class="card" style="margin-top:16px"><h2>Top-down checklist</h2><p class="tiny muted">Work through it in order. Each step is a yes or no check.</p>
      ${pack.CHECKLIST.map((step, i) => `<div class="note"><b>${i + 1}. ${esc(step.title)}</b><p>${esc(step.detail)}</p><div>${refLinks(step.refs)}</div></div>`).join('')}
    </div>
    <div class="card" style="margin-top:16px"><h2>No-trade conditions</h2>${pack.NO_TRADE.map(noteBlock).join('')}</div>
    <div class="card" style="margin-top:16px"><h2>The sequences</h2><p class="tiny muted">From the main model video, 2:15 to 4:31. He says he focuses most on the second and third.</p>
      <table><thead><tr><th>Your draw</th><th>Stop hunt you trade after</th></tr></thead><tbody>${pack.SEQUENCES.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>
      <p class="note" style="margin-top:12px">Sequences can sit inside each other. On the way to the previous week's high there is a previous day's high, so the smaller sequence can be traded on the way to the bigger draw. When the bigger sequences line up in the same direction, he calls the trade higher probability. ${refLinks([['M', '5:06'], ['M', '5:39']])}</p>
    </div>
    <div class="card" style="margin-top:16px"><h2>Diagrams</h2>${pack.DIAGRAMS.map(conceptBlock).join('')}
      <p class="note inference" style="margin-top:16px"><span class="kicker">left out</span> No V-shape or CISD diagram. The notes name a V-shape and a CSD, and say the backtest uses "change in state," but they do not define the candle geometry. No gap diagram either: a higher-timeframe gap is named as a key level, not drawn.</p>
    </div>
    <div class="card" style="margin-top:16px"><h2>Main model notes</h2><p class="tiny muted">The Trading System That Removed All Guessing, Accurate Tradez, Sep 20, 2026, 34:12.</p>${pack.MODEL.map(noteBlock).join('')}</div>
    <div class="card" style="margin-top:16px"><h2>Examples in the main video</h2><p class="tiny muted">He says these are recent trades he took himself. Chart details below are only what he says out loud.</p>${pack.EXAMPLES.map(noteBlock).join('')}</div>
    <div class="card" style="margin-top:16px"><h2>Weekly recap: lessons</h2><p class="tiny muted">Weekly Trading Recap — The Trades I Took This Week, Accurate Tradez, Oct 4, 2026, 27:37.</p>${pack.RECAP.map(noteBlock).join('')}</div>
    <div class="card" style="margin-top:16px"><h2>Backtesting</h2><p class="tiny muted">I Finally Backtested My Trading Model..., Accurate Tradez, Jun 7, 2026, 33:06.</p>${pack.BACKTEST.map(noteBlock).join('')}${noteBlock(pack.BACKTEST_LOG)}</div>
    <div class="card" style="margin-top:16px"><h2>Conflicts, unclear captions and gaps</h2>${pack.CONFLICTS.map(noteBlock).join('')}</div>
    <div class="card" style="margin-top:16px"><h2>Timestamp index</h2>${pack.TIMESTAMPS.map(row => `<div class="note"><p>${esc(row[0])}</p>${refLinks([[row[1], row[2]]])}</div>`).join('')}</div>
    <div class="card" style="margin-top:16px"><h2>Your notes</h2><label class="f">notes<textarea id="ownNotes" rows="5">${esc(notes)}</textarea></label><button type="button" class="btn" id="saveNotes" style="margin-top:10px">Save notes</button></div>
    <div class="page-head" style="margin-top:28px"><div><h1 style="font-size:28px">Your setups</h1><div class="sub">Add and edit your own playbook entries</div></div></div>
    <div class="grid-2">${setups}</div>`;
  bindLinks(view);
  $('#addPlay').onclick = () => editPlay(null);
  $$('[data-edit]', view).forEach(b => b.onclick = () => editPlay(state.playbook.find(p => p.id === b.dataset.edit)));
  $('#saveNotes').onclick = async () => {
    state.playbookNotes = await gon.playbookNotes.save($('#ownNotes').value);
    toast('Notes saved');
  };
  $$('[data-addshot]', view).forEach(b => b.onclick = async () => {
    state.conceptShots = await gon.concept.add(b.dataset.addshot);
    renderModel(view);
  });
  $$('[data-rmshot]', view).forEach(b => b.onclick = async () => {
    state.conceptShots = await gon.concept.remove(b.dataset.rmshot);
    renderModel(view);
  });
  $$('[data-full]', view).forEach(b => b.onclick = () => openLightbox(b.dataset.full));
}
document.getElementById('lightboxClose').onclick = () => closeLightbox();
document.getElementById('lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') closeLightbox(); });
