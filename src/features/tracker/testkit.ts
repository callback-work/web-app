import { screen, waitFor, within } from '@testing-library/react';
import { expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { renderApp } from '@/test/app';
import { toastQueue } from '@/shared/ui';
import { clearStored } from '@/shared/lib/storage';
import { trackerApi } from './api/tracker.api';
import type { Application, NewApplication } from './types';

export const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
export const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

export async function resetData() {
  for (const t of toastQueue.toasts) {
    toastQueue.close(t.key);
  }
  await clearStored();
  globalThis.indexedDB = new IDBFactory();
}

export async function openAt(path: string) {
  const r = await renderApp(path);
  const pathname = path.split('?')[0];
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
  await waitFor(() => expect(r.router.state.location.pathname).toBe(pathname));
  return r;
}

export async function goTo(
  { router }: Pick<Awaited<ReturnType<typeof renderApp>>, 'router'>,
  to: string,
  search?: Record<string, unknown>,
) {
  await router.navigate({ to, search });
  await waitFor(() => expect(router.state.location.pathname).toBe(to));
}

export async function seedApps(apps: Array<NewApplication & { patch?: Partial<Application> }>) {
  const out: Application[] = [];
  for (const { patch, ...a } of apps) {
    const added = await trackerApi.add(a);
    out.push(patch ? await trackerApi.update(added.id, patch) : added);
  }
  return out;
}

export const menuItem = (menu: string, item: string) => {
  const id = screen.getByRole('button', { name: menu }).getAttribute('aria-controls');
  const list = document.getElementById(id ?? '');
  if (!list) {
    throw new Error(`No menu for ${menu}`);
  }
  return within(list).getByText(item);
};

export async function toastAction(text: string, action: string) {
  const found = await screen.findByText(text);
  const el = found.closest('.cb-toast') as HTMLElement;
  return within(el).getByText(action);
}

export const section = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('section') as HTMLElement;
