// バックアップ（元に戻すためのファイル）と、表（CSV）を作る係。
import { getAllRecords, addMissingRecords } from './db.js';
import { exportSettings, mergeSettings, isValidSettings } from './settings.js';
import { exportSubs, mergeSubs, isValidSub } from './subs.js';
import { today, categoryName, paymentName } from './format.js';

const APP = 'kakeibo';
const VERSION = 1;
const LAST_BACKUP_KEY = 'kakeibo-last-backup';

export const lastBackup = () => localStorage.getItem(LAST_BACKUP_KEY);
export const markBackup = () => localStorage.setItem(LAST_BACKUP_KEY, today());

const byDate = (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);

export async function makeBackupFile() {
  const records = (await getAllRecords()).sort(byDate);
  const data = { app: APP, version: VERSION, exportedAt: new Date().toISOString(), settings: exportSettings(), subs: exportSubs(), records };
  return new File([JSON.stringify(data, null, 1)], `家計簿_バックアップ_${today()}.json`, { type: 'application/json' });
}

export async function makeCsvFile() {
  const records = (await getAllRecords()).sort(byDate);
  const rows = [
    ['日付', '支出か収入か', '種類', '払い方', '金額', 'メモ'],
    ...records.map((r) => [r.date, r.kind === 'income' ? '収入' : '支出', categoryName(r), paymentName(r), r.amount, r.memo]),
  ];
  const cell = (value) => `"${String(value).replaceAll('"', '""')}"`;
  const text = rows.map((row) => row.map(cell).join(',')).join('\r\n');
  // 先頭の印（BOM）がないと、Excelで日本語が文字化けする
  return new File([`\uFEFF${text}\r\n`], `家計簿_表_${today()}.csv`, { type: 'text/csv' });
}

// iPhoneでは共有画面を開き、Macなどではダウンロードする。
// 'shared'（共有した）・'downloaded'（ダウンロードした）・null（やめた）のどれかを返す
export async function sendFile(file) {
  // Macのブラウザは「共有できる」と答えても断ることがあるので、指で触る機器だけ共有画面を使う
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return null;
      if (error.name !== 'NotAllowedError') throw error; // 断られたら、下のダウンロードに切り替える
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return 'downloaded';
}

function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

function isValidRecord(r) {
  const text = (value) => typeof value === 'string';
  return Boolean(r) && text(r.id) && r.id !== '' && (r.kind === 'expense' || r.kind === 'income')
    && Number.isSafeInteger(r.amount) && r.amount > 0
    && text(r.date) && isRealDate(r.date) && text(r.category)
    && (r.payment === null || text(r.payment)) && text(r.memo) && text(r.createdAt);
}

// 中身を確かめてから返す。1つでもおかしければ null（半端に戻すのを防ぐ）
export async function readBackup(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return null;
  }
  const ok = data?.app === APP && data.version === VERSION && isValidSettings(data.settings)
    && (data.subs === undefined || (Array.isArray(data.subs) && data.subs.every(isValidSub)))
    && Array.isArray(data.records) && data.records.every(isValidRecord);
  return ok ? data : null;
}

export async function countMissing(data) {
  const have = new Set((await getAllRecords()).map((r) => r.id));
  return new Set(data.records.map((r) => r.id).filter((id) => !have.has(id))).size;
}

export async function restore(data) {
  mergeSettings(data.settings);
  await addMissingRecords(data.records);
  mergeSubs(data.subs ?? []); // サブスクを入れる前に保存したファイルには、この項目がない
}
