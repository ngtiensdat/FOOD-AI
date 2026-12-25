import { containsDish, hasDishLookalikes } from './dish-match';

describe('containsDish', () => {
  it('"mì" không khớp bánh mì, bột mì', () => {
    expect(containsDish('Bánh mì pate trứng', 'mì')).toBe(false);
    expect(containsDish('Bánh Mì Chảo Sốt Vang', 'mì')).toBe(false);
    expect(containsDish('Bánh xèo vỏ bột mì giòn', 'mì')).toBe(false);
  });

  it('"mì" vẫn khớp các món mì thật', () => {
    expect(containsDish('Mì cay Hàn Quốc cấp 7', 'mì')).toBe(true);
    expect(containsDish('Mì Quảng gà', 'Mì')).toBe(true);
    expect(containsDish('Combo bánh mì và mì ý sốt bò', 'mì')).toBe(true);
  });

  it('tìm "bánh mì" vẫn ra bánh mì', () => {
    expect(containsDish('Bánh mì pate trứng', 'bánh mì')).toBe(true);
  });

  it('"kem" không khớp bánh kem', () => {
    expect(containsDish('Bánh kem dâu', 'kem')).toBe(false);
    expect(containsDish('Kem dừa Thái', 'kem')).toBe(true);
  });

  it('món không có cụm dễ nhầm thì giữ nguyên kiểu chứa chuỗi', () => {
    expect(containsDish('Bún chả gia truyền', 'bún')).toBe(true);
    expect(containsDish('Phở bò tái', 'bún')).toBe(false);
    expect(hasDishLookalikes('bún')).toBe(false);
    expect(hasDishLookalikes('Mì')).toBe(true);
  });
});
