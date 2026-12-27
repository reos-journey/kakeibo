// 金額の入力欄の文字を数字にする係。
export const MAX_AMOUNT = 999_999_999;

// 全角の数字やカンマが混ざっていても、数字だけ取り出す
export function parseAmount(text) {
  const digits = text.normalize('NFKC').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}
