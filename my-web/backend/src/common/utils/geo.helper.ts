// Mục đích file này để làm gì: Tính khoảng cách giữa hai tọa độ GPS theo công thức Haversine.
// Các file khác hay file này có ý nghĩa như nào: Được FoodRetrievalService dùng khi chấm điểm cự ly món ăn.
// Các chức năng đặc biệt: Bán kính Trái Đất R = 6371 km.
// Kiến thức, Design Pattern, nguyên tắc (SOLID, OOP...) đang được áp dụng trong file: Pure Function, DRY.
// Các biến, hàm đặc biệt trong file: EARTH_RADIUS_KM, haversineKm().

export const EARTH_RADIUS_KM = 6371;

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}
