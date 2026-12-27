// 設定画面の「データの保存」の係。
import { lastBackup, markBackup, makeBackupFile, makeCsvFile, sendFile, readBackup, countMissing, restore } from './backup.js';
import { dayLabel } from './format.js';

const $ = (id) => document.getElementById(id);
let waiting = null; // 確認待ちのファイルの中身
let onChanged = () => {};

function showMessage(text, isError = false) {
  $('backup-message').textContent = text;
  $('backup-message').classList.toggle('error', isError);
}

function drawLast() {
  const date = lastBackup();
  $('backup-last').textContent = date ? `最後に保存した日：${date.slice(0, 4)}年${dayLabel(date)}` : 'まだ保存していないよ';
}

export function drawBackup() {
  showMessage('');
  drawLast();
}

async function send(button, makeFile, onSent) {
  button.disabled = true;
  showMessage('');
  try {
    const how = await sendFile(await makeFile());
    if (how) onSent();
    showMessage({ shared: '書き出したよ', downloaded: 'ダウンロードに書き出したよ' }[how] ?? '書き出しをやめたよ');
  } catch (error) {
    console.error(error);
    showMessage('書き出せなかった。もう一度押してみて', true);
  } finally {
    button.disabled = false;
  }
}

async function chooseFile() {
  const file = $('restore-file').files[0];
  $('restore-file').value = ''; // 同じファイルをもう一度選べるようにする
  if (!file) return;
  try {
    const data = await readBackup(file);
    if (!data) return showMessage('このファイルからは戻せないよ。「家計簿_バックアップ」のファイルを選んでね', true);
    const missing = await countMissing(data);
    waiting = data;
    $('restore-detail').textContent = missing
      ? `ファイルにある${data.records.length}件のうち、今ない${missing}件を足すよ。`
      : `ファイルにある${data.records.length}件は、全部もう入ってるよ。`;
    $('restore-dialog').showModal();
  } catch (error) {
    console.error(error);
    showMessage('ファイルを読めなかった。もう一度選んでみて', true);
  }
}

async function runRestore() {
  $('restore-yes').disabled = true;
  let failed = false;
  try {
    await restore(waiting);
  } catch (error) {
    console.error(error);
    failed = true;
  }
  $('restore-yes').disabled = false;
  $('restore-dialog').close();
  onChanged();
  showMessage(failed ? '戻せなかった。もう一度試してみて' : '記録を戻したよ', failed);
}

export function setUpBackup(changed) {
  onChanged = changed;
  $('backup-save').addEventListener('click', () => send($('backup-save'), makeBackupFile, () => {
    markBackup();
    drawLast();
    onChanged();
  }));
  $('csv-save').addEventListener('click', () => send($('csv-save'), makeCsvFile, () => {}));
  $('restore-open').addEventListener('click', () => $('restore-file').click());
  $('restore-file').addEventListener('change', chooseFile);
  $('restore-no').addEventListener('click', () => $('restore-dialog').close());
  $('restore-yes').addEventListener('click', runRestore);
}
