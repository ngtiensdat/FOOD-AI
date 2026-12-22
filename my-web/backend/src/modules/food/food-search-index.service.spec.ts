import { FoodSearchIndexService } from './food-search-index.service';
import type { FoodRepository } from './food.repository';

describe('FoodSearchIndexService', () => {
  const foods = [
    { id: 1, name: 'Mì tôm Hảo Hảo', description: 'Mì gói', tags: [] },
    { id: 2, name: 'Mỳ tôm trứng', description: null, tags: [] },
    { id: 3, name: 'MÌ QUẢNG TÔM THỊT', description: null, tags: [] },
    {
      id: 4,
      name: 'Đặc sản biển',
      description: 'Tươi ngon',
      tags: ['hải sản'],
    },
    { id: 5, name: 'Tôm rang', description: 'Món bún kèm', tags: [] },
    { id: 6, name: 'Bún chả', description: null, tags: [] },
    { id: 7, name: 'Miến gà', description: null, tags: [] },
  ];
  function make() {
    const repo = { findSearchableFoods: jest.fn().mockResolvedValue(foods) };
    return {
      repo,
      index: new FoodSearchIndexService(repo as unknown as FoodRepository),
    };
  }

  it('matches whole phrases regardless of accents, case and mì/mỳ spelling', async () => {
    const { index } = make();
    expect(await index.findIdsByPhrase('mi tom')).toEqual([1, 2]);
    expect(await index.findIdsByPhrase('mi quang')).toEqual([3]);
    expect(await index.findIdsByPhrase('hai san')).toEqual([4]);
  });

  it('matches whole words only ("mi" does not match "miến")', async () => {
    const { index } = make();
    expect(await index.findIdsByPhrase('mi')).toEqual([1, 2, 3]);
  });

  it('ranks related foods by matched words, name before description', async () => {
    const { index } = make();
    const related = await index.findRelated(['bun', 'tom']);
    expect(related[0]).toEqual({ id: 5, score: 3 });
    expect(related.map((r) => r.id)).toEqual([5, 6, 3, 2, 1]);
  });

  it('loads the index once and reloads after invalidate', async () => {
    const { index, repo } = make();
    await index.findIdsByPhrase('mi tom');
    await index.findRelated(['tom']);
    expect(repo.findSearchableFoods).toHaveBeenCalledTimes(1);
    index.invalidate();
    await index.findIdsByPhrase('mi tom');
    expect(repo.findSearchableFoods).toHaveBeenCalledTimes(2);
  });

  it('keeps the last index if reloading fails', async () => {
    const { index, repo } = make();
    await index.findIdsByPhrase('mi tom');
    index.invalidate();
    repo.findSearchableFoods.mockRejectedValueOnce(new Error('db down'));
    expect(await index.findIdsByPhrase('mi tom')).toEqual([1, 2]);
  });
});
