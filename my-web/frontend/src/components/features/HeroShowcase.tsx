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
import { showcaseService, ShowcaseSlide } from '@/services/showcase.service';
import { buildAutomaticSlides, AutomaticSlide, MASCOT_IMAGE } from '@/utils/showcase-slides';

const SLIDE_INTERVAL_MS = 4000;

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
  const [customSlides, setCustomSlides] = useState<ShowcaseSlide[]>([]);

  useEffect(() => {
    showcaseService.getSlides().then(setCustomSlides);
  }, []);

  const openLink = (link?: string) => {
    if (link === 'chat') onOpenChat();
    else if (link) router.push(link);
  };
  // Ưu tiên nội dung admin đã cấu hình, chưa có thì dùng nội dung tự động
  const source: AutomaticSlide[] = customSlides.length ? customSlides : buildAutomaticSlides(foods, restaurants);
  const slides = source.map((slide, i) => ({
    key: `${i}-${slide.title}`,
    image: slide.image,
    tag: slide.tag || '',
    title: slide.title,
    subtitle: slide.subtitle,
    isMascot: slide.image === MASCOT_IMAGE,
    onClick: () => (slide.food ? onViewFood(slide.food) : openLink(slide.link)),
  }));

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
              // Ảnh priority được Next đưa vào header Link; header chỉ nhận ký tự ASCII nên phải mã hóa đường dẫn có dấu
              src={/[^\x00-\x7F]/.test(slide.image) ? encodeURI(slide.image) : slide.image}
              alt={slide.title}
              fill
              priority={i === 0}
              sizes="40vw"
              className={slide.isMascot ? 'object-contain p-10 pb-28' : 'object-cover'}
            />
            <span className="absolute inset-x-0 bottom-0 block bg-gradient-to-t from-black/80 via-black/50 to-transparent px-6 pt-16 pb-10 text-white">
              {slide.tag && <span className="inline-block rounded-full bg-orange-700 px-3 py-1 text-xs font-bold mb-2">{slide.tag}</span>}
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
