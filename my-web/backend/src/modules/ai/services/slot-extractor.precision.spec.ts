import { ConfigService } from '@nestjs/config';
import { SlotExtractorService } from './slot-extractor.service';

describe('SlotExtractorService: bắt thiếu và bắt thừa', () => {
  const service = new SlotExtractorService({
    get: () => undefined,
  } as unknown as ConfigService);
  const slots = (q: string) => service.extractSlotsLocally(q);

  it.each([
    'Kiếm chỗ ăn rẻ quanh trường',
    'Tìm phòng ăn trưa cho công ty',
    'Ăn dưới 30k thôi',
    'Đọc bài văn của con',
  ])('không bịa tên món: %s', (q) => {
    expect(slots(q).cuisineType).toBeUndefined();
  });

  it.each([
    ['Cho ly trà đào', 'trà đào'],
    ['Tối nay đi ăn ốc', 'ốc'],
    ['Buffet hải sản chỗ nào', 'buffet'],
    ['Có há cảo không', 'há cảo'],
  ])('nhận ra món: %s', (q, dish) => {
    expect(slots(q).cuisineType).toBe(dish);
  });

  it('nhận kiêng tiêu nhưng không nhầm với khó tiêu', () => {
    expect(slots('Cháo không tiêu nhé').dislikes).toContain('tiêu');
    expect(slots('Ăn không tiêu thì nên ăn gì').dislikes).toBeUndefined();
  });

  it('không hiểu "duoi" (dưới) là "đuối"', () => {
    expect(slots('com duoi 50k').emotion).toBeUndefined();
    expect(slots('Đuối quá rồi').emotion).toBe('TIRED');
  });

  it('coi phòng ban là nhóm bạn', () => {
    expect(slots('Phòng ban đi liên hoan').companion).toBe('FRIENDS');
  });

  it('"cho con bú" là nói về chính người hỏi', () => {
    expect(slots('Mình đang cho con bú nên ăn gì').persona).toBe('PREGNANT');
  });
});
