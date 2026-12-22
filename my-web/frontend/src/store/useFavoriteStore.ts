// Mục đích: Lưu tập id các món người dùng đã thả tim, dùng chung cho mọi thẻ món (trang chủ, khám phá...).
// Lý do: Các API danh sách món được cache chung cho mọi người nên không trả trạng thái "đã thích" theo từng user;
// store này nạp riêng danh sách đó một lần sau khi đăng nhập để tim vẫn hiện đúng khi tải lại trang.
import { create } from 'zustand';
import { foodService } from '@/services/food.service';

interface FavoriteState {
  ids: Set<number>;
  /** Id của user mà `ids` đang thuộc về; null khi chưa nạp. */
  loadedFor: number | string | null;
  load: (_userId: number | string) => Promise<void>;
  setFavorite: (_foodId: number, _isFavorite: boolean) => void;
  reset: () => void;
}

let inflight: Promise<void> | null = null;

export const useFavoriteStore = create<FavoriteState>()((set, get) => ({
  ids: new Set<number>(),
  loadedFor: null,
  load: async (userId) => {
    if (get().loadedFor === userId) return;
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        const foodIds = await foodService.getFavoriteIds();
        if (foodIds) set({ ids: new Set(foodIds), loadedFor: userId });
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  },
  setFavorite: (foodId, isFavorite) => {
    const next = new Set(get().ids);
    if (isFavorite) next.add(foodId);
    else next.delete(foodId);
    set({ ids: next });
  },
  reset: () => set({ ids: new Set<number>(), loadedFor: null }),
}));
