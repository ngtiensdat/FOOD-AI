import { VectorSyncService } from './vector-sync.service';

describe('VectorSyncService.updateUserEmbedding', () => {
  const setup = (profile: unknown, feedbacks: unknown[]) => {
    const prisma = {
      userProfile: { findUnique: jest.fn().mockResolvedValue(profile) },
      aiFeedback: { findMany: jest.fn().mockResolvedValue(feedbacks) },
    };
    const repository = {
      updateUserEmbedding: jest.fn(),
      clearUserEmbedding: jest.fn().mockResolvedValue(1),
    };
    const openai = { getEmbedding: jest.fn().mockResolvedValue([1]) };
    const service = new VectorSyncService(
      prisma as any,
      repository as any,
      openai as any,
      { pushToQueue: jest.fn() } as any,
    );
    return { service, repository, openai };
  };
  const like = {
    feedbackType: 'LIKE',
    food: { name: 'Phở bò', category: { name: 'Phở' } },
  };

  it('giữ dữ liệu hành vi khi dựng lại vector sở thích', async () => {
    const { service, openai } = setup(
      { preferences: { cuisine: 'Việt', allergies: ['tôm'] } },
      [like],
    );
    await service.updateUserEmbedding(1);
    expect(openai.getEmbedding).toHaveBeenCalledWith(
      expect.stringContaining('Phở bò'),
    );
    expect(openai.getEmbedding).toHaveBeenCalledWith(
      expect.stringContaining('tôm'),
    );
  });

  it('vẫn tạo vector khi chỉ có hành vi, chưa làm khảo sát', async () => {
    const { service, repository } = setup({ preferences: null }, [like]);
    await service.updateUserEmbedding(1);
    expect(repository.updateUserEmbedding).toHaveBeenCalledWith(1, [1]);
  });

  it('xóa vector khi không có cả khảo sát lẫn hành vi', async () => {
    const { service, repository } = setup({ preferences: null }, []);
    await service.updateUserEmbedding(1);
    expect(repository.clearUserEmbedding).toHaveBeenCalledWith(1);
  });
});
