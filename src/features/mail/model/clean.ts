const REPLY = [
  /^On .{4,200}wrote:\s*$/i,
  /^.{4,200}(написал|написала|написал\(а\)|пишет):\s*$/i,
  /^-{2,}\s*(Original Message|Исходное сообщение)\s*-{2,}\s*$/i,
  /^_{10,}\s*$/,
];
const HEADER = /^(From|От|Отправитель):\s/i;
const HEADER_NEXT = /^(Sent|Date|To|Subject|Отправлено|Дата|Кому|Тема):\s/i;
const SIGNATURE = /^--\s?$/;
const FOOTER =
  /отписаться|отписка от|unsubscribe|не отвечайте на (это|данное) (письмо|сообщение)|письмо (отправлено|сформировано) автоматически|do not reply|do-not-reply|this (e-?mail|message) was sent|вы получили (это |данное )?(письмо|сообщение)|you (are )?receiv(ed|ing) this|privacy policy|политик\S* конфиденциальности|terms of (use|service)|all rights reserved|все права защищены|©|view (it )?in (your )?browser|открыть в браузере|если письмо отображается некорректно/i;
const URL = /\b(https?:\/\/|www\.)\S+/gi;
const MIN_BEFORE = 80;
const MIN_LEFT = 40;

const meaningful = (lines: string[]) => lines.join(' ').replaceAll(/[\s\p{P}\p{S}]+/gu, '').length;

function replyStart(lines: string[]): number {
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    const header =
      HEADER.test(line) && lines.slice(i + 1, i + 4).some((x) => HEADER_NEXT.test(x.trim()));
    if (
      (header || REPLY.some((re) => re.test(line))) &&
      meaningful(lines.slice(0, i)) >= MIN_BEFORE
    ) {
      return i;
    }
  }
  return lines.length;
}

const tidy = (lines: string[]) =>
  lines
    .map((l) =>
      l
        .replaceAll(URL, '')
        .replaceAll(/[ \t]+/g, ' ')
        .trim(),
    )
    .filter((l, i, all) => meaningful([l]) > 0 || (i > 0 && meaningful([all[i - 1]]) > 0))
    .join('\n')
    .trim();

export function cleanLetter(text: string): string {
  const all = text.replaceAll(/\r\n?/g, '\n').split('\n');
  let lines = all.filter((l) => !/^\s*>/.test(l));
  lines = lines.slice(0, replyStart(lines));
  const sig = lines.findIndex(
    (l, i) => SIGNATURE.test(l) && meaningful(lines.slice(0, i)) >= MIN_BEFORE,
  );
  if (sig !== -1) {
    lines = lines.slice(0, sig);
  }
  const clean = tidy(
    lines.filter((l) => !FOOTER.test(l) && !REPLY.some((re) => re.test(l.trim()))),
  );
  return meaningful([clean]) >= MIN_LEFT ? clean : tidy(all);
}
