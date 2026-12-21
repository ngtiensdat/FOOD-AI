import { BadRequestException } from '@nestjs/common';
import { VoucherService } from './voucher.service';

describe('VoucherService.redeemVoucher', () => {
  const voucher = {
    id: 'v1',
    code: 'SALE',
    pointsCost: 100,
    usedCount: 0,
    quantity: 1,
    restaurantId: null,
  };
  const build = (claimResults: number[]) => {
    let call = 0;
    const tx = {
      $executeRaw: jest.fn(() => Promise.resolve(claimResults[call++] ?? 0)),
      userVoucher: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      voucher: { findUnique: jest.fn().mockResolvedValue(voucher) },
      user: { findUnique: jest.fn().mockResolvedValue({ points: 500 }) },
      $transaction: jest.fn((cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
    };
    const queue = {
      addJob: jest
        .fn()
        .mockResolvedValue({ points: 400, level: 1, badgeTitle: null }),
    };
    const service = new VoucherService(prisma as never, queue as never);
    return { service, tx, queue };
  };

  it('chỉ một người nhận được khi còn 1 lượt và hai người đổi cùng lúc', async () => {
    const { service, tx, queue } = build([1, 0]);
    const results = await Promise.allSettled([
      service.redeemVoucher(1, 'v1'),
      service.redeemVoucher(2, 'v1'),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const failed = results.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(failed.reason).toBeInstanceOf(BadRequestException);
    expect(tx.userVoucher.create).toHaveBeenCalledTimes(1);
    expect(queue.addJob).toHaveBeenCalledTimes(1); // người thua không bị trừ điểm
  });
});
