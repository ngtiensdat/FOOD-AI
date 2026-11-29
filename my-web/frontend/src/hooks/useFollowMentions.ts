'use client';

import { useState, useEffect, useCallback } from 'react';
import { authService } from '@/services/auth.service';

export interface MentionCandidate {
  id: number;
  name: string;
  type: 'user' | 'restaurant';
  avatar?: string | null;
}

/**
 * Tách và chuyển đổi chuỗi đã mã hóa `@[Tên](user:123)` sang `@Tên` để hiển thị tự nhiên khi chỉnh sửa,
 * đồng thời trả về map để mã hóa lại khi lưu.
 */
export function decodeMentionsForEditing(rawContent: string): {
  displayText: string;
  mentionMap: Record<string, MentionCandidate>;
} {
  const mentionMap: Record<string, MentionCandidate> = {};
  const displayText = rawContent.replace(
    /@\[([^\]]+)\]\((user|restaurant):(\d+)\)/g,
    (_, name: string, type: 'user' | 'restaurant', idStr: string) => {
      const token = `@${name}`;
      mentionMap[token] = { id: Number(idStr), name, type };
      return token;
    },
  );
  return { displayText, mentionMap };
}

/**
 * Hook dùng chung cho tính năng gợi ý `@mention` người dùng & nhà hàng đang theo dõi.
 */
export function useFollowMentions(
  isOpen: boolean,
  userId?: number,
  initialMentions: Record<string, MentionCandidate> = {},
) {
  const [mentionCandidates, setMentionCandidates] = useState<MentionCandidate[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIdx, setMentionStartIdx] = useState<number | null>(null);
  const [selectedMentions, setSelectedMentions] =
    useState<Record<string, MentionCandidate>>(initialMentions);

  useEffect(() => {
    setSelectedMentions(initialMentions);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen || !userId) return;
    let cancelled = false;
    authService
      .getFollowing(userId)
      .then((followingRes) => {
        if (cancelled) return;
        const users: MentionCandidate[] = (followingRes?.users || []).map(
          (u: { id: number; name: string; profile?: { avatar?: string | null } }) => ({
            id: u.id,
            name: u.name,
            type: 'user',
            avatar: u.profile?.avatar || null,
          }),
        );
        const restaurants: MentionCandidate[] = (followingRes?.restaurants || []).map(
          (r: { id: number; name: string; profile?: { logo?: string | null } }) => ({
            id: r.id,
            name: r.name,
            type: 'restaurant',
            avatar: r.profile?.logo || null,
          }),
        );
        setMentionCandidates([...users, ...restaurants]);
      })
      .catch((err) => console.error('Error loading follow mentions:', err));

    return () => {
      cancelled = true;
    };
  }, [isOpen, userId]);

  const handleTextChange = useCallback((value: string, cursorPos: number) => {
    const beforeCursor = value.slice(0, cursorPos);
    const atIdx = beforeCursor.lastIndexOf('@');
    if (atIdx !== -1 && (atIdx === 0 || /\s/.test(beforeCursor[atIdx - 1]))) {
      const query = beforeCursor.slice(atIdx + 1);
      if (!query.includes('\n') && query.length <= 30) {
        setMentionQuery(query);
        setMentionStartIdx(atIdx);
        return;
      }
    }
    setMentionQuery(null);
    setMentionStartIdx(null);
  }, []);

  const applyMention = useCallback(
    (candidate: MentionCandidate, currentText: string): string => {
      if (mentionStartIdx === null || mentionQuery === null) return currentText;
      const prefix = currentText.slice(0, mentionStartIdx);
      const suffix = currentText.slice(mentionStartIdx + 1 + mentionQuery.length);
      const token = `@${candidate.name}`;
      setSelectedMentions((prev) => ({ ...prev, [token]: candidate }));
      setMentionQuery(null);
      setMentionStartIdx(null);
      return `${prefix}${token} ${suffix}`;
    },
    [mentionStartIdx, mentionQuery],
  );

  const encodeMentions = useCallback(
    (text: string): string => {
      let formatted = text.trim();
      const sorted = Object.entries(selectedMentions).sort((a, b) => b[0].length - a[0].length);
      for (const [token, m] of sorted) {
        if (formatted.includes(token)) {
          formatted = formatted.split(token).join(`@[${m.name}](${m.type}:${m.id})`);
        }
      }
      return formatted;
    },
    [selectedMentions],
  );

  const resetMentions = useCallback(() => {
    setMentionQuery(null);
    setMentionStartIdx(null);
    setSelectedMentions({});
  }, []);

  const filteredCandidates =
    mentionQuery === null
      ? []
      : mentionCandidates
          .filter((m) => m.name.toLowerCase().includes(mentionQuery.toLowerCase()))
          .slice(0, 8);

  return {
    mentionCandidates,
    mentionQuery,
    filteredCandidates,
    handleTextChange,
    applyMention,
    encodeMentions,
    resetMentions,
  };
}
