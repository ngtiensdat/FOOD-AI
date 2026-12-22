import { FoodSearchIndexService } from './food-search-index.service';
import { Test, TestingModule } from '@nestjs/testing';
import { FoodService } from './food.service';
import { FoodRepository } from './food.repository';
import { RestaurantRepository } from './restaurant.repository';
import { AiService } from '../ai/ai.service';
import { PrismaService } from '../../database/prisma.service';
import { AiLearningService } from '../ai/services/ai-learning.service';
import { CacheService } from '../../common/services/cache.service';
import { MediaService } from '../media/media.service';
import { FoodModerationService } from '../ai/services/food-moderation.service';
import { User, UserRole } from '@prisma/client';
import { NotFoundException, ForbiddenException } from '@nestjs/common';

describe('FoodService', () => {
  let service: FoodService;
  let repository: Record<string, jest.Mock>;
  let cacheService: Record<string, jest.Mock>;
  let restaurantRepository: Record<string, jest.Mock>;
  let searchIndex: Record<string, jest.Mock>;

  beforeEach(async () => {
    const mockFoodRepository = {
      findAll: jest.fn(),
      findRestaurantByOwnerId: jest.fn(),
      findById: jest.fn(),
      delete: jest.fn(),
      update: jest.fn(),
      findFavoriteFoodIds: jest.fn(),
      findIdsWhere: jest.fn().mockResolvedValue([]),
    };

    const mockRestaurantRepository = {
      findRestaurantById: jest.fn(),
      findRestaurantByOwnerId: jest.fn(),
    };

    const mockCacheService = {
      wrap: jest.fn((key, fetchFn) => fetchFn()),
      invalidatePattern: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FoodService,
        { provide: FoodRepository, useValue: mockFoodRepository },
        { provide: RestaurantRepository, useValue: mockRestaurantRepository },
        { provide: AiService, useValue: {} },
        { provide: PrismaService, useValue: {} },
        { provide: AiLearningService, useValue: {} },
        { provide: CacheService, useValue: mockCacheService },
        {
          provide: FoodSearchIndexService,
          useValue: {
            findIdsByPhrase: jest.fn().mockResolvedValue([]),
            findRelated: jest.fn().mockResolvedValue([]),
            invalidate: jest.fn(),
          },
        },
        {
          provide: MediaService,
          useValue: { deleteImage: jest.fn().mockResolvedValue({}) },
        },
        {
          provide: FoodModerationService,
          useValue: {
            moderateFood: jest.fn().mockResolvedValue({
              isApproved: true,
              confidence: 0.95,
              reason: 'Mock AI Approved',
            }),
          },
        },
      ],
    }).compile();

    service = module.get<FoodService>(FoodService);
    repository = module.get(FoodRepository);
    cacheService = module.get(CacheService);
    restaurantRepository = module.get(RestaurantRepository);
    searchIndex = module.get(FoodSearchIndexService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getAllFoods', () => {
    it.each(['Mỳ tôm', 'mì tôm', 'mi tom', 'MÌ TÔM'])(
      'matches any spelling or accents of the same phrase (%s)',
      async (search) => {
        searchIndex.findIdsByPhrase.mockResolvedValue([5]);
        repository.findAll.mockResolvedValue({
          data: [{ id: 5, name: 'Mì tôm Hảo Hảo' }],
          total: 1,
        });
        const result = await service.getAllFoods({ search, curated: true });
        expect(searchIndex.findIdsByPhrase).toHaveBeenCalledWith('mi tom');
        expect(JSON.stringify(repository.findAll.mock.calls[0][0])).toContain(
          '"in":[5]',
        );
        expect(searchIndex.findRelated).not.toHaveBeenCalled();
        expect(result.data[0]).not.toHaveProperty('relatedMatch');
      },
    );
    it('suggests related foods by word when nothing matches, keeping other filters', async () => {
      searchIndex.findIdsByPhrase.mockResolvedValue([]);
      searchIndex.findRelated.mockResolvedValue([
        { id: 1, score: 1 },
        { id: 2, score: 4 },
        { id: 3, score: 9 },
      ]);
      // Món 3 điểm cao nhất nhưng ở thành phố khác: bị lọc trước khi cắt danh sách.
      repository.findIdsWhere.mockResolvedValue([1, 2]);
      repository.findAll
        .mockResolvedValueOnce({ data: [], total: 0 })
        .mockResolvedValueOnce({
          data: [
            { id: 1, name: 'Tôm rang' },
            { id: 2, name: 'Bún bò tôm' },
          ],
          total: 2,
        });
      const result = await service.getAllFoods({
        search: 'bún tôm cay',
        curated: true,
        city: 'Huế',
      });
      expect(searchIndex.findRelated).toHaveBeenCalledWith([
        'bun',
        'tom',
        'cay',
      ]);
      const relatedWhere = JSON.stringify(
        repository.findIdsWhere.mock.calls[0][0],
      );
      expect(relatedWhere).toContain('Huế');
      expect(relatedWhere).toContain('"in":[1,2,3]');
      expect(relatedWhere).not.toContain('bún tôm cay');
      expect(repository.findAll.mock.calls[1][0]).toEqual({
        id: { in: [2, 1] },
      });
      expect(result.data.map((f: { id: number }) => f.id)).toEqual([2, 1]);
      expect(result.data[0]).toMatchObject({ relatedMatch: true });
    });
    it('does not suggest related foods outside the curated explore list', async () => {
      searchIndex.findIdsByPhrase.mockResolvedValue([]);
      repository.findAll.mockResolvedValue({ data: [], total: 0 });
      const result = await service.getAllFoods({ search: 'xyz' });
      expect(searchIndex.findRelated).not.toHaveBeenCalled();
      expect(result.data).toEqual([]);
    });
    it('should call repository.findAll and return paginated data', async () => {
      const mockResult = {
        data: [{ id: 1, name: 'Pho' }],
        total: 1,
      };
      repository.findAll.mockResolvedValue(mockResult);

      const result = await service.getAllFoods({ city: 'Hanoi' });
      expect(result.data).toEqual(mockResult.data);
      expect(result.meta.total).toBe(1);
    });
  });

  describe('deleteFood', () => {
    const userCustomer = { id: 1, role: UserRole.CUSTOMER } as unknown as User;
    const userRestaurant = {
      id: 2,
      role: UserRole.RESTAURANT,
    } as unknown as User;

    it('should throw NotFoundException if food does not exist', async () => {
      repository.findById.mockResolvedValue(null);
      await expect(service.deleteFood(userCustomer, 999)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException if user is restaurant and does not own the food', async () => {
      repository.findById.mockResolvedValue({
        id: 1,
        restaurant: { ownerId: 99 },
      });

      await expect(service.deleteFood(userRestaurant, 1)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should soft delete and invalidate cache if authorized', async () => {
      repository.findById.mockResolvedValue({
        id: 1,
        restaurant: { ownerId: 2 },
      });
      repository.delete.mockResolvedValue({ id: 1 });

      await service.deleteFood(userRestaurant, 1);
      expect(repository.delete).toHaveBeenCalledWith(1);
      expect(cacheService.invalidatePattern).toHaveBeenCalledWith('foods:*');
    });
  });

  describe('getFavoriteFoodIds', () => {
    it('returns the ids of the foods the user has liked', async () => {
      repository.findFavoriteFoodIds.mockResolvedValue([3, 7]);

      const result = await service.getFavoriteFoodIds(42);

      expect(repository.findFavoriteFoodIds).toHaveBeenCalledWith(42);
      expect(result).toEqual({ foodIds: [3, 7] });
    });
  });
});
