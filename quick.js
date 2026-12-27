// 「1000円食費、現金友人とディナー」のような文を、金額・種類・払い方・メモに振り分ける係。
// AIは使わず、決まったルールだけで判断する。
import { WORDS, ALIASES } from './words.js';

const GAP = '\n'; // 見つけた言葉を抜いた跡。前後の言葉がくっつくのを防ぐ
const NAME = 2; // 設定した名前と同じ
const PART = 1; // 名前の一部（「外食・カフェ」の「カフェ」など）
const WORD = 0; // 対応表の言葉

const normalize = (text) => text.normalize('NFKC');

function pattern(word) {
  const chars = [...normalize(word).replace(/[\s・/]/g, '')];
  if (!chars.length) return null;
  const body = chars.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s・/]*');
  // 「カード1」が「カード 1000円」の一部に当たらないようにする
  const before = /\d/.test(chars[0]) ? '(?<!\\d)' : '';
  const after = /\d/.test(chars.at(-1)) ? '(?!\\d)' : '';
  return new RegExp(before + body + after, 'i');
}

function wordsFor(item, words) {
  const parts = normalize(item.name).split(/[・/]/);
  const card = normalize(item.name).match(/^(.{2,})カード$/);
  return [
    [NAME, item.name],
    ...(parts.length > 1 ? parts.map((p) => [PART, p]) : []),
    ...(card ? [[PART, card[1]]] : []),
    ...(ALIASES[item.id] ?? []).map((w) => [PART, w]),
    ...(words[item.id] ?? []).map((w) => [WORD, w]),
  ];
}

// 名前と同じものを一番に、次に名前の一部、最後に対応表。同じ強さなら先に出てきたほう
function find(text, items, words) {
  let best = null;
  for (const item of items) {
    for (const [level, word] of wordsFor(item, words)) {
      const match = pattern(word)?.exec(text);
      if (!match) continue;
      const hit = { id: item.id, level, index: match.index, length: match[0].length };
      const better = !best || hit.level - best.level || best.index - hit.index || hit.length - best.length;
      if (better === true || better > 0) best = hit;
    }
  }
  return best;
}

function cut(text, { index, length }, tail) {
  const rest = text.slice(index + length);
  return text.slice(0, index) + GAP + rest.replace(tail, '');
}

const DIGITS = '〇一二三四五六七八九';
const UNITS = { 十: 10, 百: 100, 千: 1000 };

// 「3千5百」「千二百」「1200」のような、1万より下のかたまりを数字にする
function smallNumber(text) {
  let total = 0;
  let digits = '';
  for (const c of text) {
    if (UNITS[c]) {
      total += (digits ? Number(digits) : 1) * UNITS[c];
      digits = '';
    } else {
      digits += DIGITS.includes(c) ? DIGITS.indexOf(c) : c;
    }
  }
  return total + (digits ? Number(digits) : 0);
}

export function toNumber(text) {
  const parts = text.replace(/[,\s]/g, '').split('万');
  if (parts.length > 2) return 0;
  const value = parts.length === 2
    ? (parts[0] ? smallNumber(parts[0]) : 1) * 10000 + smallNumber(parts[1])
    : smallNumber(parts[0]);
  return Number.isFinite(value) ? Math.round(value) : 0;
}

function findAmounts(text) {
  const withYen = [...text.matchAll(/¥\s*([\d,]+)(?:\s*円)?|([\d,.〇一二三四五六七八九十百千万]+)\s*円/g)];
  // 「円」がないときは、日付や人数ではなさそうな数字を使う
  const found = withYen.length
    ? withYen
    : [...text.matchAll(/(?<![\d.])(\d[\d,]*万?\d*)(?![\d,]*\s*[月日時分人個枚本回年歳つ%階号])/g)];
  return found
    .map((m) => ({ value: toNumber(m[1] ?? m[2]), index: m.index, length: m[0].length }))
    .filter((a) => a.value > 0);
}

const DAYS = [[/一昨日|おととい/, -2], [/昨日|きのう/, -1], [/今日|きょう/, 0]];
const FILLER = /^(使った|払った|支払った|支払い|買った|かかった|もらった|入った|です|でした|を|で|の|に|は|が|と)$/;

/**
 * lists は { expense, income, payments }（表示中のものだけ）、kind は今選んでいる「支出か収入か」。
 * 見つからなかったものは null。amounts は見つけた金額の数。
 */
export function parseQuick(input, lists, kind) {
  let text = normalize(input);
  const result = { kind, amount: null, amounts: 0, category: null, payment: null, day: null, memo: '' };

  const payment = find(text, lists.payments, WORDS.payments);
  if (payment) text = cut(text, payment, /^(払い|で(?!ん)(支払い|払った|支払った)?)/);

  const says = text.match(/収入|支出/);
  if (says) {
    result.kind = says[0] === '収入' ? 'income' : 'expense';
    text = cut(text, { index: says.index, length: 2 }, /^(で|の)(?=\s|$)/);
  }
  let category;
  if (says) {
    category = find(text, lists[result.kind], WORDS[result.kind]);
  } else {
    const hits = { expense: find(text, lists.expense, WORDS.expense), income: find(text, lists.income, WORDS.income) };
    const other = kind === 'income' ? 'expense' : 'income';
    // 今選んでいるほうを優先。払い方を言っていたら支出とみなす
    if (payment) result.kind = 'expense';
    else if (!hits[kind] && hits[other]) result.kind = other;
    category = hits[result.kind];
  }
  if (payment && result.kind === 'expense') result.payment = payment.id;
  if (category) {
    result.category = category.id;
    // 「ランチ」のような言葉や、「カフェで作業」のように文の一部なら、メモに残す
    const next = text.slice(category.index + category.length);
    if (category.level === NAME) text = cut(text, category, /^(で|の|として)(?![ぁ-ん])/);
    else if (category.level === PART && !/^[ぁ-んァ-ヶ一-龠]/.test(next)) text = cut(text, category, '');
  }

  for (const [word, day] of DAYS) {
    const match = text.match(word);
    if (!match) continue;
    result.day = day;
    text = cut(text, { index: match.index, length: match[0].length }, /^(の|は)/);
    break;
  }

  const amounts = findAmounts(text);
  result.amounts = amounts.length;
  if (amounts.length) {
    result.amount = amounts[0].value;
    text = cut(text, amounts[0], /^の(?!り)/);
  }

  result.memo = text.split(/[\s、。,]+/).filter((part) => part && !FILLER.test(part)).join(' ').slice(0, 100);
  return result;
}
