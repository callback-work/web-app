import { useEffect, useRef, useState } from 'react';

/** The browser's own speech recognition (Chrome, Safari). Nothing is uploaded by Callback; the browser does the work. */
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const Ctor = (): (new () => Recognition) | undefined => {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => Recognition) | undefined;
};
export const voiceSupported = () => typeof window !== 'undefined' && !!Ctor();

/** F-17: dictate experience. Final phrases go to `onText`; what is still being heard is shown live. */
export function useDictation(lang: string, onText: (text: string) => void) {
  const [on, setOn] = useState(false);
  const [live, setLive] = useState('');
  const [error, setError] = useState<string>();
  const rec = useRef<Recognition | null>(null);
  const cb = useRef(onText);
  cb.current = onText;
  useEffect(() => () => rec.current?.stop(), []);
  const start = () => {
    const R = Ctor();
    if (!R) return;
    const r = new R();
    r.lang = lang === 'en' ? 'en-GB' : 'ru-RU';
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) cb.current(res[0].transcript.trim());
        else interim += res[0].transcript;
      }
      setLive(interim);
    };
    r.onerror = (e) => setError(e.error);
    r.onend = () => { setOn(false); setLive(''); };
    rec.current = r;
    setError(undefined);
    r.start();
    setOn(true);
  };
  const stop = () => rec.current?.stop();
  return { on, live, error, start, stop };
}
