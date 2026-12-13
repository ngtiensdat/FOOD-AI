import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { VectorRepository } from '../vector.repository';
import { OpenAIService } from './openai.service';
import { RetryQueueService } from '../../../common/services/retry-queue.service';
import { retry } from '../../../common/utils/retry.helper';
import { AI_CONSTANTS } from '../../../common/constants/ai.constant';
import {
  buildFeedbackProfile,
  buildUserEmbeddingText,
} from './user-embedding-text';

@Injectable()
export class VectorSyncService {
  private readonly logger = new Logger(VectorSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly vectorRepository: VectorRepository,
    private readonly openaiService: OpenAIService,
    private readonly retryQueueService: RetryQueueService,
  ) {}

  async getEmbedding(text: string): Promise<number[]> {
    return this.openaiService.getEmbedding(text);
  }

  async updateFoodEmbedding(foodId: number) {
    try {
      const food = await this.prisma.food.findUnique({
        where: { id: foodId },
        include: { restaurant: true, category: true },
      });

      if (!food) {
        await this.vectorRepository
          .clearFoodEmbedding(foodId)
          .catch((clearErr) => {
            this.logger.error(
              `Failed to clear food embedding for deleted food ${foodId}:`,
              clearErr,
            );
          });
        return;
      }

      const tagsStr =
        food.tags && food.tags.length > 0
          ? food.tags.join(', ')
          : AI_CONSTANTS.EMBEDDING_LABELS.NO_TAGS;
      const categoryName =
        food.category?.name || AI_CONSTANTS.EMBEDDING_LABELS.CATEGORY_OTHER;
      const priceVal = Number(food.price);
      const restaurantName = food.restaurant?.name
        ? `Quán: ${food.restaurant.name}. `
        : '';
      const textToEmbed = `Danh mục: ${categoryName}. ${restaurantName}Món ăn: ${food.name}. Giá: ${priceVal.toLocaleString('vi-VN')}đ. Mô tả: ${food.description || AI_CONSTANTS.EMBEDDING_LABELS.NO_DESCRIPTION}. Nhãn: ${tagsStr}.`;

      await retry(
        async () => {
          const embedding = await this.getEmbedding(textToEmbed);
          await this.vectorRepository.updateFoodEmbedding(foodId, embedding);
        },
        4, // 1 lần gọi đầu + 3 lần thử lại
        500, // delay 500ms
        2, // exponential backoff
      );
    } catch (error) {
      this.logger.error(
        'LỖI CẬP NHẬT EMBEDDING MÓN ĂN (ĐÃ RETRY 3 LẦN):',
        error instanceof Error ? error.stack : error,
      );
      await this.retryQueueService.pushToQueue('food', foodId).catch((qErr) => {
        this.logger.error('Failed to push food embedding to DLQ:', qErr);
      });
    }
  }

  async updateUserEmbedding(userId: number) {
    try {
      const profile = await this.prisma.userProfile.findUnique({
        where: { userId },
      });

      const feedbacks = await this.prisma.aiFeedback.findMany({
        where: { userId },
        include: {
          food: {
            select: { name: true, category: { select: { name: true } } },
          },
        },
      });

      if (!profile || (!profile.preferences && feedbacks.length === 0)) {
        await this.vectorRepository
          .clearUserEmbedding(userId)
          .catch((clearErr) => {
            this.logger.error(
              `Failed to clear user embedding for user ${userId}:`,
              clearErr,
            );
          });
        return;
      }

      const textToEmbed = buildUserEmbeddingText(
        (profile.preferences as Record<string, unknown>) || {},
        buildFeedbackProfile(feedbacks),
      );

      await retry(
        async () => {
          const embedding = await this.getEmbedding(textToEmbed);
          await this.vectorRepository.updateUserEmbedding(userId, embedding);
        },
        4, // 1 lần gọi đầu + 3 lần thử lại
        500, // delay 500ms
        2, // exponential backoff
      );
    } catch (error) {
      this.logger.error(
        'LỖI CẬP NHẬT EMBEDDING NGƯỜI DÙNG (ĐÃ RETRY 3 LẦN):',
        error instanceof Error ? error.stack : error,
      );
      await this.retryQueueService.pushToQueue('user', userId).catch((qErr) => {
        this.logger.error('Failed to push user embedding to DLQ:', qErr);
      });
    }
  }

  async updatePostEmbedding(postId: number) {
    try {
      const post = await this.prisma.post.findUnique({
        where: { id: postId },
        include: {
          author: true,
          food: { include: { category: true } },
          restaurant: true,
        },
      });

      if (!post || post.deletedAt) {
        await this.vectorRepository
          .clearPostEmbedding(postId)
          .catch((clearErr) => {
            this.logger.error(
              `Failed to clear post embedding for post ${postId}:`,
              clearErr,
            );
          });
        return;
      }

      const authorName = post.author.name || 'Người dùng';
      const titleStr = post.title ? `Tiêu đề: ${post.title}. ` : '';
      const contentStr = post.content ? `Nội dung: ${post.content}. ` : '';
      const foodStr = post.food
        ? `Món ăn liên quan: ${post.food.name} (${post.food.category?.name || ''}). Mô tả món: ${post.food.description || ''}. `
        : '';
      const restaurantStr = post.restaurant
        ? `Nhà hàng liên kết: ${post.restaurant.name}. Địa chỉ: ${post.restaurant.address}. Lĩnh vực ẩm thực: ${post.restaurant.cuisines?.join(', ') || ''}.`
        : '';

      const textToEmbed = `Bài viết ẩm thực của tác giả ${authorName}. ${titleStr}${contentStr}${foodStr}${restaurantStr}`;

      await retry(
        async () => {
          const embedding = await this.getEmbedding(textToEmbed);
          await this.vectorRepository.updatePostEmbedding(postId, embedding);
        },
        4, // 1 lần gọi đầu + 3 lần thử lại
        500, // delay 500ms
        2, // exponential backoff
      );
      this.logger.log(`Cập nhật vector thành công cho bài đăng ID: ${postId}`);
    } catch (error) {
      this.logger.error(
        `Lỗi cập nhật vector cho bài đăng ${postId} sau 3 lần thử lại:`,
        error instanceof Error ? error.stack : error,
      );
      await this.retryQueueService.pushToQueue('post', postId).catch((qErr) => {
        this.logger.error(`Không thể đưa bài đăng ${postId} vào DLQ:`, qErr);
      });
    }
  }
}
