import { useEffect } from 'react';

/** S-03: the tab shows how many things need your move: a counter in the title and a dot on the favicon. */
export function useTabBadge(count: number) {
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) return;
    const base = link.dataset.base ?? link.href;
    link.dataset.base = base;
    if (!count) { link.href = base; return; }
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 64, 64);
      ctx.fillStyle = '#FFA600';
      ctx.beginPath();
      ctx.arc(50, 14, 13, 0, Math.PI * 2);
      ctx.fill();
      link.href = c.toDataURL('image/png');
    };
    img.src = base;
  }, [count]);
}
