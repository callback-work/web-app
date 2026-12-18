export function downloadIcs({
  title,
  start,
  minutes = 60,
  url,
  description,
}: {
  title: string;
  start: string;
  minutes?: number;
  url?: string;
  description?: string;
}): boolean {
  try {
    const s = new Date(start);
    const e = new Date(s.getTime() + minutes * 60_000);
    const fmt = (d: Date) =>
      d
        .toISOString()
        .replaceAll(/[-:]/g, '')
        .replace(/\.\d{3}/, '');
    const esc = (v: string) =>
      v.replaceAll(/[,;\\]/g, (m) => `\\${m}`).replaceAll('\n', String.raw`\n`);
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Callback//RU',
      'BEGIN:VEVENT',
      `UID:${crypto.randomUUID()}@callback`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(s)}`,
      `DTEND:${fmt(e)}`,
      `SUMMARY:${esc(title)}`,
      url ? `URL:${url}` : '',
      description ? `DESCRIPTION:${esc(description)}` : '',
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(title)}`,
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ]
      .filter(Boolean)
      .join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'callback-interview.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function openMail(to: string, subject: string, body: string) {
  window.location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
