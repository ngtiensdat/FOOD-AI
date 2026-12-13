/**
 * Mục đích file này để làm gì: Khung trò chuyện với Food AI theo kiểu nhắn tin với một người.
 * Các file khác hay file này có ý nghĩa như nào: Được mở từ ChatCenter, dùng chung logic và lịch sử với chatbot qua useAiChat.
 * Các chức năng đặc biệt: Bong bóng tin nhắn, dòng "đang nhập", món gợi ý gọn trong khung nhỏ.
 */
'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Send, X } from 'lucide-react';
import { useAiChat } from '@/hooks/useAiChat';
import { SafeImage } from '@/components/base/SafeImage';
import { Button } from '@/components/base/Button';
import { Input } from '@/components/base/Input';
import { FoodDetailModal } from '@/components/features/food/FoodDetailModal';
import { FoodCardData } from '@/components/features/food/FoodCard';
import { formatCurrency } from '@/utils/formatters';
import { LABELS } from '@/constants/labels';

const MAX_SUGGESTIONS = 3;

interface AiMessengerBoxProps {
  onBack: () => void;
  onClose: () => void;
}

export const AiMessengerBox = ({ onBack, onClose }: AiMessengerBoxProps) => {
  const {
    messages,
    inputValue,
    setInputValue,
    isLoading,
    quickReplies,
    chatFeedRef,
    sendDirectMessage,
    handleSend,
  } = useAiChat({});
  const [selectedFood, setSelectedFood] = useState<FoodCardData | null>(null);

  return (
    <>
      <motion.div
        initial={{ y: 200, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 200, opacity: 0 }}
        className="fixed bottom-0 right-2 md:right-20 z-50 w-[328px] max-w-[calc(100vw-1rem)] h-[min(440px,calc(100vh-6rem))] bg-white dark:bg-slate-950 shadow-2xl rounded-t-[20px] border border-gray-200 dark:border-slate-800 flex flex-col overflow-hidden"
      >
        <div className="p-3 flex items-center justify-between bg-primary text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button type="button" onClick={onBack} aria-label={LABELS.AI_MESSENGER.BACK} className="p-1 hover:bg-white/10 rounded-lg cursor-pointer">
              <ArrowLeft size={16} />
            </button>
            <div className="relative w-8 h-8 rounded-full overflow-hidden bg-white shrink-0">
              <SafeImage src="/logo.png" alt="" fill sizes="32px" className="object-contain p-1" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-black truncate text-white">{LABELS.COMMON.AI_ASSISTANT_NAME}</h4>
              <span className="text-[11px] text-white/90 block">
                {isLoading ? LABELS.AI_MESSENGER.TYPING : LABELS.AI_CHAT.HEADER.ACTIVE}
              </span>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={LABELS.AI_MESSENGER.CLOSE} className="p-1 hover:bg-white/10 rounded-lg cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div ref={chatFeedRef} className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar bg-slate-50/30 dark:bg-slate-950">
          {messages.length === 0 && !isLoading && (
            <p className="text-xs text-center text-gray-500 dark:text-slate-400 py-6">{LABELS.AI_MESSENGER.PREVIEW}</p>
          )}
          {messages.map((message) => {
            const isMe = message.role === 'user';
            const foods = [...(message.suggestions || []), ...(message.otherSuggestions || [])].slice(0, MAX_SUGGESTIONS);
            return (
              <div key={message.id} className={`flex flex-col gap-1.5 ${isMe ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-1.5 shadow-sm text-xs leading-relaxed whitespace-pre-line break-words ${
                    isMe
                      ? 'bg-primary text-white rounded-br-none'
                      : 'bg-white dark:bg-slate-900 text-gray-800 dark:text-slate-100 border border-gray-100 dark:border-slate-800 rounded-bl-none'
                  }`}
                >
                  {message.content.replace(/\*\*/g, '')}
                </div>
                {foods.map((food) => (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => setSelectedFood(food)}
                    className="w-[85%] flex items-center gap-2 p-1.5 rounded-xl text-left cursor-pointer bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 hover:border-primary"
                  >
                    <span className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0">
                      <SafeImage src={food.image} alt={food.name} fill sizes="44px" className="object-cover" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold truncate text-gray-800 dark:text-slate-100">{food.name}</span>
                      <span className="block text-[11px] text-gray-500 dark:text-slate-400 truncate">
                        {formatCurrency(food.price)} · {food.restaurant?.name || food.restaurantName}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            );
          })}
          {isLoading && <p className="text-[11px] text-gray-500 dark:text-slate-400">{LABELS.AI_MESSENGER.TYPING}</p>}
        </div>

        {quickReplies.length > 0 && !isLoading && (
          <div className="px-2 pt-2 flex gap-1.5 overflow-x-auto shrink-0">
            {quickReplies.map((reply) => (
              <button
                key={reply.label}
                type="button"
                onClick={() => sendDirectMessage(reply.text)}
                className="px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap cursor-pointer border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 hover:border-primary"
              >
                {reply.label}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSend} className="p-2 border-t border-gray-100 dark:border-slate-800 flex gap-2 shrink-0">
          <Input
            variant="none"
            type="text"
            placeholder="Aa"
            value={inputValue}
            onChange={(e) => setInputValue((e.target as HTMLInputElement).value)}
            className="flex-1 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 px-3 py-1.5 text-xs rounded-full outline-none focus:border-primary text-gray-700 dark:text-slate-200"
          />
          <Button
            type="submit"
            disabled={!inputValue.trim() || isLoading}
            className="p-2 bg-primary text-white rounded-full flex items-center justify-center shrink-0 border-none"
          >
            <Send size={14} />
          </Button>
        </form>
      </motion.div>

      {selectedFood && <FoodDetailModal food={selectedFood} onClose={() => setSelectedFood(null)} />}
    </>
  );
};
