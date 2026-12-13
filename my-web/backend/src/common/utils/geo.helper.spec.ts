import { haversineKm } from './geo.helper';

describe('haversineKm', () => {
  it('trả về 0 cho cùng một điểm', () => {
    expect(haversineKm(21.02, 105.85, 21.02, 105.85)).toBe(0);
  });

  it('tính đúng khoảng cách Hà Nội - TP.HCM', () => {
    expect(haversineKm(21.0285, 105.8542, 10.8231, 106.6297)).toBeCloseTo(
      1137.8,
      -1,
    );
  });
});
