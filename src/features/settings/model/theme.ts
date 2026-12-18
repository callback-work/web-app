import { useSyncExternalStore } from 'react';
import { readStored, writeStored } from '@/shared/lib/storage';
import type { ThemeChoice, ThemeName } from '../types/theme';

const KEY = 'theme';
const META: Record<ThemeName, string> = { light: '#F3F5F8', dark: '#0D0F14' };
const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

let choice: ThemeChoice = readStored<ThemeChoice>(KEY, 'light');
const listeners = new Set<() => void>();

export function resolveTheme(c: ThemeChoice = choice): ThemeName {
  if (c === 'system') return media?.matches ? 'dark' : 'light';
  return c;
}

/** Writes the theme onto <html>. Styles switch on the .light/.dark class (theme.css); data-theme is kept for the host page. */
function apply() {
  const root = document.documentElement;
  const name = resolveTheme();
  if (root.dataset.theme !== name) root.dataset.theme = name;
  root.classList.toggle('light', name === 'light');
  root.classList.toggle('dark', name === 'dark');
  root.style.colorScheme = name;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[name]);
}

function emit() {
  apply();
  listeners.forEach((l) => l());
}

export function setTheme(next: ThemeChoice) {
  choice = next;
  writeStored(KEY, next);
  emit();
}

let started = false;
/** Called once before the first render, so the page never flashes the wrong theme. */
export function initTheme() {
  if (started) return;
  started = true;
  apply();
  media?.addEventListener('change', () => choice === 'system' && emit());
  // The host page may set its own theme on <html>. The person's choice wins.
  new MutationObserver(() => {
    if (document.documentElement.dataset.theme !== resolveTheme()) apply();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  // Another tab changed the setting.
  window.addEventListener('storage', (e) => {
    if (e.key === `callback:${KEY}`) {
      choice = readStored<ThemeChoice>(KEY, 'light');
      emit();
    }
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useTheme() {
  const current = useSyncExternalStore(subscribe, () => choice);
  const resolved = useSyncExternalStore(subscribe, () => resolveTheme(choice));
  return { choice: current, resolved, setTheme };
}
