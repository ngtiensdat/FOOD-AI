/**
 * Mục đích: So khớp tên món theo kiểu "chứa chuỗi" nhưng bỏ qua các cụm trông giống mà là món khác.
 * Ví dụ: containsDish('Bánh mì pate', 'mì') = false, containsDish('Mì cay Hàn Quốc', 'mì') = true.
 */
import { DISH_LOOKALIKES } from '../constants/dish-lexicon.constant';

const norm = (value: string): string => value.normalize('NFC').toLowerCase();

export function hasDishLookalikes(dish: string): boolean {
  return norm(dish).trim() in DISH_LOOKALIKES;
}

export function containsDish(text: string, dish: string): boolean {
  const t = norm(text || '');
  const d = norm(dish || '').trim();
  if (!d || !t.includes(d)) return false;

  const lookalikes = DISH_LOOKALIKES[d];
  if (!lookalikes) return true;

  // Xóa các cụm trông giống, nếu vẫn còn tên món thì mới tính là khớp
  let rest = t;
  for (const phrase of lookalikes) {
    rest = rest.split(phrase).join(' ');
  }
  return rest.includes(d);
}
