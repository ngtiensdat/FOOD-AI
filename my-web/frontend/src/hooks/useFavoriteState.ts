// Mục đích: Trạng thái tim của một thẻ món, lấy từ danh sách yêu thích đã lưu của user đang đăng nhập.
// Dùng trong FoodCard và ExploreFoodCard để tim không bị mất khi tải lại trang.
import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useFavoriteStore } from '@/store/useFavoriteStore';

export function useFavoriteState(foodId: number | string | undefined, fallback: boolean) {
  const userId = useAuthStore((s) => s.user?.id);
  const loadedFor = useFavoriteStore((s) => s.loadedFor);
  const load = useFavoriteStore((s) => s.load);
  const reset = useFavoriteStore((s) => s.reset);
  const setFavorite = useFavoriteStore((s) => s.setFavorite);
  const isInStore = useFavoriteStore((s) => s.ids.has(Number(foodId)));
  // Giá trị tạm khi chưa nạp được danh sách (khách hoặc API lỗi).
  const [localValue, setLocalValue] = useState<boolean | null>(null);

  useEffect(() => {
    if (userId !== undefined && userId !== null) {
      void load(userId);
    } else if (loadedFor !== null) {
      reset();
    }
  }, [userId, loadedFor, load, reset]);

  const isLoaded = userId !== undefined && userId !== null && loadedFor === userId;
  const isFavorite = isLoaded ? isInStore : (localValue ?? fallback);

  const setIsFavorite = (value: boolean) => {
    setLocalValue(value);
    if (foodId !== undefined) setFavorite(Number(foodId), value);
  };

  return [isFavorite, setIsFavorite] as const;
}
