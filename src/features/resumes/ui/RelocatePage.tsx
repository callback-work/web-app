import { useState } from 'react';
import { useParams } from '@tanstack/react-router';
import {
  Badge,
  Button,
  Card,
  FORM_GAP,
  Empty,
  Field,
  InfoRow,
  PageHeader,
  RadioRows,
  Segmented,
  SelectField,
  Skeleton,
  StatusLine,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { buildDocx, downloadBlob } from '@/shared/lib/docx';
import { sheetText, toDocBlocks } from '../model/sheet';
import type { SheetBlock } from '../model/sheet';
import { ResumeSheet } from './ResumeSheet';
import type { Resume } from '@/shared/model/types';
import { ProGate } from '@/features/billing/ui/ProGate';
import { copyText } from '@/features/events/model/calendar';
import { useResume } from '../model/useResumes';
import {
  COUNTRIES,
  DOC,
  editLine,
  FORMAT,
  LEVELS,
  pagesOf,
  period,
  setRelocate,
  translate,
  translit,
  useRelocate,
} from '../model/relocate';
import type { Country, Lang, Level, Line, Status } from '../model/relocate';

const utc = () => {
  const m = -new Date().getTimezoneOffset();
  return `UTC${m >= 0 ? '+' : '−'}${Math.floor(Math.abs(m) / 60)}${m % 60 ? `:${String(Math.abs(m) % 60).padStart(2, '0')}` : ''}`;
};

export function RelocatePage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const { t } = useT('resumes');
  const q = useResume(id);
  if (q.isError) {
    return (
      <Card>
        <Empty
          icon="doc"
          title={t('review.empty.title')}
          text={t('common:errors.server')}
          actions={
            <Button size="md" to="/resumes">
              {t('title')}
            </Button>
          }
        />
      </Card>
    );
  }
  return (
    <div className="stack-24">
      <PageHeader title={t('relocate.title')} back="/resumes" sub={q.data?.title} />
      <ProGate feature="relocate">
        {q.data ? (
          <Body r={q.data} />
        ) : (
          <Card>
            <Skeleton h={320} r={16} />
          </Card>
        )}
      </ProGate>
    </div>
  );
}

function Body({ r }: { r: Resume }) {
  const { t } = useT('resumes');
  const f = useFormat();
  const s = useRelocate(r.id);
  const fmt = FORMAT[s.country];
  const lang: Lang = fmt.langs.includes(s.lang) ? s.lang : fmt.langs[0];
  const [busy, setBusy] = useState(false);
  const done = Boolean(s.done[lang]);
  const lines = translate(r, lang, s.edits);
  const tr = (key: string) => lines.find((l) => l.key === key);
  const d = DOC[lang];
  const name = translit(r.name);
  const skills = r.skills.map((_, i) => tr(`skill${i}`)?.text ?? '').filter(Boolean);
  const langs = [
    `${d.russian} — ${d.native}`,
    ...(['en', 'de'] as const)
      .filter((k) => s.levels[k] && s.levels[k] !== 'none')
      .map((k) => `${d[k === 'en' ? 'english' : 'german']} — ${s.levels[k]} (CEFR)`),
  ];
  const td = (todo?: boolean) => (todo ? { mark: 'todo' as const } : {});
  const blocks: SheetBlock[] = [
    { kind: 'name', text: name },
    { kind: 'headline', text: tr('role')?.text ?? r.role, ...td(tr('role')?.todo) },
    {
      kind: 'contacts',
      text: [
        tr('city')?.text,
        r.email,
        d.status[s.status],
        s.country === 'remote' ? d.remote(utc()) : '',
      ]
        .filter(Boolean)
        .join(' | '),
      ...td(tr('city')?.todo),
    },
    ...(fmt.summary
      ? [
          {
            kind: 'lead' as const,
            label: d.summary,
            text: d.summaryText(tr('role')?.text ?? r.role, skills.slice(0, 3).join(', ')),
          },
        ]
      : []),
    {
      kind: 'lead',
      label: d.skills,
      text: skills.join(' | '),
      ...td(r.skills.some((_, i) => tr(`skill${i}`)?.todo)),
    },
    { kind: 'section', text: d.experience },
    ...r.experience.flatMap((x, i): SheetBlock[] => {
      const role = tr(`exp${i}.role`);
      const company = tr(`exp${i}.company`);
      if (!x.role.trim() && !x.company.trim()) {
        return [];
      }
      return [
        {
          kind: 'job',
          text: role?.text ?? x.role,
          right: period(x.from, x.to, s.country, lang),
          ...td(role?.todo),
        },
        { kind: 'company', text: company?.text ?? x.company, ...td(company?.todo) },
        ...x.bullets
          .map((_, j) => tr(`exp${i}.b${j}`))
          .filter((l): l is Line => Boolean(l))
          .map((l): SheetBlock => ({ kind: 'bullet', text: l.text, ...td(l.todo) })),
      ];
    }),
    { kind: 'section', text: d.education },
    { kind: 'text', text: tr('education')?.text ?? r.education, ...td(tr('education')?.todo) },
    { kind: 'section', text: d.additional },
    { kind: 'item', label: d.languages, text: langs.join('; ') },
    ...(fmt.signature
      ? [
          {
            kind: 'muted' as const,
            text: `${(tr('city')?.text ?? '').split(',')[0]}, ${new Date().toLocaleDateString('de-DE')}`,
          },
          { kind: 'text' as const, text: name },
        ]
      : []),
  ];
  const size = blocks.reduce(
    (n, b) => n + (b.kind === 'section' ? 2 : b.text.length > 90 ? 2 : 1),
    0,
  );
  const pages = pagesOf(size);
  const todo = lines.filter((l) => l.todo).length;
  const onRun = () => {
    setBusy(true);
    setTimeout(() => {
      setRelocate(r.id, { done: { ...s.done, [lang]: new Date().toISOString() } });
      setBusy(false);
      toast(
        translate(r, lang, s.edits).some((l) => l.todo)
          ? t('relocate.translatedTodo')
          : t('relocate.translated'),
        { tone: 'success' },
      );
    }, 1200);
  };
  const file = `${name.replaceAll(/\s+/g, '_')}_${d.cv}_${lang.toUpperCase()}`;
  const text = sheetText(blocks);

  const checks: Array<{ ok: boolean; title: string; text: string }> = [
    {
      ok: todo === 0,
      title: todo ? t('relocate.check.todo', { count: todo }) : t('relocate.check.allDone'),
      text: t('relocate.check.todoText'),
    },
    {
      ok: pages <= fmt.pages,
      title: t('relocate.check.pages', { n: pages, max: fmt.pages }),
      text: t(`relocate.check.pagesText.${s.country}`),
    },
    { ok: true, title: t('relocate.check.name', { name }), text: t('relocate.check.nameText') },
    {
      ok: true,
      title: t(`relocate.check.personal.${s.country}`),
      text: t(`relocate.check.personalText.${s.country}`),
    },
    ...(fmt.levels &&
    !(s.levels.en && s.levels.en !== 'none') &&
    !(s.levels.de && s.levels.de !== 'none')
      ? [{ ok: false, title: t('relocate.check.levels'), text: t('relocate.check.levelsText') }]
      : []),
    ...(s.status === 'visa'
      ? [{ ok: true, title: t('relocate.check.visa'), text: t('relocate.check.visaText') }]
      : []),
  ];

  return (
    <div className="split">
      <div className="stack-24">
        {done ? (
          <>
            <Card
              title={t('relocate.preview', { country: t(`relocate.country.${s.country}`) })}
              gap={16}
              aside={
                <span data-text-style="body-sm" className="muted">
                  {t('relocate.paper', { paper: fmt.paper, count: pages })}
                </span>
              }
            >
              {todo > 0 && (
                <StatusLine tone="warning">{t('relocate.todoLine', { count: todo })}</StatusLine>
              )}
              <ResumeSheet
                blocks={blocks}
                paper={fmt.paper === 'Letter' ? 'letter' : 'a4'}
                lang={lang}
              />
              <div className="row-wrap">
                <Button
                  size="md"
                  icon="download"
                  onClick={() => downloadBlob(buildDocx(toDocBlocks(blocks)), `${file}.docx`)}
                >
                  {t('relocate.docx')}
                </Button>
                <Button
                  size="md"
                  kind="ghost"
                  icon="copy"
                  onClick={async () => {
                    if (await copyText(text)) {
                      toast(t('common:copied'), { icon: 'copy' });
                    }
                  }}
                >
                  {t('relocate.copy')}
                </Button>
              </div>
            </Card>
            <Card title={t('relocate.lines.title')} gap={12}>
              <p data-text-style="body" className="muted">
                {t('relocate.lines.text')}
              </p>
              <div className="stack">
                {lines
                  .filter((l) => l.source !== l.text || l.todo || l.edited)
                  .map((l) => (
                    <div key={l.key} className="stack-8">
                      <div className="row">
                        <span data-text-style="body-sm" className="muted" style={{ flex: 1 }}>
                          {l.source}
                        </span>
                        {l.todo ? (
                          <Badge variant="warning">{t('relocate.lines.todo')}</Badge>
                        ) : l.edited ? (
                          <Button
                            kind="transparent"
                            onClick={() => editLine(r.id, lang, l.key, undefined)}
                          >
                            {t('relocate.lines.reset')}
                          </Button>
                        ) : null}
                      </div>
                      <Field
                        aria-label={l.source}
                        lang={lang}
                        value={l.todo ? '' : l.text}
                        placeholder={
                          l.todo
                            ? t('relocate.lines.placeholder', { lang: t(`relocate.lang.${lang}`) })
                            : undefined
                        }
                        onChange={(e) => editLine(r.id, lang, l.key, e.target.value)}
                      />
                    </div>
                  ))}
              </div>
            </Card>
          </>
        ) : (
          <Card title={t('relocate.start.title')} gap={12}>
            <p data-text-style="body" className="muted">
              {t('relocate.start.text', { count: lines.length, lang: t(`relocate.lang.${lang}`) })}
            </p>
            <div className="row">
              <Button size="md" icon="globe" loading={busy} onClick={onRun}>
                {t('relocate.start.run', { lang: t(`relocate.lang.${lang}`) })}
              </Button>
            </div>
            <p data-text-style="body-sm" className="muted">
              {t('relocate.start.note')}
            </p>
          </Card>
        )}
      </div>
      <div className="stack-24">
        <Card title={t('relocate.where')} gap={FORM_GAP}>
          <RadioRows<Country>
            label={t('relocate.where')}
            value={s.country}
            onChange={(c) => setRelocate(r.id, { country: c })}
            items={COUNTRIES.map((c) => ({
              value: c,
              title: t(`relocate.country.${c}`),
              text: t(`relocate.countryHint.${c}`),
            }))}
          />
          {fmt.langs.length > 1 && (
            <div className="stack-8">
              <span data-text-style="label">{t('relocate.language')}</span>
              <Segmented<Lang>
                stretch
                label={t('relocate.language')}
                value={lang}
                onChange={(v) => setRelocate(r.id, { lang: v })}
                items={fmt.langs.map((v) => ({ value: v, label: t(`relocate.level.${v}`) }))}
              />
            </div>
          )}
          <SelectField<Status>
            label={t('relocate.status')}
            value={s.status}
            onChange={(v) => setRelocate(r.id, { status: v })}
            options={(['relocate', 'visa', 'permit'] as const).map((v) => ({
              value: v,
              label: t(`relocate.statuses.${v}`),
            }))}
          />
          <div className="split split-even">
            {(['en', 'de'] as const).map((k) => (
              <SelectField<Level>
                key={k}
                label={t(`relocate.level.${k}`)}
                value={s.levels[k] ?? 'none'}
                onChange={(v) => setRelocate(r.id, { levels: { ...s.levels, [k]: v } })}
                options={LEVELS.map((v) => ({
                  value: v,
                  label: v === 'none' ? t('relocate.level.none') : v,
                }))}
              />
            ))}
          </div>
        </Card>
        <Card
          title={t('relocate.check.title', { country: t(`relocate.country.${s.country}`) })}
          gap={8}
        >
          <div>
            {checks.map((c, i) => (
              <InfoRow
                key={c.title}
                icon={c.ok ? 'check' : 'flag'}
                title={c.title}
                text={c.text}
                last={i === checks.length - 1}
              />
            ))}
          </div>
          {!done && (
            <p data-text-style="body-sm" className="muted">
              {t('relocate.check.afterTranslate')}
            </p>
          )}
          <p data-text-style="body-sm" className="muted">
            {t('relocate.updated', { date: f.day(r.updatedAt) })}
          </p>
        </Card>
      </div>
    </div>
  );
}
