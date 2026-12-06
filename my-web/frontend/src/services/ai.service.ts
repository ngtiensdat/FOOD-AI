// Mục đích: Thực hiện các cuộc gọi API liên quan đến trí tuệ nhân tạo (AI Chat) bao gồm quản lý hội thoại, thời tiết và phản hồi (feedback).
// Ý nghĩa: Đóng vai trò là Service Layer tập trung kết nối ứng dụng với mô hình ngôn ngữ AI của backend.
// Chức năng đặc biệt: Tích hợp cơ chế chống gửi yêu cầu tạo hội thoại trùng lặp (activeCreatePromise), lấy thông tin thời tiết tự động và quản lý phản hồi hữu ích (feedback).
// Design Pattern: Service pattern, API Client encapsulation, Promise deduplication.
// Biến, hàm đặc biệt: aiService, activeCreatePromise, chat, submitFeedback, clearAllFeedback.

import { apiClient } from '@/lib/api-client';

export interface Conversation {
  id: number;
  title: string;
  createdAt: string;
  messages?: unknown[];
  suggestions?: unknown[];
}

export interface StreamChatCallbacks {
  onStatus?: (stage: string) => void;
  onToken: (delta: string) => void;
  onDone: (finalData: {
    reply?: string;
    suggestions?: unknown[];
    otherSuggestions?: unknown[];
    quickReplies?: Array<{ label: string; text: string }>;
    weather?: unknown;
  }) => void;
}

const getCsrfHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    const savedLang = localStorage.getItem('lang');
    if (savedLang) {
      headers['Accept-Language'] = savedLang;
    }
    const parts = `; ${document.cookie}`.split(`; XSRF-TOKEN=`);
    const csrfToken = parts.length === 2 ? parts.pop()?.split(';').shift() : undefined;
    if (csrfToken) {
      headers['X-XSRF-TOKEN'] = csrfToken;
    }
  }
  return headers;
};

let activeCreatePromise: Promise<Conversation | null> | null = null;

export const aiService = {
  async chat(
    message: string,
    lat?: number,
    lng?: number,
    city?: string,
    district?: string,
    temperature?: number,
    isRaining?: boolean,
    conversationId?: number,
    currentHour?: number
  ) {
    try {
      const response = await apiClient.post('/ai/chat', {
        message,
        lat,
        lng,
        city,
        district,
        temperature,
        isRaining,
        conversationId,
        currentHour,
      });
      return response.data || response;
    } catch {
      return { reply: '', suggestions: [] };
    }
  },

  async chatStream(
    payload: {
      message: string;
      lat?: number;
      lng?: number;
      city?: string;
      district?: string;
      temperature?: number;
      isRaining?: boolean;
      conversationId?: number;
      currentHour?: number;
    },
    callbacks: StreamChatCallbacks,
  ) {
    let receivedAnyToken = false;
    const executeFetch = async () => {
      return fetch('/api/ai/chat/stream', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          ...getCsrfHeaders(),
        },
        body: JSON.stringify(payload),
      });
    };

    try {
      let response = await executeFetch();
      if (response.status === 401) {
        const refreshed = await fetch('/api/auth/refresh', {
          method: 'POST',
          credentials: 'include',
          headers: getCsrfHeaders(),
        })
          .then((res) => res.ok)
          .catch(() => false);
        if (refreshed) {
          response = await executeFetch();
        }
      }

      if (!response.ok || !response.body) {
        throw new Error(`SSE HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let doneDispatched = false;

      const processEventBlock = (block: string) => {
        const normalized = block.replace(/\r\n/g, '\n');
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const line of normalized.split('\n')) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trim());
          }
        }
        if (dataLines.length === 0) return;

        try {
          const parsed = JSON.parse(dataLines.join('\n'));
          if (eventName === 'status' && parsed?.stage) {
            callbacks.onStatus?.(parsed.stage);
          } else if (eventName === 'token' && typeof parsed?.delta === 'string') {
            receivedAnyToken = true;
            callbacks.onToken(parsed.delta);
          } else if (eventName === 'done') {
            doneDispatched = true;
            callbacks.onDone(parsed);
          } else if (eventName === 'error') {
            throw new Error(parsed?.message || 'SSE stream error');
          }
        } catch (err) {
          if (eventName === 'error') throw err;
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() || '';
        for (const part of parts) {
          if (part.trim()) {
            processEventBlock(part);
          }
        }
      }

      if (buffer.trim()) {
        processEventBlock(buffer);
      }

      if (!doneDispatched) {
        throw new Error('SSE stream ended without done event');
      }
    } catch (err) {
      // Fallback sang POST /ai/chat đồng bộ nếu kết nối SSE thất bại trước khi nhận dữ liệu hoàn chỉnh
      if (!receivedAnyToken) {
        const fallbackRes = await this.chat(
          payload.message,
          payload.lat,
          payload.lng,
          payload.city,
          payload.district,
          payload.temperature,
          payload.isRaining,
          payload.conversationId,
          payload.currentHour,
        );
        if (fallbackRes?.reply) {
          callbacks.onToken(fallbackRes.reply);
        }
        callbacks.onDone(fallbackRes || { reply: '', suggestions: [] });
        return;
      }
      throw err;
    }
  },

  async getConversations() {
    try {
      const response = await apiClient.get('/ai/conversations');
      return response.data || response;
    } catch {
      return [];
    }
  },

  async createConversation(): Promise<Conversation | null> {
    if (activeCreatePromise) {
      return activeCreatePromise;
    }
    activeCreatePromise = (async () => {
      try {
        const response = await apiClient.post('/ai/conversations');
        return response.data || response;
      } catch {
        return null;
      } finally {
        activeCreatePromise = null;
      }
    })();
    return activeCreatePromise;
  },

  async getConversationDetail(id: number) {
    try {
      const response = await apiClient.get(`/ai/conversations/${id}`);
      return response.data || response;
    } catch {
      return null;
    }
  },

  async deleteConversation(id: number) {
    try {
      await apiClient.delete(`/ai/conversations/${id}`);
      return true;
    } catch {
      return false;
    }
  },

  async submitFeedback(conversationId: number | null | undefined, foodId: number, feedbackType: 'LIKE' | 'DISLIKE') {
    try {
      const response = await apiClient.post('/ai/feedback', {
        conversationId: conversationId || undefined,
        foodId,
        feedbackType,
      });
      return response.data || response;
    } catch {
      return null;
    }
  },

  async getWeather(lat: number, lng: number) {
    try {
      const response = await apiClient.get('/ai/weather', { params: { lat, lng } });
      return response.data || response;
    } catch {
      return null;
    }
  },

  async getContext() {
    try {
      const response = await apiClient.get('/ai/context');
      return response.data || response;
    } catch {
      return null;
    }
  },

  async clearContext() {
    try {
      await apiClient.delete('/ai/context');
      return true;
    } catch {
      return false;
    }
  },

  async getFeedbackList() {
    try {
      const response = await apiClient.get('/ai/feedback');
      return response.data || response;
    } catch (err) {
      console.error('Error getting feedback list:', err);
      return [];
    }
  },

  async clearAllFeedback() {
    try {
      const response = await apiClient.delete('/ai/feedback');
      return response.data || response;
    } catch (err) {
      console.error('Error clearing all feedbacks:', err);
      return null;
    }
  },

  async getAiMemory() {
    try {
      const response = await apiClient.get('/ai/memory');
      return response.data || response;
    } catch (err) {
      console.error('Error getting AI memory:', err);
      return {
        preferences: {
          allergies: [],
          dislikes: [],
          persona: null,
          specialNotes: null,
          cuisine: null,
        },
        likedFoods: [],
        dislikedFoods: [],
      };
    }
  },

  async deleteAiMemoryItem(
    type:
      | 'allergy'
      | 'dislike'
      | 'persona'
      | 'specialNotes'
      | 'cuisine'
      | 'feedback'
      | 'all',
    value?: string | number,
  ) {
    try {
      const response = await apiClient.delete('/ai/memory/item', {
        body: { type, value },
      });
      return response.data || response;
    } catch (err) {
      console.error('Error deleting AI memory item:', err);
      return null;
    }
  },

  async clearAiMemory() {
    try {
      const response = await apiClient.delete('/ai/memory');
      return response.data || response;
    } catch (err) {
      console.error('Error clearing AI memory:', err);
      return null;
    }
  }
};
