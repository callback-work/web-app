import { demoStore } from '@/shared/lib/demo';

export class ApiError extends Error {
  constructor(
    public code: 'network' | 'server' | 'timeout' | 'denied' | 'invalid' | 'limit' | 'nomodel',
    message: string = code,
  ) {
    super(message);
  }
}

const wait = async (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function query<T>(load: () => T, opts: { empty?: () => T } = {}): Promise<T> {
  if (import.meta.env.DEV) {
    const { screen } = demoStore.get();
    if (screen === 'loading') {
      await new Promise(() => {});
    }
    if (screen === 'error') {
      throw new ApiError('server');
    }
    if (screen === 'empty' && opts.empty) {
      return opts.empty();
    }
  }
  return structuredClone(load());
}

export async function mutate<T>(run: () => T, opts: { offlineOk?: boolean } = {}): Promise<T> {
  if (import.meta.env.DEV) {
    const { screen } = demoStore.get();
    if (screen === 'offline' && !opts.offlineOk) {
      throw new ApiError('network');
    }
    if (screen === 'error') {
      throw new ApiError('server');
    }
  }
  return structuredClone(run());
}

export { wait };
