/**
 * Mục đích file này để làm gì: Component Hero (banner lớn) hiển thị ở trang chủ, chứa câu chào, thanh tìm kiếm AI và bộ lọc vị trí.
 * Các file khác hay file này có ý nghĩa như nào: Là điểm tương tác đầu tiên của người dùng, tích hợp khung kết quả AiResponseBox bên dưới.
 * Các chức năng đặc biệt: Thiết kế bắt mắt, hỗ trợ tìm kiếm bằng giọng nói/text gửi thẳng tới AI.
 */
'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { SafeImage } from '@/components/base/SafeImage';
import { MapPin, Send } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { pickSampleQuestions, getVisitorSeed } from '@/utils/sample-questions';
import { AiChatWindow } from './ai/AiChatWindow';
import { HeroShowcase } from './HeroShowcase';
import { FloatingWindow } from '@/components/base/FloatingWindow';
import { Restaurant } from '@/types/restaurant';
import { AiSuggestedFood } from './ai/AiResponseBox';
import { FoodCardData } from '@/components/features/food/FoodCard';
import { LABELS } from '@/constants/labels';
import { LOCATION_DATA } from '@/constants/location.constant';
import { Button } from '@/components/base/Button';
import { Input } from '@/components/base/Input';


import heroBg from '../../assets/hero-bg.png';

interface HeroProps {
  aiInput: string;
  setAiInput: (val: string) => void;
  handleAiConsult: (e: React.FormEvent) => void;
  isAiLoading: boolean;
  aiResponse: string;
  suggestedFoods: AiSuggestedFood[];
  setSelectedFood: (food: FoodCardData) => void;
  isAuthenticated: boolean;
  selectedCity: string;
  selectedDistrict: string;
  onCityChange: (city: string) => void;
  onDistrictChange: (district: string) => void;
  showcaseFoods: FoodCardData[];
  showcaseRestaurants: Restaurant[];
}

export const Hero = ({
  aiInput,
  setAiInput,
  handleAiConsult,
  isAiLoading,
  aiResponse,
  suggestedFoods,
  setSelectedFood,
  isAuthenticated,
  selectedCity,
  selectedDistrict,
  onCityChange,
  onDistrictChange,
  showcaseFoods,
  showcaseRestaurants,
}: HeroProps) => {
  const [isChatActive, setIsChatActive] = useState(false);
  const [initialMessage, setInitialMessage] = useState('');
  const [localInput, setLocalInput] = useState('');

  // Chọn trên client (sau khi mount) để tránh lệch nội dung giữa server và trình duyệt
  const userId = useAuthStore((state) => state.user?.id);
  const [questions, setQuestions] = useState<string[]>([]);
  useEffect(() => {
    setQuestions(pickSampleQuestions(LABELS.HERO.SAMPLE_QUESTIONS, getVisitorSeed(userId)));
  }, [userId]);

  const askSample = (question: string) => {
    setInitialMessage(question);
    setIsChatActive(true);
  };

  const handleStartChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!localInput.trim()) return;
    setInitialMessage(localInput.trim());
    setIsChatActive(true);
  };

  return (
    <section
      id="ai-chat"
      className="px-6 relative overflow-hidden flex pt-28 md:pt-36 pb-16 min-h-[480px] lg:min-h-[80vh] items-center"
    >
      <SafeImage
        src={heroBg.src}
        alt={LABELS.HERO.BG_ALT}
        fill
        priority
        sizes="100vw"
        className="object-cover opacity-10"
      />
      <div className="max-w-7xl mx-auto relative z-10 w-full grid gap-10 items-center lg:grid-cols-[1.15fr_0.85fr]">
        <div className="min-w-0 text-left">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl md:text-4xl font-black text-gray-900 mb-4 leading-tight"
        >
          {LABELS.HERO.TITLE_START} <span className="gradient-text">{LABELS.HERO.TITLE_HIGHLIGHT}</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-body text-gray-700 dark:text-gray-800 mb-8 max-w-xl"
        >
          {LABELS.HERO.DESCRIPTION}
        </motion.p>

        {/* Ô nhập mở khung chat nổi */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="w-full mb-6"
        >
          <motion.form
            key="input-bar"
            onSubmit={handleStartChat}
            className="max-w-2xl flex items-center gap-3 bg-white dark:bg-slate-900 border border-orange-100 dark:border-slate-800 p-2.5 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-350 backdrop-blur-md"
          >
            <div className="flex items-center gap-3 pl-3 flex-1">
              <Button
                type="button"
                onClick={() => {
                  setInitialMessage('');
                  setIsChatActive(true);
                }}
                title={LABELS.HERO.OPEN_AI_TOOLTIP}
                className="relative w-8 h-8 rounded-xl overflow-hidden hover:scale-110 active:scale-95 transition-all flex-shrink-0 cursor-pointer border border-orange-100 dark:border-slate-800 hover:border-primary p-0.5 bg-orange-50/20"
                variant="none"
                size="none"
              >
                <SafeImage
                  src="/logo.png"
                  alt={LABELS.COMMON.BRAND_LOGO_ALT}
                  fill
                  sizes="32px"
                  className="object-contain"
                />
              </Button>
              <Input
                variant="none"
                type="text"
                value={localInput}
                onChange={(e) => setLocalInput((e.target as HTMLInputElement).value)}
                placeholder={LABELS.HERO.SEARCH_PLACEHOLDER}
                className="bg-transparent border-none outline-none text-sm w-full text-slate-800 dark:text-slate-100 placeholder-gray-400 font-medium focus:ring-0 focus:border-none focus:outline-none"
              />
            </div>
            <Button
              type="submit"
              disabled={!localInput.trim()}
              className="px-6 py-3.5 bg-primary text-white font-extrabold text-xs md:text-sm rounded-2xl hover:bg-orange-600 transition-colors shadow-md hover:shadow-lg flex items-center gap-2 disabled:opacity-50"
              variant="none"
              size="none"
            >
              {LABELS.AI_CHAT.INPUT.SEARCH}
              <Send size={14} />
            </Button>
          </motion.form>
        </motion.div>

        {isChatActive && (
          <FloatingWindow storageKey="aiChatWindowPosition">
            <AiChatWindow
              key={initialMessage}
              onViewDetail={setSelectedFood}
              initialMessage={initialMessage}
              onResetChat={() => {
                setIsChatActive(false);
                setInitialMessage('');
                setLocalInput('');
              }}
            />
          </FloatingWindow>
        )}

        {questions.length > 0 && (
          <div className="flex gap-2 flex-wrap mb-6">
            {questions.map((question) => (
              <Button
                key={question}
                type="button"
                variant="none"
                size="none"
                onClick={() => askSample(question)}
                className="px-4 py-2 rounded-full text-small font-medium cursor-pointer border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary-ink transition-colors"
              >
                {question}
              </Button>
            ))}
          </div>
        )}

        {/* Lựa chọn Vị trí Lọc Slider */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="flex gap-3 max-w-md"
        >
          <div className="flex items-center gap-2 bg-white/85 dark:bg-slate-800/85 backdrop-blur-md border border-gray-200/50 dark:border-slate-700/50 rounded-full px-4 py-2.5 text-slate-700 dark:text-slate-200 shadow-sm w-1/2">
            <MapPin size={16} className="text-primary-ink shrink-0 animate-bounce" />
            <select
              suppressHydrationWarning
              value={selectedCity}
              onChange={(e) => onCityChange(e.target.value)}
              className="bg-transparent border-none outline-none text-small font-semibold w-full cursor-pointer text-slate-800 dark:text-slate-100"
            >
              {LOCATION_DATA.map((city) => (
                <option key={city.value} value={city.value} className="text-slate-900 bg-white">
                  {city.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-white/85 dark:bg-slate-800/85 backdrop-blur-md border border-gray-200/50 dark:border-slate-700/50 rounded-full px-4 py-2.5 text-slate-700 dark:text-slate-200 shadow-sm w-1/2">
            <MapPin size={16} className="text-primary-ink shrink-0 animate-bounce" />
            <select
              suppressHydrationWarning
              value={selectedDistrict}
              onChange={(e) => onDistrictChange(e.target.value)}
              className="bg-transparent border-none outline-none text-small font-semibold w-full cursor-pointer text-slate-800 dark:text-slate-100"
            >
              <option key="all-districts" value="" className="text-slate-900 bg-white">
                {LABELS.EXPLORE.ALL_DISTRICTS}
              </option>
              {LOCATION_DATA.find((c) => c.value === selectedCity)
                ?.districts.map((d) => (
                  <option key={d.value} value={d.value} className="text-slate-900 bg-white">
                    {d.label}
                  </option>
                ))}
            </select>
          </div>
        </motion.div>
        </div>


        <div className="hidden lg:block min-w-0">
          <HeroShowcase
            foods={showcaseFoods}
            restaurants={showcaseRestaurants}
            onViewFood={setSelectedFood}
            onOpenChat={() => setIsChatActive(true)}
          />
        </div>
      </div>
    </section>
  );
};
