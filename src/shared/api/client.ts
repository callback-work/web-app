import { demoStore } from '@/shared/lib/demo';

/** What the data layer throws. `code` drives which status line the UI shows. */
export class ApiError extends Error {
  constructor(public code: 'network' | 'server' | 'timeout' | 'denied' | 'invalid' | 'limit' | 'nomodel', message: string = code) {
    super(message);
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Every data call goes through here. The data is local, so there is no latency of its own.
 * In development the Demo panel can still make any list empty, slow, broken or offline, to see those states.
 */
export async function query<T>(load: () => T, opts: { empty?: () => T } = {}): Promise<T> {
  if (import.meta.env.DEV) {
    const { screen } = demoStore.get();
    if (screen === 'loading') await new Promise(() => {});
    if (screen === 'error') throw new ApiError('server');
    if (screen === 'empty' && opts.empty) return opts.empty();
  }
  return structuredClone(load());
}

export async function mutate<T>(run: () => T, opts: { offlineOk?: boolean } = {}): Promise<T> {
  if (import.meta.env.DEV) {
    const { screen } = demoStore.get();
    if (screen === 'offline' && !opts.offlineOk) throw new ApiError('network');
    if (screen === 'error') throw new ApiError('server');
  }
  return structuredClone(run());
}

export { wait };
