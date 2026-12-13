import { ConfigService } from '@nestjs/config';
import { FoodIntent } from '../constants/food-intent.enum';
import { RedisService } from '../../../common/redis/redis.service';
import { IntentDetectorService } from './intent-detector.service';
import { LangchainService } from './langchain.service';
import { SlotExtractorService } from './slot-extractor.service';

// Đường tắt không gọi mô hình nhưng vẫn phải đọc đúng tín hiệu trong câu
describe('IntentDetectorService: đường tắt', () => {
  const service = new IntentDetectorService(
    {
      get: () => Promise.resolve(null),
      set: () => Promise.resolve(),
    } as unknown as RedisService,
    {} as LangchainService,
    new SlotExtractorService({
      get: () => undefined,
    } as unknown as ConfigService),
  );

  it.each([
    ['Gợi ý quán ngon gần đây', FoodIntent.FIND_NEARBY],
    ['Ăn gì dưới 40k bây giờ', FoodIntent.FIND_BY_BUDGET],
    ['Gợi ý món giá rẻ', FoodIntent.FIND_BY_BUDGET],
    ['Gợi ý món ít calo', FoodIntent.HEALTHY_FOOD],
    ['Mệt quá, ăn gì bây giờ', FoodIntent.EMOTION_BASED],
    ['Trời mưa thì ăn gì', FoodIntent.WEATHER_BASED],
    ['Thèm bún chả', FoodIntent.FIND_BY_CUISINE],
    ['Phở bò nóng ở đâu ngon', FoodIntent.FIND_BY_CUISINE],
    ['Hôm nay ăn gì', FoodIntent.RECOMMEND_FOOD],
    ['Mua gì ăn gì cho bữa tối', FoodIntent.RECOMMEND_FOOD],
  ])('%s', async (q, intent) => {
    const result = await service.detectIntentAndSlots(q);
    expect(result.reasoning).toContain('Fast-path');
    expect(result.intent).toBe(intent);
  });
});
