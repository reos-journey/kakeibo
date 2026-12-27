// 種類と払い方の名前を覚えておく係。変えた内容はiPhone（ブラウザ）の中だけに残る。
// group は 'expense'（支出の種類）・'income'（収入の種類）・'payments'（払い方）のどれか。
import { DEFAULT_SETTINGS, RETIRED } from './defaults.js';
import { newId } from './id.js';

const KEY = 'kakeibo-settings';
export const GROUPS = ['expense', 'income', 'payments'];
export const MAX_NAME = 12;

export function isValidSettings(data) {
  return GROUPS.every((group) => Array.isArray(data?.[group]) && data[group].length > 0
    && data[group].every((item) => typeof item?.id === 'string' && typeof item.name === 'string'));
}

// 前の版で保存した設定を、今の形に直す。自分で変えた名前はそのまま残す
function upgrade(data) {
  if ((data.version ?? 1) >= 3) return data;
  const next = structuredClone(data);
  const at = (id) => next.expense.findIndex((e) => e.id === id);
  const rename = (id, from, to) => {
    if (next.expense[at(id)]?.name === from) next.expense[at(id)].name = to;
  };
  // 目印の種類の隣に足す。目印がなければ一番下に足す
  const add = (id, name, nextTo, step) => {
    if (at(id) >= 0) return;
    const place = at(nextTo) < 0 ? next.expense.length : at(nextTo) + step;
    next.expense.splice(place, 0, { id, name });
  };
  rename('eatout', '外食・カフェ', '外食');
  rename('fun', '遊び・交際費', '交際費');
  rename('beauty', '服・美容', '衣服');
  rename('home', '家賃・光熱費', '家賃');
  rename('subsc', 'スマホ・サブスク', 'サブスク');
  next.expense = next.expense.filter((e) => !(e.id === 'food' && e.name === '食費'));
  add('cafe', 'カフェ', 'eatout', 1);
  add('utility', '光熱費', 'home', 1);
  add('phone', 'スマホ', 'subsc', 0);
  next.version = 3;
  return next;
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (isValidSettings(data)) return upgrade(data);
  } catch (error) {
    console.error(error);
  }
  return structuredClone(DEFAULT_SETTINGS);
}

let settings = load();

export const allItems = (group) => settings[group];
export const visibleItems = (group) => settings[group].filter((item) => !item.hidden);
export const itemName = (group, id) => settings[group].find((item) => item.id === id)?.name ?? RETIRED[id] ?? '不明';

// 保存できたときだけ、画面で使う内容も入れ替える
function change(edit) {
  const next = load();
  edit(next);
  localStorage.setItem(KEY, JSON.stringify(next));
  settings = next;
}

// 問題があれば、画面に出す文を返す。なければ null
export function findNameProblem(group, name, ownId = null) {
  if (!name) return '名前を入れてね';
  if ([...name].length > MAX_NAME) return `${MAX_NAME}文字までにしてね`;
  const same = settings[group].find((item) => item.id !== ownId && item.name === name);
  if (same) return same.hidden ? '同じ名前が非表示の中にあるよ' : '同じ名前がもうあるよ';
  return null;
}

export const addItem = (group, name) => change((s) => { s[group].push({ id: newId(), name }); });

export const renameItem = (group, id, name) => change((s) => {
  s[group].find((item) => item.id === id).name = name;
});

export const setHidden = (group, id, hidden) => change((s) => {
  s[group].find((item) => item.id === id).hidden = hidden;
});

// step は -1 で1つ上、1 で1つ下
export const moveItem = (group, id, step) => change((s) => {
  const from = s[group].findIndex((item) => item.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= s[group].length) return;
  [s[group][from], s[group][to]] = [s[group][to], s[group][from]];
});

export const exportSettings = () => structuredClone(settings);

// バックアップの設定を合わせる。一度も設定を変えていなければバックアップのほうを、変えていれば今のほうを優先し、
// もう片方にしかない項目を後ろに足す
export function mergeSettings(backup) {
  const incoming = upgrade(backup);
  const untouched = localStorage.getItem(KEY) === null;
  change((s) => {
    for (const group of GROUPS) {
      const [first, second] = untouched ? [incoming[group], s[group]] : [s[group], incoming[group]];
      const ids = new Set(first.map((item) => item.id));
      s[group] = [...first, ...second.filter((item) => !ids.has(item.id))];
    }
  });
}
