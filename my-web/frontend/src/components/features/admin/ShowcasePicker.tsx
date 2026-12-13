/**
 * Mục đích file này để làm gì: Chọn nội dung cho một ô của khung ảnh (món, quán, ảnh tự tải, trợ lý AI).
 * Các file khác hay file này có ý nghĩa như nào: Được ShowcaseTab dùng; chọn xong trả về slide đã điền sẵn.
 */
'use client';

import React, { useEffect, useState } from 'react';
import { Bot, Search, Store, Upload, UtensilsCrossed, X } from 'lucide-react';
import { SafeImage } from '@/components/base/SafeImage';
import { foodService } from '@/services/food.service';
import { restaurantService } from '@/services/restaurant.service';
import { ShowcaseSlide } from '@/services/showcase.service';
import { useDebounce } from '@/hooks/useDebounce';
import { buildAutomaticSlides } from '@/utils/showcase-slides';
import { FoodCardData } from '@/components/features/food/FoodCard';
import { Restaurant } from '@/types/restaurant';
import { LABELS } from '@/constants/labels';

type Kind = 'food' | 'restaurant';

interface ShowcasePickerProps {
  onPick: (slide: ShowcaseSlide) => void;
  onUpload: (file: File) => void;
  onClose: () => void;
}

const toList = <T,>(response: unknown): T[] =>
  Array.isArray(response) ? response : ((response as { data?: T[] } | null)?.data ?? []);

export const ShowcasePicker = ({ onPick, onUpload, onClose }: ShowcasePickerProps) => {
  const [kind, setKind] = useState<Kind>('food');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ShowcaseSlide[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const search = useDebounce(query, 350);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      let slides: ShowcaseSlide[];
      if (kind === 'food') {
        const foods = toList<FoodCardData>(await foodService.getAllFoods({ search, hasImage: true, limit: 8 }));
        slides = foods
          .filter((food) => food.image)
          .slice(0, 8)
          .map((food) => {
            const [slide] = buildAutomaticSlides([food], []);
            return { image: slide.image, tag: slide.tag, title: slide.title, subtitle: slide.subtitle, link: slide.link };
          });
      } else {
        const restaurants = toList<Restaurant>(await restaurantService.getPublicRestaurants({ search, pageSize: 12 }));
        slides = restaurants
          .filter((item) => item.profile?.coverImage)
          .slice(0, 8)
          .map((item) => {
            const [slide] = buildAutomaticSlides([], [item]);
            return { image: slide.image, tag: slide.tag, title: slide.title, subtitle: slide.subtitle, link: slide.link };
          });
      }
      if (active) {
        setResults(slides);
        setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [kind, search]);

  const assistant = buildAutomaticSlides([], [])[0];
  const tabClass = (isActive: boolean) =>
    `flex items-center gap-1.5 px-3 py-2 rounded-xl text-small font-bold cursor-pointer ${
      isActive ? 'bg-primary text-white' : 'border border-gray-200 text-gray-600'
    }`;

  return (
    <div className="card-premium p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setKind('food')} className={tabClass(kind === 'food')}>
          <UtensilsCrossed size={14} /> {LABELS.SHOWCASE_ADMIN.PICK_FOOD}
        </button>
        <button type="button" onClick={() => setKind('restaurant')} className={tabClass(kind === 'restaurant')}>
          <Store size={14} /> {LABELS.SHOWCASE_ADMIN.PICK_RESTAURANT}
        </button>
        <label className={tabClass(false)}>
          <Upload size={14} /> {LABELS.SHOWCASE_ADMIN.UPLOAD}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])} />
        </label>
        <button type="button" onClick={() => onPick(assistant)} className={tabClass(false)}>
          <Bot size={14} /> {LABELS.HERO.SHOWCASE.ASSISTANT_TAG}
        </button>
        <button type="button" onClick={onClose} aria-label={LABELS.AI_MESSENGER.CLOSE} className="ml-auto p-2 rounded-lg text-gray-500 cursor-pointer">
          <X size={16} />
        </button>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={kind === 'food' ? LABELS.SHOWCASE_ADMIN.SEARCH_FOOD : LABELS.SHOWCASE_ADMIN.SEARCH_RESTAURANT}
          className="form-input rounded-xl pl-9 pr-3 py-2 text-sm w-full"
        />
      </div>

      {isLoading || results.length === 0 ? (
        <p className="text-small text-gray-500 py-6 text-center">
          {isLoading ? LABELS.SHOWCASE_ADMIN.SEARCHING : LABELS.SHOWCASE_ADMIN.NO_RESULT}
        </p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {results.map((slide) => (
            <button
              key={`${slide.title}-${slide.image}`}
              type="button"
              onClick={() => onPick(slide)}
              className="text-left rounded-xl overflow-hidden border border-gray-100 dark:border-slate-800 hover:border-primary cursor-pointer"
            >
              <span className="relative block h-24">
                <SafeImage src={slide.image} alt={slide.title} fill sizes="200px" className="object-cover" />
              </span>
              <span className="block p-2">
                <span className="block text-xs font-bold text-gray-800 truncate">{slide.title}</span>
                <span className="block text-[11px] text-gray-500 truncate">{slide.subtitle}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
