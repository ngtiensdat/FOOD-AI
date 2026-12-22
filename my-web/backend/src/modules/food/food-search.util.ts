/**
 * @fileoverview food-search.util.ts
 * @description Chuẩn hóa chữ tiếng Việt cho tìm kiếm món ăn (dùng cho cả từ khóa lẫn chỉ mục món).
 * Mục tiêu: "mì tôm", "Mỳ tôm", "mi tom" đều khớp nhau mà không cần luật riêng cho từng món.
 * Cách làm: bỏ dấu, chữ thường, gộp khoảng trắng, rồi quy các biến thể chính tả (mỳ/mì...) về một dạng.
 */
/**
 * Biến thể chính tả i/y: cùng một từ nhưng có hai cách viết (mỳ/mì, kỹ/kĩ...).
 * Khóa và giá trị đều ở dạng đã bỏ dấu. Thêm từ mới vào đây thay vì viết luật trong service.
 */
export const SPELLING_VARIANTS: Record<string, string> = {
  my: 'mi',
};

/** Từ ngắn hơn mức này bị bỏ qua khi gợi ý món liên quan (quá chung chung). */
const MIN_WORD_LENGTH = 2;

/** Chuẩn hóa chữ ở phía code: bỏ dấu, chữ thường, chỉ giữ chữ/số, quy biến thể chính tả. */
export function normalizeSearchText(input?: string | null): string {
  if (!input) return '';
  const plain = input
    .normalize('NFC')
    .toLowerCase()
    .replace(/[đ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return plain
    .split(' ')
    .filter(Boolean)
    .map((word) => SPELLING_VARIANTS[word] ?? word)
    .join(' ');
}

/** Các từ dùng để tìm món liên quan khi không có món nào khớp nguyên cụm. */
export function searchWords(input?: string | null): string[] {
  return [
    ...new Set(
      normalizeSearchText(input)
        .split(' ')
        .filter((word) => word.length >= MIN_WORD_LENGTH),
    ),
  ];
}
