import { readStored, writeStored } from '@/shared/lib/storage';

/**
 * API keys are kept encrypted with a key of this browser. That key is created non-extractable: the browser uses it
 * for Callback but never hands its bytes out, so a copy of the database or a backup file holds no usable API key.
 */
const DEVICE = 'deviceKey';
const SECRETS = 'secrets';

type Sealed = { iv: Uint8Array; data: ArrayBuffer };

async function deviceKey(): Promise<CryptoKey> {
  const saved = readStored<CryptoKey | null>(DEVICE, null);
  if (saved) return saved;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  writeStored(DEVICE, key);
  return key;
}

export async function saveSecret(id: string, secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deviceKey(), new TextEncoder().encode(secret));
  writeStored(SECRETS, { ...readStored<Record<string, Sealed>>(SECRETS, {}), [id]: { iv, data } });
}

export async function readSecret(id: string): Promise<string | null> {
  const sealed = readStored<Record<string, Sealed>>(SECRETS, {})[id];
  if (!sealed) return null;
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.iv as BufferSource }, await deviceKey(), sealed.data);
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

export const hasSecret = (id: string) => id in readStored<Record<string, Sealed>>(SECRETS, {});

export function dropSecret(id: string) {
  const { [id]: _, ...rest } = readStored<Record<string, Sealed>>(SECRETS, {});
  writeStored(SECRETS, rest);
}

/** Not data to back up: the device key can't leave the browser, so what it sealed is useless anywhere else. */
export const SECRET_KEYS = [DEVICE, SECRETS];
