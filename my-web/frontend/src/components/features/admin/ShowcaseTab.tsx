/**
 * Mục đích file này để làm gì: Tab admin chỉnh khung ảnh trượt bên phải trang chủ.
 * Các file khác hay file này có ý nghĩa như nào: Được mở từ trang Admin; HeroShowcase đọc cùng dữ liệu qua showcaseService.
 * Các chức năng đặc biệt: Xem trước như trang chủ, chọn món/quán thay vì gõ tay, kéo thả đổi thứ tự. Để trống thì tự chọn.
 */
'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Repeat, Trash2 } from 'lucide-react';
import { Button } from '@/components/base/Button';
import { SafeImage } from '@/components/base/SafeImage';
import { ShowcasePicker } from './ShowcasePicker';
import { mediaService } from '@/services/media.service';
import { showcaseService, ShowcaseSlide, MAX_SHOWCASE_SLIDES } from '@/services/showcase.service';
import { useHomeData } from '@/hooks/useHomeData';
import { buildAutomaticSlides, MASCOT_IMAGE } from '@/utils/showcase-slides';
import { FoodCardData } from '@/components/features/food/FoodCard';
import { toast } from '@/store/useToastStore';
import { LABELS } from '@/constants/labels';

const DEFAULT_CITY = 'Hà Nội';
const INPUT_CLASS = 'form-input rounded-xl px-3 py-2 text-sm w-full';

export const ShowcaseTab = () => {
  // Cùng nguồn dữ liệu và vị trí mặc định với trang chủ
  const { recommendedFoods, nearbyRestaurants } = useHomeData(DEFAULT_CITY, '');
  const [saved, setSaved] = useState<ShowcaseSlide[]>([]);
  const [draft, setDraft] = useState<ShowcaseSlide[] | null>(null);
  const [selected, setSelected] = useState(0);
  const [pickerFor, setPickerFor] = useState<number | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [isBusy, setIsBusy] = useState(true);

  useEffect(() => {
    showcaseService.getSlides().then((data) => {
      setSaved(data);
      setIsBusy(false);
    });
  }, []);

  const automatic: ShowcaseSlide[] = buildAutomaticSlides(
    recommendedFoods as unknown as FoodCardData[],
    nearbyRestaurants,
  ).map(({ image, tag, title, subtitle, link }) => ({ image, tag, title, subtitle, link }));
  const isDirty = draft !== null;
  const slides = draft ?? (saved.length ? saved : automatic);
  const index = Math.min(selected, slides.length - 1);
  const current = slides[index] as ShowcaseSlide | undefined;

  const change = (next: ShowcaseSlide[]) => setDraft(next);
  const update = (patch: Partial<ShowcaseSlide>) =>
    change(slides.map((slide, i) => (i === index ? { ...slide, ...patch } : slide)));

  const place = (position: number, slide: ShowcaseSlide) => {
    const next = [...slides];
    next[position] = slide;
    change(next);
    setSelected(position);
    setPickerFor(null);
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= slides.length || from === to) return;
    const next = [...slides];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
    setSelected(to);
  };

  const upload = async (position: number, file: File) => {
    setIsBusy(true);
    try {
      const image = await mediaService.uploadCover(file);
      const old = slides[position];
      place(position, old ? { ...old, image } : { image, title: file.name.replace(/\.[^.]+$/, ''), link: '' });
    } catch {
      toast.error(LABELS.SHOWCASE_ADMIN.UPLOAD_ERROR);
    } finally {
      setIsBusy(false);
    }
  };

  const save = async (next: ShowcaseSlide[]) => {
    if (next.some((slide) => !slide.title.trim())) {
      toast.error(LABELS.SHOWCASE_ADMIN.MISSING);
      return;
    }
    setIsBusy(true);
    try {
      await showcaseService.saveSlides(next);
      setSaved(next);
      setDraft(null);
      toast.success(LABELS.SHOWCASE_ADMIN.SAVED);
    } catch {
      toast.error(LABELS.SHOWCASE_ADMIN.SAVE_ERROR);
    } finally {
      setIsBusy(false);
    }
  };

  const linkOptions = [
    { value: '', label: LABELS.SHOWCASE_ADMIN.LINK_NONE },
    { value: 'chat', label: LABELS.SHOWCASE_ADMIN.LINK_CHAT },
    { value: '/explore', label: LABELS.SHOWCASE_ADMIN.LINK_EXPLORE },
    { value: '/?tab=offers', label: LABELS.SHOWCASE_ADMIN.LINK_OFFERS },
  ];
  const isRestaurantLink = current?.link?.startsWith('/restaurant/');

  return (
    <div className="max-w-4xl space-y-4 pb-24">
      <div>
        <h2 className="text-h2 text-gray-900">{LABELS.SHOWCASE_ADMIN.TITLE}</h2>
        <p className="text-small text-gray-500 mt-1">{LABELS.SHOWCASE_ADMIN.HELP}</p>
        {!isDirty && !saved.length && <p className="text-small font-bold text-primary-ink mt-1">{LABELS.SHOWCASE_ADMIN.AUTOMATIC}</p>}
      </div>

      {/* 4 ô theo thứ tự hiển thị */}
      <div className="grid grid-cols-4 gap-3">
        {Array.from({ length: MAX_SHOWCASE_SLIDES }, (_, i) => {
          const slide = slides[i];
          return slide ? (
            <button
              key={i}
              type="button"
              draggable
              onDragStart={() => setDragged(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => dragged !== null && move(dragged, i)}
              onClick={() => { setSelected(i); setPickerFor(null); }}
              className={`relative h-24 rounded-xl overflow-hidden border-2 cursor-pointer bg-orange-50 dark:bg-slate-900 ${i === index ? 'border-primary' : 'border-transparent'}`}
            >
              <SafeImage src={slide.image} alt={slide.title} fill sizes="220px" className={slide.image === MASCOT_IMAGE ? 'object-contain p-1' : 'object-cover'} />
              <span className="absolute inset-x-0 bottom-0 bg-black/65 text-white text-[11px] font-bold px-2 py-1 truncate">{i + 1}. {slide.title}</span>
            </button>
          ) : (
            <button
              key={i}
              type="button"
              disabled={i !== slides.length}
              onClick={() => setPickerFor(i)}
              className="h-24 rounded-xl border-2 border-dashed border-gray-300 dark:border-slate-700 flex flex-col items-center justify-center gap-1 text-small font-bold text-gray-500 cursor-pointer disabled:opacity-40"
            >
              <Plus size={18} /> {LABELS.SHOWCASE_ADMIN.ADD}
            </button>
          );
        })}
      </div>

      {pickerFor !== null && (
        <ShowcasePicker
          onPick={(slide) => place(pickerFor, slide)}
          onUpload={(file) => upload(pickerFor, file)}
          onClose={() => setPickerFor(null)}
        />
      )}

      {current && pickerFor === null && (
        <div className="grid md:grid-cols-2 gap-4">
          {/* Xem trước, thả ảnh vào đây để đổi ảnh */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file) upload(index, file); }}
            className="relative h-72 rounded-3xl overflow-hidden shadow-xl bg-orange-50 dark:bg-slate-900"
          >
            <SafeImage src={current.image} alt={current.title} fill sizes="450px" className={current.image === MASCOT_IMAGE ? 'object-contain p-8 pb-24' : 'object-cover'} />
            <span className="absolute inset-x-0 bottom-0 block bg-gradient-to-t from-black/80 via-black/50 to-transparent px-5 pt-14 pb-5 text-white">
              {current.tag && <span className="inline-block rounded-full bg-orange-700 px-3 py-1 text-xs font-bold mb-2">{current.tag}</span>}
              <span className="block text-lg font-black truncate">{current.title}</span>
              {current.subtitle && <span className="block text-sm text-white/80 truncate">{current.subtitle}</span>}
            </span>
          </div>

          <div className="space-y-2">
            <label className="block">
              <span className="text-xs font-bold text-gray-500">{LABELS.SHOWCASE_ADMIN.FIELDS.title}</span>
              <input value={current.title} maxLength={80} onChange={(e) => update({ title: e.target.value })} className={INPUT_CLASS} />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-gray-500">{LABELS.SHOWCASE_ADMIN.FIELDS.subtitle}</span>
              <input value={current.subtitle ?? ''} maxLength={120} onChange={(e) => update({ subtitle: e.target.value })} className={INPUT_CLASS} />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-gray-500">{LABELS.SHOWCASE_ADMIN.FIELDS.tag}</span>
              <input value={current.tag ?? ''} maxLength={30} onChange={(e) => update({ tag: e.target.value })} className={INPUT_CLASS} />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-gray-500">{LABELS.SHOWCASE_ADMIN.FIELDS.link}</span>
              <select value={current.link ?? ''} onChange={(e) => update({ link: e.target.value })} className={INPUT_CLASS}>
                {isRestaurantLink && <option value={current.link}>{LABELS.SHOWCASE_ADMIN.LINK_RESTAURANT}</option>}
                {linkOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-2 pt-2">
              <Button type="button" variant="none" size="none" onClick={() => setPickerFor(index)} className="px-3 py-2 rounded-xl border border-gray-200 text-small font-bold flex items-center gap-1.5">
                <Repeat size={14} /> {LABELS.SHOWCASE_ADMIN.REPLACE}
              </Button>
              <Button type="button" variant="none" size="none" disabled={index === 0} onClick={() => move(index, index - 1)} aria-label={LABELS.SHOWCASE_ADMIN.UP} className="p-2 rounded-lg disabled:opacity-30">
                <ArrowLeft size={16} />
              </Button>
              <Button type="button" variant="none" size="none" disabled={index === slides.length - 1} onClick={() => move(index, index + 1)} aria-label={LABELS.SHOWCASE_ADMIN.DOWN} className="p-2 rounded-lg disabled:opacity-30">
                <ArrowRight size={16} />
              </Button>
              <Button type="button" variant="none" size="none" disabled={slides.length === 1} onClick={() => change(slides.filter((_, i) => i !== index))} aria-label={LABELS.SHOWCASE_ADMIN.REMOVE} className="ml-auto p-2 rounded-lg text-red-600 dark:text-rose-400 disabled:opacity-30">
                <Trash2 size={16} />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Thanh lưu luôn nằm trong tầm mắt */}
      <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-lg">
        <span className="text-small font-bold text-gray-500 mr-auto">{isDirty ? LABELS.SHOWCASE_ADMIN.UNSAVED : LABELS.SHOWCASE_ADMIN.NO_CHANGE}</span>
        {saved.length > 0 && (
          <Button type="button" variant="none" size="none" disabled={isBusy} onClick={() => save([])} className="px-3 py-2 rounded-xl text-small font-bold text-gray-600">
            {LABELS.SHOWCASE_ADMIN.RESET}
          </Button>
        )}
        {isDirty && (
          <Button type="button" variant="none" size="none" onClick={() => { setDraft(null); setPickerFor(null); }} className="px-3 py-2 rounded-xl text-small font-bold text-gray-600">
            {LABELS.SHOWCASE_ADMIN.DISCARD}
          </Button>
        )}
        <Button type="button" onClick={() => save(slides)} disabled={!isDirty || isBusy} className="px-6 py-2 rounded-xl">
          {LABELS.SHOWCASE_ADMIN.SAVE}
        </Button>
      </div>
    </div>
  );
};
