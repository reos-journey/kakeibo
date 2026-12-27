// 一覧画面の係。
import { getRecordsOfMonth } from './db.js';
import { askDelete } from './remove.js';
import { drawSummary } from './summary.js';
import { paint } from './colors.js';
import { today, moveMonth, monthLabel, dayLabel, yen, categoryName, paymentName } from './format.js';

const $ = (id) => document.getElementById(id);
let thisMonth = today().slice(0, 7);
let month = thisMonth;
let onPick = () => {};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function recordRow(record) {
  const button = el('button', 'record');
  button.type = 'button';
  button.dataset.record = record.id;
  const text = el('span', 'record-text', categoryName(record));
  const detail = [paymentName(record), record.memo].filter(Boolean).join('・');
  if (detail) text.append(el('small', '', detail));
  const sign = record.kind === 'income' ? '+' : '';
  const disc = el('span', 'disc');
  disc.setAttribute('aria-hidden', 'true');
  paint(disc, record.category, categoryName(record));
  button.append(disc, text, el('span', `record-amount ${record.kind}`, sign + yen(record.amount)));
  button.addEventListener('click', () => onPick(record));

  const trash = el('button', 'trash');
  trash.type = 'button';
  trash.setAttribute('aria-label', `${categoryName(record)} ${yen(record.amount)}を消す`);
  trash.append($('trash-icon').content.cloneNode(true));
  trash.addEventListener('click', () => askDelete(record, () => showList('消したよ')));

  const li = el('li');
  li.append(button, trash);
  return li;
}

// 今月を見ていたなら、月が変わったときに新しい月へ進める
function keepThisMonth() {
  const now = today().slice(0, 7);
  if (month === thisMonth) month = now;
  thisMonth = now;
}

export async function showList(message = '') {
  const wanted = month;
  $('month-title').textContent = monthLabel(month);
  let records;
  try {
    records = await getRecordsOfMonth(month);
  } catch (error) {
    console.error(error);
    drawSummary([]);
    $('records').replaceChildren();
    $('list-message').textContent = '記録を読み込めなかった。もう一度開いてみて';
    return;
  }
  if (wanted !== month) return; // 読み込み中に別の月へ移っていたら、古い結果は使わない

  drawSummary(records);

  // 新しい日付が上。同じ日なら、あとから入れたものが上
  records.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const nodes = [];
  let day;
  let list;
  for (const record of records) {
    if (record.date !== day) {
      day = record.date;
      list = el('ul', 'day');
      nodes.push(el('h2', '', dayLabel(day)), list);
    }
    list.append(recordRow(record));
  }
  $('records').replaceChildren(...nodes);
  $('list-message').textContent = message || (records.length ? '' : 'この月の記録はまだないよ');
}

export function setUpList(pick) {
  onPick = pick;
  const go = (step) => { month = moveMonth(month, step); showList(); };
  $('month-prev').addEventListener('click', () => go(-1));
  $('month-next').addEventListener('click', () => go(1));
}

export const setMonth = (value) => { month = value; };

export function openList() {
  keepThisMonth();
  showList();
}
