// ホーム画面のアプリとして動くための準備をする係。

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const forTest = new URLSearchParams(location.search).has('sw');

export async function setUpOffline() {
  // iPhoneのSafariで開いているとき（ホーム画面から開くと true になる）
  document.getElementById('install-hint').hidden = navigator.standalone !== false;

  // 空き容量が減っても、記録を勝手に消されにくくするお願い
  navigator.storage?.persist?.().catch((error) => console.error(error));

  // Macで作業しているときに古い画面が残らないように、公開した場所でだけ使う
  if ('serviceWorker' in navigator && (!isLocal || forTest)) {
    try {
      await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    } catch (error) {
      console.error(error);
    }
  }
}
