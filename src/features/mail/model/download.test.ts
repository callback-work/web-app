import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { HELPER_RELEASES, useDownload } from './download';

const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
const WIN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
const LINUX_ARM = 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

async function detect(userAgent: string, userAgentData?: unknown) {
  vi.stubGlobal('navigator', { userAgent, userAgentData });
  const { result } = renderHook(() => useDownload());
  await waitFor(() => expect(result.current).not.toBeNull());
  return result.current!;
}

describe('useDownload', () => {
  it('starts empty until the platform is known', () => {
    vi.stubGlobal('navigator', { userAgent: MAC });
    const { result } = renderHook(() => useDownload());
    expect(result.current).toBeNull();
  });

  it('gives a tarball and install command for macOS, arm64 by default', async () => {
    const d = await detect(MAC);
    const url = `${HELPER_RELEASES}callback-mail-darwin-arm64.tar.gz`;
    expect(d).toStrictEqual({
      os: 'darwin',
      url,
      command: `cd "$(mktemp -d)" && curl -fsSL ${url} | tar -xz && ./callback-mail install`,
    });
  });

  it('uses the reported architecture on an Intel Mac', async () => {
    const d = await detect(MAC, {
      platform: 'macOS',
      getHighEntropyValues: async () => ({ architecture: 'x86' }),
    });
    expect(d.url).toBe(`${HELPER_RELEASES}callback-mail-darwin-amd64.tar.gz`);
  });

  it('gives an exe without a command for Windows', async () => {
    const d = await detect(WIN, {
      platform: 'Windows',
      getHighEntropyValues: async () => ({ architecture: 'x86' }),
    });
    expect(d).toStrictEqual({
      os: 'windows',
      url: `${HELPER_RELEASES}callback-mail-windows-amd64.exe`,
      command: undefined,
    });
  });

  it('knows Windows on arm', async () => {
    const d = await detect(WIN, {
      platform: 'Windows',
      getHighEntropyValues: async () => ({ architecture: 'arm' }),
    });
    expect(d.url).toBe(`${HELPER_RELEASES}callback-mail-windows-arm64.exe`);
  });

  it('detects linux and its architecture from the user agent', async () => {
    const amd = await detect(LINUX);
    const arm = await detect(LINUX_ARM);
    expect(amd.url).toBe(`${HELPER_RELEASES}callback-mail-linux-amd64.tar.gz`);
    expect(arm.url).toBe(`${HELPER_RELEASES}callback-mail-linux-arm64.tar.gz`);
  });

  it('falls back to the user agent when high entropy values fail', async () => {
    const d = await detect(LINUX, {
      platform: 'Linux',
      getHighEntropyValues: async () => {
        throw new Error('denied');
      },
    });
    expect(d).toMatchObject({
      os: 'linux',
      url: `${HELPER_RELEASES}callback-mail-linux-amd64.tar.gz`,
    });
    expect(d.command).toContain('./callback-mail install');
  });
});
