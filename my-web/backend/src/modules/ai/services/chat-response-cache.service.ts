// Mục đích file này để làm gì: Cache phản hồi chat đầy đủ trên Redis mà không trả nhầm dữ liệu giữa người dùng hoặc ngữ cảnh.
// Các file khác hay file này có ý nghĩa như nào: Được AiService gọi trước khi chạy pipeline AI (đọc) và sau khi sinh câu trả lời (ghi).
// Các chức năng đặc biệt: Chỉ trúng cache khi người dùng lặp lại đúng câu vừa hỏi trong cùng cuộc trò chuyện và ngữ cảnh không đổi.
// Kiến thức, Design Pattern, nguyên tắc (SOLID, OOP...) đang được áp dụng trong file: Single Responsibility, Dependency Injection.
// Các biến, hàm đặc biệt trong file: isCacheable(), buildContextHash(), get(), set().

import { Injectable, Logger } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../../../database/prisma.service';
import { RedisService } from '../../../common/redis/redis.service';

const CACHE_KEY_PREFIX = 'chat:full_response:v4';
const CACHE_TTL_SECONDS = 3600;

// Câu trả lời cho các nhóm câu hỏi này đổi theo thời gian thực hoặc theo lượt hỏi trước
const UNCACHEABLE_KEYWORDS = [
  // Thời gian, thời tiết
  'mấy giờ',
  'giờ rồi',
  'giờ chưa',
  'ngày mấy',
  'hôm nay ngày',
  'thứ mấy',
  'thời tiết',
  'nhiệt độ',
  'trời mưa',
  'có mưa',
  // Câu nối tiếp: người dùng chờ kết quả mới
  'khác',
  'thêm',
  'nữa',
  'tiếp',
  // Lịch sử, yêu thích: dữ liệu đổi ngoài luồng chat
  'đã xem',
  'vừa xem',
  'lịch sử',
  'yêu thích',
  'đã thích',
];

export interface ChatCacheContext {
  userId: number;
  message: string;
  lat?: number;
  lng?: number;
  city?: string;
  district?: string;
  temperature?: number;
  isRaining?: boolean;
  offset: number;
  currentHour?: number;
  preferences: Record<string, unknown>;
  // Ngôn ngữ trả lời: cùng câu hỏi nhưng khác ngôn ngữ thì không được dùng chung cache
  lang?: string;
}

interface CacheEntry<T> {
  contextHash: string;
  replyMessageId: number;
  result: T;
}

@Injectable()
export class ChatResponseCacheService {
  private readonly logger = new Logger(ChatResponseCacheService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  isCacheable(message: string, role: UserRole): boolean {
    if (role !== UserRole.CUSTOMER) return false;
    const lower = message.toLowerCase();
    return !UNCACHEABLE_KEYWORDS.some((keyword) => lower.includes(keyword));
  }

  /** Trả về null nếu không dựng được ngữ cảnh, khi đó lượt chat bỏ qua cache. */
  async buildContextHash(context: ChatCacheContext): Promise<string | null> {
    try {
      return await this.hashContext(context);
    } catch (err) {
      this.logger.warn(`Không dựng được ngữ cảnh cache: ${err}`);
      return null;
    }
  }

  private async hashContext(context: ChatCacheContext): Promise<string> {
    const feedback = await this.prisma.aiFeedback.aggregate({
      where: { userId: context.userId },
      _count: { id: true },
      _max: { createdAt: true },
    });

    const fingerprint = [
      context.userId,
      context.message.trim().toLowerCase(),
      context.lat ?? null,
      context.lng ?? null,
      context.city ?? null,
      context.district ?? null,
      context.temperature ?? null,
      context.isRaining ?? null,
      context.offset,
      context.currentHour ?? this.getVietnamHour(),
      context.preferences,
      context.lang ?? 'vi',
      feedback._count.id,
      feedback._max.createdAt,
    ];

    return crypto
      .createHash('sha256')
      .update(JSON.stringify(fingerprint))
      .digest('hex');
  }

  async get<T>(conversationId: number, contextHash: string): Promise<T | null> {
    try {
      const raw = await this.redisService.get(this.getKey(conversationId));
      if (!raw) return null;

      const entry = JSON.parse(raw) as CacheEntry<T>;
      if (entry.contextHash !== contextHash) return null;

      // Có tin nhắn xen giữa (hoặc lịch sử đã bị xóa) thì ngữ cảnh hội thoại đã đổi
      const lastMessage = await this.prisma.message.findFirst({
        where: { conversationId },
        orderBy: { id: 'desc' },
        select: { id: true },
      });
      return lastMessage?.id === entry.replyMessageId ? entry.result : null;
    } catch (err) {
      this.logger.warn(`Lỗi đọc Redis response cache: ${err}`);
      return null;
    }
  }

  async set<T>(
    conversationId: number,
    contextHash: string,
    replyMessageId: number,
    result: T,
  ): Promise<void> {
    const entry: CacheEntry<T> = { contextHash, replyMessageId, result };
    try {
      await this.redisService.set(
        this.getKey(conversationId),
        JSON.stringify(entry),
        CACHE_TTL_SECONDS,
      );
    } catch (err) {
      this.logger.warn(`Lỗi ghi Redis response cache: ${err}`);
    }
  }

  private getKey(conversationId: number): string {
    return `${CACHE_KEY_PREFIX}:${conversationId}`;
  }

  private getVietnamHour(): string {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      hour12: false,
    }).format(new Date());
  }
}
