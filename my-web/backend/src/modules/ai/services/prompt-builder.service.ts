// Mục đích file này để làm gì: Xây dựng các nội dung prompt hệ thống động (tổng hợp bối cảnh, dị ứng, địa lý, món ăn gợi ý).
// Các file khác hay file này có ý nghĩa như nào: Được gọi bởi AiService để sinh các prompt chỉ dẫn trước khi gửi cho LLM.
// Các chức năng đặc biệt: Tích hợp LangChain PromptTemplate để format prompt động và quản lý placeholders.
// Kiến thức, Design Pattern, nguyên tắc (SOLID, OOP...) đang được áp dụng trong file: Single Responsibility, Dependency Injection.
// Các biến, hàm đặc biệt trong file: PromptBuilderService.

import { Injectable } from '@nestjs/common';
import { Favorite, History, UserProfile, UserRole } from '@prisma/client';
import { PromptTemplate } from '@langchain/core/prompts';
import {
  SYSTEM_PROMPT_TEMPLATE,
  SYSTEM_PROMPT_STREAMING_TEMPLATE,
  MERCHANT_SYSTEM_PROMPT_TEMPLATE,
  ADMIN_SYSTEM_PROMPT_TEMPLATE,
} from '../prompts/system.prompt';
import { RECOMMENDATION_PROMPT_TEMPLATE } from '../prompts/recommendation.prompt';
import { SLOT_FILLING_PROMPT_TEMPLATE } from '../prompts/slot-filling.prompt';
import { AI_CONSTANTS } from '../../../common/constants/ai.constant';
import { expandAllergens } from '../constants/allergen-ontology.constant';
import { getLang } from '../../../common/i18n/i18n.context';

// Người dùng chọn tiếng Anh: giữ nguyên tên món/quán, nhưng câu trả lời phải bằng tiếng Anh.
const ENGLISH_REPLY_INSTRUCTION = `

LANGUAGE RULE (highest priority): The user has chosen English. Write every reply, question and suggestion text in natural English. Keep dish names, restaurant names and addresses exactly as they appear in the data (do not translate proper names). Keep any JSON keys and format unchanged.`;

type FavoriteWithFood = Favorite & { food: { name: string } };
type HistoryWithFood = History & { food: { name: string } | null };

@Injectable()
export class PromptBuilderService {
  buildUserPrefContext(
    profile: UserProfile | null,
    favorites: FavoriteWithFood[],
    histories: HistoryWithFood[],
    feedbackProfile?: {
      likedFoods: string[];
      likedCategories: string[];
      dislikedFoods: string[];
      dislikedCategories: string[];
    },
  ): string {
    const prefList: string[] = [];
    if (profile && profile.preferences) {
      const prefs = profile.preferences as Record<string, any>;
      if (prefs.persona) {
        const personaLabels: Record<string, string> = {
          GYM: 'Người tập gym / thể hình / tăng cơ (Cần nhiều đạm nạc, ít dầu mỡ, phong cách hăng say truyền cảm hứng 💪)',
          PREGNANT:
            'Phụ nữ mang thai / sau sinh (Cần bồi bổ dinh dưỡng, ăn chín uống sôi, TUYỆT ĐỐI TRÁNH đồ sống/lạnh, phong cách ân cần chu đáo 🥰)',
          VEGAN:
            'Người ăn chay / thuần chay (Thanh tịnh, thanh đạm, nấm và rau củ quả, phong cách nhẹ nhàng an yên 🌿)',
          STUDENT:
            'Học sinh / sinh viên (Ngon bổ rẻ, bao no căng bụng, giá hạt dẻ, phong cách gần gũi dí dỏm 🎓)',
          WEIGHT_LOSS:
            'Người giảm cân / eat clean (Ít calo, nhiều chất xơ, đạm nạc sạch, low carb)',
          WELLNESS:
            'Người ốm mệt / dưỡng sinh / hồi phục (Món ấm nóng, dễ tiêu hóa, cháo súp hầm bổ dưỡng, phong cách ân cần chăm sóc 🍵)',
          OFFICE:
            'Dân văn phòng / công sở (Ăn trưa nhanh gọn, sạch sẽ, không mùi nồng, duy trì tỉnh táo buổi chiều 🍱)',
        };
        prefList.push(
          `Đặc thù người dùng (Persona): ${personaLabels[prefs.persona] || prefs.persona}`,
        );
      }
      if (Array.isArray(prefs.allergies) && prefs.allergies.length > 0) {
        const { canonicalNames, crossReactionsInfo } = expandAllergens(
          prefs.allergies,
        );
        prefList.push(
          `⚠️ TUYỆT ĐỐI DỊ ỨNG VỚI: ${canonicalNames.join(', ')} (CẤM GỢI Ý MÓN CÓ THÀNH PHẦN NÀY)`,
        );
        if (crossReactionsInfo.length > 0) {
          prefList.push(
            `🛡️ NGUY CƠ DỊ ỨNG CHÉO BẮT BUỘC PHẢI LOẠI BỎ & GIẢI THÍCH CHO KHÁCH AN TÂM:\n${crossReactionsInfo.map((info) => `  * ${info}`).join('\n')}`,
          );
        }
      }
      if (Array.isArray(prefs.dislikes) && prefs.dislikes.length > 0) {
        prefList.push(`Không thích / Kiêng khem: ${prefs.dislikes.join(', ')}`);
      }
      if (prefs.specialNotes) {
        prefList.push(`Lưu ý thể trạng / hoàn cảnh: ${prefs.specialNotes}`);
      }
      if (prefs.goal) {
        prefList.push(
          `Mục tiêu: ${AI_CONSTANTS.GOAL_MAP[prefs.goal] || prefs.goal}`,
        );
      }
      if (prefs.cuisine) prefList.push(`Gu: ${prefs.cuisine}`);
      if (prefs.budget) prefList.push(`Ngân sách: ${prefs.budget}`);
    }

    if (favorites.length > 0) {
      prefList.push(
        `Yêu thích: ${favorites.map((f) => f.food.name).join(', ')}`,
      );
    }
    if (histories.length > 0) {
      prefList.push(
        `Vừa xem: ${histories
          .map((h) => h.food?.name)
          .filter(Boolean)
          .join(', ')}`,
      );
    }

    let contextStr =
      prefList.length > 0
        ? `\nĐÂY LÀ THÔNG TIN NGƯỜI DÙNG:\n${prefList.map((item) => `- ${item}`).join('\n')}\n`
        : '';

    if (feedbackProfile) {
      let feedbackContext = `\nTHÔNG TIN HỌC ĐƯỢC TỪ FEEDBACK:\n`;
      let hasFeedback = false;
      if (
        feedbackProfile.likedFoods.length > 0 ||
        feedbackProfile.likedCategories.length > 0
      ) {
        feedbackContext += `- Người dùng thích:\n`;
        feedbackProfile.likedFoods.forEach((food) => {
          feedbackContext += `  + ${food}\n`;
        });
        feedbackProfile.likedCategories.forEach((cat) => {
          feedbackContext += `  + Thể loại: ${cat}\n`;
        });
        hasFeedback = true;
      }
      if (
        feedbackProfile.dislikedFoods.length > 0 ||
        feedbackProfile.dislikedCategories.length > 0
      ) {
        feedbackContext += `- Người dùng không thích:\n`;
        feedbackProfile.dislikedFoods.forEach((food) => {
          feedbackContext += `  + ${food}\n`;
        });
        feedbackProfile.dislikedCategories.forEach((cat) => {
          feedbackContext += `  + Thể loại: ${cat}\n`;
        });
        hasFeedback = true;
      }

      if (hasFeedback) {
        contextStr += feedbackContext;
      }
    }

    return contextStr;
  }

  async buildRecommendationPrompt(): Promise<string> {
    const template = PromptTemplate.fromTemplate(
      RECOMMENDATION_PROMPT_TEMPLATE,
    );
    return template.format({});
  }

  buildCandidatesSection(
    candidates: Array<{
      id: number;
      name: string;
      price: number;
      similarity: number;
      restaurantName: string;
      distance_km: number | null;
      image: string | null;
    }>,
  ): string {
    if (!candidates || candidates.length === 0) {
      return '- Không có món ăn nào phù hợp trong cơ sở dữ liệu hiện tại.';
    }

    // Tối ưu hóa: chỉ gửi tối đa top 5 ứng viên tương đồng nhất để tiết kiệm token
    const topCandidates = candidates.slice(0, 5);

    const optimized = topCandidates.map((c) => ({
      id: c.id,
      name: c.name,
      category: (c as any).categoryName || 'Món chính',
      price: c.price,
      similarity: c.similarity,
      restaurantName: c.restaurantName,
      distance_km:
        c.distance_km !== null ? Number(c.distance_km.toFixed(1)) : null,
      image: c.image || '/placeholder-food.png',
    }));

    return JSON.stringify(optimized, null, 2);
  }

  async buildSlotFillingPrompt(missingSlots: string[]): Promise<string> {
    return await Promise.resolve(
      SLOT_FILLING_PROMPT_TEMPLATE.replace(
        '{missingSlots}',
        missingSlots.join(', '),
      ),
    );
  }

  async buildSystemPrompt(
    currentDayTimeStr: string,
    userPrefContext: string,
    promptInstructions: string,
    currentSlotsJson: string,
    candidatesSection: string,
    userRole: UserRole = UserRole.CUSTOMER,
    streamingMode = false,
  ): Promise<string> {
    let rawTemplate = streamingMode
      ? SYSTEM_PROMPT_STREAMING_TEMPLATE
      : SYSTEM_PROMPT_TEMPLATE;
    if (userRole === UserRole.RESTAURANT) {
      rawTemplate = MERCHANT_SYSTEM_PROMPT_TEMPLATE;
    } else if (userRole === UserRole.ADMIN) {
      rawTemplate = ADMIN_SYSTEM_PROMPT_TEMPLATE;
    }

    const template = PromptTemplate.fromTemplate(rawTemplate);
    const prompt = await template.format({
      currentDayTimeStr,
      userPrefContext: userPrefContext || '- Chưa có thông tin',
      promptInstructions,
      currentSlotsJson,
      candidatesSection,
    });
    return getLang() === 'en'
      ? `${prompt}${ENGLISH_REPLY_INSTRUCTION}`
      : prompt;
  }
}
