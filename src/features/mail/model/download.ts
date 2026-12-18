import { useEffect, useState } from 'react';

export type Os = 'darwin' | 'windows' | 'linux';
type Arch = 'arm64' | 'amd64';

export const HELPER_RELEASES = 'https://github.com/callback-work/mail/releases/latest/download/';

interface UaData {
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }>;
}

async function detect(): Promise<{ os: Os; arch: Arch }> {
  const data = (navigator as Navigator & { userAgentData?: UaData }).userAgentData;
  const ua = navigator.userAgent;
  const platform = data?.platform ?? '';
  const os: Os =
    /win/i.test(platform) || ua.includes('Windows')
      ? 'windows'
      : /mac/i.test(platform) || ua.includes('Mac OS X')
        ? 'darwin'
        : 'linux';
  let architecture = '';
  try {
    const values = await data?.getHighEntropyValues?.(['architecture']);
    architecture = values?.architecture ?? '';
  } catch {
    architecture = '';
  }
  const arch: Arch = architecture
    ? architecture.startsWith('arm')
      ? 'arm64'
      : 'amd64'
    : /arm|aarch64/i.test(ua) || os === 'darwin'
      ? 'arm64'
      : 'amd64';
  return { os, arch };
}

export interface Download {
  os: Os;
  url: string;
  command?: string;
}

export function useDownload(): Download | null {
  const [d, setD] = useState<Download | null>(null);
  useEffect(() => {
    let live = true;
    const load = async () => {
      const { os, arch } = await detect();
      if (!live) {
        return;
      }
      const file =
        os === 'windows'
          ? `callback-mail-windows-${arch}.exe`
          : `callback-mail-${os}-${arch}.tar.gz`;
      const url = HELPER_RELEASES + file;
      setD({
        os,
        url,
        command:
          os === 'windows'
            ? undefined
            : `cd "$(mktemp -d)" && curl -fsSL ${url} | tar -xz && ./callback-mail install`,
      });
    };
    void load();
    return () => {
      live = false;
    };
  }, []);
  return d;
}
