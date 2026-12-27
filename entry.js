// 入力画面の係。新しく記録するときも、直すときも同じ画面を使う。
import { allItems, visibleItems } from './settings.js';
import { newId } from './id.js';
import { parseAmount, MAX_AMOUNT } from './amount.js';
import { colorOf, paint } from './colors.js';
import { parseQuick } from './quick.js';
import { setUpVoice, resetVoice } from './voice.js';
import { saveRecord } from './db.js';
import { askDelete } from './remove.js';
import { today, daysFromToday, yen, categoryName } from './format.js';

const $ = (id) => document.getElementById(id);
const LAST_PAYMENT_KEY = 'kakeibo-last-payment';

const state = { kind: 'expense', category: null, payment: null, editing: null, dateTouched: false };
let sortedText = ''; // 最後に振り分けた文
let onEditEnd = () => {};

function lastPayment() {
  const saved = localStorage.getItem(LAST_PAYMENT_KEY);
  const choices = visibleItems('payments');
  return choices.some((p) => p.id === saved) ? saved : choices[0].id;
}

function drawChoices(box, items, selected, onSelect) {
  box.replaceChildren(...items.map((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    const label = document.createElement('span');
    // 長い名前は「・」のところで折り返す
    item.name.split(/(?<=[・/])/).forEach((part, i) => label.append(...(i ? [document.createElement('wbr')] : []), part));
    button.append(label);
    if (box.id === 'categories') paint(button, item.id, item.name);
    button.dataset.id = item.id;
    button.setAttribute('aria-pressed', String(item.id === selected));
    button.addEventListener('click', () => {
      for (const b of box.children) b.setAttribute('aria-pressed', String(b === button));
      onSelect(item.id);
    });
    return button;
  }));
}

// 金額の背景を、選んだ種類の色にする
function tintAmount() {
  const box = $('amount-box');
  if (state.category) box.style.setProperty('--c', colorOf(state.category));
  else box.style.removeProperty('--c');
}

// 非表示にしたものは出さない。ただし直している記録で使っていたものは、選び直さなくて済むように残す
function choicesFor(group, usedId) {
  return allItems(group).filter((item) => !item.hidden || item.id === usedId);
}

function draw() {
  for (const b of document.querySelectorAll('[data-kind]')) {
    b.setAttribute('aria-pressed', String(b.dataset.kind === state.kind));
  }
  tintAmount();
  drawChoices($('categories'), choicesFor(state.kind, state.editing?.category), state.category, (id) => { state.category = id; tintAmount(); });
  drawChoices($('payments'), choicesFor('payments', state.editing?.payment), state.payment, (id) => { state.payment = id; });
  $('payment-section').hidden = state.kind === 'income';
  $('quick-box').hidden = Boolean(state.editing);
  $('edit-title').hidden = !state.editing;
  $('edit-actions').hidden = !state.editing;
  $('save').textContent = state.editing ? '直した内容で保存する' : '保存する';
}

function showMessage(text, isError = false) {
  $('message').textContent = text;
  $('message').classList.toggle('error', isError);
}

function fill({ kind, amount, date, category, payment, memo }, editing) {
  Object.assign(state, { kind, category, payment: payment ?? lastPayment(), editing, dateTouched: false });
  $('amount').value = amount ? amount.toLocaleString('ja-JP') : '';
  $('date').value = date;
  $('memo').value = memo;
  $('quick-text').value = '';
  sortedText = '';
  resetVoice();
  $('quick-message').textContent = '';
  showMessage('');
  draw();
}

const clear = () =>
  fill({ kind: 'expense', amount: 0, date: today(), category: null, payment: null, memo: '' }, null);

// 設定を変えたあとに呼ぶ。書きかけの金額やメモは残す
export function refreshEntry() {
  if (!visibleItems(state.kind).some((item) => item.id === state.category)) state.category = null;
  if (!visibleItems('payments').some((item) => item.id === state.payment)) state.payment = lastPayment();
  draw();
}

export const isEditing = () => Boolean(state.editing);
export const startEdit = (record) => fill(record, record);
export const stopEdit = () => clear();

// 見つかったものだけ入れる。保存は自動ではせず、本人が確認してから押す
function applyQuick() {
  const text = $('quick-text').value.trim();
  if (!text) {
    $('quick-message').textContent = '例のように、話すか書くかしてね';
    return;
  }
  const lists = {
    expense: visibleItems('expense'),
    income: visibleItems('income'),
    payments: visibleItems('payments'),
  };
  sortedText = text;
  const found = parseQuick(text, lists, state.kind);

  if (found.kind !== state.kind) {
    state.kind = found.kind;
    state.category = null;
  }
  if (found.category) state.category = found.category;
  if (found.payment) state.payment = found.payment;
  if (found.amount) $('amount').value = found.amount.toLocaleString('ja-JP');
  if (found.memo) $('memo').value = found.memo;
  if (found.day !== null) {
    $('date').value = daysFromToday(found.day);
    state.dateTouched = true;
  }
  draw();
  showMessage('');

  const missing = [
    !parseAmount($('amount').value) && '金額',
    !state.category && '種類',
  ].filter(Boolean).join('と');
  let message = missing ? `${missing}がわからなかった。上で入れてね` : '入れたよ。合ってたら「保存する」を押してね';
  if (found.amounts > 1) message = `金額が${found.amounts}つあったから、最初のを入れたよ。確認してね`;
  $('quick-message').textContent = message;
  $('quick-text').blur(); // キーボードを閉じて、結果を見えるようにする
}

function findProblem(amount) {
  if (amount < 1) return '金額を入れてね';
  if (amount > MAX_AMOUNT) return '金額が大きすぎるよ';
  if (!state.category) return '種類を選んでね';
  if (!$('date').value) return '日付を選んでね';
  return null;
}

// 自分で選んだ日付と、直している記録の日付は変えない
function keepToday() {
  if (!state.editing && !state.dateTouched && $('date').value !== today()) $('date').value = today();
}

async function submit() {
  // 話したあと「振り分け」を押さずに保存を押したら、先に振り分けて中身を見てもらう
  const spoken = $('quick-text').value.trim();
  if (!state.editing && spoken && spoken !== sortedText) return applyQuick();

  keepToday();
  const amount = parseAmount($('amount').value);
  const problem = findProblem(amount);
  if (problem) return showMessage(problem, true);

  const now = new Date().toISOString();
  const before = state.editing;
  const record = {
    id: before?.id ?? newId(),
    kind: state.kind,
    amount,
    date: $('date').value,
    category: state.category,
    payment: state.kind === 'expense' ? state.payment : null,
    memo: $('memo').value.trim(),
    createdAt: before?.createdAt ?? now,
    updatedAt: now,
  };

  $('save').disabled = true; // 連打で二重に保存されるのを防ぐ
  try {
    await saveRecord(record);
    if (before) {
      clear();
      onEditEnd('直したよ', record.date);
    } else {
      if (record.payment) localStorage.setItem(LAST_PAYMENT_KEY, record.payment);
      clear(); // 支出のほうが多いので、収入のあとも支出に戻す
      showMessage(`保存したよ：${categoryName(record)} ${yen(amount)}`);
    }
  } catch (error) {
    console.error(error);
    showMessage('保存できなかった。もう一度押してみて', true);
  } finally {
    $('save').disabled = false;
  }
}

export function setUpEntry(editEnd) {
  onEditEnd = editEnd;

  for (const button of document.querySelectorAll('[data-kind]')) {
    button.addEventListener('click', () => {
      if (state.kind === button.dataset.kind) return;
      state.kind = button.dataset.kind;
      state.category = null;
      draw();
    });
  }

  const formatAmount = () => {
    const amount = parseAmount($('amount').value);
    $('amount').value = amount ? amount.toLocaleString('ja-JP') : '';
  };
  // 日本語入力の変換中に書き換えると文字が二重になるので、変換が終わってから整える
  $('amount').addEventListener('input', (event) => { if (!event.isComposing) formatAmount(); });
  $('amount').addEventListener('compositionend', formatAmount);
  $('date').addEventListener('input', () => { state.dateTouched = true; });

  $('quick-form').addEventListener('submit', (event) => {
    event.preventDefault();
    applyQuick();
  });

  setUpVoice(applyQuick);

  // 直し始めたら、前のお知らせやエラーを消す
  $('entry-form').addEventListener('input', () => showMessage(''));
  $('entry-form').addEventListener('click', (event) => {
    if (event.target.closest('button[type="button"]')) showMessage('');
  });
  $('entry-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!$('save').disabled) submit();
  });

  $('edit-cancel').addEventListener('click', () => { clear(); onEditEnd(''); });
  $('edit-delete').addEventListener('click', () => {
    askDelete(state.editing, () => { clear(); onEditEnd('消したよ'); });
  });

  // 開き直したときと、開いたまま日付をまたいだときに、今日の日付へ変える
  document.addEventListener('visibilitychange', keepToday);
  setInterval(keepToday, 30_000);

  clear();
}
