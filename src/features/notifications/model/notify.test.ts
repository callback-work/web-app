import { describe, it, expect, vi } from 'vitest';
import { notify, permission, requestPermission } from './notify';
import { stubNotification } from './fakeNotification';

describe('permission', () => {
  it('is unsupported without the Notification API', async () => {
    vi.stubGlobal('Notification', undefined);
    expect(permission()).toBe('unsupported');
    expect(await requestPermission()).toBe('unsupported');
    expect(notify('a', 'b')).toBe(false);
  });

  it('reads and requests the browser permission', async () => {
    const { Notification } = stubNotification('default', 'granted');
    expect(permission()).toBe('default');
    expect(await requestPermission()).toBe('granted');
    expect(Notification.requestPermission).toHaveBeenCalledOnce();
    expect(permission()).toBe('granted');
  });

  it('treats a failing request as denied', async () => {
    stubNotification('default', new Error('blocked'));
    expect(await requestPermission()).toBe('denied');
  });
});

describe('notify', () => {
  it('does nothing without permission', () => {
    const { shown } = stubNotification('denied');
    expect(notify('Привет', 'текст')).toBe(false);
    expect(shown).toHaveLength(0);
  });

  it('shows a notification tagged by path that opens the path on click', () => {
    const { shown } = stubNotification('granted');
    const focus = vi.spyOn(window, 'focus').mockImplementation(() => {});
    expect(notify('Собеседование', 'в 15:00', '/tracker/a')).toBe(true);
    expect(shown[0]).toMatchObject({ title: 'Собеседование', body: 'в 15:00', tag: '/tracker/a' });
    shown[0].n.onclick?.();
    expect(focus).toHaveBeenCalled();
    expect(location.hash).toBe('#/tracker/a');
    expect(shown[0].n.close).toHaveBeenCalled();
  });

  it('uses a default tag and no click handler without a path', () => {
    const { shown } = stubNotification('granted');
    notify('a', 'b');
    expect(shown[0].tag).toBe('callback');
    expect(shown[0].n.onclick).toBeNull();
  });

  it('returns false when the constructor throws', () => {
    vi.stubGlobal(
      'Notification',
      Object.assign(
        function Broken() {
          throw new Error('nope');
        },
        { permission: 'granted' },
      ),
    );
    expect(notify('a', 'b')).toBe(false);
  });
});
