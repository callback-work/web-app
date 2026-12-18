import type { Letter } from './helper';
import { processLetters } from './process';
import type { Outcome } from './process';
import { markChecked, mailStore, setMailStatus } from './store';

let chain: Promise<unknown> = Promise.resolve();

export async function takeLetters(address: string, letters: Letter[]): Promise<Outcome | null> {
  const run = chain.then(async () => {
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
  });
  chain = run.catch(() => {});
  return run;
}
