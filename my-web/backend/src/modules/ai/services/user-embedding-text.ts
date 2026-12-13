// Mục đích file này để làm gì: Dựng văn bản đặc trưng sở thích người dùng để sinh vector nhúng.
// Các file khác hay file này có ý nghĩa như nào: Dùng chung cho VectorSyncService và AiLearningService để hai luồng cập nhật không ghi đè mất dữ liệu của nhau.
// Các chức năng đặc biệt: Kết hợp khảo sát ban đầu, ràng buộc sức khỏe và phản hồi thích/không thích.
// Kiến thức, Design Pattern, nguyên tắc (SOLID, OOP...) đang được áp dụng trong file: Pure Function, DRY.
// Các biến, hàm đặc biệt trong file: buildFeedbackProfile(), buildUserEmbeddingText().

import { FeedbackType } from '@prisma/client';
import { AI_CONSTANTS } from '../../../common/constants/ai.constant';

export interface FeedbackProfile {
  likedFoods: string[];
  likedCategories: string[];
  dislikedFoods: string[];
  dislikedCategories: string[];
}

export interface FeedbackRecord {
  feedbackType: FeedbackType;
  food?: { name: string; category?: { name: string } | null } | null;
}

export function buildFeedbackProfile(
  feedbacks: FeedbackRecord[],
): FeedbackProfile {
  const liked = { foods: new Set<string>(), categories: new Set<string>() };
  const disliked = { foods: new Set<string>(), categories: new Set<string>() };

  for (const { feedbackType, food } of feedbacks) {
    if (!food) continue;
    const target = feedbackType === FeedbackType.LIKE ? liked : disliked;
    target.foods.add(food.name);
    if (food.category?.name) target.categories.add(food.category.name);
  }

  return {
    likedFoods: Array.from(liked.foods),
    likedCategories: Array.from(liked.categories),
    dislikedFoods: Array.from(disliked.foods),
    dislikedCategories: Array.from(disliked.categories),
  };
}

export function buildUserEmbeddingText(
  preferences: Record<string, unknown>,
  feedback: FeedbackProfile,
): string {
  const prefs = preferences as Record<string, string | string[] | undefined>;
  const goal = prefs.goal as string | undefined;
  const goalStr = goal
    ? AI_CONSTANTS.GOAL_MAP[goal] || goal
    : AI_CONSTANTS.EMBEDDING_LABELS.NO_GOAL;

  const parts = [
    `Người dùng thích ${String(prefs.cuisine || AI_CONSTANTS.EMBEDDING_LABELS.DEFAULT_CUISINE)}.`,
    `Ngân sách ${String(prefs.budget || AI_CONSTANTS.EMBEDDING_LABELS.DEFAULT_BUDGET)}.`,
    `Mục tiêu sức khỏe: ${goalStr}.`,
  ];
  const add = (label: string, value?: string | string[]) => {
    const text = Array.isArray(value) ? value.join(', ') : value;
    if (text) parts.push(`${label}: ${text}.`);
  };
  add('Nhóm đối tượng đặc thù', prefs.persona);
  add('Tuyệt đối dị ứng với', prefs.allergies);
  add('Kiêng và không thích ăn', prefs.dislikes);
  add('Tình trạng thể chất', prefs.specialNotes);
  add('Món ăn đã thích qua phản hồi', feedback.likedFoods);
  add('Thể loại món thích', feedback.likedCategories);
  add('Món ăn không thích (disliked)', feedback.dislikedFoods);
  add('Thể loại món không thích', feedback.dislikedCategories);

  return parts.join(' ');
}
