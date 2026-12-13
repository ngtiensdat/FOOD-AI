/**
 * Mục đích file này để làm gì: Cung cấp các thao tác tương tác trực tiếp với cơ sở dữ liệu Postgres sử dụng PGVector để lưu trữ và tìm kiếm vector embedding cho món ăn và người dùng.
 * Các file khác hay file này có ý nghĩa như nào: Gọi PrismaService, sử dụng các kiểu từ @prisma/client, và được gọi bởi AiService.
 * Các chức năng đặc biệt: Thực hiện tìm kiếm hỗn hợp (Hybrid Search) bằng cách trộn vector câu truy vấn (0.8) với vector sở thích người dùng (0.2), tính tương đồng cosine trên chỉ mục HNSW và khoảng cách Haversine trong raw query SQL.
 * Kiến thức, Design Pattern, nguyên tắc (SOLID, OOP...) đang được áp dụng trong file: Hybrid Vector Search, Repository Pattern, PostgreSQL raw query execution, pgvector operations (<=> operator).
 * Các biến, hàm đặc biệt trong file: SearchResult (Interface); hybridSearch(), updateFoodEmbedding(), updateUserEmbedding().
 */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { FoodStatus, Prisma } from '@prisma/client';
import { EARTH_RADIUS_KM } from '../../common/utils/geo.helper';

// Tỷ trọng vector sở thích khi trộn với vector câu truy vấn
const PREFERENCE_BLEND = 0.2;
// Đủ lớn để bộ lọc khu vực/danh mục không làm HNSW trả thiếu ứng viên
const HNSW_EF_SEARCH = 1000;
// Vài nghìn món thì PostgreSQL tự chọn quét tuần tự, nên phải tắt các đường quét đó để dùng HNSW.
// iterative_scan cho chỉ mục quét tiếp khi bộ lọc hẹp chưa đủ số món. Chỉ có hiệu lực trong giao dịch.
const VECTOR_SEARCH_SETTINGS = `SELECT
  set_config('hnsw.ef_search', '${HNSW_EF_SEARCH}', true),
  set_config('hnsw.iterative_scan', 'relaxed_order', true),
  set_config('enable_seqscan', 'off', true),
  set_config('enable_bitmapscan', 'off', true),
  set_config('enable_sort', 'off', true)`;

export interface SearchResult {
  id: number;
  name: string;
  price: number;
  description: string;
  image: string;
  tags: string[];
  restaurantId?: number;
  restaurantName: string;
  address: string;
  lat: number;
  lng: number;
  categoryName: string;
  merchantBadge?: string | null;
  embeddingSimilarity: number;
  distance_km: number | null;
  similarity: number;
  ratingAvg?: number | null;
}

@Injectable()
export class VectorRepository {
  constructor(
    // eslint-disable-next-line unused-imports/no-unused-vars
    private prisma: PrismaService,
  ) {}

  async hybridSearch(
    vector: number[],
    userLat?: number,
    userLng?: number,
    limit = 5,
    city?: string,
    district?: string,
    categoryFilter: 'FOOD' | 'DRINK' | 'ALL' = 'ALL',
    maxDistanceKm: number | null = null,
    offset = 0,
    preferenceVector?: number[] | null,
    maxPrice: number | null = null,
  ): Promise<SearchResult[]> {
    const queryStr = `[${vector.join(',')}]`;
    const searchStr = `[${this.blendVectors(vector, preferenceVector).join(',')}]`;

    const distanceKm = Prisma.sql`(CASE
      WHEN CAST(${userLat} AS float) IS NOT NULL AND CAST(${userLng} AS float) IS NOT NULL AND f.lat IS NOT NULL AND f.lng IS NOT NULL
      THEN ${EARTH_RADIUS_KM} * 2 * asin(least(1, sqrt(
        power(sin(radians(f.lat - CAST(${userLat} AS float)) / 2), 2) +
        cos(radians(CAST(${userLat} AS float))) * cos(radians(f.lat)) *
        power(sin(radians(f.lng - CAST(${userLng} AS float)) / 2), 2))))
      ELSE null
    END)`;

    // Trong CTE, ORDER BY trực tiếp trên toán tử <=> để PostgreSQL dùng được chỉ mục HNSW
    const query = this.prisma.$queryRaw<SearchResult[]>`
      WITH retrieved_foods AS (
        SELECT f.id, f.name, f.price, f.description, f.image, f.tags,
               f.restaurant_id as "restaurantId",
               r.name as "restaurantName", r.address, f.lat, f.lng,
               c.name as "categoryName",
               u.badge_title as "merchantBadge",
               (1 - (f.embedding <=> CAST(${queryStr} AS vector))) as "embeddingSimilarity",
               (1 - (f.embedding <=> CAST(${queryStr} AS vector))) as similarity,
               ${distanceKm} as "distance_km"
        FROM foods f
        JOIN restaurants r ON f.restaurant_id = r.id
        LEFT JOIN users u ON r.owner_id = u.id
        LEFT JOIN categories c ON f.category_id = c.id
        WHERE f.is_active = true 
          AND r.is_active = true
          AND f.status::text = ${FoodStatus.APPROVED}
          AND f.embedding IS NOT NULL
          AND (CAST(${city || null} AS text) IS NULL OR r.address ILIKE '%' || CAST(${city || null} AS text) || '%')
          AND (CAST(${district || null} AS text) IS NULL OR r.address ILIKE '%' || CAST(${district || null} AS text) || '%')
          -- Lọc danh mục động từ AI
          AND (
            CAST(${categoryFilter} AS text) = 'ALL' OR
            (CAST(${categoryFilter} AS text) = 'DRINK' AND (c.name ILIKE '%uống%' OR c.name ILIKE '%giải khát%' OR c.name ILIKE '%trà%' OR c.name ILIKE '%nước%')) OR
            (CAST(${categoryFilter} AS text) = 'FOOD' AND (c.name IS NULL OR (c.name NOT ILIKE '%uống%' AND c.name NOT ILIKE '%tráng miệng%' AND c.name NOT ILIKE '%giải khát%' AND c.name NOT ILIKE '%nước%' AND c.name NOT ILIKE '%trà%' AND c.name NOT ILIKE '%ăn kèm%')))
          )
          AND (CAST(${maxDistanceKm} AS float) IS NULL OR ${distanceKm} IS NULL OR ${distanceKm} <= CAST(${maxDistanceKm} AS float))
          AND (CAST(${maxPrice} AS float) IS NULL OR f.price <= CAST(${maxPrice} AS float))
        ORDER BY f.embedding <=> CAST(${searchStr} AS vector)
        LIMIT ${limit}
        OFFSET ${offset}
      )
      SELECT * FROM retrieved_foods
      ORDER BY similarity DESC
    `;

    const [, rows] = await this.prisma.$transaction([
      this.prisma.$executeRawUnsafe(VECTOR_SEARCH_SETTINGS),
      query,
    ]);
    return rows;
  }

  async getUserEmbedding(userId: number): Promise<number[] | null> {
    const rows = await this.prisma.$queryRaw<{ embedding: string }[]>`
      SELECT embedding::text as embedding FROM user_profiles
      WHERE user_id = ${userId} AND embedding IS NOT NULL
    `;
    return rows.length > 0 ? (JSON.parse(rows[0].embedding) as number[]) : null;
  }

  private blendVectors(query: number[], preference?: number[] | null) {
    if (!preference || preference.length !== query.length) return query;
    return query.map(
      (value, i) =>
        (1 - PREFERENCE_BLEND) * value + PREFERENCE_BLEND * preference[i],
    );
  }

  async updateFoodEmbedding(foodId: number, vector: number[]) {
    const vectorStr = `[${vector.join(',')}]`;
    return this.prisma.$executeRaw`
      UPDATE foods SET embedding = CAST(${vectorStr} AS vector) WHERE id = ${foodId}
    `;
  }

  async updateUserEmbedding(userId: number, vector: number[]) {
    const vectorStr = `[${vector.join(',')}]`;
    return this.prisma.$executeRaw`
      UPDATE user_profiles SET embedding = CAST(${vectorStr} AS vector) WHERE user_id = ${userId}
    `;
  }

  async updatePostEmbedding(postId: number, vector: number[]) {
    const vectorStr = `[${vector.join(',')}]`;
    return this.prisma.$executeRaw`
      UPDATE posts SET embedding = CAST(${vectorStr} AS vector) WHERE id = ${postId}
    `;
  }

  async getRecommendedPostIds(
    userVector: number[],
    limit = 10,
    offset = 0,
  ): Promise<number[]> {
    const vectorStr = `[${userVector.join(',')}]`;

    interface RecommendedPostRow {
      id: number;
      similarity: number;
    }

    const rows = await this.prisma.$queryRaw<RecommendedPostRow[]>`
      SELECT id,
             (1 - (embedding <=> CAST(${vectorStr} AS vector))) as similarity
      FROM posts
      WHERE deleted_at IS NULL
        AND status::text = 'APPROVED'
        AND embedding IS NOT NULL
      ORDER BY similarity DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;

    return rows.map((r) => r.id);
  }

  async clearFoodEmbedding(foodId: number) {
    return this.prisma.$executeRaw`
      UPDATE foods SET embedding = NULL WHERE id = ${foodId}
    `;
  }

  async clearUserEmbedding(userId: number) {
    return this.prisma.$executeRaw`
      UPDATE user_profiles SET embedding = NULL WHERE user_id = ${userId}
    `;
  }

  async clearPostEmbedding(postId: number) {
    return this.prisma.$executeRaw`
      UPDATE posts SET embedding = NULL WHERE id = ${postId}
    `;
  }
}
