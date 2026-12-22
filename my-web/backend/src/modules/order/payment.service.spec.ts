import type { PosPayment, User } from '@prisma/client';
import { PaymentService } from './payment.service';
import type { OrderService } from './order.service';
import type { PayosService } from './payos.service';
import type { PrismaService } from '../../database/prisma.service';

const user = { id: 5 } as User;
const input = {
  requestId: 'ac98e0e3-d7f6-4820-a668-fe4a304ecbab',
  tableId: 2,
  restaurantId: 1,
  subtotal: 35000,
  total: 35000,
  discount: 0,
  items: [{ foodId: 1, price: 35000, quantity: 1 }],
};

function fixture() {
  let row: PosPayment;
  const store = {
    findUnique: jest.fn(() => row),
    findUniqueOrThrow: jest.fn(() => row),
    create: jest.fn(({ data }) => {
      row = {
        ...data,
        status: 'CREATING',
        orderId: null,
        nextCheck: new Date(),
        createdAt: new Date(),
      };
      return row;
    }),
    update: jest.fn(({ data }) => (row = { ...row, ...data })),
    updateMany: jest.fn(({ where, data }) => {
      if (!row || where.status !== row.status) return { count: 0 };
      row = { ...row, ...data };
      return { count: 1 };
    }),
    findMany: jest.fn(() => [row]),
  };
  const orders = {
    prepareOrder: jest.fn((dto) => ({ dto })),
    persistOrder: jest.fn(() => {
      row = { ...row, status: 'COMPLETED', orderId: 12, activeTableId: null };
      return Promise.resolve();
    }),
  };
  const payos = {
    createPaymentLink: jest.fn((orderCode: number, amount: number) => {
      expect(row.status).toBe('CREATING');
      return { orderCode, amount, paymentLinkId: 'link', qrCode: 'qr' };
    }),
    getPaymentLinkInformation: jest.fn((orderCode: number) =>
      Promise.resolve({
        id: 'link',
        orderCode,
        amount: 35000,
        amountPaid: 35000,
        status: 'PAID',
      }),
    ),
  };
  const make = () =>
    new PaymentService(
      { posPayment: store } as unknown as PrismaService,
      orders as unknown as OrderService,
      payos as unknown as PayosService,
    );
  return { make, orders, payos };
}

describe('PayOS reconciliation', () => {
  it('reuses the persisted link and settles after the POS closes', async () => {
    const { make, payos, orders } = fixture();
    const service = make();
    const link = await service.start(input, user);
    expect((await service.start(input, user)).orderCode).toBe(link.orderCode);
    expect(payos.createPaymentLink).toHaveBeenCalledTimes(1);
    const worker = make();
    await worker.sweep();
    expect(await worker.resume(input.requestId, user)).toMatchObject({
      status: 'PAID',
      orderId: 12,
    });
    await worker.check(link.orderCode, user);
    expect(orders.persistOrder).toHaveBeenCalledTimes(1);
  });
  it('retains a confirmed payment after a failed write and retries without charging again', async () => {
    const { make, orders, payos } = fixture();
    const service = make();
    const link = await service.start(input, user);
    orders.persistOrder.mockRejectedValueOnce(new Error('database offline'));
    expect(await service.check(link.orderCode, user)).toMatchObject({
      status: 'RECEIVED',
      orderId: null,
    });
    await make().sweep();
    expect(await service.check(link.orderCode, user)).toMatchObject({
      status: 'PAID',
      orderId: 12,
    });
    expect(payos.getPaymentLinkInformation).toHaveBeenCalledTimes(1);
    expect(payos.createPaymentLink).toHaveBeenCalledTimes(1);
  });
  it('rejects a mismatched provider ID, partial payment and another operator', async () => {
    const { make, orders, payos } = fixture();
    const service = make();
    const { orderCode } = await service.start(input, user);
    await expect(service.check(orderCode, { id: 6 } as User)).rejects.toThrow();
    const info = {
      orderCode,
      id: 'other',
      amount: 35000,
      amountPaid: 35000,
      status: 'PAID',
    };
    payos.getPaymentLinkInformation.mockResolvedValueOnce(info);
    await expect(service.check(orderCode, user)).rejects.toThrow();
    payos.getPaymentLinkInformation.mockResolvedValueOnce({
      ...info,
      id: 'link',
      amountPaid: 30000,
    });
    expect(await service.check(orderCode, user)).toMatchObject({
      status: 'REVIEW',
    });
    expect(orders.persistOrder).not.toHaveBeenCalled();
  });
  it('releases a cancelled link without creating an order', async () => {
    const { make, payos, orders } = fixture();
    const service = make();
    const { orderCode } = await service.start(input, user);
    payos.getPaymentLinkInformation.mockResolvedValueOnce({
      id: 'link',
      orderCode,
      amount: 35000,
      amountPaid: 0,
      status: 'CANCELLED',
    });
    expect(await service.check(orderCode, user, true)).toMatchObject({
      status: 'CANCELLED',
    });
    expect(orders.persistOrder).not.toHaveBeenCalled();
  });
});
