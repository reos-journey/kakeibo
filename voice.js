// 声の係。声の欄を押したらすぐ聞き取り、話し終わったら文を渡す。
// iPhoneのホーム画面アプリでは、聞き取りが使えなかったり、途中で反応しなくなったりすることがある。
// そのときはキーボードに切り替えて、入力できなくなるのを防ぐ。
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const QUIET = 2000; // 話し終わったとみなすまでの時間
const NO_ANSWER = 8000; // 聞き始めても何も返ってこないときに、あきらめるまでの時間
const MAX_FAILS = 2; // 続けてこの回数だけ反応がなければ、開き直すまでキーボードにする

const $ = (id) => document.getElementById(id);
let onText = () => {};
let session = null; // 聞き取り中のもの
let fails = 0;
let usable = Boolean(Recognition);

const say = (text) => { $('quick-message').textContent = text; };

// typing が true ならキーボード、false なら声
function setTyping(typing) {
  $('quick-text').readOnly = !typing; // 書けない欄にしておくと、押してもキーボードが出ない
  $('quick-keyboard').hidden = typing;
  $('quick-sort').hidden = !typing;
  $('quick-mic').disabled = !usable;
}

// 聞き取りをやめる。そこまでに聞こえた文は欄に残す
function end() {
  if (!session) return;
  const { rec, timer } = session;
  session = null; // 先に空にして、あとから届く知らせを無視する
  clearTimeout(timer);
  try { rec.abort(); } catch (error) { console.error(error); }
  $('quick-box').classList.remove('is-listening');
  say('');
}

function finish() {
  const { text } = session;
  end();
  if (text) onText();
  else say('聞き取れなかった。もう一度押して話してね');
}

function fail(message) {
  end();
  setTyping(true);
  say(message);
}

function noAnswer() {
  fails += 1;
  if (fails >= MAX_FAILS) usable = false;
  fail('声が届かなかった。もう一度押すとキーボードが出るよ');
}

function start() {
  end();
  setTyping(false);
  $('quick-text').value = '';
  const rec = new Recognition();
  const mine = { rec, text: '', timer: 0 };
  const wait = (ms, done) => { clearTimeout(mine.timer); mine.timer = setTimeout(done, ms); };
  const on = (name, run) => rec.addEventListener(name, (event) => { if (session === mine) run(event); });
  rec.lang = 'ja-JP';
  rec.continuous = true;
  rec.interimResults = true;

  on('start', () => {
    say('聞いてるよ。終わったらもう一度押してね');
    wait(NO_ANSWER, noAnswer);
  });
  on('result', (event) => {
    fails = 0;
    mine.text = Array.from(event.results, (result) => result[0].transcript).join('').trim();
    $('quick-text').value = mine.text;
    wait(QUIET, finish);
  });
  on('error', ({ error }) => {
    if (mine.text || error === 'no-speech' || error === 'aborted') return finish();
    if (error === 'network') return fail('電波がなくて聞き取れなかった。もう一度押すとキーボードが出るよ');
    usable = false; // マイクが許可されていない、または、この場所では使えない
    fail('ここでは声を聞き取れないみたい。もう一度押すとキーボードが出るよ');
  });
  on('end', finish);

  session = mine;
  $('quick-box').classList.add('is-listening');
  say('マイクを準備中…');
  // 初回はマイクの許可を聞かれるので、長めに待つ
  wait(30_000, noAnswer);
  try {
    rec.start();
  } catch (error) {
    console.error(error);
    noAnswer();
  }
}

// 保存したあとなど、欄を空にしたときに声の入力へ戻す
export function resetVoice() {
  end();
  setTyping(!usable);
}

export function setUpVoice(done) {
  onText = done;
  const toggle = () => (session ? finish() : start());
  $('quick-text').addEventListener('click', () => { if ($('quick-text').readOnly) toggle(); });
  $('quick-mic').addEventListener('click', toggle);
  $('quick-keyboard').addEventListener('click', () => {
    setTyping(true);
    $('quick-text').focus();
  });
  // ほかの所を押したときや、アプリを離れたときは、マイクを止める
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.quick-field')) end();
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) end(); });
}
