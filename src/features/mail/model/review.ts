import { createStore, useStore } from '@/shared/lib/store';
import type { AppStatus } from '@/shared/model/types';

export interface ReviewItem {
  id: string;
  letterId?: string;
  company: string;
  role: string;
  from: string;
  subject: string;
  date?: string;
  quote: string;
  status: AppStatus;
}

export const reviewStore = createStore<{ items: ReviewItem[] }>({ items: [] }, 'mail-review');
export const useReview = () => useStore(reviewStore, (s) => s.items);

export function addReview(item: ReviewItem) {
  reviewStore.set((s) => ({
    items: [...s.items.filter((x) => x.id !== item.id), item].slice(-200),
  }));
}

export const removeReview = (id: string) =>
  reviewStore.set((s) => ({ items: s.items.filter((x) => x.id !== id) }));
export const clearReview = () => reviewStore.set({ items: [] });
