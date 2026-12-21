import { ConflictException } from '@nestjs/common';
import { RedisService } from './redis.service';

type LockInternals = {
  isRedisAvailable: boolean;
  redisClient: { set: jest.Mock; eval: jest.Mock } | null;
};

describe('RedisService.acquireLock', () => {
  const build = (client: LockInternals['redisClient'], available = true) => {
    const service = new RedisService();
    const internals = service as unknown as LockInternals;
    internals.redisClient = client;
    internals.isRedisAvailable = available;
    return service;
  };

  it('báo lỗi thay vì chạy tiếp không khóa khi Redis sống nhưng khóa đang bị giữ', async () => {
    const client = { set: jest.fn().mockResolvedValue(null), eval: jest.fn() };
    const service = build(client);
    await expect(service.acquireLock('k', 1000, 3, 1)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(client.set).toHaveBeenCalledTimes(3);
  });

  it('rơi xuống khóa trong bộ nhớ khi Redis lỗi thật', async () => {
    const client = {
      set: jest.fn().mockRejectedValue(new Error('ECONNRESET')),
      eval: jest.fn(),
    };
    const service = build(client);
    const release = await service.acquireLock('k2', 1000, 3, 1);
    expect(typeof release).toBe('function');
    await release();
  });

  it('lấy được khóa Redis khi rảnh', async () => {
    const client = { set: jest.fn().mockResolvedValue('OK'), eval: jest.fn() };
    const service = build(client);
    const release = await service.acquireLock('k3', 1000, 3, 1);
    await release();
    expect(client.eval).toHaveBeenCalledTimes(1);
  });
});
