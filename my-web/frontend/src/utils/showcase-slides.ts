/**
 * Nội dung tự động của khung ảnh trang chủ, dùng chung cho trang chủ và tab admin.
 */
import { LABELS } from '@/constants/labels';
import { ShowcaseSlide } from '@/services/showcase.service';
import { FoodCardData } from '@/components/features/food/FoodCard';
import { Restaurant } from '@/types/restaurant';

const MAX_FOOD_SLIDES = 2;
export const MASCOT_IMAGE = '/chibi linh vật/xin chào.png';

export type AutomaticSlide = ShowcaseSlide & { food?: FoodCardData };

export function buildAutomaticSlides(foods: FoodCardData[], restaurants: Restaurant[]): AutomaticSlide[] {
  const foodSlides: AutomaticSlide[] = foods
    .filter((food) => food.image)
    .slice(0, MAX_FOOD_SLIDES)
    .map((food) => {
      const restaurantId = (food.restaurantId ?? (food.restaurant as { id?: number } | null)?.id) as number | undefined;
      return {
        image: food.image as string,
        tag: LABELS.HERO.SHOWCASE.FOOD_TAG,
        title: food.name,
        subtitle: food.restaurant?.name || food.restaurantName,
        link: restaurantId ? `/restaurant/${restaurantId}` : '',
        food,
      };
    });

  const restaurant = restaurants.find((item) => item.profile?.coverImage);
  const restaurantSlide: AutomaticSlide[] = restaurant
    ? [{
        image: restaurant.profile?.coverImage as string,
        tag: LABELS.HERO.SHOWCASE.RESTAURANT_TAG,
        title: restaurant.name,
        subtitle: restaurant.address,
        link: `/restaurant/${restaurant.id}`,
      }]
    : [];

  return [
    ...foodSlides,
    ...restaurantSlide,
    {
      image: MASCOT_IMAGE,
      tag: LABELS.HERO.SHOWCASE.ASSISTANT_TAG,
      title: LABELS.HERO.SHOWCASE.ASSISTANT_TITLE,
      subtitle: LABELS.HERO.SHOWCASE.ASSISTANT_SUBTITLE,
      link: 'chat',
    },
  ];
}
