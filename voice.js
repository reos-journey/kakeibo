// 声の係。声の欄を押したらすぐ聞き取り、話し終わったら文を渡す。
// iPhone（iOS 27）には、2回目から音が届かなくなる不具合がある（WebKit 321436 / 326069）。
// 報告されている避け方に合わせて、次の3つを守る。
//   1. 聞き取りの前に、短い言葉（どうぞ）をしゃべらせる
//   2. continuous は false にする
//   3. 聞き取りを途中で切らず、自然に終わるのを待つ
// それでも反応しないときはキーボードに切り替えて、入力できなくなるのを防ぐ。
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const QUIET = 2000; // 話し終わったとみなすまでの時間
const NO_ANSWER = 10_000; // 聞き始めても何も返ってこないときに、あきらめるまでの時間
const LEFTOVER = 8000; // 使い終わった聞き取りが自然に終わるのを待つ時間。過ぎたらマイクを止める
const GREETING = 'どうぞ';
const MAX_FAILS = 2; // 続けてこの回数だけ反応がなければ、開き直すまでキーボードにする

const $ = (id) => document.getElementById(id);
let onText = () => {};
let session = null; // 聞き取り中のもの
let live = null; // まだマイクを使っている聞き取り。画面で使い終わったあとも、自然に終わるまで残る
let fails = 0;
let usable = Boolean(Recognition);
let greeting = null; // しゃべり終わる前に消えないように、覚えておく

const say = (text) => { $('quick-message').textContent = text; };

// typing が true ならキーボード、false なら声
function setTyping(typing) {
  $('quick-text').readOnly = !typing; // 書けない欄にしておくと、押してもキーボードが出ない
  $('quick-keyboard').hidden = typing;
  $('quick-sort').hidden = !typing;
  $('quick-mic').disabled = !usable;
}

function cutMic() {
  try { live?.abort(); } catch (error) { console.error(error); }
  live = null;
}

// 画面での聞き取りを終える。そこまでに聞こえた文は欄に残す。
// マイクは切らずに自然に終わるのを待つ（切ると、次から音が届かなくなるため）
function end() {
  if (!session) return;
  clearTimeout(session.timer);
  session = null; // 先に空にして、あとから届く知らせを無視する
  const rest = live;
  if (rest) setTimeout(() => { if (live === rest) cutMic(); }, LEFTOVER);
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
  cutMic();
  setTyping(true);
  say(message);
}

function noAnswer() {
  fails += 1;
  if (fails >= MAX_FAILS) usable = false;
  fail('声が届かなかった。もう一度押すとキーボードが出るよ。アプリを開き直すと直ることがあるよ');
}

// iPhoneに短い言葉をしゃべらせて、終わったら先へ進む。しゃべれなくても3秒で進む
function greet(next) {
  if (!(navigator.maxTouchPoints > 0) || !window.speechSynthesis) return next();
  let done = false;
  const go = () => { if (!done) { done = true; next(); } };
  greeting = new SpeechSynthesisUtterance(GREETING);
  greeting.lang = 'ja-JP';
  greeting.rate = 1.2;
  greeting.onend = go;
  greeting.onerror = go;
  setTimeout(go, 3000);
  speechSynthesis.cancel(); // 前の言葉がつまっていたら流す
  speechSynthesis.speak(greeting);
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
  rec.continuous = false;
  rec.interimResults = true;

  on('start', () => {
    say('聞いてるよ。続けて一気に話してね');
    wait(NO_ANSWER, noAnswer);
  });
  on('result', (event) => {
    fails = 0;
    mine.text = Array.from(event.results, (result) => result[0].transcript).join('').trim()
      .replace(/^どうぞ[、。\s]*/, ''); // 自分の「どうぞ」を拾ったときは取りのぞく
    $('quick-text').value = mine.text;
    wait(QUIET, finish);
  });
  on('error', ({ error }) => {
    if (mine.text || error === 'no-speech' || error === 'aborted') return finish();
    if (error === 'audio-capture') return noAnswer();
    if (error === 'network') return fail('電波がなくて聞き取れなかった。もう一度押すとキーボードが出るよ');
    usable = false; // マイクが許可されていない、または、この場所では使えない
    fail('ここでは声を聞き取れないみたい。もう一度押すとキーボードが出るよ');
  });
  on('end', finish);
  rec.addEventListener('end', () => { if (live === rec) live = null; });

  session = mine;
  $('quick-box').classList.add('is-listening');
  say('マイクを準備中…');
  // 初回はマイクの許可を聞かれるので、長めに待つ
  wait(30_000, noAnswer);
  const begin = () => {
    if (session !== mine) return; // しゃべっている間にやめた
    if (live) return void setTimeout(begin, 200); // 前の聞き取りが終わるのを待つ
    live = rec;
    try {
      rec.start();
    } catch (error) {
      console.error(error);
      noAnswer();
    }
  };
  greet(begin);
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
  // ほかの所を押したら聞き取りを終える。アプリを離れたときは、マイクもすぐ止める
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.quick-field')) end();
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { end(); cutMic(); } });
}
