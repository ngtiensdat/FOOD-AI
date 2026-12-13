import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AI_PARAMETERS } from '../constants/ai-parameters.constant';
import {
  DialogueState,
  SlotExtractionResult,
} from '../interfaces/dialogue-state.interface';
import { AI_RULES } from '../constants/ai-rules.constant';
import { DISH_LEXICON } from '../constants/dish-lexicon.constant';
import {
  hasPhrase,
  mentionsPregnancy,
  stripDiacritics,
  viPhraseSource,
} from '../utils/vi-match';

const MONEY_UNIT = '(k|triệu|tr|nghìn|ngàn|cành|đồng|vnd|đ)(?![\\p{L}])';
// Con số đi kèm các đơn vị này không phải là tiền
const NON_MONEY_UNIT =
  /^\s*(?:calo|kcal|cal|km|m|g|gram|kg|người|phút|giờ|h|độ|tuổi|tháng|tuần|ngày|%|°)(?![\p{L}])/u;

// Cụm mở đầu bằng các từ này không phải tên món
const NON_DISH_STARTS = [
  'gì',
  'cái',
  'no',
  'cho',
  'người',
  'tăng',
  'nhẹ',
  'một',
  'để',
  'được',
  'sau',
  'cùng',
  'khi',
  'với',
  'của',
  'ở',
  'tại',
  'đồ',
  'chill',
  'keto',
  'thanh',
  'món',
  'quán',
  'rẻ',
  'phòng',
  'dưới',
  'trên',
  'khoảng',
  'tầm',
  'trưa',
  'sáng',
  'tối',
  'chiều',
  'kiêng',
  'mềm',
  'ít',
];

const ALLERGEN_STOP_WORDS = [
  'là',
  'thì',
  'nên',
  'có',
  'gợi ý',
  'tìm',
  'cho',
  'muốn',
  'cần',
  'ăn',
  'uống',
  'nhưng',
  'mà',
  'quán',
  'món nào',
  'được',
  'không',
  'gì',
  'những',
  'vậy',
  'thế',
  'nhé',
  'nha',
  'ạ',
  'đó',
  'lắm',
  'nặng',
  'bạn',
  'hãy',
  'giúp',
];

const AVOIDABLE_TASTES = [
  'cay',
  'hành',
  'tỏi',
  'ớt',
  'mặn',
  'ngọt',
  'chua',
  'béo',
  'dầu mỡ',
  'mỡ',
  'rau mùi',
  'rau thơm',
  'giá',
  'đá',
  'đường',
  'mì chính',
  'bột ngọt',
  'tiêu',
  'thịt bò',
  'đồ chiên',
  'nội tạng',
];

@Injectable()
export class SlotExtractorService {
  private readonly logger = new Logger(SlotExtractorService.name);

  constructor(private readonly configService: ConfigService) {}

  private getParam<T>(path: string, defaultValue: T): T {
    return this.configService.get<T>(`ai.${path}`) ?? defaultValue;
  }

  extractSlotsLocally(message: string): SlotExtractionResult {
    const localSlots: SlotExtractionResult = {};
    const msgLower = message.toLowerCase().trim();

    // 1. Trích xuất ngân sách tiếng Việt tinh chuẩn (Sửa lỗi 1.5 triệu và hỗ trợ toàn diện các ca biên)
    const budget = this.parseBudget(msgLower);
    if (budget !== undefined) {
      localSlots.budget = budget;
    }

    // 1.1. Trích xuất thông tin phủ định / những thứ KHÔNG THÍCH / KIÊNG (Dislikes)
    const dislikes = this.extractDislikes(msgLower);
    if (dislikes.length > 0) {
      localSlots.dislikes = dislikes;
    }

    // 1.2. Trích xuất DỊ ỨNG (Allergies)
    const allergies = this.extractAllergies(msgLower);
    if (allergies.length > 0) {
      localSlots.allergies = allergies;
    }

    // 1.3. Trích xuất PERSONA đặc thù (GYM, PREGNANT, VEGAN, STUDENT, WEIGHT_LOSS, WELLNESS, OFFICE)
    const persona = this.extractPersona(msgLower);
    if (persona) {
      localSlots.persona = persona;
    }

    // 2. Trích xuất khẩu vị/món ăn (cuisineType) - ĐÃ BẢO VỆ CHỐNG BẪY PHỦ ĐỊNH
    const cuisineType = this.extractCuisineType(msgLower);
    if (cuisineType) {
      const isDisliked = (localSlots.dislikes || []).some(
        (d) =>
          cuisineType.toLowerCase().includes(d.toLowerCase()) ||
          d.toLowerCase().includes(cuisineType.toLowerCase()),
      );
      const isAllergen = (localSlots.allergies || []).some(
        (a) =>
          cuisineType.toLowerCase().includes(a.toLowerCase()) ||
          a.toLowerCase().includes(cuisineType.toLowerCase()),
      );
      if (!isDisliked && !isAllergen) {
        localSlots.cuisineType = cuisineType;
      }
    }

    // 3. Trích xuất các thuộc tính khác sử dụng Synonym Dictionary & Fuzzy Matching
    const synonyms = this.getParam<typeof AI_PARAMETERS.SYNONYMS>(
      'synonyms',
      AI_PARAMETERS.SYNONYMS,
    );
    const companion = this.findFuzzySlot<
      'SINGLE' | 'FAMILY' | 'DATE' | 'FRIENDS'
    >(msgLower, synonyms.companion);
    if (companion) localSlots.companion = companion;

    const mobility = this.findFuzzySlot<'LAZY' | 'EXPLORE'>(
      msgLower,
      synonyms.mobility,
    );
    if (mobility) localSlots.mobility = mobility;

    const emotion = this.findFuzzySlot<'TIRED' | 'REWARD' | 'STRESSED'>(
      msgLower,
      synonyms.emotion,
    );
    if (emotion) localSlots.emotion = emotion;

    const category = this.findFuzzySlot<'DRINK' | 'FOOD'>(
      msgLower,
      synonyms.category,
    );
    if (category) localSlots.category = category;

    return localSlots;
  }

  parseBudget(text: string): number | undefined {
    const msgLower = text.normalize('NFC').toLowerCase().trim();
    const pattern = new RegExp(
      `(?<![\\d.,])(\\d[\\d.,]*)(?:\\s*(?:đến|tới|-)\\s*(\\d[\\d.,]*))?(?:\\s*${MONEY_UNIT})?`,
      'gu',
    );
    const keyword = /(?:dưới|tầm|khoảng|<|ngân sách)\s*$/u;

    for (const match of msgLower.matchAll(pattern)) {
      const [whole, first, second, unit = ''] = match;
      const start = match.index ?? 0;
      const after = msgLower.slice(start + whole.length);
      // Phải có đơn vị tiền, hoặc từ chỉ ngân sách đứng trước và không kèm đơn vị khác
      if (
        !unit &&
        (!keyword.test(msgLower.slice(0, start)) || NON_MONEY_UNIT.test(after))
      ) {
        continue;
      }
      // Khoảng giá "20 đến 30" lấy cận trên làm ngân sách tối đa
      const value = this.toVnd(second || first, unit);
      if (value !== undefined) return value;
    }
    return undefined;
  }

  private toVnd(raw: string, unit: string): number | undefined {
    const isMillion = unit === 'triệu' || unit === 'tr';
    const numStr =
      isMillion && /[.,]/.test(raw)
        ? raw.replace(/,/g, '.') // phần thập phân: "1,5 triệu"
        : raw.replace(/[.,]/g, ''); // phân cách hàng nghìn: "50.000"
    const val = parseFloat(numStr);
    if (isNaN(val)) return undefined;
    if (isMillion) return val * 1000000;
    if (['k', 'nghìn', 'ngàn', 'cành'].includes(unit) || val < 1000) {
      return val * 1000;
    }
    return val;
  }

  extractCuisineType(text: string): string | undefined {
    const msgLower = text.normalize('NFC').toLowerCase().trim();
    const dish = this.findDish(msgLower);
    if (dish) return dish;

    const triggersWithoutMon = AI_RULES.CUISINE_TRIGGERS.filter(
      (t) => t !== 'món',
    );
    const triggersPattern = triggersWithoutMon.join('|');
    const cuisineRegex = new RegExp(
      `(?<![\\p{L}])(?:${triggersPattern})\\s+([^,.\\s]+(?:\\s+[^,.\\s]+){0,2})`,
      'giu',
    );

    const noiseWords = this.getParam<string[]>(
      'noiseWords',
      AI_PARAMETERS.NOISE_WORDS,
    );
    const replacePattern = AI_RULES.CUISINE_TRIGGERS.join('|');
    const replaceRegex = new RegExp(`^(?:${replacePattern})\\s+`, 'i');

    let cuisineMatch: RegExpExecArray | null;
    while ((cuisineMatch = cuisineRegex.exec(msgLower)) !== null) {
      // Bỏ qua nếu vị trí khớp này bị tiền tố phủ định chi phối (ví dụ: "không thích", "đừng ăn", "ghét")
      if (this.isNegated(msgLower, cuisineMatch.index ?? 0)) {
        continue;
      }

      const extracted = cuisineMatch[1].trim();
      let filtered = extracted;

      // Loại bỏ các từ khóa nhiễu ở cuối
      for (const word of noiseWords) {
        const idx = filtered.indexOf(' ' + word);
        if (idx !== -1) {
          filtered = filtered.substring(0, idx);
        }
      }

      // Loại bỏ từ thừa ở đầu
      filtered = filtered.replace(replaceRegex, '').trim();

      if (
        filtered &&
        filtered.length > 2 &&
        !noiseWords.includes(filtered) &&
        !/\d/.test(filtered) &&
        !NON_DISH_STARTS.includes(filtered.split(/\s+/)[0])
      ) {
        return filtered;
      }
    }

    return undefined;
  }

  /** Món trong từ điển xuất hiện sớm nhất và không bị phủ định; trùng vị trí thì lấy cụm dài hơn. */
  private findDish(msgLower: string): string | undefined {
    let best: { index: number; length: number; name: string } | undefined;
    for (const name of DISH_LEXICON) {
      const regex = new RegExp(viPhraseSource(name), 'gu');
      for (const match of msgLower.matchAll(regex)) {
        const index = match.index ?? 0;
        if (this.isNegated(msgLower, index)) continue;
        if (
          !best ||
          index < best.index ||
          (index === best.index && match[0].length > best.length)
        ) {
          best = { index, length: match[0].length, name };
        }
        break;
      }
    }
    return best?.name;
  }

  isNegated(fullText: string, matchIndex: number): boolean {
    const textBefore = fullText
      .substring(Math.max(0, matchIndex - 30), matchIndex)
      .trim();
    const negationKeywords = [
      'không',
      'chẳng',
      'chả',
      'đừng',
      'né',
      'tránh',
      'ghét',
      'sợ',
      'kiêng',
      'dị ứng',
      'hổng',
      'ko',
      'k',
    ];
    return negationKeywords.some((neg) => {
      const regex = new RegExp(
        `(?:^|\\s)${neg}(?:\\s+(?:thích|muốn|ăn|uống|dùng|cho))?\\s*$`,
        'i',
      );
      return regex.test(textBefore);
    });
  }

  private isQuestionOrInterrogative(text: string): boolean {
    const clean = text.toLowerCase().trim();
    const questionPattern =
      /(?:dị ứng|kiêng|không ăn|không thích|ghét|sợ)\s+(?:ăn\s+|món\s+)?(?:gì|cái gì|những gì|thứ gì|món gì|chi|sao|thế nào)\b/i;
    const questionSuffix =
      /(?:dị ứng|kiêng|không ăn|không thích|ghét|sợ).*\b(?:gì|cái gì|những gì|chi|sao|thế nào|không|hả|nhỉ)(?:\s+(?:vậy|thế|nhỉ|hả|đó|ạ))?\s*[?]?$/i;
    const queryPattern =
      /^(?:tôi|mình|em)\s+(?:bị\s+)?(?:dị ứng|kiêng|không thích|ghét)\s+(?:gì|cái gì|những gì|chi)\b/i;
    return (
      questionPattern.test(clean) ||
      questionSuffix.test(clean) ||
      queryPattern.test(clean)
    );
  }

  private isQuestionWord(term: string): boolean {
    const clean = stripDiacritics(term.toLowerCase().trim());
    return (
      /^(?:gi|cai gi|nhung gi|thu gi|mon gi|sao|the nao|khong|chua|dau|ha|nhi|chi|mon nao|nao)(?:\s+(?:vay|the|ne|nao|ha|nhi|do|a))?$/.test(
        clean,
      ) ||
      /^(?:co phai|co phai khong|dung khong|phai khong)$/.test(clean) ||
      clean.length < 2
    );
  }

  extractDislikes(text: string): string[] {
    const value = text.normalize('NFC').toLowerCase();
    const dislikesSet = new Set<string>();

    // "không cay", "đừng cho đá": nêu thẳng vị hoặc nguyên liệu, kể cả khi câu là câu hỏi
    const tastes = AVOIDABLE_TASTES.map(viPhraseSource).join('|');
    const tasteRegex = new RegExp(
      `(?<![\\p{L}])(?:không|ko|đừng(?:\\s+(?:cho|lấy|bỏ|thêm))?)\\s+(?:ăn\\s+(?:được\\s+)?)?(${tastes})(?!\\s+(?:không được|không chịu|hóa|hoá))`,
      'gu',
    );
    for (const match of value.matchAll(tasteRegex)) {
      // "ăn không tiêu" là khó tiêu, không phải kiêng hạt tiêu
      if (match[1] === 'tiêu' && /ăn\s*$/u.test(value.slice(0, match.index)))
        continue;
      dislikesSet.add(match[1]);
    }

    if (this.isQuestionOrInterrogative(value)) {
      return Array.from(dislikesSet);
    }

    const clauseBreak =
      /(?:[.;!?\n]|\s*,\s*(?=(?:tìm|muốn|thèm|cho tôi|quán|đừng|không|nhưng|hãy|gợi ý|né|tránh)\b))/i;
    const pattern =
      /(?<![\p{L}])(?:không thích|chẳng thích|chả thích|không ăn|chẳng ăn|đừng cho|đừng lấy|đừng bỏ|đừng thêm|đừng ăn|(?<!bò )né|tránh|ghét|kiêng|sợ|ko ăn|k ăn|không dùng)\s+(?:ăn\s+|món\s+|được\s+)?([^.;!?\n]+)/u;

    for (const clause of value.split(clauseBreak)) {
      const match = clause.match(pattern);
      if (!match) continue;
      for (const item of match[1].trim().split(/\s+(?:và|với|hoặc)\s+|,\s*/)) {
        const head = item.split(
          /\s+(?:mà|nhưng|thì|vào|nhé|nha|ạ|đâu)(?![\p{L}])/u,
        )[0];
        const words = head.trim().split(/\s+/).slice(0, 3).join(' ');
        const cleaned = words.replace(/^(gì|món|quán|đồ)\s+/, '').trim();
        if (cleaned.length >= 2 && !this.isQuestionWord(cleaned)) {
          dislikesSet.add(cleaned);
        }
      }
    }
    return Array.from(dislikesSet);
  }

  /**
   * Dị ứng là thông tin an toàn: vẫn đọc khi câu kết thúc bằng câu hỏi
   * ("tôi dị ứng tôm, ăn gì"). Từ để hỏi bị loại ở từng cụm, không loại cả câu.
   */
  extractAllergies(text: string): string[] {
    const value = text.normalize('NFC').toLowerCase();
    const trigger = new RegExp(
      `${viPhraseSource('dị ứng')}(?:\\s+${viPhraseSource('với')})?\\s+([^.;!?\\n]+)`,
      'gu',
    );
    // Tên chất gây dị ứng kết thúc khi gặp một trong các từ này
    const stop = new RegExp(
      `(?:^|\\s+)(?:${ALLERGEN_STOP_WORDS.map(viPhraseSource).join('|')})`,
      'u',
    );

    const allergiesSet = new Set<string>();
    for (const match of value.matchAll(trigger)) {
      for (const item of match[1].split(/\s+(?:và|với|hoặc)\s+|,\s*/)) {
        const head = item.trim().replace(/^(?:(?:đồ|món|các|loại)\s+)+/, '');
        const name = head
          .slice(0, stop.exec(head)?.index ?? head.length)
          .trim()
          .split(/\s+/)
          .slice(0, 3)
          .join(' ');
        // Cụm mở đầu bằng từ dừng nghĩa là đã sang ý khác, không còn liệt kê nữa
        if (name.length < 2 || this.isQuestionWord(name)) break;
        allergiesSet.add(name);
      }
    }
    return Array.from(allergiesSet);
  }

  extractPersona(text: string): DialogueState['slots']['persona'] | undefined {
    // 1. Tách văn bản thành các mệnh đề độc lập theo dấu câu và các liên từ kết nối
    // (ví dụ: "tôi có bầu và chồng tôi tập gym" -> ["tôi có bầu", "chồng tôi tập gym"])
    const rawClauses = text.split(
      /(?:[.,;!?\n]|\s+(?:và|còn|nhưng|mà|trong khi|song)\s+)/i,
    );

    // Cụm chỉ chủ thể là người khác, gồm cả dạng sở hữu như "chồng tôi", "vợ em"
    const owner =
      '(?:\\s+(?:' +
      ['tôi', 'em', 'mình', 'nhà mình'].map(viPhraseSource).join('|') +
      '))?';
    // "mẹ bầu", "mẹ bỉm" là nói về chính người hỏi
    const selfTitles = ['bầu', 'bỉm', 'bú'].map(viPhraseSource).join('|');
    const thirdPartyPatterns = [
      ['chồng', 'ông xã', 'anh xã', 'anh nhà'],
      ['vợ', 'bà xã', 'chị nhà'],
      ['người yêu', 'bạn gái', 'bạn trai', 'crush', 'ny', 'anh ấy', 'cô ấy'],
      [
        'bạn thân',
        'bạn cùng phòng',
        'đồng nghiệp',
        'sếp',
        'bạn tôi',
        'bạn em',
        'bạn mình',
      ],
      ['con', 'bé nhà', 'các cháu', 'con gái', 'con trai'],
      ['bố', 'mẹ', 'bố mẹ', 'bà ngoại', 'bà nội', 'ông bà'],
    ].map(
      (group) =>
        new RegExp(
          `(?:${group.map(viPhraseSource).join('|')})(?!\\s+(?:${selfTitles}))${owner}`,
          'gu',
        ),
    );

    const selfWords = ['tôi', 'mình', 'em', 'chị', 'tớ', 'ta', 'bản thân'];

    const userCandidatePersonas: Set<DialogueState['slots']['persona']> =
      new Set();
    const otherCandidatePersonas: Set<DialogueState['slots']['persona']> =
      new Set();

    for (const rawClause of rawClauses) {
      const clause = rawClause.trim();
      if (!clause) continue;
      const lowerClause = clause.normalize('NFC').toLowerCase();

      const clausePersona = this.matchPersona(lowerClause);
      if (!clausePersona) continue;

      // Kiểm tra sự xuất hiện của đối tượng người khác
      let hasThirdParty = false;
      let strippedClause = lowerClause;
      for (const pattern of thirdPartyPatterns) {
        if (strippedClause.match(pattern)) {
          hasThirdParty = true;
          // Thay thế cụm từ người khác bằng placeholder để tránh "chồng tôi" bị nhận diện nhầm "tôi" là chủ ngữ
          strippedClause = strippedClause.replace(pattern, ' __companion__ ');
        }
      }

      // Kiểm tra xem sau khi loại bỏ các cụm sở hữu người khác, mệnh đề còn chủ ngữ người dùng không
      const hasSelf = hasPhrase(strippedClause, selfWords);

      if (hasThirdParty && !hasSelf) {
        // Mệnh đề chỉ nói về người khác (ví dụ: "chồng tôi tập gym", "vợ tôi có bầu")
        otherCandidatePersonas.add(clausePersona);
      } else {
        // Có chủ ngữ người dùng ("tôi có bầu", "mình tập gym") hoặc khuyết chủ ngữ nhưng không có người khác
        userCandidatePersonas.add(clausePersona);
      }
    }

    // Nếu người dùng có các persona được xác nhận trực tiếp cho bản thân họ:
    if (userCandidatePersonas.size > 0) {
      return this.resolvePersonaHierarchy(userCandidatePersonas);
    }

    // Nếu toàn bộ câu nói chỉ nói về phong cách của người khác (ví dụ: "chồng tôi tập gym"):
    // TUYỆT ĐỐI KHÔNG gán persona của người khác cho tài khoản người dùng!
    if (otherCandidatePersonas.size > 0) {
      return undefined;
    }

    // Fallback toàn câu nếu không có phân tách mệnh đề
    return this.matchPersona(text.normalize('NFC').toLowerCase());
  }

  private matchPersona(
    clause: string,
  ): DialogueState['slots']['persona'] | undefined {
    // Thứ tự kiểm tra BẮT BUỘC theo cấp bậc an toàn sức khỏe
    if (mentionsPregnancy(clause)) return 'PREGNANT';
    if (
      hasPhrase(clause, [
        'ốm',
        'bị ốm',
        'ốm đau',
        'cảm cúm',
        'đau đầu',
        'bị sốt',
        'đang sốt',
        'đau dạ dày',
        'tiêu hóa kém',
        'dưỡng sinh',
        'người già',
        'bồi bổ cơ thể',
        'phục hồi sức khỏe',
      ])
    ) {
      return 'WELLNESS';
    }
    if (
      hasPhrase(clause, [
        'ăn chay',
        'chay trường',
        'thuần chay',
        'vegan',
        'thanh tịnh',
        'nhà sư',
        'thầy chùa',
        'tu sĩ',
        'xuất gia',
        'sư thầy',
      ])
    ) {
      return 'VEGAN';
    }
    if (
      hasPhrase(clause, [
        'giảm cân',
        'eat clean',
        'low carb',
        'keto',
        'giảm mỡ',
        'ít calo',
      ])
    ) {
      return 'WEIGHT_LOSS';
    }
    if (
      hasPhrase(clause, [
        'gym',
        'gymer',
        'tăng cơ',
        'thể hình',
        'fitness',
        'workout',
        'bulking',
        'cutting',
        'độ body',
        'tập tạ',
      ])
    ) {
      return 'GYM';
    }
    if (
      hasPhrase(clause, [
        'sinh viên',
        'học sinh',
        'ngon bổ rẻ',
        'cuối tháng',
        'cháy túi',
        'hạt dẻ',
      ])
    ) {
      return 'STUDENT';
    }
    if (
      hasPhrase(clause, [
        'văn phòng',
        'công sở',
        'ăn trưa công ty',
        'đồng nghiệp',
      ])
    ) {
      return 'OFFICE';
    }
    return undefined;
  }

  private resolvePersonaHierarchy(
    candidates: Set<DialogueState['slots']['persona']>,
  ): DialogueState['slots']['persona'] | undefined {
    const hierarchy: Array<DialogueState['slots']['persona']> = [
      'PREGNANT',
      'WELLNESS',
      'VEGAN',
      'WEIGHT_LOSS',
      'GYM',
      'STUDENT',
      'OFFICE',
    ];
    for (const p of hierarchy) {
      if (candidates.has(p)) return p;
    }
    return undefined;
  }

  private findFuzzySlot<T extends string>(
    message: string,
    mapping: Record<T, string[]>,
  ): T | undefined {
    const msgLower = message.normalize('NFC').toLowerCase();

    // 1. Khớp nguyên cụm từ đồng nghĩa. Từ đơn rất ngắn ("bồ", "vợ") bắt buộc đúng dấu
    for (const key of Object.keys(mapping) as T[]) {
      for (const syn of mapping[key]) {
        const word = syn.normalize('NFC').toLowerCase();
        const needsAccent =
          !word.includes(' ') &&
          (word.length <= 3 || word === 'đuối') && // "duoi" là "dưới"
          stripDiacritics(word) !== word;
        const found = needsAccent
          ? new RegExp(
              `(?<![\\p{L}\\p{N}])${word}(?![\\p{L}\\p{N}])`,
              'u',
            ).test(msgLower)
          : hasPhrase(msgLower, [word]);
        if (found) return key;
      }
    }

    // 2. Fuzzy Matcher Levenshtein bậc cao đối với các từ đơn bị gõ sai chính tả (ngưỡng 0.82)
    const msgWords = msgLower.split(/\s+/);
    const FUZZY_THRESHOLD = 0.82;
    for (const key of Object.keys(mapping) as T[]) {
      const synonyms = mapping[key];
      for (const syn of synonyms) {
        const synWords = syn.toLowerCase().split(/\s+/);
        if (synWords.length === 1) {
          for (const msgWord of msgWords) {
            // Từ quá ngắn chỉ khác dấu là khác nghĩa ("bò" và "bồ")
            if (
              msgWord.length >= 5 &&
              this.calculateSimilarity(msgWord, synWords[0]) >= FUZZY_THRESHOLD
            ) {
              this.logger.debug(
                `Fuzzy matched synonym typo: "${msgWord}" with "${synWords[0]}" -> ${key}`,
              );
              return key;
            }
          }
        }
      }
    }

    return undefined;
  }

  private calculateSimilarity(s1: string, s2: string): number {
    const s1Clean = stripDiacritics(
      s1.toLowerCase().replace(/[.,]/g, ''),
    ).trim();
    const s2Clean = stripDiacritics(
      s2.toLowerCase().replace(/[.,]/g, ''),
    ).trim();
    if (s1Clean === s2Clean) return 1.0;

    // Levenshtein Distance
    const track = Array(s2Clean.length + 1)
      .fill(null)
      .map(() => Array(s1Clean.length + 1).fill(null));
    for (let i = 0; i <= s1Clean.length; i += 1) track[0][i] = i;
    for (let j = 0; j <= s2Clean.length; j += 1) track[j][0] = j;

    for (let j = 1; j <= s2Clean.length; j += 1) {
      for (let i = 1; i <= s1Clean.length; i += 1) {
        const indicator = s1Clean[i - 1] === s2Clean[j - 1] ? 0 : 1;
        track[j][i] = Math.min(
          track[j - 1][i] + 1, // deletion
          track[j][i - 1] + 1, // insertion
          track[j - 1][i - 1] + indicator, // substitution
        );
      }
    }

    const distance = track[s2Clean.length][s1Clean.length];
    const maxLength = Math.max(s1Clean.length, s2Clean.length);
    return maxLength === 0 ? 0.0 : (maxLength - distance) / maxLength;
  }
}
