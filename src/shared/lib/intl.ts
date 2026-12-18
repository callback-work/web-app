import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * All dates, numbers, money and lists go through Intl with the current UI language.
 * Nothing is formatted by hand, so switching to English changes formats too.
 */
export function useFormat() {
  const { i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-GB' : 'ru-RU';
  return useMemo(() => makeFormat(locale), [locale]);
}

const DAY = 86_400_000;

export function makeFormat(locale: string) {
  const dateLong = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  const dateShort = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' });
  const dateTiny = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  const rel = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const num = new Intl.NumberFormat(locale);
  const pct = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const rub = new Intl.NumberFormat(locale, { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
  const list = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' });
  const size = new Intl.NumberFormat(locale, { style: 'unit', unit: 'gigabyte', maximumFractionDigits: 1 });
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  return {
    locale,
    /** «пятница, 4 декабря»: lower case. Wrap in `cap()` at the start of a line. */
    dayLong: (d: Date | string) => dateLong.format(new Date(d)),
    /** «4 декабря» */
    day: (d: Date | string) => dateShort.format(new Date(d)),
    dayShort: (d: Date | string) => dateTiny.format(new Date(d)),
    /** «пн, 21 дек.» */
    weekday: (d: Date | string) => weekday.format(new Date(d)),
    time: (d: Date | string) => time.format(new Date(d)),
    /** «среда, 9 декабря, 15:00»: lower case, for the middle of a sentence. Use `cap()` at the start. */
    dayTime: (d: Date | string) => `${dateLong.format(new Date(d))}, ${time.format(new Date(d))}`,
    cap,
    /** «вчера», «через 3 дня» */
    relDays: (d: Date | string, now = new Date()) => {
      const a = new Date(d); a.setHours(0, 0, 0, 0);
      const b = new Date(now); b.setHours(0, 0, 0, 0);
      return rel.format(Math.round((a.getTime() - b.getTime()) / DAY), 'day');
    },
    daysBetween: (from: Date | string, to: Date | string = new Date()) =>
      Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / DAY)),
    number: (n: number) => num.format(n),
    percent: (n: number) => pct.format(n),
    rub: (n: number) => rub.format(n),
    list: (items: string[]) => list.format(items),
    gigabytes: (n: number) => size.format(n),
  };
}

export type Format = ReturnType<typeof makeFormat>;

export const addDays = (n: number, base = new Date()) => new Date(base.getTime() + n * DAY);
export const at = (days: number, hours: number, minutes = 0) => {
  const d = addDays(days);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
};
