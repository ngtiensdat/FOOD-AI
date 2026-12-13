import { MessageRole, UserRole } from '@prisma/client';
import { AiService } from './ai.service';
import { ChatResponseCacheService } from './services/chat-response-cache.service';
import { DialogueStateManagerService } from './services/dialogue-state-manager.service';

// Chạy luồng chat thật; chỉ giả lập DB, Redis và các dịch vụ gọi ra ngoài
describe('AiService.chat - response cache', () => {
  const QUESTION = 'gợi ý món ăn trưa';

  let messages: Array<{
    id: number;
    conversationId: number;
    role: MessageRole;
    content: string;
  }>;
  let preferences: Record<number, Record<string, unknown>>;
  let feedbackCount: number;
  let role: UserRole;
  let generate: jest.Mock;
  let generateStream: jest.Mock;
  let service: AiService;

  const reply = (text: string, extra: Record<string, unknown> = {}) => ({
    reply: text,
    suggestedFoodIds: [],
    quickReplies: [],
    slots: {},
    current_stage: 'COLLECTING',
    rejected_food_ids: [],
    ...extra,
  });

  beforeEach(() => {
    messages = [];
    preferences = {};
    feedbackCount = 0;
    role = UserRole.CUSTOMER;
    const store = new Map<string, string>();
    let answerNo = 0;

    const prisma = {
      user: { findUnique: jest.fn(() => Promise.resolve({ role })) },
      conversation: {
        // Mỗi người dùng một cuộc trò chuyện, id = userId * 10
        findFirst: jest.fn(({ where }) =>
          Promise.resolve({ id: where.userId * 10 }),
        ),
      },
      message: {
        create: jest.fn(({ data }) => {
          const message = { id: messages.length + 1, ...data };
          messages.push(message);
          return Promise.resolve(message);
        }),
        findFirst: jest.fn(({ where }) =>
          Promise.resolve(
            [...messages]
              .reverse()
              .find((m) => m.conversationId === where.conversationId) ?? null,
          ),
        ),
        findMany: jest.fn(() => Promise.resolve([])),
      },
      userProfile: {
        findUnique: jest.fn(({ where }) =>
          Promise.resolve({ preferences: preferences[where.userId] ?? {} }),
        ),
      },
      aiFeedback: {
        aggregate: jest.fn(() =>
          Promise.resolve({
            _count: { id: feedbackCount },
            _max: { createdAt: null },
          }),
        ),
        groupBy: jest.fn(() => Promise.resolve([])),
      },
      favorite: { findMany: jest.fn(() => Promise.resolve([])) },
      history: { findMany: jest.fn(() => Promise.resolve([])) },
      restaurant: { findFirst: jest.fn(() => Promise.resolve(null)) },
    } as any;

    const redis = {
      isRateLimited: jest.fn(() => Promise.resolve(false)),
      acquireLock: jest.fn(() => Promise.resolve(() => Promise.resolve())),
      get: jest.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
      set: jest.fn((key: string, value: string) => {
        store.set(key, value);
        return Promise.resolve();
      }),
    } as any;

    generate = jest.fn(() => Promise.resolve(reply(`trả lời ${++answerNo}`)));
    generateStream = jest.fn((_p, _h, _c, onToken) => {
      const text = `trả lời ${++answerNo}`;
      onToken(text);
      return Promise.resolve(reply(text));
    });

    const stateManager = new DialogueStateManagerService(prisma, {
      getConversationMetadata: jest.fn(() =>
        Promise.resolve({
          slots: {},
          current_stage: 'COLLECTING',
          rejected_food_ids: [],
          suggested_food_ids: [],
        }),
      ),
      updateConversationMetadata: jest.fn(() => Promise.resolve()),
    } as any);

    service = new AiService(
      prisma,
      { getUserEmbedding: jest.fn(() => Promise.resolve(null)) } as any,
      { getEmbedding: jest.fn(() => Promise.resolve([0])) } as any,
      {
        buildUserPrefContext: jest.fn(() => ''),
        buildCandidatesSection: jest.fn(() => ''),
        buildSlotFillingPrompt: jest.fn(() => Promise.resolve('')),
        buildRecommendationPrompt: jest.fn(() => Promise.resolve('')),
        buildSystemPrompt: jest.fn(() => Promise.resolve('')),
      },
      stateManager,
      {
        detectIntentAndSlots: jest.fn(() =>
          Promise.resolve({ slots: {}, needs: [] }),
        ),
      } as any,
      {
        getWellnessAdvice: jest.fn(),
        detectHealthHazard: jest.fn(),
      } as any,
      {
        searchAndRerank: jest.fn(() =>
          Promise.resolve({ foods: [], shouldRecommend: false }),
        ),
      } as any,
      {
        generateResponse: generate,
        generateResponseStream: generateStream,
      } as any,
      redis,
      { get: jest.fn() } as any,
      {
        normalizePreferenceArray: (v: unknown) => (v as string[]) ?? [],
        getUserPreferenceProfile: jest.fn(() => Promise.resolve(undefined)),
        updateUserProfileFacts: jest.fn(() => Promise.resolve()),
      } as any,
      {} as any,
      { extractSlotsLocally: jest.fn(() => ({})) } as any,
      {} as any,
      {} as any,
      new ChatResponseCacheService(prisma, redis),
    );
  });

  const ask = (userId: number, message = QUESTION, lat?: number) =>
    service.chat(userId, message, lat);

  it('không trả phản hồi của người này cho người khác', async () => {
    const first = await ask(1);
    const second = await ask(2);

    expect(second.reply).not.toBe(first.reply);
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('trúng cache khi cùng người lặp lại đúng câu vừa hỏi và vẫn lưu lịch sử', async () => {
    const first = await ask(1);
    const second = await ask(1);

    expect(second).toEqual(first);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(messages.map((m) => m.role)).toEqual([
      MessageRole.USER,
      MessageRole.AI,
      MessageRole.USER,
      MessageRole.AI,
    ]);
  });

  it('không trúng cache khi có câu khác xen giữa', async () => {
    await ask(1);
    await ask(1, 'món chay');
    await ask(1);

    expect(generate).toHaveBeenCalledTimes(3);
  });

  it('không trúng cache khi lịch sử chat đã bị xóa', async () => {
    await ask(1);
    messages.length = 0;
    await ask(1);

    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('không trúng cache khi dị ứng trong hồ sơ thay đổi', async () => {
    await ask(1);
    preferences[1] = { allergies: ['tôm'] };
    await ask(1);

    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('không trúng cache khi like/dislike thay đổi', async () => {
    await ask(1);
    feedbackCount = 1;
    await ask(1);

    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('không trúng cache khi vị trí thay đổi', async () => {
    await ask(1);
    await ask(1, QUESTION, 21.03);

    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('không cache câu nối tiếp', async () => {
    await ask(1, 'cho món khác đi');
    await ask(1, 'cho món khác đi');

    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('không cache cho chủ quán vì số liệu thay đổi liên tục', async () => {
    role = UserRole.RESTAURANT;
    await ask(1);
    await ask(1);

    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('không cache câu trả lời dự phòng khi OpenAI lỗi', async () => {
    generate.mockResolvedValueOnce(reply('lỗi', { isFallback: true }));
    await ask(1);
    const retry = await ask(1);

    expect(retry.reply).not.toBe('lỗi');
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('phát câu trả lời đã cache qua luồng stream', async () => {
    const tokens: string[] = [];
    const stream = () =>
      service.chatStream(1, QUESTION, { onToken: (t) => tokens.push(t) });

    await stream();
    await stream();

    expect(tokens).toEqual(['trả lời 1', 'trả lời 1']);
    expect(generateStream).toHaveBeenCalledTimes(1);
  });
});
