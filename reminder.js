// 「ドライブに保存しよう」のお知らせの係。15日と月末を過ぎても保存していなければ出す。
import { getAllRecords } from './db.js';
import { lastBackup } from './backup.js';
import { today, toDateText } from './format.js';

const $ = (id) => document.getElementById(id);
const LATER_KEY = 'kakeibo-remind-later';

// その日から見て、いちばん最近の「15日か月末」（当日を含む）
export function latestDeadline(date) {
  const [y, m, d] = date.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  if (d === lastDay) return date;
  if (d >= 15) return toDateText(new Date(y, m - 1, 15));
  return toDateText(new Date(y, m - 1, 0));
}

// last は最後に保存した日、firstRecord は最初に記録した日。なければ null
export function isDue(date, last, firstRecord) {
  if (!firstRecord) return false;
  const deadline = latestDeadline(date);
  // まだ一度も保存していないときは、使い始めてから最初の15日か月末が来るまで待つ
  return last ? last < deadline : firstRecord <= deadline;
}

export async function checkReminder() {
  let due = false;
  try {
    const records = await getAllRecords();
    const first = records.map((r) => r.createdAt).sort()[0];
    due = isDue(today(), lastBackup(), first ? toDateText(new Date(first)) : null)
      && localStorage.getItem(LATER_KEY) !== today();
  } catch (error) {
    console.error(error); // お知らせが出せなくても、記録はできるようにしておく
  }
  $('reminder').hidden = !due;
}

export function setUpReminder(openSettings) {
  $('reminder-go').addEventListener('click', openSettings);
  $('reminder-later').addEventListener('click', () => {
    localStorage.setItem(LATER_KEY, today()); // 今日はもう出さない。明日また出す
    $('reminder').hidden = true;
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkReminder(); });
  checkReminder();
}
