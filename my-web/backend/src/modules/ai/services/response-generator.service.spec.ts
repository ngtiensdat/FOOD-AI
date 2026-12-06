import { Test, TestingModule } from '@nestjs/testing';
import { ResponseGeneratorService } from './response-generator.service';
import { LangchainService } from './langchain.service';
import { SearchResult } from '../vector.repository';

describe('ResponseGeneratorService (SSE Streaming & Structured Output)', () => {
  let service: ResponseGeneratorService;
  let mockStream: jest.Mock;
  let mockWithStructuredOutput: jest.Mock;

  const mockCandidates: SearchResult[] = [
    {
      id: 12,
      name: 'Phở Bò Tái Lăn',
      price: 55000,
      description: 'Thịt bò xào thơm phức',
      image: '',
      tags: ['phở'],
      restaurantName: 'Phở Thìn',
      address: 'Hà Nội',
      lat: 21.0,
      lng: 105.8,
      categoryName: 'Phở',
      embeddingSimilarity: 0.9,
      distance_km: 1.2,
      similarity: 0.9,
    },
  ];

  beforeEach(async () => {
    mockStream = jest.fn();
    mockWithStructuredOutput = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ResponseGeneratorService,
        {
          provide: LangchainService,
          useValue: {
            chatModel: {
              stream: mockStream,
              withStructuredOutput: mockWithStructuredOutput,
            },
          },
        },
      ],
    }).compile();

    service = module.get<ResponseGeneratorService>(ResponseGeneratorService);
  });

  it('streams visible reply tokens cleanly without leaking split <META> tag chunks', async () => {
    async function* fakeChunks() {
      await Promise.resolve();
      yield { content: 'Xin chào! ' };
      yield { content: 'Hôm nay thử ngay Phở Bò Tái Lăn nhé.' };
      yield { content: '\n<ME' };
      yield {
        content:
          'TA>{"suggestedFoodIds":[12,999],"quickReplies":[{"label":"Xem thêm","text":"Tìm thêm quán phở"}],"current_stage":"RECOMMENDED","slots":{"cuisineType":"Phở"}}</META>',
      };
    }
    mockStream.mockResolvedValueOnce(fakeChunks());

    const tokens: string[] = [];
    const result = await service.generateResponseStream(
      'system prompt',
      [{ role: 'user', content: 'ăn phở gì ngon?' }],
      mockCandidates,
      (delta) => tokens.push(delta),
    );

    const streamedText = tokens.join('');
    expect(streamedText.trim()).toBe(
      'Xin chào! Hôm nay thử ngay Phở Bò Tái Lăn nhé.',
    );
    expect(streamedText).not.toContain('<META>');
    expect(streamedText).not.toContain('<ME');
    expect(result.reply).toBe('Xin chào! Hôm nay thử ngay Phở Bò Tái Lăn nhé.');
    // Phải lọc ID ảo 999, chỉ giữ ID hợp lệ 12
    expect(result.suggestedFoodIds).toEqual([12]);
    expect(result.current_stage).toBe('RECOMMENDED');
    expect(result.quickReplies).toEqual([
      { label: 'Xem thêm', text: 'Tìm thêm quán phở' },
    ]);
  });

  it('falls back safely when stream throws an error', async () => {
    mockStream.mockRejectedValueOnce(new Error('OpenAI timeout'));

    const tokens: string[] = [];
    const result = await service.generateResponseStream(
      'system prompt',
      [{ role: 'user', content: 'ăn gì?' }],
      mockCandidates,
      (delta) => tokens.push(delta),
    );

    expect(tokens.length).toBe(1);
    expect(result.reply).toBeTruthy();
    expect(result.suggestedFoodIds).toEqual([]);
  });

  it('strips leaked quickReplies JSON arrays from visible reply text and rescues quickReplies', async () => {
    async function* leakedChunks() {
      await Promise.resolve();
      yield { content: 'Hãy thử ngay món Phở Bò Tái Lăn nhé!\n\n[\n' };
      yield {
        content:
          '  { "label": "Thử Phở Bò 🍜", "text": "Tôi muốn ăn Phở Bò" }\n]',
      };
    }
    mockStream.mockResolvedValueOnce(leakedChunks());

    const tokens: string[] = [];
    const result = await service.generateResponseStream(
      'system prompt',
      [{ role: 'user', content: 'ăn gì ngon?' }],
      mockCandidates,
      (delta) => tokens.push(delta),
    );

    expect(tokens.join('').trim()).toBe('Hãy thử ngay món Phở Bò Tái Lăn nhé!');
    expect(result.reply).toBe('Hãy thử ngay món Phở Bò Tái Lăn nhé!');
    expect(result.quickReplies).toEqual([
      { label: 'Thử Phở Bò 🍜', text: 'Tôi muốn ăn Phở Bò' },
    ]);
  });
});
