// Mục đích file này để làm gì: Sinh ra câu trả lời hội thoại và đề xuất món ăn ở dạng JSON có cấu trúc.
// Các file khác hay file này có ý nghĩa như nào: Được gọi bởi AiService ở cuối luồng xử lý hội thoại để chuẩn bị phản hồi cho người dùng.
// Các chức năng đặc biệt: Tích hợp LangChain .withStructuredOutput() để sinh JSON theo đúng schema, xác thực danh sách món ăn đề xuất tránh ảo giác (hallucination).
// Kiến thức, Design Pattern, nguyên tắc (SOLID, OOP...) đang được áp dụng trong file: Single Responsibility, Dependency Injection.
// Các biến, hàm đặc biệt trong file: ResponseGeneratorService.

import { Injectable, Logger } from '@nestjs/common';
import { SearchResult } from '../vector.repository';
import { MESSAGES } from '../../../common/constants/messages.constant';
import { DialogueState } from '../interfaces/dialogue-state.interface';
import { LangchainService } from './langchain.service';

interface ParsedOpenAiResponse {
  reply?: string;
  suggestedFoodIds?: unknown[];
  quickReplies?: Array<{ label: string; text: string }>;
  slots?: Partial<DialogueState['slots']>;
  title?: string;
  current_stage?: 'COLLECTING' | 'RECOMMENDED' | 'FEEDBACK';
  rejected_food_ids?: unknown[];
  assessment?: {
    mainNeed?: string;
    secondaryNeeds?: string[];
    confidence?: number | string;
    explanation?: string;
  };
}

export type GeneratedAiResponse = {
  reply: string;
  suggestedFoodIds: number[];
  quickReplies: Array<{ label: string; text: string }>;
  slots: Partial<DialogueState['slots']>;
  title?: string;
  current_stage: 'COLLECTING' | 'RECOMMENDED' | 'FEEDBACK';
  rejected_food_ids: number[];
  assessment?: {
    mainNeed: string;
    secondaryNeeds: string[];
    confidence: number;
    explanation: string;
  };
  isFallback?: boolean;
};

const META_OPEN_TAG = '<META>';
const META_CLOSE_TAG = '</META>';

/**
 * Strips any leaked trailing JSON arrays/objects (such as quickReplies arrays or raw <META> tags)
 * from visible reply text while preserving any rescued quickReplies.
 */
function extractAndCleanLeakedReply(rawText: string): {
  cleanedText: string;
  rescuedQuickReplies?: Array<{ label: string; text: string }>;
} {
  let cleaned = rawText
    .replace(/<META>[\s\S]*?(?:<\/META>|$)/gi, '')
    .replace(/```json[\s\S]*?(?:```|$)/gi, '')
    .trim();

  let rescuedQuickReplies: Array<{ label: string; text: string }> | undefined;

  // Detect a trailing JSON array containing quickReplies ({ "label": ..., "text": ... })
  const leakedArrayMatch = cleaned.match(
    /(?:\r?\n)+\s*(\[\s*\{[\s\S]*"label"\s*:[\s\S]*?\])\s*$/,
  );
  if (leakedArrayMatch) {
    try {
      const parsedArr: unknown = JSON.parse(leakedArrayMatch[1]);
      if (Array.isArray(parsedArr)) {
        const valid = parsedArr.filter(
          (q): q is { label: string; text: string } =>
            Boolean(q) &&
            typeof (q as { label?: unknown }).label === 'string' &&
            typeof (q as { text?: unknown }).text === 'string',
        );
        if (valid.length > 0) {
          rescuedQuickReplies = valid;
        }
      }
      cleaned = cleaned.slice(0, leakedArrayMatch.index).trim();
    } catch {
      // Ignore partial malformed JSON array
    }
  }

  return { cleanedText: cleaned, rescuedQuickReplies };
}

const STREAM_FORMAT_DIRECTIVE = `

[CHẾ ĐỘ STREAMING BẮT BUỘC]:
1. Viết NGAY phần lời thoại tiếng Việt tự nhiên cho người dùng trước tiên. TUYỆT ĐỐI KHÔNG viết mảng JSON [{"label":...}], KHÔNG mở đầu bằng '{' hay markdown codeblock trong phần lời thoại.
2. Ngay sau khi kết thúc lời thoại, xuống dòng và chèn ĐÚNG 1 thẻ ${META_OPEN_TAG}{...}${META_CLOSE_TAG} chứa JSON hợp lệ gồm đủ các trường:
   {"suggestedFoodIds":[number],"quickReplies":[{"label":"string","text":"string"}],"slots":{"cuisineType":"string","category":"FOOD|DRINK|ALL","budget":number,"companion":"SINGLE|FAMILY|DATE|FRIENDS","mobility":"LAZY|EXPLORE|NORMAL","emotion":"TIRED|REWARD|STRESSED|NORMAL","allergies":[],"dislikes":[],"persona":"GYM|PREGNANT|VEGAN|STUDENT|WEIGHT_LOSS|WELLNESS|OFFICE|NORMAL","specialNotes":"string"},"current_stage":"COLLECTING|RECOMMENDED|FEEDBACK","rejected_food_ids":[number],"title":"string","assessment":{"mainNeed":"string","secondaryNeeds":["string"],"confidence":0.9,"explanation":"string"}}
3. Tuyệt đối KHÔNG viết gì thêm sau thẻ ${META_CLOSE_TAG}.`;

@Injectable()
export class ResponseGeneratorService {
  private readonly logger = new Logger(ResponseGeneratorService.name);

  constructor(private readonly langchainService: LangchainService) {}

  private formatMessages(
    systemPrompt: string,
    chatHistory: Array<{ role: string; content: string }>,
  ) {
    return [
      { role: 'system', content: systemPrompt },
      ...chatHistory.map((m) => ({
        role:
          m.role === 'assistant'
            ? 'assistant'
            : m.role === 'system'
              ? 'system'
              : 'user',
        content:
          typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
      })),
    ];
  }

  private normalizeResponse(
    parsed: ParsedOpenAiResponse,
    candidates: SearchResult[],
    fallbackReply?: string,
  ): GeneratedAiResponse {
    const rawReply =
      (parsed.reply && parsed.reply.trim()) ||
      (fallbackReply && fallbackReply.trim()) ||
      MESSAGES.AI.SYSTEM_ERROR_FALLBACK;
    const { cleanedText: reply, rescuedQuickReplies } =
      extractAndCleanLeakedReply(rawReply);
    const parsedQuickReplies = Array.isArray(parsed.quickReplies)
      ? parsed.quickReplies.filter(
          (q) => q && typeof q.label === 'string' && typeof q.text === 'string',
        )
      : [];
    const quickReplies =
      parsedQuickReplies.length > 0
        ? parsedQuickReplies
        : rescuedQuickReplies || [];
    const slots =
      parsed.slots && typeof parsed.slots === 'object' ? parsed.slots : {};
    const current_stage = parsed.current_stage || 'COLLECTING';
    const rejected_food_ids = Array.isArray(parsed.rejected_food_ids)
      ? parsed.rejected_food_ids.map((id: unknown) => Number(id))
      : [];

    const rawSuggestedIds = Array.isArray(parsed.suggestedFoodIds)
      ? parsed.suggestedFoodIds.map((id: unknown) => Number(id))
      : [];
    const validCandidateIds = new Set(candidates.map((c) => c.id));
    const suggestedFoodIds = rawSuggestedIds.filter((id) =>
      validCandidateIds.has(id),
    );

    const assessment =
      parsed.assessment && typeof parsed.assessment === 'object'
        ? {
            mainNeed: String(parsed.assessment.mainNeed || ''),
            secondaryNeeds: Array.isArray(parsed.assessment.secondaryNeeds)
              ? parsed.assessment.secondaryNeeds.map(String)
              : [],
            confidence:
              typeof parsed.assessment.confidence === 'number'
                ? parsed.assessment.confidence
                : typeof parsed.assessment.confidence === 'string'
                  ? parseFloat(parsed.assessment.confidence) || 0.0
                  : 0.0,
            explanation: String(parsed.assessment.explanation || ''),
          }
        : undefined;

    this.logger.log(
      `OpenAI reply: "${reply.substring(0, 50)}..." | Validated Suggested IDs: ${JSON.stringify(suggestedFoodIds)}`,
    );

    return {
      reply,
      suggestedFoodIds,
      quickReplies,
      slots,
      title: parsed.title,
      current_stage,
      rejected_food_ids,
      assessment,
    };
  }

  async generateResponse(
    systemPrompt: string,
    chatHistory: Array<{ role: string; content: string }>,
    candidates: SearchResult[],
  ): Promise<GeneratedAiResponse> {
    const structuredLlm = this.langchainService.chatModel.withStructuredOutput(
      {
        type: 'object',
        properties: {
          slots: {
            type: 'object',
            properties: {
              cuisineType: { type: 'string' },
              category: { type: 'string', enum: ['FOOD', 'DRINK', 'ALL'] },
              budget: { type: 'number' },
              companion: {
                type: 'string',
                enum: ['SINGLE', 'FAMILY', 'DATE', 'FRIENDS'],
              },
              mobility: { type: 'string', enum: ['LAZY', 'EXPLORE', 'NORMAL'] },
              emotion: {
                type: 'string',
                enum: ['TIRED', 'REWARD', 'STRESSED', 'NORMAL'],
              },
              allergies: {
                type: 'array',
                items: { type: 'string' },
              },
              dislikes: {
                type: 'array',
                items: { type: 'string' },
              },
              persona: {
                type: 'string',
                enum: [
                  'GYM',
                  'PREGNANT',
                  'VEGAN',
                  'STUDENT',
                  'WEIGHT_LOSS',
                  'WELLNESS',
                  'OFFICE',
                  'NORMAL',
                ],
              },
              specialNotes: { type: 'string' },
            },
          },
          current_stage: {
            type: 'string',
            enum: ['COLLECTING', 'RECOMMENDED', 'FEEDBACK'],
          },
          rejected_food_ids: {
            type: 'array',
            items: { type: 'number' },
          },
          title: { type: 'string' },
          reply: { type: 'string' },
          suggestedFoodIds: {
            type: 'array',
            items: { type: 'number' },
          },
          quickReplies: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                text: { type: 'string' },
              },
              required: ['label', 'text'],
            },
          },
          assessment: {
            type: 'object',
            properties: {
              mainNeed: { type: 'string' },
              secondaryNeeds: {
                type: 'array',
                items: { type: 'string' },
              },
              confidence: { type: 'number' },
              explanation: { type: 'string' },
            },
            required: [
              'mainNeed',
              'secondaryNeeds',
              'confidence',
              'explanation',
            ],
          },
        },
        required: [
          'slots',
          'current_stage',
          'reply',
          'suggestedFoodIds',
          'quickReplies',
        ],
      },
      {
        name: 'response_generator',
      },
    );

    const messages = this.formatMessages(systemPrompt, chatHistory);

    let parsed: ParsedOpenAiResponse;
    let isFallback = false;
    try {
      parsed = await structuredLlm.invoke(messages);
    } catch (err) {
      isFallback = true;
      this.logger.error(
        'Failed to generate response using LangChain structured LLM, falling back to empty response.',
        err,
      );
      parsed = {
        reply: MESSAGES.AI.SYSTEM_ERROR_FALLBACK,
        suggestedFoodIds: [],
        quickReplies: [],
        slots: {},
        current_stage: 'COLLECTING',
        rejected_food_ids: [],
      };
    }

    return { ...this.normalizeResponse(parsed, candidates), isFallback };
  }

  /**
   * Stream token-by-token câu trả lời tiếng Việt qua SSE trước, sau đó parse khối metadata <META>{...}</META>.
   */
  async generateResponseStream(
    systemPrompt: string,
    chatHistory: Array<{ role: string; content: string }>,
    candidates: SearchResult[],
    onToken: (delta: string) => void,
  ): Promise<GeneratedAiResponse> {
    const messages = this.formatMessages(
      `${systemPrompt}${STREAM_FORMAT_DIRECTIVE}`,
      chatHistory,
    );

    let replyText = '';
    let metaBuffer = '';
    let pending = '';
    let inMeta = false;
    let inLeakedJson = false;

    const flushVisible = (text: string) => {
      if (!text) return;
      replyText += text;
      onToken(text);
    };

    try {
      const stream = await this.langchainService.chatModel.stream(messages);
      for await (const chunk of stream) {
        const rawContent = chunk?.content;
        const delta =
          typeof rawContent === 'string'
            ? rawContent
            : Array.isArray(rawContent)
              ? rawContent
                  .map((part) => {
                    if (typeof part === 'string') return part;
                    if (
                      typeof part === 'object' &&
                      part !== null &&
                      'text' in part &&
                      typeof (part as { text?: unknown }).text === 'string'
                    ) {
                      return (part as { text: string }).text;
                    }
                    return '';
                  })
                  .join('')
              : '';
        if (!delta) continue;

        if (inMeta) {
          metaBuffer += delta;
          continue;
        }

        pending += delta;
        const metaIdx = pending.indexOf(META_OPEN_TAG);
        if (metaIdx !== -1) {
          const beforeMeta = pending.slice(0, metaIdx);
          if (!inLeakedJson) {
            flushVisible(beforeMeta.replace(/\s+$/, ''));
          } else {
            replyText += beforeMeta;
          }
          metaBuffer += pending.slice(metaIdx + META_OPEN_TAG.length);
          pending = '';
          inMeta = true;
          continue;
        }

        if (inLeakedJson) {
          replyText += delta;
          pending = '';
          continue;
        }

        // Detect accidental start of a raw JSON quickReplies block in visible prose (e.g. "\n[\n  { \"label\"")
        const leakedStart = pending.search(/\r?\n\s*\[\s*\{\s*"label"/);
        if (leakedStart !== -1) {
          flushVisible(pending.slice(0, leakedStart).replace(/\s+$/, ''));
          replyText += pending.slice(leakedStart);
          pending = '';
          inLeakedJson = true;
          continue;
        }

        // Hold potential partial prefix of "<META>" or "\n[\n  { \"label\"" so tags never leak to UI
        let holdLen = 0;
        for (
          let k = Math.min(META_OPEN_TAG.length - 1, pending.length);
          k >= 1;
          k--
        ) {
          if (META_OPEN_TAG.startsWith(pending.slice(-k))) {
            holdLen = k;
            break;
          }
        }
        if (holdLen === 0) {
          const tailJsonMatch = pending.match(
            /\r?\n\s*\[\s*(?:\{\s*(?:"(?:l(?:a(?:b(?:e(?:l)?)?)?)?)?)?)?$/,
          );
          if (tailJsonMatch && tailJsonMatch[0].length < 28) {
            holdLen = tailJsonMatch[0].length;
          }
        }
        const safeLen = pending.length - holdLen;
        if (safeLen > 0) {
          flushVisible(pending.slice(0, safeLen));
          pending = pending.slice(safeLen);
        }
      }

      if (!inMeta && !inLeakedJson && pending) {
        flushVisible(pending.replace(/\s+$/, ''));
      } else if (!inMeta && inLeakedJson && pending) {
        replyText += pending;
      }
    } catch (err) {
      this.logger.error(
        'Failed to stream response via LangChain chatModel.stream(), falling back.',
        err,
      );
      if (!replyText) {
        const fallback = MESSAGES.AI.SYSTEM_ERROR_FALLBACK;
        onToken(fallback);
        replyText = fallback;
      }
      return {
        ...this.normalizeResponse({}, candidates, replyText),
        isFallback: true,
      };
    }

    let parsedMeta: ParsedOpenAiResponse = {};
    if (metaBuffer) {
      const closeIdx = metaBuffer.indexOf(META_CLOSE_TAG);
      const rawJson = (
        closeIdx !== -1 ? metaBuffer.slice(0, closeIdx) : metaBuffer
      )
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      try {
        parsedMeta = JSON.parse(rawJson) as ParsedOpenAiResponse;
      } catch (parseErr) {
        this.logger.warn(
          `Could not parse trailing <META> JSON during SSE stream: ${parseErr instanceof Error ? parseErr.message : parseErr}`,
        );
      }
    }

    return this.normalizeResponse(
      { ...parsedMeta, reply: replyText.trim() || parsedMeta.reply },
      candidates,
      replyText,
    );
  }
}
