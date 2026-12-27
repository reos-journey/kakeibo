// 記録を消す係。一覧からも、直す画面からも、必ずこの確認を通る。
import { deleteRecord } from './db.js';
import { dayLabel, yen, categoryName } from './format.js';

const $ = (id) => document.getElementById(id);
let target = null;
let onDone = () => {};

export function askDelete(record, done) {
  target = record;
  onDone = done;
  $('delete-detail').textContent =
    [dayLabel(record.date), categoryName(record), yen(record.amount), record.memo].filter(Boolean).join(' ');
  $('delete-error').textContent = '';
  $('delete-dialog').showModal();
}

export function setUpDelete() {
  $('delete-no').addEventListener('click', () => $('delete-dialog').close());
  $('delete-yes').addEventListener('click', async () => {
    $('delete-yes').disabled = true;
    try {
      await deleteRecord(target.id);
      $('delete-dialog').close();
      onDone();
    } catch (error) {
      console.error(error);
      $('delete-error').textContent = '消せなかった。もう一度押してみて';
    } finally {
      $('delete-yes').disabled = false;
    }
  });
}
