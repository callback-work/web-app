import type { ReactNode } from 'react';
import { createToastQueue } from './vega';
import type { IconName } from './icons';

export interface ToastContent {
  text: string;
  tone?: 'neutral' | 'success' | 'error' | 'loading';
  detail?: ReactNode;
  action?: { label: string; onClick: () => void };
  icon?: IconName;
  badge?: ReactNode;
}
export const toastQueue = createToastQueue<ToastContent>();

function split(text: string): { text: string; detail?: string } {
  const m = /^(.{3,48}?)[.!]\s+(\S.*)$/s.exec(text);
  return m ? { text: m[1], detail: m[2] } : { text };
}

export function toast(text: string, opts: Omit<ToastContent, 'text'> & { timeout?: number } = {}) {
  const {
    timeout = opts.tone === 'error' || opts.tone === 'loading'
      ? undefined
      : opts.action
        ? 8000
        : 5000,
    ...rest
  } = opts;
  return toastQueue.add({ ...(rest.detail ? { text } : split(text)), ...rest }, { timeout });
}
