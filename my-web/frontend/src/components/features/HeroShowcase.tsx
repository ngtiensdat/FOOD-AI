/**
 * Mục đích file này để làm gì: Khung ảnh trượt bên phải Hero, giới thiệu món ăn, quán và trợ lý AI (tối đa 4 ảnh).
 * Các file khác hay file này có ý nghĩa như nào: Được dùng trong Hero.tsx, lấy dữ liệu món và quán từ trang chủ.
 * Các chức năng đặc biệt: Tự chuyển ảnh, dừng khi rê chuột, bấm vào ảnh để xem chi tiết.
 */
'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SafeImage } from '@/components/base/SafeImage';
import { Button } from '@/components/base/Button';
import { FoodCardData } from '@/components/features/food/FoodCard';
import { Restaurant } from '@/types/restaurant';
import { LABELS } from '@/constants/labels';

const SLIDE_INTERVAL_MS = 4000;
const MAX_FOOD_SLIDES = 2;

interface Slide {
  key: string;
  image: string;
  tag: string;
  title: string;
  subtitle?: string;
  onClick: () => void;
  isMascot?: boolean;
}

interface HeroShowcaseProps {
  foods: FoodCardData[];
  restaurants: Restaurant[];
  onViewFood: (food: FoodCardData) => void;
  onOpenChat: () => void;
}

export const HeroShowcase = ({ foods, restaurants, onViewFood, onOpenChat }: HeroShowcaseProps) => {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const foodSlides: Slide[] = foods
    .filter((food) => food.image)
    .slice(0, MAX_FOOD_SLIDES)
    .map((food) => ({
      key: `food-${food.id}`,
      image: food.image as string,
      tag: LABELS.HERO.SHOWCASE.FOOD_TAG,
      title: food.name,
      subtitle: food.restaurant?.name || food.restaurantName,
      onClick: () => onViewFood(food),
    }));

  const restaurant = restaurants.find((item) => item.profile?.coverImage);
  const slides: Slide[] = [
    ...foodSlides,
    ...(restaurant
      ? [{
          key: `restaurant-${restaurant.id}`,
          image: restaurant.profile?.coverImage as string,
          tag: LABELS.HERO.SHOWCASE.RESTAURANT_TAG,
          title: restaurant.name,
          subtitle: restaurant.address,
          onClick: () => router.push(`/restaurant/${restaurant.id}`),
        }]
      : []),
    {
      key: 'assistant',
      image: '/chibi linh vật/xin chào.png',
      tag: LABELS.HERO.SHOWCASE.ASSISTANT_TAG,
      title: LABELS.HERO.SHOWCASE.ASSISTANT_TITLE,
      subtitle: LABELS.HERO.SHOWCASE.ASSISTANT_SUBTITLE,
      onClick: onOpenChat,
      isMascot: true,
    },
  ];

  const count = slides.length;
  const active = index % count;

  useEffect(() => {
    if (isPaused || count < 2) return;
    const timer = setTimeout(() => setIndex((current) => (current + 1) % count), SLIDE_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [active, count, isPaused]);

  return (
    <div
      className="relative h-[400px] rounded-3xl overflow-hidden shadow-xl bg-orange-50 dark:bg-slate-900"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div
        className="flex h-full transition-transform duration-700 ease-out"
        style={{ transform: `translateX(-${active * 100}%)` }}
      >
        {slides.map((slide, i) => (
          <button
            key={slide.key}
            type="button"
            onClick={slide.onClick}
            tabIndex={i === active ? 0 : -1}
            className="relative h-full w-full shrink-0 text-left cursor-pointer"
          >
            <SafeImage
              src={slide.image}
              alt={slide.title}
              fill
              priority={i === 0}
              sizes="40vw"
              className={slide.isMascot ? 'object-contain p-10 pb-28' : 'object-cover'}
            />
            <span className="absolute inset-x-0 bottom-0 block bg-gradient-to-t from-black/80 via-black/50 to-transparent px-6 pt-16 pb-10 text-white">
              <span className="inline-block rounded-full bg-orange-700 px-3 py-1 text-xs font-bold mb-2">{slide.tag}</span>
              <span className="block text-lg font-black truncate">{slide.title}</span>
              {slide.subtitle && <span className="block text-sm text-white/80 truncate">{slide.subtitle}</span>}
            </span>
          </button>
        ))}
      </div>

      <div className="absolute bottom-4 left-6 flex gap-2">
        {slides.map((slide, i) => (
          <Button
            key={slide.key}
            type="button"
            variant="none"
            size="none"
            aria-label={slide.title}
            onClick={() => setIndex(i)}
            className={`h-1.5 rounded-full cursor-pointer transition-all ${i === active ? 'w-6 bg-white' : 'w-1.5 bg-white/50'}`}
          />
        ))}
      </div>
    </div>
  );
};
