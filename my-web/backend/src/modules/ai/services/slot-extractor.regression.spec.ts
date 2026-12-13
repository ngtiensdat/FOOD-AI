import { ConfigService } from '@nestjs/config';
import { SlotExtractorService } from './slot-extractor.service';
import { hasPhrase, mentionsPregnancy } from '../utils/vi-match';

// Các lỗi phát hiện khi đánh giá bộ bóc tách trên câu hỏi thật (13/12/2026)
describe('SlotExtractorService: lỗi so chuỗi tiếng Việt', () => {
  const service = new SlotExtractorService({
    get: () => undefined,
  } as unknown as ConfigService);
  const slots = (q: string) => service.extractSlotsLocally(q);

  it.each([
    'Quán này mở cửa đến mấy giờ',
    'Quán cháo sườn Ngô Huyện còn mở cửa không',
    'Cho mình một bát canh bầu nấu tôm',
    'Phở cuốn chỗ nào ngon',
    'Đi ăn sau sinh nhật bạn',
  ])('không coi là mang thai: %s', (q) => {
    expect(slots(q).persona).not.toBe('PREGNANT');
    expect(mentionsPregnancy(q)).toBe(false);
  });

  it.each([
    'Mình đang mang thai 5 tháng nên ăn gì',
    'minh dang co bau an gi',
    'Tôi bầu 3 tháng',
    'Món lợi sữa cho mẹ bỉm',
    'Vừa sinh xong đang ở cữ',
  ])('vẫn nhận ra thai sản: %s', (q) => {
    expect(slots(q).persona).toBe('PREGNANT');
  });

  it('không hiểu "bò" là "bồ"', () => {
    expect(slots('Cho tôi bát phở bò gần đây').companion).toBeUndefined();
    expect(slots('Tôi ăn thịt bò để giảm cân').persona).toBe('WEIGHT_LOSS');
    expect(slots('Đi ăn với bồ').companion).toBe('DATE');
  });

  it.each([
    ['không cay', 'cay'],
    ['Không ăn được cay thì chọn gì', 'cay'],
    ['ăn gì không dầu mỡ', 'dầu mỡ'],
    ['đừng cho đá vào sinh tố', 'đá'],
    ['cho tô hủ tiếu không hành', 'hành'],
  ])('nhận món kiêng trong "%s"', (q, dislike) => {
    expect(slots(q).dislikes).toContain(dislike);
  });

  it('không coi "bò né" là né món', () => {
    expect(slots('Tìm quán bò né ngon').dislikes).toBeUndefined();
  });

  it.each([
    ['dưới 300 calo', undefined],
    ['quán cách đây tầm 3 km', undefined],
    ['nấu trong khoảng 30 phút', undefined],
    ['chỉ có đúng 25k', 25000],
    ['trà chanh 20 đến 30 nghìn', 30000],
    ['tầm 50 đến 70 cành', 70000],
    ['quan bun dau duoi 60k', 60000],
  ])('ngân sách của "%s" là %s', (q, budget) => {
    expect(slots(q).budget).toBe(budget);
  });

  it.each([
    ['Địa chỉ quán Bún Ốc Bà Lương ở đâu', 'bún ốc'],
    ['Cháo gà cho người đang ốm', 'cháo gà'],
    ['quan bun dau mam tom', 'bún đậu'],
    ['Cơm rang dưa bò gần đây', 'cơm rang'],
  ])('nhận đúng món trong "%s"', (q, dish) => {
    expect(slots(q).cuisineType).toBe(dish);
  });

  it.each([
    'Ăn gì nhẹ bụng buổi sáng',
    'Đói bụng cồn cào muốn ăn no nê',
    'Tư vấn món ăn cho mẹ bỉm sữa',
  ])('không bịa tên món từ "%s"', (q) => {
    expect(slots(q).cuisineType).toBeUndefined();
  });

  it('khớp cụm từ theo nguyên từ', () => {
    expect(hasPhrase('mở cửa', ['ở cữ'])).toBe(false);
    expect(hasPhrase('đang o cu', ['ở cữ'])).toBe(true);
  });
  // Dị ứng liên quan an toàn: không được bỏ sót khi câu kết thúc bằng câu hỏi
  it.each([
    ['Tôi dị ứng hải sản, nên ăn gì', ['hải sản']],
    ['Tôi bị dị ứng tôm nên ăn gì?', ['tôm']],
    ['Mình bị dị ứng lạc, gợi ý món tráng miệng', ['lạc']],
    ['Con người ta dị ứng trứng là tôi, có món nào an toàn', ['trứng']],
    ['Tôi bị dị ứng tôm và cua biển', ['tôm', 'cua biển']],
    ['dị ứng tôm, cua, đậu phộng thì ăn được gì', ['tôm', 'cua', 'đậu phộng']],
    ['Mình dị ứng với sữa bò có quán nào hợp không', ['sữa bò']],
    ['toi di ung tom, an gi duoc', ['tom']],
  ])('nhận dị ứng trong "%s"', (q, allergies) => {
    expect(slots(q).allergies).toEqual(allergies);
  });

  it.each([
    'tôi dị ứng gì vậy',
    'tôi có dị ứng gì không',
    'bạn nhớ tôi dị ứng những gì',
    'món này có gây dị ứng không',
  ])('câu hỏi về dị ứng không tạo dị ứng mới: %s', (q) => {
    expect(slots(q).allergies).toBeUndefined();
  });
});
