import { normalizeSearchText, searchWords } from './food-search.util';

describe('normalizeSearchText', () => {
  it.each([
    ['Mỳ tôm', 'mi tom'],
    ['mì tôm', 'mi tom'],
    ['MÌ TÔM', 'mi tom'],
    ['  Phở   bò  ', 'pho bo'],
    ['Đậu phụ', 'dau phu'],
    ['Bún bò Huế!', 'bun bo hue'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeSearchText(input)).toBe(expected);
  });

  it('only maps whole-word spelling variants', () => {
    expect(normalizeSearchText('mỳ ý')).toBe('mi y');
    expect(normalizeSearchText('Mỹ Tho')).toBe('mi tho');
    expect(normalizeSearchText('myanmar')).toBe('myanmar');
  });

  it('returns empty text for empty input', () => {
    expect(normalizeSearchText(undefined)).toBe('');
    expect(normalizeSearchText('  ')).toBe('');
  });
});

describe('searchWords', () => {
  it('drops one-letter words and duplicates', () => {
    expect(searchWords('mì ý và mì tôm')).toEqual(['mi', 'va', 'tom']);
  });
});
