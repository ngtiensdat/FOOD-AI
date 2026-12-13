import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ShowcaseSlideDto } from './dto/update-showcase.dto';

const CONFIG_ID = 'singleton';

@Injectable()
export class ShowcaseService {
  private readonly logger = new Logger(ShowcaseService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Trả mảng rỗng nếu chưa cấu hình hoặc lỗi đọc, để trang chủ tự chọn nội dung */
  async getSlides(): Promise<ShowcaseSlideDto[]> {
    try {
      const config = await this.prisma.showcaseConfig.findUnique({
        where: { id: CONFIG_ID },
      });
      return (config?.slides as unknown as ShowcaseSlideDto[]) ?? [];
    } catch (error) {
      this.logger.warn(`Không đọc được cấu hình khung ảnh: ${String(error)}`);
      return [];
    }
  }

  async saveSlides(slides: ShowcaseSlideDto[]) {
    const data = slides as unknown as Prisma.InputJsonValue;
    await this.prisma.showcaseConfig.upsert({
      where: { id: CONFIG_ID },
      create: { id: CONFIG_ID, slides: data },
      update: { slides: data },
    });
    return slides;
  }
}
