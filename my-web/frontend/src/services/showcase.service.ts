import { apiClient } from '@/lib/api-client';

export interface ShowcaseSlide {
  image: string;
  title: string;
  tag?: string;
  subtitle?: string;
  /** Đường dẫn nội bộ, "chat" để mở trợ lý AI, hoặc để trống */
  link?: string;
}

export const MAX_SHOWCASE_SLIDES = 4;

export const showcaseService = {
  async getSlides(): Promise<ShowcaseSlide[]> {
    const slides = await apiClient.get('/showcase').catch(() => []);
    return Array.isArray(slides) ? slides : [];
  },
  async saveSlides(slides: ShowcaseSlide[]): Promise<ShowcaseSlide[]> {
    return apiClient.put('/showcase', { slides });
  },
};
