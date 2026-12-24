import { z } from 'zod';

import { LABELS } from '@/constants/labels';
// Tạo schema trong hàm để thông báo lỗi lấy đúng ngôn ngữ hiện tại.
export const getFoodSchema = () => z.object({
  name: z.string().min(1, LABELS.UI.FOOD_SCHEMA.NAME_REQUIRED),
  price: z.number({ 
    message: LABELS.UI.FOOD_SCHEMA.PRICE_NUMBER 
  }).positive(LABELS.UI.FOOD_SCHEMA.PRICE_POSITIVE),
  description: z.string().optional(),
  image: z.string().url(LABELS.UI.FOOD_SCHEMA.IMAGE_URL).or(z.string().length(0)),
  tags: z.array(z.string()).optional(),
  restaurantId: z.number({ message: LABELS.UI.FOOD_SCHEMA.RESTAURANT_REQUIRED }),
  categoryId: z.number().optional().nullable(),
  calories: z.number().optional().nullable(),
  carbs: z.number().optional().nullable(),
  protein: z.number().optional().nullable(),
  fat: z.number().optional().nullable(),
});

export type FoodInput = z.infer<ReturnType<typeof getFoodSchema>>;
