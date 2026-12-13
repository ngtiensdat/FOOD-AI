import { VectorRepository } from './vector.repository';

describe('VectorRepository.hybridSearch', () => {
  const run = async (preference?: number[] | null) => {
    const queryRaw = jest.fn().mockReturnValue('query');
    const prisma = {
      $queryRaw: queryRaw,
      $executeRawUnsafe: jest.fn(),
      $transaction: jest.fn().mockResolvedValue([0, []]),
    };
    const repository = new VectorRepository(prisma as any);
    await repository.hybridSearch(
      [1, 0],
      undefined,
      undefined,
      20,
      undefined,
      undefined,
      'ALL',
      null,
      0,
      preference,
    );
    return JSON.stringify(queryRaw.mock.calls[0].slice(1));
  };

  it('trộn vector sở thích vào vector tìm kiếm', async () => {
    expect(await run([0, 1])).toContain('[0.8,0.2]');
  });

  it('giữ nguyên vector câu hỏi khi người dùng chưa có vector sở thích', async () => {
    expect(await run(null)).not.toContain('0.8');
  });

  it('bật chỉ mục HNSW và quét tiếp trong cùng giao dịch', async () => {
    const executeRaw = jest.fn();
    const prisma = {
      $queryRaw: jest.fn(),
      $executeRawUnsafe: executeRaw,
      $transaction: jest.fn().mockResolvedValue([0, []]),
    };
    await new VectorRepository(prisma as any).hybridSearch([1, 0]);
    const calls = executeRaw.mock.calls as string[][];
    expect(calls[0][0]).toContain("'enable_seqscan', 'off', true");
    expect(calls[0][0]).toContain("'hnsw.iterative_scan', 'relaxed_order'");
  });
});
