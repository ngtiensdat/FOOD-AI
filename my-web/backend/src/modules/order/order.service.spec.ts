/**
 * Mục đích file này: Unit test kiểm thử các kịch bản của OrderService (tạo đơn, xác thực voucher, trừ kho).
 * Các file khác hay file này có ý nghĩa như nào: Thực thi kiểm định tính đúng đắn của logic tính toán tiền và kiểm tra voucher trên server.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { OrderService } from './order.service';
import { PrismaService } from '../../database/prisma.service';
import { InventoryDeductionService } from '../inventory/inventory-deduction.service';
import { User, UserRole } from '@prisma/client';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { PosTerminalService } from '../pos-terminal/pos-terminal.service';

describe('OrderService', () => {
  let service: OrderService;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let prisma: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let inventoryDeductionService: any;

  const mockPrismaService = {
    $transaction: jest.fn((callback) => callback(mockPrismaService)),
    posPayment: {
      findUnique: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn(),
    },
    diningTable: {
      update: jest.fn().mockResolvedValue({ name: 'A' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUnique: jest.fn(),
    },
    restaurant: {
      findUnique: jest.fn(),
    },
    food: {
      findMany: jest.fn(),
    },
    order: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
    userVoucher: {
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    voucher: {
      update: jest.fn(),
    },
  };

  const mockInventoryDeductionService = {
    deductIngredientsForOrder: jest.fn((_id, _items, persist) =>
      persist(mockInventoryPrismaService),
    ),
  };

  const mockPosTerminalService = {
    verifyActiveSession: jest.fn(),
  };

  const mockInventoryPrismaService = {
    orderHistory: {
      create: jest.fn(),
    },
    staffShift: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    dailySalesSummary: {
      upsert: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderService,
        { provide: PrismaService, useValue: mockPrismaService },
        {
          provide: InventoryDeductionService,
          useValue: mockInventoryDeductionService,
        },
        {
          provide: PosTerminalService,
          useValue: mockPosTerminalService,
        },
      ],
    }).compile();

    service = module.get<OrderService>(OrderService);
    prisma = module.get<PrismaService>(PrismaService);
    inventoryDeductionService = module.get<InventoryDeductionService>(
      InventoryDeductionService,
    );

    jest.clearAllMocks();
  });

  describe('createOrder', () => {
    const dto = {
      restaurantId: 1,
      tableId: 10,
      subtotal: 100,
      discount: 10,
      total: 90,
      voucherCode: 'VOUCHER_123',
      items: [{ foodId: 2, quantity: 2, price: 50 }],
    };

    it('should create order successfully when role is ADMIN', async () => {
      const user = { id: 100, role: UserRole.ADMIN } as unknown as User;

      prisma.diningTable.findUnique.mockResolvedValue({
        id: 10,
        restaurantId: 1,
      });
      prisma.food.findMany.mockResolvedValue([
        { id: 2, price: 50, name: 'Món ăn test', isActive: true },
      ]);
      prisma.userVoucher.findUnique.mockResolvedValue({
        id: 'uv-1',
        userId: 100,
        voucherId: 'v-1',
        code: 'VOUCHER_123',
        redeemedAt: new Date(),
        isUsed: false,
        voucher: {
          id: 'v-1',
          code: 'VOUCHER_123',
          title: 'Voucher 10%',
          discountValue: '10%',
          minSpend: '50',
          expiryDays: 30,
          expiryDate: null,
          restaurantId: 1,
        },
      });
      prisma.order.create.mockResolvedValue({ id: 999, ...dto });

      const result = await service.createOrder(dto, user);

      expect(result).toBeDefined();
      expect(result.id).toBe(999);
      expect(prisma.diningTable.findUnique).toHaveBeenCalledWith({
        where: { id: 10 },
        select: { restaurantId: true },
      });
      expect(
        inventoryDeductionService.deductIngredientsForOrder,
      ).toHaveBeenCalled();
    });

    it('should throw BadRequestException if dining table does not belong to the restaurant', async () => {
      const user = { id: 100, role: UserRole.ADMIN } as unknown as User;

      // Bàn ăn thuộc về restaurantId 2, nhưng DTO gửi restaurantId 1
      prisma.diningTable.findUnique.mockResolvedValue({
        id: 10,
        restaurantId: 2,
      });

      await expect(service.createOrder(dto, user)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw ForbiddenException if user is RESTAURANT but does not own the restaurant', async () => {
      const user = { id: 100, role: UserRole.RESTAURANT } as unknown as User;

      prisma.diningTable.findUnique.mockResolvedValue({
        id: 10,
        restaurantId: 1,
      });
      // Nhà hàng thuộc sở hữu của user 200, nhưng user gọi API là 100
      prisma.restaurant.findUnique.mockResolvedValue({ id: 1, ownerId: 200 });

      await expect(service.createOrder(dto, user)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw ForbiddenException if user is STAFF but restaurantId does not match user.restaurantId', async () => {
      const user = {
        id: 100,
        role: UserRole.STAFF,
        restaurantId: 2,
      } as unknown as User;

      prisma.diningTable.findUnique.mockResolvedValue({
        id: 10,
        restaurantId: 1,
      });

      await expect(service.createOrder(dto, user)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('voucher % và đơn PayOS đã thanh toán', () => {
    const admin = { id: 100, role: UserRole.ADMIN } as unknown as User;
    const voucher15 = {
      id: 'uv-2',
      code: 'P15',
      redeemedAt: new Date(),
      isUsed: false,
      voucher: {
        discountValue: '15%',
        minSpend: null,
        expiryDays: 30,
        expiryDate: null,
        restaurantId: 1,
      },
    };

    it('làm tròn tiền giảm theo % tới đồng để tổng tiền là số nguyên', async () => {
      prisma.diningTable.findUnique.mockResolvedValue({
        id: 10,
        restaurantId: 1,
      });
      prisma.food.findMany.mockResolvedValue([
        { id: 2, price: 33333, name: 'Lẩu', isActive: true },
      ]);
      prisma.userVoucher.findUnique.mockResolvedValue(voucher15);
      // 33.333 x 15% = 4.999,95 -> 5.000đ; tổng 28.333đ
      const snapshot = await service.prepareOrder(
        {
          restaurantId: 1,
          tableId: 10,
          subtotal: 33333,
          discount: 5000,
          total: 28333,
          voucherCode: 'P15',
          items: [{ foodId: 2, quantity: 1, price: 33333 }],
        },
        admin,
      );
      expect(snapshot.dto.total).toBe(28333);
    });

    it('vẫn lưu đơn đã chuyển khoản khi voucher vừa bị dùng ở đơn khác', async () => {
      prisma.userVoucher.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.diningTable.findUnique.mockResolvedValue({ name: 'Bàn 5' });
      prisma.order.create.mockResolvedValue({
        id: 77,
        restaurantId: 1,
        subtotal: 100,
        discount: 10,
        total: 90,
      });
      const order = await service.persistOrder(
        {
          dto: {
            restaurantId: 1,
            tableId: 10,
            subtotal: 100,
            discount: 10,
            total: 90,
            voucherCode: 'VOUCHER_123',
            paymentMethod: 'TRANSFER',
            items: [{ foodId: 2, quantity: 2, price: 50 }],
          },
          staffId: 100,
          staffName: 'A',
          foods: [{ id: 2, name: 'Món', price: 50 }],
        },
        555,
      );
      expect(order.id).toBe(77);
      expect(
        inventoryDeductionService.deductIngredientsForOrder,
      ).toHaveBeenCalledWith(1, expect.any(Array), expect.any(Function), {
        allowShortage: true,
      });
      expect(prisma.posPayment.update).toHaveBeenCalledWith({
        where: { code: 555 },
        data: { orderId: 77 },
      });
    });

    it('đơn tiền mặt vẫn bị chặn nếu voucher đã dùng', async () => {
      prisma.userVoucher.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.posPayment.findUnique.mockResolvedValue(null);
      prisma.order.create.mockResolvedValue({ id: 78 });
      await expect(
        service.persistOrder({
          dto: {
            restaurantId: 1,
            subtotal: 100,
            discount: 10,
            total: 90,
            voucherCode: 'VOUCHER_123',
            items: [{ foodId: 2, quantity: 2, price: 50 }],
          },
          staffId: 100,
          staffName: 'A',
          foods: [{ id: 2, name: 'Món', price: 50 }],
        }),
      ).rejects.toThrow('Voucher này đã được sử dụng trước đó.');
    });
  });

  describe('getOrdersByRestaurant', () => {
    it('should allow access for ADMIN role', async () => {
      const user = { id: 100, role: UserRole.ADMIN } as unknown as User;
      const orders = [{ id: 1, restaurantId: 1 }];
      prisma.order.findMany.mockResolvedValue(orders);

      const result = await service.getOrdersByRestaurant(1, user);

      expect(result).toEqual(orders);
      expect(prisma.order.findMany).toHaveBeenCalled();
    });

    it('should allow access for RESTAURANT role who owns the restaurant', async () => {
      const user = { id: 100, role: UserRole.RESTAURANT } as unknown as User;
      prisma.restaurant.findUnique.mockResolvedValue({ id: 1, ownerId: 100 });
      const orders = [{ id: 1, restaurantId: 1 }];
      prisma.order.findMany.mockResolvedValue(orders);

      const result = await service.getOrdersByRestaurant(1, user);

      expect(result).toEqual(orders);
    });

    it('should throw ForbiddenException for RESTAURANT role who does not own the restaurant', async () => {
      const user = { id: 100, role: UserRole.RESTAURANT } as unknown as User;
      prisma.restaurant.findUnique.mockResolvedValue({ id: 1, ownerId: 200 });

      await expect(service.getOrdersByRestaurant(1, user)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should allow access for STAFF role assigned to this restaurant', async () => {
      const user = {
        id: 100,
        role: UserRole.STAFF,
        restaurantId: 1,
      } as unknown as User;
      const orders = [{ id: 1, restaurantId: 1 }];
      prisma.order.findMany.mockResolvedValue(orders);

      const result = await service.getOrdersByRestaurant(1, user);

      expect(result).toEqual(orders);
    });

    it('should throw ForbiddenException for STAFF role assigned to another restaurant', async () => {
      const user = {
        id: 100,
        role: UserRole.STAFF,
        restaurantId: 2,
      } as unknown as User;

      await expect(service.getOrdersByRestaurant(1, user)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw ForbiddenException for CUSTOMER role', async () => {
      const user = { id: 100, role: UserRole.CUSTOMER } as unknown as User;

      await expect(service.getOrdersByRestaurant(1, user)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
