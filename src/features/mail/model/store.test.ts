import { describe, it, expect, vi, beforeEach } from 'vitest';

async function fresh(kv: Record<string, unknown> = {}) {
  vi.resetModules();
  const storage = await import('@/shared/lib/storage');
  storage.fillStored(new Map(Object.entries(kv)));
  const store = await import('./store');
  const { helper } = await import('./helper');
  return { ...store, helper, storage };
}

describe('mailStore migration', () => {
  it('starts empty', async () => {
    const { mailStore } = await fresh();
    expect(mailStore.get()).toStrictEqual({
      status: 'none',
      address: '',
      lastCheck: '',
      history: 'none',
    });
  });

  it('marks history done for an old connection that was checked after connecting', async () => {
    const { mailStore } = await fresh({
      mail: {
        status: 'connected',
        address: 'test.person@example.com',
        connectedAt: '2025-01-01T00:00:00.000Z',
        lastCheck: '2025-02-01T00:00:00.000Z',
      },
    });
    expect(mailStore.get()).toMatchObject({
      history: 'done',
      historyAt: '2025-02-01T00:00:00.000Z',
    });
  });

  it('leaves history alone when last check is not after connecting', async () => {
    const { mailStore } = await fresh({
      mail: {
        status: 'connected',
        address: 'test.person@example.com',
        connectedAt: '2025-02-01T00:00:00.000Z',
        lastCheck: '2025-02-01T00:00:00.000Z',
      },
    });
    expect(mailStore.get().history).toBe('none');
  });

  it('keeps stored history and ignores disconnected mail', async () => {
    const partial = await fresh({
      mail: {
        status: 'expired',
        address: 'a@b.example',
        connectedAt: '2025-01-01',
        lastCheck: '2025-02-01',
        history: 'partial',
      },
    });
    expect(partial.mailStore.get().history).toBe('partial');
    const none = await fresh({
      mail: { status: 'none', connectedAt: '2025-01-01', lastCheck: '2025-02-01' },
    });
    expect(none.mailStore.get().history).toBe('none');
  });

  it('takes the status from the old demo setting when mail has none', async () => {
    const { mailStore } = await fresh({ demo: { mail: 'expired' } });
    expect(mailStore.get().status).toBe('expired');
    const kept = await fresh({ demo: { mail: 'expired' }, mail: { status: 'connected' } });
    expect(kept.mailStore.get().status).toBe('connected');
  });
});

describe('providers', () => {
  it('detects the provider by domain', async () => {
    const { providerOf, mailboxName, domainOf } = await fresh();
    expect(providerOf('a@gmail.com')).toBe('gmail');
    expect(providerOf('a@googlemail.com')).toBe('gmail');
    expect(providerOf('a@yandex.kz')).toBe('yandex');
    expect(providerOf('a@ya.ru')).toBe('yandex');
    expect(providerOf('a@bk.ru')).toBe('mailru');
    expect(providerOf('a@me.com')).toBe('icloud');
    expect(providerOf('a@lenta.ru')).toBe('rambler');
    expect(providerOf('a@yahoo.co.uk')).toBe('yahoo');
    expect(providerOf('a@hotmail.com')).toBe('outlook');
    expect(providerOf('a@Company.Example')).toBe('other');
    expect(providerOf('no-at-sign')).toBe('other');
    expect(domainOf(' a@ Example.COM ')).toBe('example.com');
    expect(mailboxName('a@gmail.com')).toBe('Gmail');
    expect(mailboxName('a@yandex.ru')).toBe('Яндекс Почта');
    expect(mailboxName('a@company.example')).toBe('company.example');
  });
});

describe('connection', () => {
  let s: Awaited<ReturnType<typeof fresh>>;
  beforeEach(async () => {
    s = await fresh();
  });

  it('connected() starts a fresh history for a new address', () => {
    s.mailStore.set({
      status: 'connected',
      address: 'old@example.com',
      lastCheck: 'x',
      history: 'done',
      historyAt: 'y',
      historyCursor: { validity: 1, uid: 2 },
    });
    s.connected('test.person@example.com');
    const m = s.mailStore.get();
    expect(m).toMatchObject({
      status: 'connected',
      address: 'test.person@example.com',
      history: 'none',
      historyCursor: undefined,
      historyAt: undefined,
    });
    expect(m.connectedAt).toBe(m.lastCheck);
    expect(Date.parse(m.connectedAt!)).not.toBeNaN();
  });

  it('connected() keeps history when an expired address logs in again', () => {
    s.mailStore.set({
      status: 'expired',
      address: 'test.person@example.com',
      connectedAt: 'c',
      lastCheck: 'l',
      history: 'partial',
      historyCursor: { validity: 1, uid: 2 },
    });
    s.connected('test.person@example.com');
    expect(s.mailStore.get()).toStrictEqual({
      status: 'connected',
      address: 'test.person@example.com',
      connectedAt: 'c',
      lastCheck: 'l',
      history: 'partial',
      historyCursor: { validity: 1, uid: 2 },
    });
  });

  it('setMailStatus and markChecked change only their fields', () => {
    s.mailStore.set({
      status: 'connected',
      address: 'a@b.example',
      lastCheck: '',
      history: 'done',
    });
    s.setMailStatus('expired');
    s.markChecked();
    expect(s.mailStore.get()).toMatchObject({
      status: 'expired',
      address: 'a@b.example',
      history: 'done',
    });
    expect(s.mailStore.get().lastCheck).not.toBe('');
  });

  it('persists the state', () => {
    s.connected('test.person@example.com');
    expect(s.storage.readStored<{ address?: string }>('mail', {}).address).toBe(
      'test.person@example.com',
    );
  });

  it('disconnect() stops watching, resets history and logs out', async () => {
    const watch = vi.spyOn(s.helper, 'watch').mockImplementation(() => {});
    const logout = vi.spyOn(s.helper, 'logout').mockRejectedValue(new Error('offline'));
    s.mailStore.set({
      status: 'connected',
      address: 'test.person@example.com',
      lastCheck: 'l',
      history: 'done',
      historyAt: 'h',
      historyCursor: { validity: 1, uid: 2 },
    });
    await s.disconnect();
    expect(watch).toHaveBeenCalledWith(null);
    expect(logout).toHaveBeenCalledWith('test.person@example.com');
    expect(s.mailStore.get()).toMatchObject({
      status: 'none',
      history: 'none',
      historyCursor: undefined,
      historyAt: undefined,
      address: 'test.person@example.com',
    });
  });

  it('disconnect() without an address does not log out', async () => {
    vi.spyOn(s.helper, 'watch').mockImplementation(() => {});
    const logout = vi.spyOn(s.helper, 'logout');
    await s.disconnect();
    expect(logout).not.toHaveBeenCalled();
  });
});
