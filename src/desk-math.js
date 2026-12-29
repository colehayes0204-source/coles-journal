'use strict';
// Streaks, month R, and process XP. Computed from saved trades and day records.

const TZ = 'America/New_York';

function nyParts(date = new Date()) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hour12: false, weekday: 'short',
    year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const p = {};
  for (const part of dtf.formatToParts(date)) if (part.type !== 'literal') p[part.type] = part.value;
  const dow = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
  return { ymd: `${p.year}-${p.month}-${p.day}`, year: Number(p.year), month: Number(p.month), day: Number(p.day), dow };
}

function ymdAdd(ymd, days) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function dowOf(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function nthWeekday(year, month, weekday, n) {
  let count = 0;
  for (let day = 1; day <= 31; day++) {
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (dt.getUTCMonth() !== month - 1) break;
    if (dt.getUTCDay() === weekday) {
      count++;
      if (count === n) return dt.toISOString().slice(0, 10);
    }
  }
  return null;
}

function lastWeekday(year, month, weekday) {
  for (let day = 31; day >= 1; day--) {
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (dt.getUTCMonth() !== month - 1) continue;
    if (dt.getUTCDay() === weekday) return dt.toISOString().slice(0, 10);
  }
  return null;
}

function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function observed(ymd) {
  const dow = dowOf(ymd);
  if (dow === 6) return ymdAdd(ymd, -1);
  if (dow === 0) return ymdAdd(ymd, 1);
  return ymd;
}

function holidays(year) {
  const goodFriday = ymdAdd(easterSunday(year), -2);
  return new Set([
    observed(`${year}-01-01`),
    nthWeekday(year, 1, 1, 3),
    nthWeekday(year, 2, 1, 3),
    goodFriday,
    lastWeekday(year, 5, 1),
    observed(`${year}-06-19`),
    observed(`${year}-07-04`),
    nthWeekday(year, 9, 1, 1),
    nthWeekday(year, 11, 4, 4),
    observed(`${year}-12-25`),
  ]);
}

function isMarketDay(ymd) {
  const dow = dowOf(ymd);
  if (dow === 0 || dow === 6) return false;
  return !holidays(Number(ymd.slice(0, 4))).has(ymd);
}

function num(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function validR(trade) {
  const entry = num(trade.entry), stop = num(trade.stop), exit = num(trade.exit);
  if (entry == null || stop == null || exit == null) return null;
  const risk = Math.abs(entry - stop);
  if (!risk) return null;
  const sign = trade.direction === 'short' ? -1 : 1;
  return Math.round(((exit - entry) * sign / risk) * 100) / 100;
}

function tradePnl(trade) {
  const stored = num(trade.pnl);
  if (stored != null) return stored;
  return null;
}

function monthReport(trades, now = new Date()) {
  const month = nyParts(now).ymd.slice(0, 7);
  let sum = 0, counted = 0;
  const flagged = [];
  for (const trade of trades || []) {
    if (!trade || String(trade.date || '').slice(0, 7) !== month) continue;
    const r = validR(trade);
    if (r == null) flagged.push(trade.id || trade.date);
    else { sum += r; counted++; }
  }
  return { month, r: Math.round(sum * 100) / 100, counted, flagged };
}

function dayMap(days) {
  const map = {};
  for (const day of days || []) if (day && day.date) map[day.date] = day;
  return map;
}

function tradesOn(trades, date) {
  return (trades || []).filter(t => t && t.date === date);
}

function brokeRule(trade) {
  if (trade.offPlan === true) return true;
  if (trade.followedPlan === false) return true;
  return Array.isArray(trade.ruleChecks) && trade.ruleChecks.some(r => r && r.ok === false);
}

function ruleDay(date, trades, days) {
  const day = days[date];
  if (!day || day.reviewDone !== true) return false;
  const list = tradesOn(trades, date);
  if (!list.length) return day.noTrade === true || day.reviewDone === true;
  return list.every(t => !brokeRule(t) && t.followedPlan === true);
}

function eachMarketDay(from, to, fn) {
  let cursor = from;
  while (cursor <= to) {
    if (isMarketDay(cursor)) fn(cursor);
    cursor = ymdAdd(cursor, 1);
  }
}

function firstDate(trades, days, today) {
  const dates = [];
  for (const t of trades || []) if (t && t.date) dates.push(t.date);
  for (const d of days || []) if (d && d.date) dates.push(d.date);
  dates.sort();
  return dates[0] || today;
}

function ruleStreak(trades, dayRows, now = new Date()) {
  const today = nyParts(now).ymd;
  const days = dayMap(dayRows);
  let current = 0, best = 0;
  const start = firstDate(trades, dayRows, today);
  eachMarketDay(start, today, (date) => {
    const ok = ruleDay(date, trades, days);
    const broken = tradesOn(trades, date).some(brokeRule);
    if (date === today && !ok && !broken) return;
    if (ok) { current++; if (current > best) best = current; }
    else current = 0;
  });
  if (current > best) best = current;
  return { current, best };
}

function winStreak(trades) {
  const by = {};
  for (const trade of trades || []) {
    if (!trade || !trade.date) continue;
    const pnl = tradePnl(trade);
    by[trade.date] = by[trade.date] || { pnl: 0, known: true };
    if (pnl == null) by[trade.date].known = false;
    else by[trade.date].pnl += pnl;
  }
  const dates = Object.keys(by).sort();
  let current = 0, best = 0;
  for (const date of dates) {
    const row = by[date];
    if (row.known && row.pnl > 0) { current++; if (current > best) best = current; }
    else current = 0;
  }
  return { current, best };
}

function processXp(trades, dayRows) {
  let xp = 0;
  const notes = [];
  for (const day of dayRows || []) {
    if (day && day.prepDone) { xp += 10; notes.push('prep'); }
    if (day && day.reviewDone) { xp += 10; notes.push('review'); }
  }
  for (const trade of trades || []) {
    if (!trade) continue;
    xp += 5;
    if (trade.followedPlan === true) xp += 8;
    else if (trade.followedPlan === false || trade.offPlan === true) xp += 4;
  }
  const level = Math.floor(xp / 40) + 1;
  return { xp, level, into: xp % 40, need: 40 };
}

function achievements(trades, dayRows, streak) {
  const reviews = (dayRows || []).filter(d => d && d.reviewDone).length;
  const honest = (trades || []).some(t => t && (t.followedPlan === false || t.offPlan === true));
  return [
    { id: 'prep', label: 'First prep', earned: (dayRows || []).some(d => d && d.prepDone) },
    { id: 'review', label: 'First review', earned: reviews >= 1 },
    { id: 'honest', label: 'Named a broken rule', earned: honest },
    { id: 'streak5', label: 'Five rule days', earned: (streak && streak.best >= 5) },
    { id: 'reviews10', label: 'Ten reviews', earned: reviews >= 10 },
  ];
}

function brokenRuleCounts(trades) {
  const counts = {};
  for (const trade of trades || []) {
    for (const rule of trade.ruleChecks || []) {
      if (rule && rule.ok === false) counts[rule.text || rule.id] = (counts[rule.text || rule.id] || 0) + 1;
    }
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

const deskMathApi = {
  nyParts, isMarketDay, holidays, validR, monthReport, ruleStreak, winStreak,
  processXp, achievements, brokenRuleCounts, ruleDay,
};
if (typeof module !== 'undefined' && module.exports) module.exports = deskMathApi;
if (typeof window !== 'undefined') window.deskMathApi = deskMathApi;
