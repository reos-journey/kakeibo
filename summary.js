// 月の合計の係。合計は保存せず、毎回その月の記録から計算する（記録とのズレを防ぐため）。
import { yen, categoryName } from './format.js';
import { colorOf } from './colors.js';

const $ = (id) => document.getElementById(id);

export function summarize(records) {
  const result = { income: 0, expense: 0, categories: { income: [], expense: [] } };
  const byCategory = new Map();
  for (const record of records) {
    result[record.kind] += record.amount;
    const key = `${record.kind}/${record.category}`;
    if (!byCategory.has(key)) {
      const item = { id: record.category, name: categoryName(record), total: 0 };
      byCategory.set(key, item);
      result.categories[record.kind].push(item);
    }
    byCategory.get(key).total += record.amount;
  }
  for (const items of Object.values(result.categories)) items.sort((a, b) => b.total - a.total);
  return result;
}

function drawBreakdown(kind, items) {
  $(`breakdown-${kind}`).hidden = items.length === 0;
  $(`breakdown-${kind}-items`).replaceChildren(...items.map((item) => {
    const row = document.createElement('div');
    const name = document.createElement('dt');
    const total = document.createElement('dd');
    name.textContent = item.name;
    name.style.setProperty('--c', colorOf(item.id));
    total.textContent = yen(item.total);
    row.append(name, total);
    return row;
  }));
}

export function drawSummary(records) {
  const { income, expense, categories } = summarize(records);
  $('summary').hidden = records.length === 0;
  $('total-income').textContent = yen(income);
  $('total-expense').textContent = yen(expense);
  $('total-balance').textContent = yen(income - expense);
  $('total-balance').classList.toggle('minus', income < expense);
  drawBreakdown('expense', categories.expense);
  drawBreakdown('income', categories.income);
}
