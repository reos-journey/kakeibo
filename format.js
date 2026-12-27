// 日付・金額・名前を、画面で読みやすい形にする係。
import { itemName } from './settings.js';

const pad = (n) => String(n).padStart(2, '0');

// 世界標準時だと日本の朝9時まで前日になるので、iPhoneの時計の日付を使う
export const today = () => daysFromToday(0);

// -1 なら昨日
export function daysFromToday(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateText(d);
}

export const toDateText = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function moveMonth(month, step) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + step, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function monthLabel(month) {
  const [y, m] = month.split('-').map(Number);
  return `${y}年${m}月`;
}

export function dayLabel(date) {
  const [y, m, d] = date.split('-').map(Number);
  return `${m}月${d}日（${'日月火水木金土'[new Date(y, m - 1, d).getDay()]}）`;
}

export const yen = (amount) => `${amount < 0 ? '−' : ''}¥${Math.abs(amount).toLocaleString('ja-JP')}`;

export const categoryName = (record) => itemName(record.kind, record.category);
export const paymentName = (record) => (record.payment ? itemName('payments', record.payment) : '');
