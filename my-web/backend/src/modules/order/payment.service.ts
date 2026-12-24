import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { PosPayment, Prisma, User } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PaymentLinkDto } from './dto/create-order.dto';
import { CheckoutSnapshot, OrderService } from './order.service';
import { PayosService } from './payos.service';
import { t } from '../../common/i18n/i18n.context';

type Link = {
  paymentLinkId: string;
  orderCode: number;
  amount: number;
  checkoutUrl: string;
  qrCode: string;
  description: string;
};
type Info = {
  id: string;
  orderCode: number;
  amount: number;
  amountPaid: number;
  status: string;
};

@Injectable()
export class PaymentService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(PaymentService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly db: PrismaService,
    private readonly orders: OrderService,
    private readonly payos: PayosService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.sweep(), 15000);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async resume(requestId: string, user: User) {
    const row = await this.db.posPayment.findUnique({ where: { requestId } });
    if (!row || row.userId !== user.id || row.status === 'CANCELLED')
      return { status: 'CANCELLED' };
    if (!row.link)
      throw new ConflictException(
        t(
          'ERRORS.PAYMENT_CREATING',
          'Đang tạo giao dịch. Vui lòng kiểm tra lại.',
        ),
      );
    return this.reconcile(row);
  }

  async start(input: PaymentLinkDto, user: User) {
    const { requestId, ...fields } = input;
    const dto = { ...fields, paymentMethod: 'TRANSFER' };
    if (
      !dto.tableId ||
      !Number.isSafeInteger(dto.total) ||
      dto.total <= 0 ||
      dto.total > 2147483647
    ) {
      throw new BadRequestException(
        t(
          'ERRORS.PAYMENT_TABLE_AMOUNT_REQUIRED',
          'Cần bàn và số tiền thanh toán hợp lệ.',
        ),
      );
    }
    const saved = await this.db.posPayment.findUnique({ where: { requestId } });
    if (saved) {
      const snapshot = saved.snapshot as unknown as CheckoutSnapshot;
      if (
        saved.userId !== user.id ||
        !isDeepStrictEqual(snapshot.dto, JSON.parse(JSON.stringify(dto)))
      ) {
        throw new ConflictException(
          t('ERRORS.PAYMENT_MISMATCH', 'Thông tin giao dịch không khớp.'),
        );
      }
      if (saved.status === 'CANCELLED') return this.view(saved);
      if (!saved.link)
        throw new ConflictException(
          t(
            'ERRORS.PAYMENT_CREATING',
            'Đang tạo giao dịch. Vui lòng kiểm tra lại.',
          ),
        );
      return this.view(saved);
    }
    const snapshot = await this.orders.prepareOrder(dto, user);
    const code = randomInt(100000000, 2147483647);
    try {
      await this.db.posPayment.create({
        data: {
          code,
          requestId,
          userId: user.id,
          activeTableId: dto.tableId,
          amount: dto.total,
          snapshot: JSON.parse(
            JSON.stringify(snapshot),
          ) as Prisma.InputJsonValue,
        },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          t(
            'ERRORS.TABLE_PAYMENT_PENDING',
            'Bàn đã có giao dịch PayOS đang xử lý. Không thu tiền lần nữa.',
          ),
        );
      }
      throw err;
    }
    // Never expose a QR code before the order snapshot AND link are durable.
    try {
      const link: Link = await this.payos.createPaymentLink(
        code,
        dto.total,
        `POS ${code}`,
      );
      if (
        !link.paymentLinkId ||
        link.orderCode !== code ||
        link.amount !== dto.total ||
        !link.qrCode
      ) {
        throw new BadRequestException(
          t(
            'ERRORS.PAYOS_LINK_MISMATCH',
            'Thông tin liên kết PayOS không khớp.',
          ),
        );
      }
      const row = await this.db.posPayment.update({
        where: { code, status: 'CREATING' },
        data: { link, status: 'PENDING' },
      });
      return this.view(row);
    } catch (err) {
      await this.db.posPayment.updateMany({
        where: { code, status: 'CREATING' },
        data: { activeTableId: null, status: 'CANCELLED' },
      });
      throw err;
    }
  }

  private view(row: PosPayment) {
    const link = row.link as unknown as Link;
    return {
      orderCode: row.code,
      amount: row.amount,
      orderId: row.orderId,
      status: row.status === 'COMPLETED' ? 'PAID' : row.status,
      expiresAt: row.createdAt.getTime() + 300000,
      ...(row.status === 'PENDING'
        ? {
            qrCode: link.qrCode,
            checkoutUrl: link.checkoutUrl,
            description: link.description,
          }
        : {}),
    };
  }

  async check(code: number, user: User, cancel = false) {
    const row = await this.db.posPayment.findUnique({ where: { code } });
    if (!row || row.userId !== user.id)
      throw new NotFoundException(
        t('ERRORS.PAYMENT_NOT_FOUND', 'Không tìm thấy giao dịch.'),
      );
    return this.reconcile(row, cancel);
  }

  private async reconcile(row: PosPayment, cancel = false) {
    const { code } = row;
    if (row.status === 'PENDING') {
      const info: Info = await this.payos.getPaymentLinkInformation(
        code,
        cancel,
      );
      const link = row.link as unknown as Link;
      if (
        info.id !== link.paymentLinkId ||
        info.orderCode !== code ||
        info.amount !== row.amount
      ) {
        throw new ConflictException(
          t(
            'ERRORS.PAYOS_CODE_AMOUNT_MISMATCH',
            'Không khớp mã hoặc số tiền giao dịch PayOS.',
          ),
        );
      }
      if (
        ['CANCELLED', 'EXPIRED'].includes(info.status) &&
        info.amountPaid === 0
      ) {
        await this.db.posPayment.updateMany({
          where: { code, status: 'PENDING' },
          data: { status: 'CANCELLED', activeTableId: null },
        });
      } else if (info.status === 'PAID' && info.amountPaid === row.amount) {
        // Keep proof of payment even if a later stock or voucher write fails.
        await this.db.posPayment.updateMany({
          where: { code, status: 'PENDING' },
          data: { status: 'RECEIVED' },
        });
      } else if (info.amountPaid > 0) {
        this.log.warn(`PayOS ${code}: cần đối soát số tiền đã nhận`);
        return {
          ...this.view(row),
          qrCode: undefined,
          checkoutUrl: undefined,
          status: 'REVIEW',
        };
      }
      row = await this.db.posPayment.findUniqueOrThrow({ where: { code } });
    }
    if (row.status === 'RECEIVED') {
      try {
        await this.orders.persistOrder(
          row.snapshot as unknown as CheckoutSnapshot,
          code,
        );
      } catch (err) {
        this.log.warn(
          `PayOS ${code}: ${err instanceof Error ? err.message : 'chưa thể lưu đơn'}`,
        );
      }
      row = await this.db.posPayment.findUniqueOrThrow({ where: { code } });
    }
    return this.view(row);
  }

  // Also runs after a restart, independently of the POS tab.
  async sweep() {
    if (this.running) return;
    this.running = true;
    try {
      await this.db.posPayment.updateMany({
        where: {
          status: 'CREATING',
          createdAt: { lt: new Date(Date.now() - 120000) },
        },
        data: { status: 'CANCELLED', activeTableId: null },
      });
      const due = await this.db.posPayment.findMany({
        where: {
          status: { in: ['PENDING', 'RECEIVED'] },
          nextCheck: { lte: new Date() },
        },
        orderBy: { nextCheck: 'asc' },
        take: 20,
      });
      for (const row of due) {
        const claimed = await this.db.posPayment.updateMany({
          where: {
            code: row.code,
            status: row.status,
            nextCheck: row.nextCheck,
          },
          data: { nextCheck: new Date(Date.now() + 30000) },
        });
        if (!claimed.count) continue;
        try {
          await this.reconcile(row);
        } catch {
          this.log.warn(`PayOS ${row.code}: sẽ đối soát lại`);
        }
      }
    } catch (err) {
      this.log.error('Không thể chạy đối soát PayOS', err);
    } finally {
      this.running = false;
    }
  }
}
