/**
 * Chọn câu hỏi mẫu cho trang chủ: mỗi người một bộ khác nhau, đổi theo ngày.
 */
const GUEST_KEY = 'guestSeed';

export function getVisitorSeed(userId?: number, today = new Date()): string {
  let visitor = userId ? String(userId) : localStorage.getItem(GUEST_KEY);
  if (!visitor) {
    visitor = Math.random().toString(36).slice(2);
    localStorage.setItem(GUEST_KEY, visitor);
  }
  return `${visitor}-${today.toDateString()}`;
}

export function pickSampleQuestions(pool: readonly string[], seed: string, count = 3): string[] {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);

  const rest = [...pool];
  const picked: string[] = [];
  while (picked.length < count && rest.length > 0) {
    state = Math.imul(state ^ (state >>> 15), 2246822507) + picked.length + 1;
    picked.push(rest.splice((state >>> 0) % rest.length, 1)[0]);
  }
  return picked;
}
