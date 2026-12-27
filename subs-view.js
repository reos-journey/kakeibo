// サブスク画面の係。
import { allSubs, monthlyTotal, isPastThisMonth, dueDate, addSub, updateSub, removeSub, setStopped, runSubs } from './subs.js';
import { allItems, itemName, visibleItems } from './settings.js';
import { paint } from './colors.js';
import { dayLabel, yen } from './format.js';
import { parseAmount, MAX_AMOUNT } from './amount.js';

const $ = (id) => document.getElementById(id);
let editing = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function subRow(sub) {
  const button = el('button', 'record');
  button.type = 'button';
  const disc = el('span', 'disc');
  disc.setAttribute('aria-hidden', 'true');
  paint(disc, sub.category, sub.name);
  const text = el('span', 'record-text', sub.name);
  const when = sub.stopped ? '停止中' : `次は${dayLabel(dueDate(sub.next, sub.day))}`;
  text.append(el('small', '', `${when}・${itemName('payments', sub.payment)}`));
  button.append(disc, text, el('span', 'record-amount', yen(sub.amount)));
  button.addEventListener('click', () => openSub(sub));
  const li = el('li', sub.stopped ? 'is-stopped' : '');
  li.append(button);
  return li;
}

export function drawSubs(message = '') {
  const subs = allSubs();
  $('subs-total').textContent = yen(monthlyTotal());
  $('subs-list').hidden = subs.length === 0;
  $('subs-list').replaceChildren(...subs.map(subRow));
  $('subs-message').textContent = message || (subs.length ? '' : '毎月決まって払うものを登録すると、引き落とし日に自動で支出に入るよ');
}

function fillSelect(select, group, selected) {
  const items = allItems(group).filter((item) => !item.hidden || item.id === selected);
  select.replaceChildren(...items.map((item) => new Option(item.name, item.id)));
  select.value = items.some((item) => item.id === selected) ? selected : items[0].id;
}

function drawThisMonth() {
  $('sub-this-month-row').hidden = Boolean(editing) || !isPastThisMonth(Number($('sub-day').value));
}

function openSub(sub = null) {
  editing = sub;
  $('sub-title').textContent = sub ? 'サブスクを直す' : 'サブスクを足す';
  $('sub-name').value = sub?.name ?? '';
  $('sub-amount').value = sub ? sub.amount.toLocaleString('ja-JP') : '';
  $('sub-day').value = String(sub?.day ?? 1);
  fillSelect($('sub-category'), 'expense', sub?.category ?? 'subsc');
  fillSelect($('sub-payment'), 'payments', sub?.payment ?? visibleItems('payments')[0].id);
  $('sub-this-month').checked = true;
  $('sub-error').textContent = '';
  $('sub-hint').hidden = !sub;
  $('sub-edit-actions').hidden = !sub;
  $('sub-stop').textContent = sub?.stopped ? '再開する' : '停止する';
  drawThisMonth();
  $('sub-dialog').showModal();
}

// 変えた内容を保存し、引き落とし日が来ていればすぐ記録する
async function apply(action, message) {
  try {
    action();
  } catch (error) {
    console.error(error);
    $('sub-error').textContent = '保存できなかった。もう一度押してみて';
    return;
  }
  $('sub-dialog').close();
  const added = await runSubs();
  drawSubs(added ? `${message}。${added}件を支出に記録したよ` : message);
}

function submit(event) {
  event.preventDefault();
  const values = {
    name: $('sub-name').value.trim(),
    amount: parseAmount($('sub-amount').value),
    day: Number($('sub-day').value),
    category: $('sub-category').value,
    payment: $('sub-payment').value,
  };
  if (!values.name) return void ($('sub-error').textContent = '名前を入れてね');
  if (values.amount < 1) return void ($('sub-error').textContent = '金額を入れてね');
  if (values.amount > MAX_AMOUNT) return void ($('sub-error').textContent = '金額が大きすぎるよ');
  if (editing) apply(() => updateSub(editing.id, values), '直したよ');
  else apply(() => addSub(values, $('sub-this-month').checked), '登録したよ');
}

export function setUpSubs() {
  $('sub-day').replaceChildren(...Array.from({ length: 31 }, (_, i) => new Option(i === 30 ? '31日（月末）' : `${i + 1}日`, String(i + 1))));
  $('sub-add').addEventListener('click', () => openSub());
  $('sub-form').addEventListener('submit', submit);
  $('sub-day').addEventListener('change', drawThisMonth);
  $('sub-cancel').addEventListener('click', () => $('sub-dialog').close());
  $('sub-stop').addEventListener('click', () => {
    const stop = !editing.stopped;
    apply(() => setStopped(editing.id, stop), stop ? '停止したよ' : '再開したよ');
  });
  $('sub-delete').addEventListener('click', () => {
    $('sub-delete-detail').textContent = `${editing.name} ${yen(editing.amount)}`;
    $('sub-delete-dialog').showModal();
  });
  $('sub-delete-no').addEventListener('click', () => $('sub-delete-dialog').close());
  $('sub-delete-yes').addEventListener('click', () => {
    $('sub-delete-dialog').close();
    apply(() => removeSub(editing.id), '消したよ');
  });
}
