// 毎月決まって引き落とされるもの（サブスクなど）の係。
// 引き落とし日が来たら、ふつうの支出として記録を1件作る。
import { addMissingRecords } from './db.js';
import { today, moveMonth, toDateText } from './format.js';
import { newId } from './id.js';

const KEY = 'kakeibo-subs';
const MAX_MONTHS = 36; // iPhoneの時計が狂っていても、記録を作りすぎないための上限

// 1件の中身：{ id, name, amount, day, category, payment, next, stopped }
// next は「次に記録する月」（2027-01 の形）。記録を作るたびに1か月進めるので、
// 自動で入った記録を消しても、また作られることはない。
export function isValidSub(s) {
  return typeof s?.id === 'string' && s.id !== '' && typeof s.name === 'string'
    && Number.isSafeInteger(s.amount) && s.amount > 0
    && Number.isInteger(s.day) && s.day >= 1 && s.day <= 31
    && typeof s.category === 'string' && typeof s.payment === 'string'
    && /^\d{4}-(0[1-9]|1[0-2])$/.test(s.next);
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(data) && data.every(isValidSub)) return data;
  } catch (error) {
    console.error(error);
  }
  return [];
}

function change(edit) {
  const subs = load();
  edit(subs);
  localStorage.setItem(KEY, JSON.stringify(subs));
}

// 31日の設定で、30日までしかない月は月末にする
export function dueDate(month, day) {
  const [y, m] = month.split('-').map(Number);
  return toDateText(new Date(y, m - 1, Math.min(day, new Date(y, m, 0).getDate())));
}

const thisMonth = () => today().slice(0, 7);
export const isPastThisMonth = (day) => dueDate(thisMonth(), day) <= today();

// 次の引き落としが近い順。停止中のものは下
export const allSubs = () => load().sort((a, b) => Boolean(a.stopped) - Boolean(b.stopped)
  || dueDate(a.next, a.day).localeCompare(dueDate(b.next, b.day)));
export const monthlyTotal = () => load().filter((s) => !s.stopped).reduce((sum, s) => sum + s.amount, 0);

export const addSub = (values, includeThisMonth) => change((subs) => {
  const skip = isPastThisMonth(values.day) && !includeThisMonth;
  subs.push({ id: newId(), ...values, next: skip ? moveMonth(thisMonth(), 1) : thisMonth(), stopped: false });
});

export const updateSub = (id, values) => change((subs) => {
  Object.assign(subs.find((s) => s.id === id), values);
});

export const removeSub = (id) => change((subs) => {
  subs.splice(subs.findIndex((s) => s.id === id), 1);
});

export const setStopped = (id, stopped) => change((subs) => {
  const sub = subs.find((s) => s.id === id);
  sub.stopped = stopped;
  if (stopped) return;
  // 再開したとき、止めていた間の分は記録しない
  const from = isPastThisMonth(sub.day) ? moveMonth(thisMonth(), 1) : thisMonth();
  if (sub.next < from) sub.next = from;
});

async function recordDue() {
  const now = new Date().toISOString();
  const records = [];
  const nextOf = new Map();
  for (const sub of load()) {
    if (sub.stopped) continue;
    let { next } = sub;
    for (let i = 0; i < MAX_MONTHS && dueDate(next, sub.day) <= today(); i += 1) {
      records.push({
        id: `sub-${sub.id}-${next}`, // 同じ月の分が2件にならないように、月ごとに決まった番号にする
        kind: 'expense',
        amount: sub.amount,
        date: dueDate(next, sub.day),
        category: sub.category,
        payment: sub.payment,
        memo: sub.name,
        createdAt: now,
        updatedAt: now,
      });
      next = moveMonth(next, 1);
    }
    if (next !== sub.next) nextOf.set(sub.id, next);
  }
  if (!records.length) return 0;
  // 先に記録を入れてから月を進める。途中で止まっても、次に開いたときにやり直せる
  await addMissingRecords(records);
  change((subs) => {
    for (const sub of subs) if (nextOf.has(sub.id)) sub.next = nextOf.get(sub.id);
  });
  return records.length;
}

// 引き落とし日が来ている分を記録する。同時に2回動かないように順番に行う
let queue = Promise.resolve(0);
export function runSubs() {
  queue = queue.then(recordDue).catch((error) => {
    console.error(error);
    return 0;
  });
  return queue;
}

export const exportSubs = () => load();
export const mergeSubs = (incoming) => change((subs) => {
  const have = new Set(subs.map((s) => s.id));
  subs.push(...incoming.filter((s) => !have.has(s.id)));
});
