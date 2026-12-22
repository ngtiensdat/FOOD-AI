/**
 * @fileoverview food-search-index.service.ts
 * @description Chỉ mục tìm kiếm món ăn không dấu, giữ trong bộ nhớ.
 * Lý do: bỏ dấu ngay trong SQL phải xử lý lại cả bảng ở mỗi lượt tìm (~250ms với 10.000 món).
 * Ở đây chữ của mỗi món chỉ được chuẩn hóa một lần khi nạp chỉ mục, sau đó mỗi lượt tìm
 * chỉ duyệt mảng chữ trong RAM (vài mili-giây với 10.000 món, ~2MB bộ nhớ).
 * Chỉ mục tự nạp lại sau INDEX_TTL_MS; danh sách món vốn đã được cache 5 phút nên không cũ hơn.
 */
import { Injectable, Logger } from '@nestjs/common';
import { FoodRepository } from './food.repository';
import { normalizeSearchText } from './food-search.util';

interface IndexedFood {
  id: number;
  /** Tên đã chuẩn hóa, có khoảng trắng hai đầu để so khớp nguyên từ. */
  name: string;
  /** Mô tả + tag đã chuẩn hóa, cùng định dạng với name. */
  details: string;
}

const INDEX_TTL_MS = 60_000;
const PHRASE_MATCH_LIMIT = 5000;
// Đủ rộng để còn món sau khi lọc theo thành phố/quận; việc cắt về số món hiển thị làm sau.
const RELATED_MATCH_LIMIT = 5000;

@Injectable()
export class FoodSearchIndexService {
  private readonly logger = new Logger(FoodSearchIndexService.name);
  private entries: IndexedFood[] = [];
  private loadedAt = 0;
  private loading: Promise<IndexedFood[]> | null = null;

  constructor(private readonly repository: FoodRepository) {}

  /**
   * Id các món có cụm từ (đã chuẩn hóa) xuất hiện nguyên vẹn trong tên, mô tả hoặc tag:
   * "mi tom" khớp "Mì tôm Hảo Hảo" và "Mỳ tôm trứng".
   */
  async findIdsByPhrase(phrase: string): Promise<number[]> {
    if (!phrase) return [];
    const needle = ` ${phrase} `;
    const ids: number[] = [];
    for (const food of await this.getEntries()) {
      if (food.name.includes(needle) || food.details.includes(needle)) {
        ids.push(food.id);
        if (ids.length >= PHRASE_MATCH_LIMIT) break;
      }
    }
    return ids;
  }

  /**
   * Món liên quan khi không món nào khớp nguyên cụm: mỗi từ khớp ở tên được 2 điểm,
   * ở mô tả/tag được 1 điểm. Điểm cao trước, cùng điểm thì món mới hơn (id lớn) trước.
   */
  async findRelated(words: string[]): Promise<{ id: number; score: number }[]> {
    if (!words.length) return [];
    const needles = words.map((word) => ` ${word} `);
    const scored: { id: number; score: number }[] = [];
    for (const food of await this.getEntries()) {
      let score = 0;
      for (const needle of needles) {
        if (food.name.includes(needle)) score += 2;
        else if (food.details.includes(needle)) score += 1;
      }
      if (score > 0) scored.push({ id: food.id, score });
    }
    return scored
      .sort((a, b) => b.score - a.score || b.id - a.id)
      .slice(0, RELATED_MATCH_LIMIT);
  }

  /** Bỏ chỉ mục hiện tại để lần tìm sau nạp lại (gọi sau khi thêm/sửa/xóa món). */
  invalidate() {
    this.loadedAt = 0;
  }

  private async getEntries(): Promise<IndexedFood[]> {
    if (Date.now() - this.loadedAt < INDEX_TTL_MS) return this.entries;
    if (!this.loading) {
      this.loading = this.load().finally(() => {
        this.loading = null;
      });
    }
    try {
      return await this.loading;
    } catch (err) {
      // Không nạp được thì dùng chỉ mục cũ (nếu có), tìm kiếm có dấu vẫn chạy bình thường.
      this.logger.warn(
        `Không thể nạp chỉ mục tìm kiếm: ${err instanceof Error ? err.message : err}`,
      );
      return this.entries;
    }
  }

  private async load(): Promise<IndexedFood[]> {
    const foods = await this.repository.findSearchableFoods();
    this.entries = foods.map((food) => ({
      id: food.id,
      name: ` ${normalizeSearchText(food.name)} `,
      details: ` ${normalizeSearchText(
        [food.description, ...(food.tags || [])].filter(Boolean).join(' '),
      )} `,
    }));
    this.loadedAt = Date.now();
    return this.entries;
  }
}
