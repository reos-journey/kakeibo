// 全体をつなぐ係。画面の切り替えを受け持つ。
import { setUpEntry, startEdit, stopEdit, refreshEntry, isEditing } from './entry.js';
import { setUpOffline } from './offline.js';
import { warmUp } from './db.js';
import { setUpDelete } from './remove.js';
import { setUpList, showList, openList, setMonth } from './list.js';
import { setUpReminder, checkReminder } from './reminder.js';
import { runSubs } from './subs.js';
import { setUpSubs, drawSubs } from './subs-view.js';
import { setUpBackup, drawBackup } from './backup-view.js';
import { setUpSettings, drawSettings } from './settings-view.js';

function show(view) {
  for (const name of ['entry', 'list', 'subs', 'settings']) {
    document.getElementById(`view-${name}`).hidden = name !== view;
  }
  // 直している間は「一覧」の続きなので、下のボタンは一覧を光らせておく
  const current = isEditing() ? 'list' : view;
  for (const button of document.querySelectorAll('[data-view]')) {
    if (button.dataset.view === current) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
}

setUpDelete();
setUpSettings();
setUpSubs();
setUpBackup(() => {
  drawSettings();
  checkReminder();
  runSubs();
});

setUpEntry((message, date) => {
  if (date) setMonth(date.slice(0, 7)); // 日付を別の月に直したら、その月を見せる
  show('list');
  showList(message);
});

setUpList((record) => {
  startEdit(record);
  show('entry');
});

function open(view) {
  if (isEditing()) stopEdit();
  show(view);
  if (view === 'entry') refreshEntry();
  if (view === 'list') openList();
  if (view === 'subs') drawSubs();
  if (view === 'settings') {
    drawSettings();
    drawBackup();
  }
}

for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => open(button.dataset.view));
}

setUpReminder(() => {
  open('settings');
  // 「データの保存」は一番下にあるので、そこまで移動する
  document.getElementById('backup').scrollIntoView();
});

warmUp();
setUpOffline();

// 引き落とし日が来たサブスクを記録する。開いたとき・開き直したとき・日付をまたいだときに確かめる
async function checkSubs() {
  if (!(await runSubs())) return;
  if (!document.getElementById('view-list').hidden) showList();
  if (!document.getElementById('view-subs').hidden) drawSubs();
}
checkSubs();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkSubs(); });
setInterval(checkSubs, 30_000);
