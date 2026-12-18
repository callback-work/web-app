import { describe, it, expect } from 'vitest';
import { readStored, writeStored } from '@/shared/lib/storage';
import { dropSecret, hasSecret, readSecret, saveSecret, SECRET_KEYS } from './secrets';

describe('secrets', () => {
  it('saves and reads a secret back', async () => {
    await saveSecret('openai-1', 'sk-test-0000');
    expect(hasSecret('openai-1')).toBe(true);
    await expect(readSecret('openai-1')).resolves.toBe('sk-test-0000');
  });

  it('keeps the secret encrypted at rest', async () => {
    await saveSecret('enc', 'sk-test-plain-0000');
    const sealed = readStored<Record<string, { iv: Uint8Array; data: ArrayBuffer }>>(
      'secrets',
      {},
    ).enc;
    expect(sealed.iv).toHaveLength(12);
    expect(new TextDecoder().decode(sealed.data)).not.toContain('sk-test-plain-0000');
  });

  it('returns null for a missing secret', async () => {
    await expect(readSecret('nope')).resolves.toBeNull();
    expect(hasSecret('nope')).toBe(false);
  });

  it('returns null when the sealed data is broken', async () => {
    await saveSecret('bad', 'sk-test-0000');
    const all = readStored<Record<string, { iv: Uint8Array; data: ArrayBuffer }>>('secrets', {});
    writeStored('secrets', {
      ...all,
      bad: { iv: all.bad.iv, data: new Uint8Array([1, 2, 3]).buffer },
    });
    await expect(readSecret('bad')).resolves.toBeNull();
  });

  it('drops one secret and keeps the rest', async () => {
    await saveSecret('a', 'sk-test-aaaa');
    await saveSecret('b', 'sk-test-bbbb');
    dropSecret('a');
    expect(hasSecret('a')).toBe(false);
    await expect(readSecret('b')).resolves.toBe('sk-test-bbbb');
  });

  it('reuses one device key for all secrets', async () => {
    await saveSecret('x', '1');
    const key = readStored('deviceKey', null);
    await saveSecret('y', '2');
    expect(readStored('deviceKey', null)).toStrictEqual(key);
    expect(SECRET_KEYS).toStrictEqual(['deviceKey', 'secrets']);
  });
});
