// 最初から入っている種類と払い方。
// このファイルは公開されるので、カード名などの個人的な情報は書かない。
// id は記録とつなぐ目印なので、一度使い始めたら変えない。
export const DEFAULT_SETTINGS = {
  version: 3, // 最初の種類を変えたら1つ増やし、settings.js の upgrade に直し方を書く
  expense: [
    { id: 'eatout', name: '外食' },
    { id: 'cafe', name: 'カフェ' },
    { id: 'daily', name: '日用品' },
    { id: 'transport', name: '交通費' },
    { id: 'fun', name: '交際費' },
    { id: 'beauty', name: '衣服' },
    { id: 'medical', name: '医療' },
    { id: 'home', name: '家賃' },
    { id: 'utility', name: '光熱費' },
    { id: 'phone', name: 'スマホ' },
    { id: 'subsc', name: 'サブスク' },
    { id: 'other-expense', name: 'その他' },
  ],
  income: [
    { id: 'salary', name: '給料' },
    { id: 'side', name: '副業' },
    { id: 'other-income', name: 'その他' },
  ],
  payments: [
    { id: 'cash', name: '現金' },
    { id: 'card1', name: 'カード1' },
    { id: 'card2', name: 'カード2' },
    { id: 'debit', name: 'デビット' },
    { id: 'paypay', name: 'PayPay' },
    { id: 'ic', name: '交通系' },
  ],
};

// もう選べないけれど、過去の記録に残っているかもしれない種類の名前
export const RETIRED = { food: '食費' };
