import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { UserRole, UserStatus, NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { InventoryPrismaService } from '../../database/inventory-prisma.service';
import { t } from '../../common/i18n/i18n.context';

@Injectable()
export class InventoryDeductionService {
  private readonly logger = new Logger(InventoryDeductionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryPrisma: InventoryPrismaService,
  ) {}

  // Không phát QR cho món đã hết trước khi bắt đầu thanh toán.
  // Vẫn phải kiểm tra trong giao dịch vì kho có thể thay đổi sau đó.
  async checkAvailability(
    restaurantId: number,
    items: { foodId: number; quantity: number }[],
  ) {
    const recipes = await this.inventoryPrisma.recipeItem.findMany({
      where: { foodId: { in: items.map((i) => i.foodId) } },
      include: { ingredient: true },
    });
    const required = new Map<string, number>();
    for (const item of items) {
      for (const recipe of recipes.filter((r) => r.foodId === item.foodId)) {
        const { ingredient } = recipe;
        const qty =
          (required.get(ingredient.id) ?? 0) +
          recipe.usedQuantity * item.quantity;
        if (
          ingredient.restaurantId !== restaurantId ||
          !Number.isFinite(qty) ||
          qty <= 0 ||
          qty > ingredient.quantity
        ) {
          throw new BadRequestException(
            t(
              'ERRORS.INGREDIENT_SHORT_PAYMENT',
              `Không đủ nguyên liệu "${ingredient.name}" để thanh toán.`,
              String(ingredient.name),
            ),
          );
        }
        required.set(ingredient.id, qty);
      }
    }
  }

  // Chỉ phát cảnh báo sau khi toàn bộ hóa đơn đã được lưu.
  // allowShortage: dùng cho đơn khách ĐÃ trả tiền (PayOS). Lúc đó không được
  // chặn đơn vì kho nữa: vẫn trừ kho (có thể âm) và ghi cảnh báo để quản lý đối soát.
  async deductIngredientsForOrder<T>(
    restaurantId: number,
    items: { foodId: number; quantity: number; name: string }[],
    persist: (
      stock: import('@prisma/inventory-client').Prisma.TransactionClient,
    ) => Promise<T>,
    options: { allowShortage?: boolean } = {},
  ): Promise<T> {
    const allowShortage = options.allowShortage === true;
    const alerts = new Map<
      string,
      { name: string; quantity: number; unit: string }
    >();
    const result = await this.inventoryPrisma.$transaction(
      async (stock) => {
        const recipes = await stock.recipeItem.findMany({
          where: { foodId: { in: items.map((i) => i.foodId) } },
          include: { ingredient: true },
        });
        for (const item of items) {
          for (const recipe of recipes.filter(
            (r) => r.foodId === item.foodId,
          )) {
            const { ingredient, ingredientId } = recipe;
            const needed = recipe.usedQuantity * item.quantity;
            if (
              ingredient.restaurantId !== restaurantId ||
              !Number.isFinite(needed) ||
              needed <= 0
            ) {
              if (allowShortage) {
                this.logger.warn(
                  `Bỏ qua định lượng không hợp lệ của "${item.name}" (nguyên liệu ${ingredientId}) cho đơn đã thanh toán.`,
                );
                continue;
              }
              throw new BadRequestException(
                t(
                  'ERRORS.RECIPE_OR_BRANCH_INVALID',
                  'Định lượng hoặc chi nhánh không hợp lệ.',
                ),
              );
            }
            const changed = await stock.ingredient.updateMany({
              where: allowShortage
                ? { id: ingredientId, restaurantId }
                : {
                    id: ingredientId,
                    restaurantId,
                    quantity: { gte: needed },
                  },
              data: { quantity: { decrement: needed } },
            });
            if (!changed.count) {
              throw new BadRequestException(
                t(
                  'ERRORS.INGREDIENT_SHORT_ORDER',
                  `Không đủ nguyên liệu "${ingredient.name}" để hoàn thành đơn.`,
                  String(ingredient.name),
                ),
              );
            }
            await stock.inventoryLog.create({
              data: {
                ingredientId,
                type: 'ORDER_DEDUCTION',
                quantity: -needed,
                note: `Bán món "${item.name}" x${item.quantity} (Tiêu hao ${needed} ${ingredient.unit})`,
              },
            });
            const current = await stock.ingredient.findUniqueOrThrow({
              where: { id: ingredientId },
            });
            if (current.quantity < 0) {
              this.logger.warn(
                `Nguyên liệu "${ingredient.name}" bị âm kho (${current.quantity} ${ingredient.unit}) sau đơn đã thanh toán. Cần kiểm kho.`,
              );
            }
            if (current.quantity <= current.minStock)
              alerts.set(ingredientId, current);
          }
        }
        // Nếu ghi đơn hoặc đánh dấu voucher lỗi, Prisma hoàn tác cả kho lẫn nhật ký.
        return persist(stock);
      },
      { timeout: 25000, maxWait: 10000 },
    );
    for (const a of alerts.values()) {
      await this.createLowStockNotification(
        restaurantId,
        a.name,
        a.quantity,
        a.unit,
      );
    }
    return result;
  }

  /**
   * Tạo thông báo cảnh báo tồn kho thấp cho Chủ cửa hàng (Owner) và các Nhân viên (Staff).
   */
  private async createLowStockNotification(
    restaurantId: number,
    ingredientName: string,
    currentQty: number,
    unit: string,
  ) {
    try {
      // 1. Tìm thông tin nhà hàng và các nhân viên liên quan
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: restaurantId },
        include: {
          owner: true,
          staffs: {
            where: { role: UserRole.STAFF, status: UserStatus.APPROVED },
          },
        },
      });

      if (!restaurant) return;

      const title = `⚠️ Cảnh báo tồn kho thấp`;
      const content = `Nguyên liệu "${ingredientName}" tại chi nhánh "${restaurant.name}" đang ở mức cảnh báo! Còn lại: ${currentQty.toFixed(2)} ${unit}. Vui lòng nhập hàng thêm.`;

      // 2. Thu thập danh sách userId cần thông báo (owner + tất cả staff)
      const recipientIds: number[] = [];
      if (restaurant.owner) {
        recipientIds.push(restaurant.owner.id);
      }
      for (const staff of restaurant.staffs) {
        recipientIds.push(staff.id);
      }

      // 3. Gửi tất cả thông báo bằng một lần ghi duy nhất (tránh N+1 queries)
      if (recipientIds.length > 0) {
        await this.prisma.notification.createMany({
          data: recipientIds.map((userId) => ({
            userId,
            type: NotificationType.SYSTEM,
            title,
            content,
          })),
        });
      }
    } catch (error) {
      this.logger.error('Không thể tạo thông báo tồn kho thấp:', error);
    }
  }
}
