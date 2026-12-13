/**
 * Cửa sổ nổi kéo thả được. Kéo bằng phần tử có thuộc tính `data-drag-handle` bên trong.
 * Vẽ thẳng vào body để không bị cắt bởi khung cha, và nhớ vị trí lần trước.
 */
'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const EDGE = 8;
const VISIBLE_WHEN_DRAGGED = 120;

interface FloatingWindowProps {
  storageKey: string;
  children: React.ReactNode;
}

export const FloatingWindow = ({ storageKey, children }: FloatingWindowProps) => {
  const ref = useRef<HTMLDivElement>(null);

  const moveTo = (left: number, top: number) => {
    const element = ref.current;
    if (!element) return;
    const maxLeft = window.innerWidth - VISIBLE_WHEN_DRAGGED;
    const maxTop = window.innerHeight - VISIBLE_WHEN_DRAGGED / 2;
    const minLeft = VISIBLE_WHEN_DRAGGED - element.offsetWidth;
    element.style.left = `${Math.min(Math.max(left, minLeft), maxLeft)}px`;
    element.style.top = `${Math.min(Math.max(top, EDGE), maxTop)}px`;
  };

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const saved = localStorage.getItem(storageKey)?.split(',').map(Number);
    if (saved && saved.every(Number.isFinite)) {
      moveTo(saved[0], saved[1]);
    } else {
      // Lần đầu: nằm góc dưới bên phải
      moveTo(window.innerWidth - element.offsetWidth - 24, window.innerHeight - element.offsetHeight - 24);
    }
    element.style.visibility = 'visible';
  }, [storageKey]);

  const handlePointerDown = (event: React.PointerEvent) => {
    const element = ref.current;
    const target = event.target as HTMLElement;
    if (!element || !target.closest('[data-drag-handle]') || target.closest('button, input, select, a')) return;

    event.preventDefault();
    const offsetX = event.clientX - element.offsetLeft;
    const offsetY = event.clientY - element.offsetTop;
    const move = (e: PointerEvent) => moveTo(e.clientX - offsetX, e.clientY - offsetY);
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      localStorage.setItem(storageKey, `${element.offsetLeft},${element.offsetTop}`);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={ref}
      onPointerDown={handlePointerDown}
      style={{ visibility: 'hidden', left: 0, top: 0 }}
      className="fixed z-[60] max-w-[calc(100vw-1rem)] rounded-3xl shadow-2xl"
    >
      {children}
    </div>,
    document.body,
  );
};
