import { demoStore } from '@/shared/lib/demo';

type ApiCode = 'network' | 'server' | 'timeout' | 'denied' | 'invalid' | 'limit' | 'nomodel';

export class ApiError extends Error {
  code: ApiCode;

  constructor(code: ApiCode, message: string = code) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

const wait = async (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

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
