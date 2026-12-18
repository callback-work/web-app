import { describe, it, expect } from 'vitest';
import { cleanLetter } from './clean';

const BODY =
  'Здравствуйте, Анна! Спасибо за отклик на вакансию аналитика данных. Мы хотим пригласить вас на собеседование в четверг.';

describe('cleanLetter', () => {
  it('keeps a plain letter as is', () => {
    expect(cleanLetter(BODY)).toBe(BODY);
  });

  it('drops quoted lines', () => {
    const out = cleanLetter(`${BODY}\n> старое письмо\n>> ещё старее`);
    expect(out).toBe(BODY);
  });

  it('normalizes CRLF line ends', () => {
    expect(cleanLetter(`${BODY}\r\nС уважением, Ирина\r\n`)).toBe(`${BODY}\nС уважением, Ирина`);
  });

  it('cuts an english reply header and everything after it', () => {
    const out = cleanLetter(
      `${BODY}\n\nOn Mon, 1 Dec 2025 at 10:00, Test Person <test.person@example.com> wrote:\nOld text that should go away completely`,
    );
    expect(out).toBe(BODY);
  });

  it('cuts a russian reply header', () => {
    const out = cleanLetter(
      `${BODY}\n\n1 декабря 2025 г., 10:00 пользователь Тест написал:\nСтарый текст из переписки`,
    );
    expect(out).toBe(BODY);
  });

  it('cuts an Outlook style header block', () => {
    const out = cleanLetter(
      `${BODY}\n\nFrom: Test Person <test.person@example.com>\nSent: Monday\nTo: hr@example.com\nSubject: Re: vacancy\nСтарый текст`,
    );
    expect(out).toBe(BODY);
  });

  it('keeps a From line that is not followed by header lines', () => {
    const out = cleanLetter(`${BODY}\nFrom: the team\nМы ждём вас в офисе.`);
    expect(out).toContain('From: the team');
  });

  it('cuts an original message separator', () => {
    const out = cleanLetter(`${BODY}\n-----Original Message-----\nстарое`);
    expect(out).toBe(BODY);
  });

  it('does not cut a reply header near the top when too little text is before it', () => {
    const out = cleanLetter(`Привет!\nOn Mon, Test wrote:\n${BODY}`);
    expect(out).toContain(BODY);
    expect(out).not.toContain('wrote:');
  });

  it('cuts the signature after enough text', () => {
    const out = cleanLetter(`${BODY}\n-- \nИрина, рекрутер\n+7 000 000-00-00`);
    expect(out).toBe(BODY);
  });

  it('removes footer lines and URLs', () => {
    const out = cleanLetter(
      `${BODY}\nПодробнее: https://example.com/vacancy/1 и www.example.com\nЧтобы отписаться, нажмите здесь\n© 2025 Example. Все права защищены`,
    );
    expect(out).toBe(`${BODY}\nПодробнее: и`);
  });

  it('squeezes spaces and keeps a single blank line between paragraphs', () => {
    const out = cleanLetter(`${BODY}\n\n\n\nВторой    абзац   письма.`);
    expect(out).toBe(`${BODY}\n\nВторой абзац письма.`);
  });

  it('falls back to the whole tidied text when too little remains', () => {
    const raw = 'Ок\n-----Original Message-----\nunsubscribe\nhttps://example.com';
    expect(cleanLetter(raw)).toBe('Ок\n-----Original Message-----\nunsubscribe');
  });

  it('returns an empty string for an empty letter', () => {
    expect(cleanLetter('')).toBe('');
  });
});
