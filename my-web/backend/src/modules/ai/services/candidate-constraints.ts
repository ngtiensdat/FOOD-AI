/**
 * Mục đích: Điều kiện ngân sách, bán kính khi lấy món ứng viên và thứ tự nới điều kiện.
 * File quan hệ: Được dùng bởi RecommendationService.
 */

import { SearchResult } from '../vector.repository';
import { FoodIntent } from '../constants/food-intent.enum';
import { hasPhrase } from '../utils/vi-match';

export const NEARBY_RADIUS_KM = 3;
export const MIN_USABLE_RESULTS = 5;
export const WIDE_POOL_SIZE = 200;

const NEARBY_PHRASES = [
  'gần đây',
  'gần đó',
  'gần nhất',
  'gần hơn',
  'gần trường',
  'gần nhà',
  'gần chỗ',
  'ở gần',
  'quanh đây',
  'quanh khu',
  'xung quanh',
  'ngại đi xa',
];

export interface CandidateTier {
  maxPrice: number | null;
  maxDistanceKm: number | null;
}

export function wantsNearby(message?: string, intent?: FoodIntent): boolean {
  return (
    intent === FoodIntent.FIND_NEARBY ||
    hasPhrase(message || '', NEARBY_PHRASES)
  );
}

/** Các nấc điều kiện, từ chặt nhất đến không điều kiện. */
export function buildTiers(
  budget: number | undefined,
  tolerance: number,
  radiusKm: number | null,
): CandidateTier[] {
  const tiers: CandidateTier[] = [];
  const add = (maxPrice: number | null, maxDistanceKm: number | null) => {
    if (
      !tiers.some(
        (t) => t.maxPrice === maxPrice && t.maxDistanceKm === maxDistanceKm,
      )
    ) {
      tiers.push({ maxPrice, maxDistanceKm });
    }
  };
  const flexible = budget ? budget + tolerance : null;
  add(budget || null, radiusKm);
  add(flexible, radiusKm);
  add(flexible, null);
  add(null, null);
  return tiers;
}

export function fitsTier(food: SearchResult, tier: CandidateTier): boolean {
  if (tier.maxPrice !== null && food.price > tier.maxPrice) return false;
  if (
    tier.maxDistanceKm !== null &&
    food.distance_km !== null &&
    food.distance_km > tier.maxDistanceKm
  ) {
    return false;
  }
  return true;
}
