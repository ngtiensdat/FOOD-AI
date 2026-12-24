/**
 * Mục đích file này: Định nghĩa service thực hiện nghiệp vụ tạo và kiểm tra đơn hàng (Order) cùng các ràng buộc voucher, giá.
 * Các file khác hay file này có ý nghĩa như nào: Được gọi bởi OrderController, phối hợp với InventoryDeductionService để tự động trừ kho khi đơn hàng hợp lệ.
 * Các chức năng đặc biệt: createOrder (xác thực giá món ăn chống bypass từ client, kiểm tra minSpend/hạn sử dụng của voucher và đánh dấu sử dụng).
 */
import {
  Injectable,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { InventoryDeductionService } from '../inventory/inventory-deduction.service';
import { UserRole, type User } from '@prisma/client';
import { PosTerminalService } from '../pos-terminal/pos-terminal.service';
import { t } from '../../common/i18n/i18n.context';
export interface CheckoutSnapshot {
  dto: CreateOrderDto;
  staffId: number;
  staffName: string;
  foods: { id: number; name: string; price: number }[];
}

@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryDeductionService: InventoryDeductionService,
    private readonly posTerminalService: PosTerminalService,
  ) {}

  async createOrder(dto: CreateOrderDto, user: User) {
    if (dto.paymentMethod === 'TRANSFER') {
      throw new BadRequestException(
        t(
          'ERRORS.TRANSFER_NEEDS_PAYOS',
          'Chuyển khoản cần xác nhận qua PayOS.',
        ),
      );
    }
    return this.persistOrder(await this.prepareOrder(dto, user));
  }

  async prepareOrder(
    dto: CreateOrderDto,
    user: User,
  ): Promise<CheckoutSnapshot> {
    if (
      !dto.items.length ||
      dto.items.some((i) => !Number.isSafeInteger(i.quantity) || i.quantity < 1)
    ) {
      throw new BadRequestException(
        t('ERRORS.QUANTITY_INVALID', 'Số lượng món phải là số nguyên dương.'),
      );
    }
    // 0. Kiểm tra phiên hoạt động của máy POS
    if (dto.posTerminalId) {
      await this.posTerminalService.verifyActiveSession(
        dto.posTerminalId,
        user.id,
      );
    }
    // 1. Kiểm tra tính hợp lệ của TableId đối với RestaurantId
    if (dto.tableId) {
      const table = await this.prisma.diningTable.findUnique({
        where: { id: dto.tableId },
        select: { restaurantId: true },
      });
      if (!table || table.restaurantId !== dto.restaurantId) {
        throw new BadRequestException(
          t(
            'ERRORS.TABLE_NOT_IN_BRANCH',
            'Bàn ăn được chọn không thuộc về chi nhánh nhà hàng này.',
          ),
        );
      }
    }

    // 2. Kiểm tra vai trò & Quyền sở hữu (IDOR Check khi tạo đơn hàng)
    if (user.role === UserRole.RESTAURANT) {
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: dto.restaurantId },
        select: { ownerId: true },
      });
      if (!restaurant || restaurant.ownerId !== user.id) {
        throw new ForbiddenException(
          t(
            'ERRORS.ORDER_RESTAURANT_FORBIDDEN',
            'Bạn không có quyền tạo hóa đơn cho nhà hàng này.',
          ),
        );
      }
    } else if (user.role === UserRole.STAFF) {
      if (user.restaurantId !== dto.restaurantId) {
        throw new ForbiddenException(
          t(
            'ERRORS.ORDER_BRANCH_FORBIDDEN',
            'Bạn không có quyền tạo hóa đơn cho chi nhánh khác.',
          ),
        );
      }
    }

    // 2.5. Kiểm tra tính toàn vẹn của giá món ăn và tính toán lại tổng tiền (Bảo mật tránh bypass giá)
    const foodIds = dto.items.map((i) => i.foodId);
    const dbFoods = await this.prisma.food.findMany({
      where: {
        id: { in: foodIds },
        restaurantId: dto.restaurantId,
        deletedAt: null,
      },
      select: { id: true, price: true, name: true, isActive: true },
    });

    if (dbFoods.length !== new Set(foodIds).size) {
      throw new BadRequestException(
        t(
          'ERRORS.ORDER_FOODS_INVALID',
          'Một hoặc nhiều món ăn không tồn tại hoặc không thuộc chi nhánh nhà hàng này.',
        ),
      );
    }

    const inactiveFood = dbFoods.find((f) => !f.isActive);
    if (inactiveFood) {
      throw new BadRequestException(
        t(
          'ERRORS.FOOD_INACTIVE',
          `Món ăn "${inactiveFood.name}" hiện đang ngừng kinh doanh.`,
          String(inactiveFood.name),
        ),
      );
    }

    let expectedSubtotal = 0;
    const foodPriceMap = new Map(dbFoods.map((f) => [f.id, f.price]));

    for (const item of dto.items) {
      const dbPrice = foodPriceMap.get(item.foodId);
      if (dbPrice === undefined) {
        throw new BadRequestException(
          t('ERRORS.FOOD_INVALID', 'Món ăn không hợp lệ.'),
        );
      }

      // Kiểm tra chênh lệch đơn giá của món ăn gửi từ client
      if (Math.abs(item.price - dbPrice) > 0.01) {
        throw new BadRequestException(
          t(
            'ERRORS.PRICE_MISMATCH',
            `Đơn giá của món ăn "${dbFoods.find((f) => f.id === item.foodId)?.name}" không khớp với hệ thống.`,
            String(dbFoods.find((f) => f.id === item.foodId)?.name),
          ),
        );
      }

      expectedSubtotal += dbPrice * item.quantity;
    }

    // Kiểm tra chênh lệch subtotal
    if (Math.abs(dto.subtotal - expectedSubtotal) > 0.01) {
      throw new BadRequestException(
        t(
          'ERRORS.SUBTOTAL_MISMATCH',
          'Tổng tiền tạm tính (subtotal) không khớp với giá trị trên hệ thống.',
        ),
      );
    }

    // Xác minh voucher và tính toán giảm giá thực tế trên server
    let expectedDiscount = 0;
    if (dto.voucherCode) {
      const userVoucher = await this.prisma.userVoucher.findUnique({
        where: { code: dto.voucherCode },
        include: { voucher: true },
      });

      if (!userVoucher) {
        throw new BadRequestException(
          t(
            'ERRORS.VOUCHER_CODE_INVALID',
            'Mã voucher không tồn tại hoặc không hợp lệ.',
          ),
        );
      }

      if (userVoucher.isUsed) {
        throw new BadRequestException(
          t(
            'ERRORS.VOUCHER_ALREADY_USED',
            'Voucher này đã được sử dụng trước đó.',
          ),
        );
      }

      const voucher = userVoucher.voucher;

      // Kiểm tra xem voucher có áp dụng được tại restaurant này không
      const isVoucherApplicable =
        voucher.restaurantId === dto.restaurantId ||
        (voucher.restaurantId === null &&
          (voucher.applicableRestaurantIds.length === 0 ||
            voucher.applicableRestaurantIds.includes(dto.restaurantId)));

      if (!isVoucherApplicable) {
        throw new BadRequestException(
          t(
            'ERRORS.VOUCHER_NOT_FOR_BRANCH',
            'Voucher này không được áp dụng tại chi nhánh nhà hàng này.',
          ),
        );
      }

      // Kiểm tra hạn sử dụng của voucher
      const now = new Date();
      const isExpiredDate = voucher.expiryDate && now > voucher.expiryDate;
      const expiryLimit = new Date(
        userVoucher.redeemedAt.getTime() +
          voucher.expiryDays * 24 * 60 * 60 * 1000,
      );
      const isExpiredDays = now > expiryLimit;

      if (isExpiredDate || isExpiredDays) {
        throw new BadRequestException(
          t('ERRORS.VOUCHER_EXPIRED', 'Voucher này đã hết hạn sử dụng.'),
        );
      }

      // Kiểm tra chi tiêu tối thiểu (minSpend)
      let minSpendValue = 0;
      if (voucher.minSpend) {
        minSpendValue = Number(voucher.minSpend.replace(/[^0-9]/g, '')) || 0;
      }
      if (expectedSubtotal < minSpendValue) {
        throw new BadRequestException(
          t(
            'ERRORS.VOUCHER_MIN_SPEND',
            `Đơn hàng chưa đạt giá trị tối thiểu ${voucher.minSpend} để áp dụng voucher này.`,
            String(voucher.minSpend),
          ),
        );
      }

      // Tính toán giá trị giảm giá
      const discountValStr = voucher.discountValue;
      if (discountValStr.includes('%')) {
        const percent = Number(discountValStr.replace(/[^0-9]/g, '')) || 0;
        // Làm tròn tới đồng: tiền VND không có số lẻ và PayOS chỉ nhận số nguyên.
        // Frontend POS làm tròn y hệt để hai bên khớp nhau.
        expectedDiscount = Math.round((expectedSubtotal * percent) / 100);
      } else {
        expectedDiscount = Number(discountValStr.replace(/[^0-9]/g, '')) || 0;
      }
    }

    // Kiểm tra chênh lệch discount
    if (Math.abs(dto.discount - expectedDiscount) > 0.01) {
      throw new BadRequestException(
        t(
          'ERRORS.DISCOUNT_MISMATCH',
          'Số tiền giảm giá (discount) không khớp với hệ thống.',
        ),
      );
    }

    // Tính toán tổng số tiền thanh toán cuối cùng
    const expectedTotal = Math.max(0, expectedSubtotal - expectedDiscount);

    // Kiểm tra chênh lệch tổng tiền
    if (Math.abs(dto.total - expectedTotal) > 0.01) {
      throw new BadRequestException(
        t(
          'ERRORS.TOTAL_MISMATCH',
          'Tổng tiền thanh toán cuối cùng (total) không khớp với giá trị hệ thống.',
        ),
      );
    }

    if (dto.paymentMethod === 'TRANSFER') {
      await this.inventoryDeductionService.checkAvailability(
        dto.restaurantId,
        dto.items,
      );
    }
    return {
      dto,
      staffId: user.id,
      staffName: user.name || user.email || `Nhan vien #${user.id}`,
      foods: dbFoods.map(({ id, name, price }) => ({ id, name, price })),
    };
  }

  async persistOrder(snapshot: CheckoutSnapshot, paymentCode?: number) {
    const { dto, foods: dbFoods, staffId, staffName } = snapshot;
    const items = dto.items.map((item) => ({
      ...item,
      name: dbFoods.find((f) => f.id === item.foodId)!.name,
    }));
    return this.inventoryDeductionService.deductIngredientsForOrder(
      dto.restaurantId,
      items,
      async (stock) =>
        this.prisma.$transaction(
          async (tx) => {
            // Claim inside the same PG transaction as the order. A losing worker
            // throws here, rolling back its entire SQLite transaction as well.
            if (paymentCode !== undefined) {
              const claim = await tx.posPayment.updateMany({
                where: { code: paymentCode, status: 'RECEIVED', orderId: null },
                data: { status: 'COMPLETED', activeTableId: null },
              });
              if (!claim.count)
                throw new BadRequestException(
                  t(
                    'ERRORS.PAYMENT_ALREADY_PROCESSED',
                    'Giao dịch đã được xử lý.',
                  ),
                );
            } else if (
              dto.tableId &&
              (await tx.posPayment.findUnique({
                where: { activeTableId: dto.tableId },
              }))
            ) {
              throw new BadRequestException(
                t(
                  'ERRORS.TABLE_AWAITING_PAYOS',
                  'Bàn đang chờ đối soát PayOS. Hãy kiểm tra giao dịch trước khi thu tiền.',
                ),
              );
            }
            const order = await tx.order.create({
              data: {
                restaurantId: dto.restaurantId,
                tableId: dto.tableId || null,
                posTerminalId: dto.posTerminalId || null,
                staffId,
                voucherCode: dto.voucherCode || null,
                subtotal: dto.subtotal,
                discount: dto.discount,
                total: dto.total,
                items: {
                  create: dto.items.map((item) => ({
                    foodId: item.foodId,
                    quantity: item.quantity,
                    price: item.price,
                  })),
                },
              },
              include: {
                items: true,
              },
            });

            // Tạo log hoạt động cho máy POS
            if (dto.posTerminalId) {
              await tx.posTerminalLog.create({
                data: {
                  terminalId: dto.posTerminalId,
                  userId: staffId,
                  action: 'CREATE_ORDER',
                  details: `Thanh toán hóa đơn #${order.id} trị giá ${dto.total.toLocaleString()}đ thành công.`,
                },
              });
            }

            // Đánh dấu voucher đã dùng bằng một câu lệnh có điều kiện (isUsed = false):
            // hai đơn cùng dùng một mã thì chỉ một đơn cập nhật được.
            // usedCount đã tăng lúc đổi voucher nên không tăng lại ở đây.
            if (dto.voucherCode) {
              const marked = await tx.userVoucher.updateMany({
                where: { code: dto.voucherCode, isUsed: false },
                data: { isUsed: true, usedAt: new Date() },
              });
              if (marked.count === 0) {
                // Khách đã chuyển khoản số tiền sau giảm giá: không thể từ chối đơn nữa.
                if (paymentCode === undefined) {
                  throw new BadRequestException(
                    t(
                      'ERRORS.VOUCHER_ALREADY_USED',
                      'Voucher này đã được sử dụng trước đó.',
                    ),
                  );
                }
                this.logger.warn(
                  `PayOS ${paymentCode}: voucher ${dto.voucherCode} đã được dùng ở đơn khác, vẫn lưu đơn đã thanh toán.`,
                );
              }
            }

            if (paymentCode !== undefined) {
              await tx.posPayment.update({
                where: { code: paymentCode },
                data: { orderId: order.id },
              });
            }
            let tableName = 'Mang ve';
            if (dto.tableId) {
              // updateMany: bàn bị xóa giữa chừng không được làm hỏng việc lưu đơn.
              await tx.diningTable.updateMany({
                where: { id: dto.tableId },
                data: { status: 'FREE', currentGuests: 0 },
              });
              const table = await tx.diningTable.findUnique({
                where: { id: dto.tableId },
                select: { name: true },
              });
              tableName = table?.name ?? `Ban #${dto.tableId}`;
            }
            // 3. Tạo OrderHistory cùng items
            await stock.orderHistory.create({
              data: {
                orderId: order.id,
                restaurantId: order.restaurantId,
                tableId: order.tableId || null,
                tableName,
                staffId,
                staffName,
                subtotal: order.subtotal,
                discount: order.discount,
                total: order.total,
                voucherCode: order.voucherCode || null,
                paymentMethod: dto.paymentMethod || 'CASH',
                status: 'COMPLETED',
                items: {
                  create: items.map((f) => {
                    return {
                      foodId: f.foodId,
                      foodName: f.name,
                      quantity: f.quantity,
                      price: f.price,
                    };
                  }),
                },
              },
            });

            // 4. Cập nhật ca làm việc (Staff Shift)
            const openShift = await stock.staffShift.findFirst({
              where: {
                staffId,
                clockOut: null,
              },
            });
            if (openShift) {
              await stock.staffShift.update({
                where: { id: openShift.id },
                data: {
                  totalOrders: { increment: 1 },
                  totalRevenue: { increment: order.total },
                },
              });
            }

            // 5. Cập nhật báo cáo doanh số ngày (Daily Sales Summary)
            const todayStr = new Date().toISOString().split('T')[0]; // SQLite YYYY-MM-DD
            const isCash =
              (dto.paymentMethod || 'CASH').toUpperCase() === 'CASH';

            await stock.dailySalesSummary.upsert({
              where: {
                restaurantId_date: {
                  restaurantId: order.restaurantId,
                  date: todayStr,
                },
              },
              create: {
                restaurantId: order.restaurantId,
                date: todayStr,
                totalRevenue: order.total,
                totalOrders: 1,
                cancelledOrders: 0,
                cashRevenue: isCash ? order.total : 0,
                transferRevenue: isCash ? 0 : order.total,
                totalDiscount: order.discount,
              },
              update: {
                totalRevenue: { increment: order.total },
                totalOrders: { increment: 1 },
                cashRevenue: isCash ? { increment: order.total } : undefined,
                transferRevenue: isCash
                  ? undefined
                  : { increment: order.total },
                totalDiscount: { increment: order.discount },
              },
            });
            return order;
          },
          { timeout: 15000 },
        ),
      { allowShortage: paymentCode !== undefined },
    );
  }

  async getOrdersByRestaurant(restaurantId: number, user: User) {
    // Kiểm tra vai trò & Quyền truy cập thông tin hóa đơn (IDOR Check)
    if (user.role === UserRole.RESTAURANT) {
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: { ownerId: true },
      });
      if (!restaurant || restaurant.ownerId !== user.id) {
        throw new ForbiddenException(
          t(
            'ERRORS.ORDER_REPORT_RESTAURANT_FORBIDDEN',
            'Bạn không có quyền truy cập báo cáo hóa đơn của nhà hàng này.',
          ),
        );
      }
    } else if (user.role === UserRole.STAFF) {
      if (user.restaurantId !== restaurantId) {
        throw new ForbiddenException(
          t(
            'ERRORS.ORDER_REPORT_BRANCH_FORBIDDEN',
            'Bạn không có quyền truy cập báo cáo hóa đơn của chi nhánh này.',
          ),
        );
      }
    } else if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        t(
          'ERRORS.ORDER_HISTORY_FORBIDDEN',
          'Chỉ ADMIN, Chủ nhà hàng hoặc Nhân viên được cấp quyền mới được xem lịch sử hóa đơn.',
        ),
      );
    }

    return this.prisma.order.findMany({
      where: { restaurantId },
      include: {
        items: {
          include: {
            food: true,
          },
        },
        table: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }
}
