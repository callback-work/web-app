const FROM_APP = 'callback-app';

interface Pending {
  resolve: (value: unknown) => void;
  timer: ReturnType<typeof setTimeout>;
}

const pending = new Map<string, Pending>();

export class ExtensionTimeoutError extends Error {
  constructor() {
    super();
    this.name = 'ExtensionTimeoutError';
  }
}

export const postToExtension = (m: Record<string, unknown>) =>
  window.postMessage({ from: FROM_APP, ...m }, location.origin);

export async function askExtension<T>(m: Record<string, unknown>, timeout: number): Promise<T> {
  const qid = crypto.randomUUID();
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(qid);
      reject(new ExtensionTimeoutError());
    }, timeout);
    pending.set(qid, { resolve: (v) => resolve(v as T), timer });
    postToExtension({ ...m, qid });
  });
}

export function settleExtension(qid: string, value: unknown) {
  const p = pending.get(qid);
  if (!p) {
    return;
  }
  clearTimeout(p.timer);
  pending.delete(qid);
  p.resolve(value);
}
