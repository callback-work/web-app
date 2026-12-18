import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { copyText, downloadIcs, openMail } from './calendar';

let blobs: Blob[];
let clicked: HTMLAnchorElement[];

beforeEach(() => {
  blobs = [];
  clicked = [];
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout'] });
  vi.setSystemTime(new Date('2026-12-18T10:00:00.000Z'));
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn<(b: Blob) => string>((b) => {
        blobs.push(b);
        return 'blob:ics';
      }),
      revokeObjectURL: vi.fn<(url: string) => void>(),
    }),
  );
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked.push(this);
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('downloadIcs', () => {
  it('builds a calendar file with event, alarm and escaped text', async () => {
    expect(
      downloadIcs({
        title: 'Собеседование, Acme; этап',
        start: '2026-12-20T12:00:00.000Z',
        minutes: 90,
        url: 'https://meet.google.com/x',
        description: 'Строка 1\nСтрока 2',
      }),
    ).toBe(true);
    const text = await blobs[0].text();
    const lines = text.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('DTSTART:20261220T120000Z');
    expect(lines).toContain('DTEND:20261220T133000Z');
    expect(lines).toContain('DTSTAMP:20261218T100000Z');
    expect(lines).toContain(String.raw`SUMMARY:Собеседование\, Acme\; этап`);
    expect(lines).toContain('URL:https://meet.google.com/x');
    expect(lines).toContain(String.raw`DESCRIPTION:Строка 1\nСтрока 2`);
    expect(lines).toContain('TRIGGER:-P1D');
    expect(lines.at(-1)).toBe('END:VCALENDAR');
    expect(blobs[0].type).toBe('text/calendar');
    expect(clicked[0].download).toBe('callback-interview.ics');
    vi.advanceTimersByTime(1000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:ics');
  });

  it('defaults to an hour and skips empty optional lines', async () => {
    downloadIcs({ title: 'Встреча', start: '2026-12-20T12:00:00.000Z' });
    const text = await blobs[0].text();
    const lines = text.split('\r\n');
    expect(lines).toContain('DTEND:20261220T130000Z');
    expect(lines.some((l) => l.startsWith('URL:'))).toBe(false);
    expect(lines.filter((l) => l.startsWith('DESCRIPTION:'))).toStrictEqual([
      'DESCRIPTION:Встреча',
    ]);
  });

  it('returns false when the date is invalid', () => {
    expect(downloadIcs({ title: 'x', start: 'not a date' })).toBe(false);
    expect(clicked).toHaveLength(0);
  });
});

describe('copyText', () => {
  it('writes to the clipboard', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await expect(copyText('hi')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('hi');
  });

  it('returns false when the clipboard fails', async () => {
    vi.stubGlobal('navigator', {
      clipboard: {
        writeText: vi.fn<(text: string) => Promise<void>>().mockRejectedValue(new Error('denied')),
      },
    });
    await expect(copyText('hi')).resolves.toBe(false);
  });
});

describe('openMail', () => {
  it('navigates to an encoded mailto link', () => {
    const loc = { href: '' };
    vi.stubGlobal('location', loc);
    vi.spyOn(window, 'location', 'get').mockReturnValue(loc as unknown as Location);
    openMail('hr@acme.ru', 'Тема & вопрос', 'Текст\nписьма');
    expect(loc.href).toBe(
      `mailto:${encodeURIComponent('hr@acme.ru')}?subject=${encodeURIComponent('Тема & вопрос')}&body=${encodeURIComponent('Текст\nписьма')}`,
    );
  });
});
