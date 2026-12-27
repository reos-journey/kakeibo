// 種類ごとの色の係。色は「ライトトーン」の12色を、全体の雰囲気に合わせてくすませたもの。
const PALETTE = {
  yellow: '#e8dd9e', lime: '#d6d9a7', green: '#c1d0b3', teal: '#a2c4b8',
  sky: '#95bdc6', blue: '#a3b5c4', periwinkle: '#b3b2c4', mauve: '#ccafbe',
  pink: '#dbb0b3', coral: '#e4b5aa', peach: '#e6c1ac', orange: '#e6cca6',
};

const COLOR_OF = {
  food: 'orange', eatout: 'coral', cafe: 'orange', daily: 'lime', transport: 'sky', fun: 'yellow',
  beauty: 'pink', medical: 'teal', home: 'blue', utility: 'peach', phone: 'green', subsc: 'periwinkle', 'other-expense': 'mauve',
  salary: 'green', side: 'peach', 'other-income': 'mauve',
};

// 自分で足した種類には、番号から決まる色を付ける（いつ開いても同じ色になる）
export function colorOf(id) {
  if (Object.hasOwn(COLOR_OF, id)) return PALETTE[COLOR_OF[id]];
  const names = Object.keys(PALETTE);
  let sum = 0;
  for (const c of id) sum = (sum * 31 + c.codePointAt(0)) % 9973;
  return PALETTE[names[sum % names.length]];
}

// 「交通費」と「交際費」が同じ「交」にならないようにする
const INITIAL_OF = { 交際費: '際' };

// 丸い印（色と、名前の1文字目）を付ける。文字は style.css が表示する
export function paint(node, id, name) {
  node.style.setProperty('--c', colorOf(id));
  node.dataset.initial = INITIAL_OF[name] ?? [...name][0] ?? '';
}
