'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  Trash2,
  AlertOctagon,
  ShieldAlert,
  ThumbsDown,
  Heart,
  Info,
  Sparkles,
  Lock,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { aiService } from '@/services/ai.service';
import { toast } from '@/store/useToastStore';
import { LABELS } from '@/constants/labels';
import { ConfirmModal } from '@/components/base/ConfirmModal';
import { Button } from '@/components/base/Button';
import SafeImage from '@/components/base/SafeImage';
import { formatCurrency } from '@/utils/formatters';
import { getValidImageUrl } from '@/utils/helpers';

interface AiMemoryData {
  preferences: {
    allergies: string[];
    dislikes: string[];
    persona: string | null;
    specialNotes: string | null;
    cuisine: string | null;
  };
  likedFoods: Array<{
    id: number;
    foodId: number;
    name: string;
    price: number;
    image: string | null;
  }>;
  dislikedFoods: Array<{
    id: number;
    foodId: number;
    name: string;
    price: number;
    image: string | null;
  }>;
}

const getPersonaLabels = (): Record<string, { label: string; icon: string; desc: string }> => ({
  GYM: {
    label: LABELS.UI.AI_MEMORY_TAB.PERSONA_GYM,
    icon: '🏋️',
    desc: LABELS.UI.AI_MEMORY_TAB.PERSONA_GYM_DESC,
  },
  PREGNANT: {
    label: LABELS.UI.AI_MEMORY_TAB.PERSONA_PREGNANT,
    icon: '🤰',
    desc: LABELS.UI.AI_MEMORY_TAB.PERSONA_PREGNANT_DESC,
  },
  VEGAN: {
    label: LABELS.UI.AI_MEMORY_TAB.PERSONA_VEGAN,
    icon: '🌱',
    desc: LABELS.UI.AI_MEMORY_TAB.PERSONA_VEGAN_DESC,
  },
  STUDENT: {
    label: LABELS.UI.AI_MEMORY_TAB.PERSONA_STUDENT,
    icon: '🎓',
    desc: LABELS.UI.AI_MEMORY_TAB.PERSONA_STUDENT_DESC,
  },
  WEIGHT_LOSS: {
    label: LABELS.UI.AI_MEMORY_TAB.PERSONA_WEIGHT_LOSS,
    icon: '🥗',
    desc: LABELS.UI.AI_MEMORY_TAB.PERSONA_WEIGHT_LOSS_DESC,
  },
  WELLNESS: {
    label: LABELS.UI.AI_MEMORY_TAB.PERSONA_WELLNESS,
    icon: '🍵',
    desc: LABELS.UI.AI_MEMORY_TAB.PERSONA_WELLNESS_DESC,
  },
  OFFICE: {
    label: LABELS.UI.AI_MEMORY_TAB.PERSONA_OFFICE,
    icon: '💼',
    desc: LABELS.UI.AI_MEMORY_TAB.PERSONA_OFFICE_DESC,
  },
});

const getAllergyDetails = (): Record<string, { label: string; crossReaction: string }> => ({
  peanuts: {
    label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_PEANUTS,
    crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_PEANUTS_X,
  },
  seafood: {
    label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SEAFOOD,
    crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SEAFOOD_X,
  },
  dairy: {
    label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_DAIRY,
    crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_DAIRY_X,
  },
  shellfish: {
    label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SHELLFISH,
    crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SHELLFISH_X,
  },
  gluten: {
    label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_GLUTEN,
    crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_GLUTEN_X,
  },
  eggs: {
    label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_EGGS,
    crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_EGGS_X,
  },
  soy: {
    label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SOY,
    crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SOY_X,
  },
  wheat: {
    label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_WHEAT,
    crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_WHEAT_X,
  },
});

const normalizePreferenceList = (list: unknown): string[] => {
  if (!list) return [];
  if (Array.isArray(list)) {
    if (
      list.length > 1 &&
      list.every((item) => typeof item === 'string' && item.length === 1)
    ) {
      return [list.join('')];
    }
    return list
      .map((item) => String(item).trim())
      .filter((item) => item && item.toLowerCase() !== 'none');
  }
  if (typeof list === 'string' && list.trim() && list.toLowerCase() !== 'none') {
    return [list.trim()];
  }
  return [];
};

const parseAllergyDisplay = (allergy: string): { label: string; crossReaction?: string } => {
  const lower = allergy.toLowerCase().trim();

  if (getAllergyDetails()[lower]) {
    return getAllergyDetails()[lower];
  }

  if (
    lower.includes('tôm') ||
    lower.includes('giáp xác') ||
    lower.includes('shrimp') ||
    lower.includes('prawn') ||
    lower.includes('bề bề')
  ) {
    return {
      label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SHRIMP,
      crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SHRIMP_X,
    };
  }

  if (
    lower.includes('hải sản') ||
    lower.includes('seafood') ||
    lower.includes('đồ biển')
  ) {
    return {
      label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SEAFOOD_MIX,
      crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SEAFOOD_MIX_X,
    };
  }

  if (
    lower.includes('lạc') ||
    lower.includes('đậu phộng') ||
    lower.includes('peanuts')
  ) {
    return {
      label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_PEANUTS,
      crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_PEANUTS_X2,
    };
  }

  if (
    lower.includes('sữa') ||
    lower.includes('dairy') ||
    lower.includes('milk')
  ) {
    return {
      label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_DAIRY2,
      crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_DAIRY_X2,
    };
  }

  if (lower.includes('trứng') || lower.includes('egg')) {
    return {
      label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_EGGS,
      crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_EGGS_X2,
    };
  }

  if (lower.includes('gluten') || lower.includes('bột mì') || lower.includes('lúa mì')) {
    return {
      label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_GLUTEN2,
      crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_GLUTEN_X2,
    };
  }

  if (lower.includes('đậu nành') || lower.includes('soy')) {
    return {
      label: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SOY,
      crossReaction: LABELS.UI.AI_MEMORY_TAB.ALLERGY_SOY_X2,
    };
  }

  return {
    label: allergy,
  };
};

export const AiMemorySettingsTab = () => {
  const [data, setData] = useState<AiMemoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);

  const fetchMemory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await aiService.getAiMemory();
      setData(res);
    } catch {
      toast.error(LABELS.UI.AI_MEMORY_TAB.LOAD_FAILED);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    aiService.getAiMemory().then((res) => {
      if (isMounted) {
        setData(res);
        setLoading(false);
      }
    }).catch(() => {
      if (isMounted) {
        setLoading(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleDeleteItem = async (
    type: 'allergy' | 'dislike' | 'persona' | 'specialNotes' | 'cuisine' | 'feedback',
    value?: string | number,
    keyIdentifier?: string,
  ) => {
    const key = keyIdentifier || `${type}-${value}`;
    setDeletingKey(key);
    try {
      const res = await aiService.deleteAiMemoryItem(type, value);
      if (res) {
        toast.success(LABELS.SETTINGS.AI_MEMORY.TOAST_DELETE_SUCCESS);
        if (data) {
          if (type === 'allergy' && typeof value === 'string') {
            setData({
              ...data,
              preferences: {
                ...data.preferences,
                allergies: data.preferences.allergies.filter(
                  (a) => a.toLowerCase() !== value.toLowerCase(),
                ),
              },
            });
          } else if (type === 'dislike' && typeof value === 'string') {
            setData({
              ...data,
              preferences: {
                ...data.preferences,
                dislikes: data.preferences.dislikes.filter(
                  (d) => d.toLowerCase() !== value.toLowerCase(),
                ),
              },
            });
          } else if (type === 'persona') {
            setData({
              ...data,
              preferences: { ...data.preferences, persona: null },
            });
          } else if (type === 'specialNotes') {
            setData({
              ...data,
              preferences: { ...data.preferences, specialNotes: null },
            });
          } else if (type === 'cuisine') {
            setData({
              ...data,
              preferences: { ...data.preferences, cuisine: null },
            });
          } else if (type === 'feedback' && value) {
            const fId = Number(value);
            setData({
              ...data,
              likedFoods: data.likedFoods.filter((f) => f.id !== fId),
              dislikedFoods: data.dislikedFoods.filter((f) => f.id !== fId),
            });
          }
        }
      }
    } catch {
      toast.error(LABELS.UI.AI_MEMORY_TAB.DELETE_FAILED);
    } finally {
      setDeletingKey(null);
    }
  };

  const handleClearAll = async () => {
    setIsClearingAll(true);
    try {
      await aiService.clearAiMemory();
      toast.success(LABELS.SETTINGS.AI_MEMORY.TOAST_CLEAR_SUCCESS);
      setShowClearConfirm(false);
      setData({
        preferences: {
          allergies: [],
          dislikes: [],
          persona: null,
          specialNotes: null,
          cuisine: null,
        },
        likedFoods: [],
        dislikedFoods: [],
      });
    } catch {
      toast.error(LABELS.UI.AI_MEMORY_TAB.CLEAR_FAILED);
    } finally {
      setIsClearingAll(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <Loader2 className="animate-spin text-primary-ink" size={32} />
        <p className="text-sm font-bold text-gray-500 dark:text-slate-400">
          {LABELS.UI.AI_MEMORY_TAB.LOADING}
        </p>
      </div>
    );
  }

  const rawPrefs = data?.preferences;
  const prefs = {
    allergies: normalizePreferenceList(rawPrefs?.allergies),
    dislikes: normalizePreferenceList(rawPrefs?.dislikes),
    persona: rawPrefs?.persona || null,
    specialNotes: rawPrefs?.specialNotes || null,
    cuisine: rawPrefs?.cuisine || null,
  };

  const hasAnyData =
    prefs.allergies.length > 0 ||
    prefs.dislikes.length > 0 ||
    Boolean(prefs.persona) ||
    Boolean(prefs.specialNotes) ||
    Boolean(prefs.cuisine) ||
    (data?.likedFoods?.length || 0) > 0 ||
    (data?.dislikedFoods?.length || 0) > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-gradient-to-br from-orange-500 to-amber-500 text-white rounded-xl shadow-md">
              <Brain size={22} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                {LABELS.SETTINGS.AI_MEMORY.TITLE}
              </h3>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                {LABELS.SETTINGS.AI_MEMORY.SUBTITLE}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchMemory}
            className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-slate-300"
          >
            <RefreshCw size={14} />
            {LABELS.UI.AI_MEMORY_TAB.REFRESH}
          </Button>

          {hasAnyData && (
            <Button
              variant="none"
              size="sm"
              onClick={() => setShowClearConfirm(true)}
              className="flex items-center gap-1.5 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-900/40 dark:text-red-400 px-3 py-1.5 rounded-xl transition-all"
            >
              <Trash2 size={14} />
              {LABELS.SETTINGS.AI_MEMORY.CLEAR_ALL_BTN}
            </Button>
          )}
        </div>
      </div>

      {/* Prominent Informational Alert Banner: Explain Autonomous Learning & Read-Only / Delete-Only Policy */}
      <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/40 text-amber-900 dark:text-amber-200 flex gap-3 text-xs leading-relaxed">
        <Info size={20} className="shrink-0 text-amber-700 dark:text-amber-400 mt-0.5" />
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
            <span>{LABELS.SETTINGS.AI_MEMORY.NOTICE_TITLE}</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-amber-200/70 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-extrabold">
              <Lock size={10} /> {LABELS.UI.AI_MEMORY_TAB.VIEW_DELETE_ONLY}
            </span>
          </div>
          <p className="text-amber-700 dark:text-amber-300/90">
            {LABELS.SETTINGS.AI_MEMORY.NOTICE_DESC}
          </p>
        </div>
      </div>

      {!hasAnyData ? (
        <div className="py-14 text-center border-2 border-dashed border-gray-200 dark:border-slate-800 rounded-3xl p-6">
          <div className="w-14 h-14 mx-auto mb-3 bg-gray-100 dark:bg-slate-800 rounded-full flex items-center justify-center text-2xl">
            🧠
          </div>
          <h4 className="text-sm font-bold text-gray-700 dark:text-slate-300 mb-1">
            {LABELS.UI.AI_MEMORY_TAB.EMPTY_TITLE}
          </h4>
          <p className="text-xs text-gray-400 dark:text-gray-500 max-w-md mx-auto">
            {LABELS.UI.AI_MEMORY_TAB.EMPTY_DESC}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. Dị ứng thực phẩm (Bắt buộc tránh tuyệt đối) */}
          <section className="p-5 rounded-2xl border border-red-100 dark:border-red-950/40 bg-gradient-to-b from-red-50/20 to-transparent dark:from-red-950/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-bold text-sm">
                <AlertOctagon size={18} />
                <span>{LABELS.SETTINGS.AI_MEMORY.SECTIONS.ALLERGIES}</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300">
                  {prefs.allergies.length}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              {LABELS.SETTINGS.AI_MEMORY.SECTIONS.ALLERGIES_DESC}
            </p>

            {prefs.allergies.length === 0 ? (
              <p className="text-xs italic text-gray-400 dark:text-slate-400 py-1">
                {LABELS.SETTINGS.AI_MEMORY.EMPTY_ALLERGIES}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 pt-1">
                <AnimatePresence>
                  {prefs.allergies.map((allergy) => {
                    const isDeleting = deletingKey === `allergy-${allergy}`;
                    const info = parseAllergyDisplay(allergy);
                    return (
                      <motion.div
                        key={allergy}
                        layout
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="inline-flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 px-3 py-1.5 rounded-xl bg-red-100/80 dark:bg-red-900/40 text-red-700 dark:text-red-300 text-xs border border-red-200/80 dark:border-red-800/60 shadow-sm"
                      >
                        <div className="flex items-center gap-1.5 font-bold">
                          <span>🚫 {info.label}</span>
                        </div>
                        {info.crossReaction && (
                          <span className="text-[10px] font-semibold text-red-600/90 dark:text-red-300/80 bg-red-200/60 dark:bg-red-950/60 px-2 py-0.5 rounded-md">
                            {info.crossReaction}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteItem('allergy', allergy)}
                          disabled={isDeleting}
                          title={LABELS.UI.AI_MEMORY_TAB.REMOVE_ALLERGY(info.label)}
                          className="hover:bg-red-200 dark:hover:bg-red-800 p-0.5 rounded-md transition-colors text-red-600 dark:text-red-400 self-end sm:self-center ml-auto sm:ml-1"
                        >
                          {isDeleting ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <span className="font-bold text-xs leading-none">✕</span>
                          )}
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>

          {/* 2. Khẩu vị kiêng / Không thích (Dislikes) */}
          <section className="p-5 rounded-2xl border border-amber-100 dark:border-amber-950/40 bg-gradient-to-b from-amber-50/20 to-transparent dark:from-amber-950/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-bold text-sm">
                <ShieldAlert size={18} />
                <span>{LABELS.SETTINGS.AI_MEMORY.SECTIONS.DISLIKES}</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
                  {prefs.dislikes.length}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              {LABELS.SETTINGS.AI_MEMORY.SECTIONS.DISLIKES_DESC}
            </p>

            {prefs.dislikes.length === 0 ? (
              <p className="text-xs italic text-gray-400 dark:text-slate-400 py-1">
                {LABELS.SETTINGS.AI_MEMORY.EMPTY_DISLIKES}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 pt-1">
                <AnimatePresence>
                  {prefs.dislikes.map((dislike) => {
                    const isDeleting = deletingKey === `dislike-${dislike}`;
                    return (
                      <motion.div
                        key={dislike}
                        layout
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-100/80 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 text-xs font-bold border border-amber-200/80 dark:border-amber-800/60 shadow-sm"
                      >
                        <span>{LABELS.UI.AI_MEMORY_TAB.DISLIKE} {dislike}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem('dislike', dislike)}
                          disabled={isDeleting}
                          title={LABELS.UI.AI_MEMORY_TAB.REMOVE_DISLIKE(dislike)}
                          className="hover:bg-amber-200 dark:hover:bg-amber-800 p-0.5 rounded-md transition-colors text-amber-700 dark:text-amber-400"
                        >
                          {isDeleting ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <span className="font-bold text-xs leading-none">✕</span>
                          )}
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>

          {/* 3. Đối tượng & Phong cách ẩm thực (Persona) */}
          <section className="p-5 rounded-2xl border border-indigo-100 dark:border-indigo-950/40 bg-gradient-to-b from-indigo-50/20 to-transparent dark:from-indigo-950/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 font-bold text-sm">
                <Sparkles size={18} />
                <span>{LABELS.SETTINGS.AI_MEMORY.SECTIONS.PERSONA}</span>
              </div>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              {LABELS.SETTINGS.AI_MEMORY.SECTIONS.PERSONA_DESC}
            </p>

            {!prefs.persona ? (
              <p className="text-xs italic text-gray-400 dark:text-slate-400 py-1">
                {LABELS.SETTINGS.AI_MEMORY.EMPTY_PERSONA}
              </p>
            ) : (
              <div className="pt-1">
                {(() => {
                  const personaInfo = getPersonaLabels()[prefs.persona] || {
                    label: LABELS.UI.AI_MEMORY_TAB.PERSONA_STYLE(prefs.persona),
                    icon: '🎯',
                    desc: LABELS.UI.AI_MEMORY_TAB.PERSONA_DETECTED,
                  };
                  const isDeleting = deletingKey === 'persona';
                  return (
                    <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900/60 shadow-sm flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="text-2xl">{personaInfo.icon}</span>
                        <div>
                          <p className="text-xs font-bold text-indigo-900 dark:text-indigo-300">
                            {personaInfo.label}
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
                            {personaInfo.desc}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="none"
                        size="sm"
                        onClick={() => handleDeleteItem('persona', undefined, 'persona')}
                        disabled={isDeleting}
                        className="text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 px-2.5 py-1 rounded-lg flex items-center gap-1 shrink-0 font-semibold transition-all"
                      >
                        {isDeleting ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Trash2 size={12} />
                        )}
                        {LABELS.UI.AI_MEMORY_TAB.REMOVE_PERSONA}
                      </Button>
                    </div>
                  );
                })()}
              </div>
            )}
          </section>

          {/* 4. Ghi chú & Thể trạng đặc biệt (Special Notes) */}
          <section className="p-5 rounded-2xl border border-teal-100 dark:border-teal-950/40 bg-gradient-to-b from-teal-50/20 to-transparent dark:from-teal-950/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-teal-700 dark:text-teal-400 font-bold text-sm">
                <Info size={18} />
                <span>{LABELS.SETTINGS.AI_MEMORY.SECTIONS.SPECIAL_NOTES}</span>
              </div>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              {LABELS.SETTINGS.AI_MEMORY.SECTIONS.SPECIAL_NOTES_DESC}
            </p>

            {!prefs.specialNotes ? (
              <p className="text-xs italic text-gray-400 dark:text-slate-400 py-1">
                {LABELS.SETTINGS.AI_MEMORY.EMPTY_NOTES}
              </p>
            ) : (
              <div className="pt-1">
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-900/60 shadow-sm flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-gray-700 dark:text-slate-200">
                    &ldquo;{prefs.specialNotes}&rdquo;
                  </p>
                  <Button
                    variant="none"
                    size="sm"
                    onClick={() => handleDeleteItem('specialNotes', undefined, 'specialNotes')}
                    disabled={deletingKey === 'specialNotes'}
                    className="text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 px-2 py-1 rounded-lg flex items-center gap-1 shrink-0 transition-all"
                  >
                    {deletingKey === 'specialNotes' ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Trash2 size={12} />
                    )}
                    {LABELS.UI.AI_MEMORY_TAB.DELETE}
                  </Button>
                </div>
              </div>
            )}
          </section>

          {/* 5. Món ăn đã thích & Món đã bỏ qua từ gợi ý AI */}
          {((data?.likedFoods?.length || 0) > 0 || (data?.dislikedFoods?.length || 0) > 0) && (
            <section className="p-5 rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <h4 className="text-sm font-bold text-gray-800 dark:text-white flex items-center gap-2">
                <span>{LABELS.UI.AI_MEMORY_TAB.LEARNED_FOODS}</span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Liked Foods */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <Heart size={14} className="fill-emerald-500 text-emerald-500" />
                    <span>{LABELS.UI.AI_MEMORY_TAB.LIKED}{data?.likedFoods?.length || 0})</span>
                  </p>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {data?.likedFoods.map((f) => {
                      const isDeleting = deletingKey === `feedback-${f.id}`;
                      return (
                        <div
                          key={f.id}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-gray-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-800/40 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 relative bg-gray-100">
                              <SafeImage
                                src={getValidImageUrl(f.image)}
                                alt={f.name}
                                fill
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-gray-800 dark:text-white truncate">
                                {f.name}
                              </p>
                              <p className="text-[10px] text-gray-500 dark:text-slate-400">
                                {formatCurrency(f.price)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem('feedback', f.id, `feedback-${f.id}`)}
                            disabled={isDeleting}
                            className="p-1.5 text-gray-400 hover:text-red-500 transition-colors shrink-0"
                            title={LABELS.UI.AI_MEMORY_TAB.REMOVE_LIKED}
                          >
                            {isDeleting ? (
                              <Loader2 size={13} className="animate-spin text-red-600 dark:text-rose-400" />
                            ) : (
                              <Trash2 size={13} />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Disliked Foods */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-gray-500 dark:text-slate-400 flex items-center gap-1.5">
                    <ThumbsDown size={14} />
                    <span>{LABELS.UI.AI_MEMORY_TAB.SKIPPED}{data?.dislikedFoods?.length || 0})</span>
                  </p>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {data?.dislikedFoods.map((f) => {
                      const isDeleting = deletingKey === `feedback-${f.id}`;
                      return (
                        <div
                          key={f.id}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-gray-100 dark:border-slate-800 hover:border-gray-300 dark:hover:border-slate-700 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 relative bg-gray-100">
                              <SafeImage
                                src={getValidImageUrl(f.image)}
                                alt={f.name}
                                fill
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-gray-800 dark:text-white truncate">
                                {f.name}
                              </p>
                              <p className="text-[10px] text-gray-500 dark:text-slate-400">
                                {formatCurrency(f.price)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem('feedback', f.id, `feedback-${f.id}`)}
                            disabled={isDeleting}
                            className="p-1.5 text-gray-400 hover:text-red-500 transition-colors shrink-0"
                            title={LABELS.UI.AI_MEMORY_TAB.REMOVE_SKIPPED}
                          >
                            {isDeleting ? (
                              <Loader2 size={13} className="animate-spin text-red-600 dark:text-rose-400" />
                            ) : (
                              <Trash2 size={13} />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Confirm Clear All Modal */}
      <ConfirmModal
        isOpen={showClearConfirm}
        title={LABELS.SETTINGS.AI_MEMORY.CLEAR_CONFIRM_TITLE}
        message={LABELS.SETTINGS.AI_MEMORY.CLEAR_CONFIRM_DESC}
        confirmText={
          isClearingAll ? LABELS.UI.AI_MEMORY_TAB.DELETING : LABELS.SETTINGS.AI_MEMORY.CLEAR_ALL_BTN
        }
        cancelText={LABELS.COMMON.CANCEL}
        onConfirm={handleClearAll}
        onCancel={() => setShowClearConfirm(false)}
        variant="danger"
      />
    </div>
  );
};
