'use client';

// Mục đích file này để làm gì: Component hiển thị thẻ thông tin món ăn dạng thu nhỏ, phục vụ cho đề xuất AI và danh sách menu rút gọn.
// Các file khác hay file này có ý nghĩa như nào: Được sử dụng trong ChatFeed và RestaurantFoodGrid để hiển thị các món ăn gợi ý.
// Các chức năng đặc biệt: Tự căn chỉnh responsive, hỗ trợ click trực tiếp trên ảnh/thông tin để xem chi tiết.
// Kiến thức, Design Pattern, nguyên tắc (SOLID, OOP...) đang được áp dụng trong file: Clean UI Component, React Props Pattern.
// Các biến, hàm đặc biệt trong file: MiniFoodCard component.

import React from 'react';
import SafeImage from '@/components/base/SafeImage';
import { ShoppingBag, Store } from 'lucide-react';
import { FoodCardData } from './FoodCard';
import { formatCurrency } from '@/utils/formatters';
import { getValidImageUrl } from '@/utils/helpers';
import { LABELS } from '@/constants/labels';
import { ExpandableText } from '@/components/base/ExpandableText';

interface MiniFoodCardProps {
  food: FoodCardData;
  onViewDetail?: (food: FoodCardData) => void;
  /** Hiện tên quán dưới tên món (dùng trong khung chat AI, nơi món đến từ nhiều quán khác nhau). */
  showRestaurant?: boolean;
}

export function MiniFoodCard({ food, onViewDetail, showRestaurant = false }: MiniFoodCardProps) {
  const restaurantName = food.restaurant?.name || food.restaurantName;

  return (
    <div
      onClick={() => onViewDetail?.(food)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onViewDetail?.(food);
        }
      }}
      role="button"
      tabIndex={0}
      className="flex items-start gap-3.5 p-3 bg-white dark:bg-slate-950 hover:bg-orange-50/30 dark:hover:bg-slate-900/30 border border-gray-100 dark:border-slate-800 rounded-2xl cursor-pointer transition-all duration-350 shadow-sm hover:shadow-md group focus:outline-none focus:ring-2 focus:ring-primary w-full h-full"
    >
      {/* Ảnh món ăn 80px x 80px */}
      <div className="relative w-20 h-20 rounded-xl overflow-hidden flex-shrink-0 bg-gray-50 dark:bg-slate-800 border border-gray-50 dark:border-slate-800">
        {food.image ? (
          <SafeImage
            src={getValidImageUrl(food.image)}
            alt={food.name}
            fill
            sizes="80px"
            className="object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300 dark:text-slate-700">
            <ShoppingBag size={22} />
          </div>
        )}
      </div>

      {/* Thông tin món ăn bên cạnh */}
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <h4 className="font-extrabold text-gray-800 dark:text-slate-200 text-sm leading-snug group-hover:text-primary-ink transition-colors line-clamp-2 break-words">
          {food.name}
        </h4>
        {showRestaurant && restaurantName && (
          <p className="flex items-center gap-1 text-[11px] font-semibold text-gray-500 dark:text-slate-400 min-w-0">
            <Store size={12} className="flex-shrink-0 text-primary-ink/70" />
            <span className="truncate">{restaurantName}</span>
          </p>
        )}
        {food.description ? (
          <ExpandableText
            text={food.description}
            collapsedLines={2}
            threshold={70}
            className="text-gray-400 dark:text-slate-400"
            textClassName="text-xs leading-relaxed break-words"
          />
        ) : (
          <p className="text-gray-400 dark:text-slate-400 text-xs italic">
            {LABELS.FOOD.NO_DESCRIPTION}
          </p>
        )}
        <span className="mt-auto pt-0.5 text-primary-ink font-extrabold text-sm whitespace-nowrap">
          {formatCurrency(food.price)}
        </span>
      </div>
    </div>
  );
}
