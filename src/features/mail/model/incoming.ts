import type { Letter } from './helper';
import { processLetters } from './process';
import type { Outcome } from './process';
import { markChecked, mailStore, setMailStatus } from './store';

let chain: Promise<unknown> = Promise.resolve();

const settled = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch {}
};

export async function takeLetters(address: string, letters: Letter[]): Promise<Outcome | null> {
  const previous = chain;
  const run = (async () => {
    await previous;
    const m = mailStore.get();
    if (
      m.status === 'none' ||
      m.address.toLowerCase() !== address.toLowerCase() ||
      !Array.isArray(letters)
    ) {
      return null;
    }
    markChecked();
    if (m.status === 'expired') {
      setMailStatus('connected');
    }
    return processLetters(letters);
  })();
  chain = settled(run);
  return run;
}
