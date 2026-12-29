'use strict';
// Funded-account cash. Separate from trading P&L. Uses only entered amounts.

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function monthOf(date) { return String(date || '').slice(0, 7); }
function addMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 1));
  return d.toISOString().slice(0, 7);
}
function monthsInclusive(start, end) {
  if (!/^\d{4}-\d{2}$/.test(start) || !/^\d{4}-\d{2}$/.test(end) || start > end) return [];
  const out = [];
  let cur = start;
  while (cur <= end) { out.push(cur); cur = addMonth(cur); }
  return out;
}
function feeMonths(fee, asOfMonth) {
  const start = String(fee.startMonth || '').slice(0, 7);
  const stop = fee.stoppedMonth ? String(fee.stoppedMonth).slice(0, 7) : asOfMonth;
  const end = stop < asOfMonth ? stop : asOfMonth;
  return monthsInclusive(start, end);
}
function cashReport(data, asOfMonth) {
  const expenses = data.expenses || [];
  const payouts = data.payouts || [];
  const fees = data.fees || [];
  const spentItems = [];
  for (const e of expenses) spentItems.push({ accountId: e.accountId || '', month: monthOf(e.date), amount: num(e.amount) });
  for (const fee of fees) {
    for (const month of feeMonths(fee, asOfMonth)) spentItems.push({ accountId: fee.accountId || '', month, amount: num(fee.amount) });
  }
  const paidItems = payouts.map(p => ({ accountId: p.accountId || '', month: monthOf(p.date), amount: num(p.amount) }));
  const sum = (list) => Math.round(list.reduce((s, x) => s + x.amount, 0) * 100) / 100;
  const byAccount = {};
  const byMonth = {};
  for (const item of spentItems) {
    byAccount[item.accountId] = byAccount[item.accountId] || { spent: 0, payouts: 0 };
    byAccount[item.accountId].spent += item.amount;
    byMonth[item.month] = byMonth[item.month] || { spent: 0, payouts: 0 };
    byMonth[item.month].spent += item.amount;
  }
  for (const item of paidItems) {
    byAccount[item.accountId] = byAccount[item.accountId] || { spent: 0, payouts: 0 };
    byAccount[item.accountId].payouts += item.amount;
    byMonth[item.month] = byMonth[item.month] || { spent: 0, payouts: 0 };
    byMonth[item.month].payouts += item.amount;
  }
  for (const key of Object.keys(byAccount)) {
    byAccount[key].spent = Math.round(byAccount[key].spent * 100) / 100;
    byAccount[key].payouts = Math.round(byAccount[key].payouts * 100) / 100;
    byAccount[key].net = Math.round((byAccount[key].payouts - byAccount[key].spent) * 100) / 100;
  }
  for (const key of Object.keys(byMonth)) {
    byMonth[key].spent = Math.round(byMonth[key].spent * 100) / 100;
    byMonth[key].payouts = Math.round(byMonth[key].payouts * 100) / 100;
    byMonth[key].net = Math.round((byMonth[key].payouts - byMonth[key].spent) * 100) / 100;
  }
  const spent = sum(spentItems);
  const paid = sum(paidItems);
  return { spent, payouts: paid, net: Math.round((paid - spent) * 100) / 100, byAccount, byMonth };
}
function finite(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function accountProgress(account) {
  account = account || {};
  const size = finite(account.size);
  const balance = finite(account.balance);
  const target = finite(account.profitTarget);
  const dd = finite(account.drawdownLimit);
  const high = finite(account.highBalance);
  const stop = finite(account.trailStop);
  const type = account.drawdownType === 'static' || account.drawdownType === 'trailing' ? account.drawdownType : '';
  const out = { toTarget: null, room: null, floor: null, type, explain: '' };
  if (size != null && balance != null && target != null && target > 0) {
    out.toTarget = Math.round((balance - size) * 100) / 100;
    out.target = target;
  }
  if (type === 'static') {
    if (size != null && balance != null && dd != null && dd > 0) {
      out.floor = Math.round((size - dd) * 100) / 100;
      out.room = Math.round((balance - out.floor) * 100) / 100;
      out.explain = 'Static drawdown. The line stays at starting size minus the drawdown limit. Room is the current balance minus that line. This is from the numbers you entered, not a firm figure.';
    } else {
      out.explain = 'Static drawdown needs starting size, current balance, and the drawdown limit. Room is not shown until those are entered.';
    }
  } else if (type === 'trailing') {
    if (balance != null && dd != null && dd > 0 && high != null) {
      let floor = high - dd;
      if (stop != null) floor = Math.min(floor, stop);
      out.floor = Math.round(floor * 100) / 100;
      out.room = Math.round((balance - out.floor) * 100) / 100;
      out.explain = stop != null
        ? 'Trailing drawdown. The line is the highest balance you entered minus the drawdown limit, and it will not rise above the level where trailing stops. Room is the current balance minus that line. This is from the numbers you entered, not a firm figure.'
        : 'Trailing drawdown. The line is the highest balance you entered minus the drawdown limit. Room is the current balance minus that line. This is from the numbers you entered, not a firm figure.';
    } else {
      out.explain = 'Trailing drawdown needs current balance, the highest balance, and the drawdown limit. Room is not shown until those are entered.';
    }
  } else {
    out.explain = 'Drawdown type is not set, so room to drawdown is not calculated.';
  }
  return out;
}

const cashMathApi = { cashReport, accountProgress, feeMonths };
if (typeof module !== 'undefined' && module.exports) module.exports = cashMathApi;
if (typeof window !== 'undefined') window.cashMathApi = cashMathApi;
