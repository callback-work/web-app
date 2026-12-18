import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useDictation, voiceSupported } from './voice';

interface Res {
  transcript: string;
}
class FakeRecognition {
  static last: FakeRecognition;
  lang = '';
  continuous = false;
  interimResults = false;
  onresult:
    | ((e: { resultIndex: number; results: Array<Res[] & { isFinal: boolean }> }) => void)
    | null = null;
  listeners = new Map<string, (e?: { error: string }) => void>();
  get onend() {
    return this.listeners.get('end') ?? null;
  }
  get onerror() {
    return this.listeners.get('error') ?? null;
  }
  start = vi.fn<() => void>();
  stop = vi.fn<() => void>(() => this.onend?.());
  addEventListener(type: string, listener: (e?: { error: string }) => void) {
    this.listeners.set(type, listener);
  }
  constructor() {
    FakeRecognition.last = this;
  }
}
const result = (transcript: string, isFinal: boolean) =>
  Object.assign([{ transcript }], { isFinal });

describe('voiceSupported', () => {
  it('depends on SpeechRecognition', () => {
    expect(voiceSupported()).toBe(false);
    vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
    expect(voiceSupported()).toBe(true);
  });
});

describe('useDictation', () => {
  it('does nothing when unsupported', () => {
    const { result: r } = renderHook(() => useDictation('ru', () => {}));
    act(() => r.current.start());
    expect(r.current.on).toBe(false);
  });

  it('streams interim text and reports final phrases', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    const got: string[] = [];
    const { result: r, unmount } = renderHook(() => useDictation('en', (s) => got.push(s)));
    act(() => r.current.start());
    const rec = FakeRecognition.last;
    expect(rec).toMatchObject({ lang: 'en-GB', continuous: true, interimResults: true });
    expect(rec.start).toHaveBeenCalledWith();
    expect(r.current.on).toBe(true);
    act(() =>
      rec.onresult!({
        resultIndex: 0,
        results: [result(' Hello ', true), result('wor', false), result('ld', false)],
      }),
    );
    expect(got).toStrictEqual(['Hello']);
    expect(r.current.live).toBe('world');
    act(() => r.current.stop());
    expect(r.current.on).toBe(false);
    expect(r.current.live).toBe('');
    unmount();
    expect(rec.stop).toHaveBeenCalledTimes(2);
  });

  it('uses Russian and exposes errors', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    const { result: r } = renderHook(() => useDictation('ru', () => {}));
    act(() => r.current.start());
    expect(FakeRecognition.last.lang).toBe('ru-RU');
    act(() => FakeRecognition.last.onerror!({ error: 'not-allowed' }));
    expect(r.current.error).toBe('not-allowed');
    act(() => r.current.start());
    expect(r.current.error).toBeUndefined();
  });
});
