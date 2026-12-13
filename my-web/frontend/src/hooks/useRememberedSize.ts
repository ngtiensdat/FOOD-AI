/**
 * Nhớ kích cỡ người dùng đã kéo cho một khung có CSS `resize`, lưu trong localStorage.
 */
import { useEffect, useRef } from 'react';

export function useRememberedSize<T extends HTMLElement>(storageKey: string) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const [width, height] = saved.split(',');
      element.style.width = width;
      element.style.height = height;
    }

    if (typeof ResizeObserver === 'undefined') return;
    // Trình duyệt chỉ ghi style.width/height khi người dùng tự kéo
    const observer = new ResizeObserver(() => {
      const { width, height } = element.style;
      if (width || height) localStorage.setItem(storageKey, `${width},${height}`);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [storageKey]);

  return ref;
}
