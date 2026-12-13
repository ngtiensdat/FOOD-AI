import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PosTerminalController } from '../pos-terminal/pos-terminal.controller';
import { OrderController } from './order.controller';

describe('Phân quyền đơn hàng và máy POS', () => {
  const guard = new RolesGuard(new Reflector());
  const allows = (controller: any, method: string, role: UserRole) =>
    guard.canActivate({
      getHandler: () => controller.prototype[method],
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    } as any);

  const routes: [any, string[]][] = [
    [
      OrderController,
      ['create', 'getByRestaurant', 'createPaymentLink', 'getPaymentLinkInfo'],
    ],
    [
      PosTerminalController,
      [
        'create',
        'update',
        'delete',
        'findAllForRestaurant',
        'getLogs',
        'login',
        'logout',
      ],
    ],
  ];

  it.each(routes)('%p chặn khách hàng ở mọi route', (controller, methods) => {
    for (const method of methods) {
      expect(allows(controller, method, UserRole.CUSTOMER)).toBe(false);
      expect(allows(controller, method, UserRole.RESTAURANT)).toBe(true);
    }
  });

  it('nhân viên không được tạo, sửa, xóa máy POS', () => {
    for (const method of ['create', 'update', 'delete']) {
      expect(allows(PosTerminalController, method, UserRole.STAFF)).toBe(false);
    }
    expect(allows(PosTerminalController, 'login', UserRole.STAFF)).toBe(true);
    expect(allows(OrderController, 'create', UserRole.STAFF)).toBe(true);
  });
});
