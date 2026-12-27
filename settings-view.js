// 設定画面の係。
import { paint } from './colors.js';
import { GROUPS, allItems, visibleItems, findNameProblem, addItem, renameItem, setHidden, moveItem } from './settings.js';

const $ = (id) => document.getElementById(id);
const LABELS = { expense: '支出の種類', income: '収入の種類', payments: '払い方' };
let target = null; // 名前の画面で扱っているもの。item がなければ新しく足す

function makeButton(className, text, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
}

function showMessage(text) {
  $('settings-message').textContent = text;
}

function openName(group, item = null) {
  target = { group, item };
  $('name-title').textContent = item ? '名前を変える' : `${LABELS[group]}を足す`;
  $('name-input').value = item?.name ?? '';
  $('name-error').textContent = '';
  $('name-dialog').showModal();
}

function toggle(group, item) {
  if (!item.hidden && visibleItems(group).length === 1) {
    return showMessage(`${LABELS[group]}は、1つは残しておいてね`);
  }
  try {
    setHidden(group, item.id, !item.hidden);
    drawSettings();
  } catch (error) {
    console.error(error);
    showMessage('変えられなかった。もう一度押してみて');
  }
}

function move(group, item, step) {
  try {
    moveItem(group, item.id, step);
    drawSettings();
    // 続けて押せるように、動かした項目のボタンを選んだ状態に戻す
    const row = document.querySelector(`[data-item="${item.id}"]`);
    const same = row.querySelector(`[data-step="${step}"]`);
    (same.disabled ? row.querySelector('.item-move:not(:disabled)') : same)?.focus({ preventScroll: true });
  } catch (error) {
    console.error(error);
    showMessage('動かせなかった。もう一度押してみて');
  }
}

function moveButton(group, item, step, disabled) {
  const button = makeButton('item-move', step < 0 ? '↑' : '↓', () => move(group, item, step));
  button.dataset.step = step;
  button.disabled = disabled;
  button.setAttribute('aria-label', `${item.name}を${step < 0 ? '上' : '下'}へ動かす`);
  return button;
}

function groupSection(group) {
  const section = document.createElement('section');
  section.dataset.group = group;
  const title = document.createElement('h2');
  title.textContent = LABELS[group];
  const list = document.createElement('ul');
  list.className = 'card-list';
  const items = allItems(group);
  for (const [index, item] of items.entries()) {
    const li = document.createElement('li');
    li.dataset.item = item.id;
    li.classList.toggle('is-hidden', Boolean(item.hidden));
    const name = makeButton('item-name', item.name, () => openName(group, item));
    if (group !== 'payments') paint(name, item.id, item.name);
    name.setAttribute('aria-label', `${item.name}の名前を変える`);
    const eye = makeButton('item-toggle', item.hidden ? '表示' : '非表示', () => toggle(group, item));
    eye.setAttribute('aria-label', `${item.name}を${item.hidden ? '表示する' : '非表示にする'}`);
    li.append(
      name,
      moveButton(group, item, -1, index === 0),
      moveButton(group, item, 1, index === items.length - 1),
      eye,
    );
    list.append(li);
  }
  section.append(title, list, makeButton('item-add', '＋ 足す', () => openName(group)));
  return section;
}

export function drawSettings() {
  showMessage('');
  $('settings-groups').replaceChildren(...GROUPS.map(groupSection));
}

export function setUpSettings() {
  $('name-cancel').addEventListener('click', () => $('name-dialog').close());
  $('name-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const { group, item } = target;
    const name = $('name-input').value.trim();
    const problem = findNameProblem(group, name, item?.id);
    if (problem) {
      $('name-error').textContent = problem;
      return;
    }
    try {
      if (item) renameItem(group, item.id, name);
      else addItem(group, name);
      $('name-dialog').close();
      drawSettings();
    } catch (error) {
      console.error(error);
      $('name-error').textContent = '保存できなかった。もう一度押してみて';
    }
  });
}
