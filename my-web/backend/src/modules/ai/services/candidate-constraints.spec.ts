import { FoodIntent } from '../constants/food-intent.enum';
import { BusinessRuleEngineService } from './business-rule-engine.service';
import { buildTiers, fitsTier, wantsNearby } from './candidate-constraints';
import { RecommendationService } from './recommendation.service';

const food = (id: number, price: number, km: number, similarity = 0.8) =>
  ({ id, name: `Món ${id}`, price, distance_km: km, similarity }) as never;

describe('điều kiện lấy ứng viên', () => {
  it('nhận ra câu đòi ở gần theo nguyên từ', () => {
    expect(wantsNearby('Tìm trà sữa quanh đây')).toBe(true);
    expect(wantsNearby('mưa to, ngại đi xa')).toBe(true);
    expect(wantsNearby('ăn gì', FoodIntent.FIND_NEARBY)).toBe(true);
    expect(wantsNearby('Cho mình một tô bún cá')).toBe(false);
  });

  it('nới dần từ đúng ngân sách đến không điều kiện', () => {
    expect(buildTiers(30000, 20000, 3)).toEqual([
      { maxPrice: 30000, maxDistanceKm: 3 },
      { maxPrice: 50000, maxDistanceKm: 3 },
      { maxPrice: 50000, maxDistanceKm: null },
      { maxPrice: null, maxDistanceKm: null },
    ]);
    expect(buildTiers(undefined, 0, null)).toEqual([
      { maxPrice: null, maxDistanceKm: null },
    ]);
  });

  it('loại món vượt giá hoặc quá xa', () => {
    const tier = { maxPrice: 40000, maxDistanceKm: 3 };
    expect(fitsTier(food(1, 40000, 1), tier)).toBe(true);
    expect(fitsTier(food(2, 45000, 1), tier)).toBe(false);
    expect(fitsTier(food(3, 30000, 5), tier)).toBe(false);
  });
});

describe('RecommendationService.rankCandidates', () => {
  const build = (retrieve: jest.Mock) =>
    new RecommendationService(
      {
        // Giả lập xếp hạng: giữ nguyên thứ tự và điểm
        contextReranking: (items: unknown[]) => items,
      } as never,
      { retrieveCandidates: retrieve } as never,
      { get: () => undefined } as never,
      new BusinessRuleEngineService(),
    );
  const state = { slots: {} } as never;

  it('lấy tập rộng hơn khi mẻ đầu bị lọc hết', async () => {
    const retrieve = jest
      .fn()
      .mockResolvedValueOnce([food(1, 30000, 1, 0)])
      .mockResolvedValue([2, 3, 4, 5, 6].map((i) => food(i, 30000, 1)));
    const result = await build(retrieve).rankCandidates([0], state);
    expect(result.map((f) => f.id)).toEqual([2, 3, 4, 5, 6]);
    expect(retrieve).toHaveBeenCalledTimes(2);
    expect(retrieve.mock.calls[1][13]).toBe(200);
  });

  it('dừng ngay khi đủ món', async () => {
    const retrieve = jest
      .fn()
      .mockResolvedValue([1, 2, 3, 4, 5].map((i) => food(i, 30000, 1)));
    await build(retrieve).rankCandidates([0], state);
    expect(retrieve).toHaveBeenCalledTimes(1);
  });

  it('món đúng ngân sách đứng trước món phải nới giá', async () => {
    const all = [food(1, 45000, 1), food(2, 28000, 1)];
    const retrieve = jest.fn().mockResolvedValue(all);
    const result = await build(retrieve).rankCandidates([0], {
      slots: { budget: 30000 },
    } as never);
    expect(result.map((f) => f.id)).toEqual([2, 1]);
  });
});
