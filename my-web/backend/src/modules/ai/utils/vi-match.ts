/**
 * Mục đích: So khớp cụm từ tiếng Việt theo NGUYÊN TỪ, không bỏ dấu câu người dùng.
 * Mỗi âm tiết khớp đúng dạng có dấu hoặc dạng không dấu (khi người dùng gõ không dấu),
 * nhờ đó "mở cửa" không còn khớp "ở cữ" và "phở bò" không còn khớp "bồ".
 */
export const stripDiacritics = (value: string): string =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Nguồn regex của một cụm từ, dùng kèm cờ "u". */
export function viPhraseSource(phrase: string): string {
  const syllables = phrase
    .normalize('NFC')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map((s) => {
      const plain = stripDiacritics(s);
      return plain === s
        ? escapeRegex(s)
        : `(?:${escapeRegex(s)}|${escapeRegex(plain)})`;
    });
  return `(?<![\\p{L}\\p{N}])${syllables.join('\\s+')}(?![\\p{L}\\p{N}])`;
}

export function hasPhrase(text: string, phrases: readonly string[]): boolean {
  const value = text.normalize('NFC').toLowerCase();
  return phrases.some((p) => new RegExp(viPhraseSource(p), 'u').test(value));
}

/** Khớp nguyên từ và đúng dấu, dành cho từ đơn dễ lẫn khi bỏ dấu. */
export function hasExactWord(text: string, words: readonly string[]): boolean {
  const value = text.normalize('NFC').toLowerCase();
  return words.some((w) =>
    new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegex(w.normalize('NFC'))}(?![\\p{L}\\p{N}])`,
      'u',
    ).test(value),
  );
}

const PREGNANCY_PHRASES = [
  'mang thai',
  'có thai',
  'thai kỳ',
  'thai phụ',
  'mẹ bầu',
  'bà bầu',
  'bầu bí',
  'có bầu',
  'đang bầu',
  'mang bầu',
  'mình bầu',
  'tôi bầu',
  'em bầu',
  'vợ bầu',
  'có em bé',
  'ở cữ',
  'cho con bú',
  'mẹ bỉm',
];

/** Câu có nói về thai sản hay không. "canh bầu", "mở cửa", "sau sinh nhật" không tính. */
export function mentionsPregnancy(text: string): boolean {
  return (
    hasPhrase(text, PREGNANCY_PHRASES) ||
    /(?<![\p{L}])(?:bầu\s+\d+\s*(?:tháng|tuần)|sau\s+sinh(?!\s+nhật))/u.test(
      text.normalize('NFC').toLowerCase(),
    )
  );
}
