import { vi } from 'vitest';

export function stubNotification(
  permission: NotificationPermission,
  ask: NotificationPermission | Error = permission,
) {
  const shown: Array<{
    title: string;
    body?: string;
    tag?: string;
    n: { onclick: null | (() => void); close: () => void };
  }> = [];
  class FakeNotification {
    static permission = permission;
    static requestPermission = vi.fn(async () => {
      if (ask instanceof Error) {
        throw ask;
      }
      FakeNotification.permission = ask;
      return ask;
    });
    listeners = new Map<string, () => void>();
    get onclick() {
      return this.listeners.get('click') ?? null;
    }
    addEventListener(type: string, listener: () => void) {
      this.listeners.set(type, listener);
    }
    close = vi.fn();
    constructor(title: string, opts: { body?: string; tag?: string } = {}) {
      shown.push({ title, ...opts, n: this });
    }
  }
  vi.stubGlobal('Notification', FakeNotification);
  return { shown, Notification: FakeNotification };
}
