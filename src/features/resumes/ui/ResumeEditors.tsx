import { Fragment, useId } from 'react';
import {
  Button,
  ComboField,
  Field,
  Icon,
  InfoRow,
  MonthYearInput,
  SelectField,
  Separator,
  SwitchRow,
  TextAreaField,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { FIELDS, UNIVERSITIES } from '@/shared/model/dictionaries';
import { withKeys } from '../model/keys';
import type {
  Degree,
  Education,
  Resume,
  ResumeExperience,
  ResumeProject,
} from '@/shared/model/types';

const DEGREES: Degree[] = [
  'bachelor',
  'specialist',
  'master',
  'phd',
  'college',
  'school',
  'course',
];
const month = (iso?: string) => (iso ? `${iso.slice(0, 7)}-01` : '');
const thisMonth = () => `${new Date().toISOString().slice(0, 7)}-01`;

function removeAt<T>(
  list: T[],
  i: number,
  onChange: (l: T[]) => void,
  { msg, undo }: { msg: string; undo: string },
) {
  const item = list[i];
  onChange(list.filter((_, k) => k !== i));
  toast(msg, {
    icon: 'trash',
    action: { label: undo, onClick: () => onChange([...list.slice(0, i), item, ...list.slice(i)]) },
  });
}

function Entry({
  icon,
  title,
  removeLabel,
  onRemove,
  children,
}: {
  icon: 'work' | 'education' | 'puzzle' | 'star' | 'link';
  title: string;
  removeLabel: string;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section className="cb-form" aria-labelledby={id}>
      <div className="row">
        <Icon name={icon} size="sm" />
        <h3 id={id} data-text-style="label-lg" style={{ flex: 1 }}>
          {title}
        </h3>
        <Button
          kind="transparent"
          square
          icon="trash"
          aria-label={removeLabel}
          onClick={onRemove}
        />
      </div>
      {children}
    </section>
  );
}

export function ExperienceEditor({
  list,
  onChange,
  roles,
}: {
  list: ResumeExperience[];
  onChange: (l: ResumeExperience[]) => void;
  roles: string[];
}) {
  const { t } = useT('resumes');
  const set = (i: number, patch: Partial<ResumeExperience>) =>
    onChange(list.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const name = (x: ResumeExperience, i: number) =>
    [x.role, x.company].filter(Boolean).join(', ') || t('review.jobN', { n: i + 1 });
  return (
    <div className="cb-form">
      {list.map((x, i) => (
        <Fragment key={i}>
          {i > 0 && <Separator />}
          <Entry
            icon="work"
            title={name(x, i)}
            removeLabel={t('review.remove', { name: name(x, i) })}
            onRemove={() =>
              removeAt(list, i, onChange, {
                msg: t('review.removed', { name: name(x, i) }),
                undo: t('common:undo'),
              })
            }
          >
            <div className="split split-even">
              <ComboField
                label={t('review.role')}
                value={x.role}
                onChange={(v) => set(i, { role: v })}
                options={roles}
              />
              <Field
                label={t('review.company')}
                value={x.company}
                onChange={(e) => set(i, { company: e.target.value })}
                autoComplete="organization"
              />
            </div>
            <div className="split split-even">
              <MonthYearInput
                label={t('review.from')}
                value={month(x.from)}
                max={thisMonth()}
                onChange={(v) => v && set(i, { from: v })}
              />
              <MonthYearInput
                label={t('review.to')}
                value={month(x.to)}
                min={month(x.from) || undefined}
                max={thisMonth()}
                disabled={!x.to}
                onChange={(v) => v && set(i, { to: v })}
                hint={x.to ? undefined : t('review.now')}
              />
            </div>
            <SwitchRow
              label={t('review.current')}
              checked={!x.to}
              onChange={(on) => set(i, { to: on ? undefined : thisMonth() })}
            />
            <div className="split split-even">
              <Field
                label={t('review.jobPlace')}
                hint={t('review.optional')}
                placeholder={t('review.jobPlacePh')}
                value={x.place ?? ''}
                onChange={(e) => set(i, { place: e.target.value || undefined })}
              />
              <Field
                label={t('review.about')}
                hint={t('review.aboutHint')}
                value={x.about ?? ''}
                onChange={(e) => set(i, { about: e.target.value || undefined })}
              />
            </div>
            <TextAreaField
              label={t('review.bullet')}
              hint={t('review.bulletHint')}
              value={x.bullets.join('\n')}
              onChange={(v) => set(i, { bullets: v.split('\n') })}
              rows={3}
            />
          </Entry>
        </Fragment>
      ))}
      <div className="row">
        <Button
          kind="ghost"
          icon="plus"
          onClick={() =>
            onChange([...list, { company: '', role: '', from: thisMonth(), bullets: [''] }])
          }
        >
          {t('review.addExp')}
        </Button>
      </div>
    </div>
  );
}

export function EducationEditor({
  list,
  onChange,
}: {
  list: Education[];
  onChange: (l: Education[]) => void;
}) {
  const { t } = useT('resumes');
  const now = new Date().getFullYear();
  const years = Array.from({ length: 52 }, (_, k) => String(now + 6 - k));
  const set = (i: number, patch: Partial<Education>) =>
    onChange(list.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const name = (x: Education, i: number) => x.place || t('review.eduN', { n: i + 1 });
  return (
    <div className="cb-form">
      {list.map((x, i) => (
        <Fragment key={i}>
          {i > 0 && <Separator />}
          <Entry
            icon="education"
            title={name(x, i)}
            removeLabel={t('review.remove', { name: name(x, i) })}
            onRemove={() =>
              removeAt(list, i, onChange, {
                msg: t('review.removed', { name: name(x, i) }),
                undo: t('common:undo'),
              })
            }
          >
            <ComboField
              label={t('review.place')}
              value={x.place}
              onChange={(v) => set(i, { place: v })}
              options={UNIVERSITIES}
            />
            <ComboField
              label={t('review.field')}
              value={x.field}
              onChange={(v) => set(i, { field: v })}
              options={FIELDS}
            />
            <div className="split split-even">
              <SelectField<string>
                label={t('review.degree')}
                value={x.degree ?? ''}
                onChange={(v) => set(i, { degree: (v || undefined) as Degree | undefined })}
                options={[
                  { value: '', label: t('review.unknown') },
                  ...DEGREES.map((d) => ({ value: d, label: t(`review.degrees.${d}`) })),
                ]}
              />
              <SelectField<string>
                label={t('review.year')}
                hint={x.year && x.year > now ? t('review.yearFuture') : undefined}
                value={x.year ? String(x.year) : ''}
                onChange={(v) => set(i, { year: v ? Number(v) : undefined })}
                options={[
                  { value: '', label: t('review.unknown') },
                  ...years.map((y) => ({ value: y, label: y })),
                ]}
              />
            </div>
          </Entry>
        </Fragment>
      ))}
      <div className="row">
        <Button
          kind="ghost"
          icon="plus"
          onClick={() => onChange([...list, { place: '', field: '' }])}
        >
          {t('review.addEdu')}
        </Button>
      </div>
    </div>
  );
}

export function SummaryEditor({
  value,
  onChange,
}: {
  value?: string;
  onChange: (v: string | undefined) => void;
}) {
  const { t } = useT('resumes');
  return (
    <TextAreaField
      label={t('review.summary')}
      hint={t('review.summaryHint')}
      value={value ?? ''}
      onChange={(v) => onChange(v.trim() ? v : undefined)}
      rows={4}
    />
  );
}

export function ContactsEditor({
  r,
  onChange,
}: {
  r: Pick<Resume, 'email' | 'phone' | 'city' | 'links'>;
  onChange: (patch: Partial<Resume>) => void;
}) {
  const { t } = useT('resumes');
  const links = r.links ?? [];
  const setLink = (i: number, patch: Partial<{ label: string; url: string }>) =>
    onChange({ links: links.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  return (
    <div className="cb-form">
      <div className="split split-even">
        <Field
          label={t('review.email')}
          type="email"
          value={r.email}
          onChange={(e) => onChange({ email: e.target.value })}
          autoComplete="email"
        />
        <Field
          label={t('review.phone')}
          type="tel"
          inputMode="tel"
          value={r.phone ?? ''}
          onChange={(e) => onChange({ phone: e.target.value || undefined })}
          hint={t('review.phoneText')}
          autoComplete="tel"
        />
      </div>
      <Field
        label={t('review.city')}
        value={r.city}
        onChange={(e) => onChange({ city: e.target.value })}
        autoComplete="address-level2"
      />
      {links.map((x, i) => (
        <div key={i} className="cb-link-row">
          <ComboField
            label={t('review.linkLabel')}
            value={x.label}
            onChange={(v) => setLink(i, { label: v })}
            options={LINK_LABELS}
          />
          <Field
            label={t('review.linkUrl')}
            type="url"
            inputMode="url"
            placeholder="https://"
            value={x.url}
            onChange={(e) => setLink(i, { url: e.target.value })}
          />
          <Button
            kind="transparent"
            square
            icon="trash"
            aria-label={t('review.remove', { name: x.label || x.url })}
            onClick={() =>
              removeAt(links, i, (l) => onChange({ links: l }), {
                msg: t('review.removed', { name: x.label || x.url }),
                undo: t('common:undo'),
              })
            }
          />
        </div>
      ))}
      <div className="row">
        <Button
          kind="ghost"
          icon="plus"
          onClick={() => onChange({ links: [...links, { label: '', url: '' }] })}
        >
          {t('review.addLink')}
        </Button>
      </div>
    </div>
  );
}
const LINK_LABELS = ['LinkedIn', 'GitHub', 'Telegram', 'Портфолио', 'Behance', 'Сайт'];

export function ProjectsEditor({
  list,
  onChange,
}: {
  list: ResumeProject[];
  onChange: (l: ResumeProject[]) => void;
}) {
  const { t } = useT('resumes');
  const set = (i: number, patch: Partial<ResumeProject>) =>
    onChange(list.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const name = (x: ResumeProject, i: number) => x.title || t('review.projectN', { n: i + 1 });
  return (
    <div className="cb-form">
      {list.map((x, i) => (
        <Fragment key={i}>
          {i > 0 && <Separator />}
          <Entry
            icon="puzzle"
            title={name(x, i)}
            removeLabel={t('review.remove', { name: name(x, i) })}
            onRemove={() =>
              removeAt(list, i, onChange, {
                msg: t('review.removed', { name: name(x, i) }),
                undo: t('common:undo'),
              })
            }
          >
            <div className="split split-even">
              <Field
                label={t('review.projectTitle')}
                placeholder={t('review.projectTitlePh')}
                value={x.title}
                onChange={(e) => set(i, { title: e.target.value })}
              />
              <Field
                label={t('review.projectRole')}
                hint={t('review.optional')}
                placeholder={t('review.projectRolePh')}
                value={x.role ?? ''}
                onChange={(e) => set(i, { role: e.target.value || undefined })}
              />
            </div>
            <div className="split split-even">
              <Field
                label={t('review.projectPeriod')}
                hint={t('review.optional')}
                placeholder="2024 – 2025"
                value={x.period ?? ''}
                onChange={(e) => set(i, { period: e.target.value || undefined })}
              />
              <Field
                label={t('review.jobPlace')}
                hint={t('review.optional')}
                placeholder={t('review.jobPlacePh')}
                value={x.place ?? ''}
                onChange={(e) => set(i, { place: e.target.value || undefined })}
              />
            </div>
            <TextAreaField
              label={t('review.projectWhat')}
              hint={t('review.bulletHint')}
              value={x.bullets.join('\n')}
              onChange={(v) => set(i, { bullets: v.split('\n') })}
              rows={3}
            />
          </Entry>
        </Fragment>
      ))}
      <div className="row">
        <Button
          kind="ghost"
          icon="plus"
          onClick={() => onChange([...list, { title: '', bullets: [''] }])}
        >
          {t('review.addProject')}
        </Button>
      </div>
    </div>
  );
}

export function ExtraEditor({
  list,
  onChange,
}: {
  list: NonNullable<Resume['extra']>;
  onChange: (l: NonNullable<Resume['extra']>) => void;
}) {
  const { t } = useT('resumes');
  const set = (i: number, patch: Partial<{ label: string; text: string }>) =>
    onChange(list.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const labels = t('review.extraLabels', { returnObjects: true }) as string[];
  return (
    <div className="cb-form">
      {list.map((x, i) => (
        <div key={i} className="cb-link-row">
          <ComboField
            label={t('review.extraLabel')}
            value={x.label}
            onChange={(v) => set(i, { label: v })}
            options={labels}
          />
          <Field
            label={t('review.extraText')}
            value={x.text}
            onChange={(e) => set(i, { text: e.target.value })}
          />
          <Button
            kind="transparent"
            square
            icon="trash"
            aria-label={t('review.remove', { name: x.label || x.text })}
            onClick={() =>
              removeAt(list, i, onChange, {
                msg: t('review.removed', { name: x.label || x.text }),
                undo: t('common:undo'),
              })
            }
          />
        </div>
      ))}
      <div className="row">
        <Button
          kind="ghost"
          icon="plus"
          onClick={() => onChange([...list, { label: '', text: '' }])}
        >
          {t('review.addExtra')}
        </Button>
      </div>
    </div>
  );
}

export function EducationView({ list }: { list: Education[] }) {
  const { t } = useT('resumes');
  if (list.length === 0) {
    return (
      <p data-text-style="body" className="muted">
        {t('review.noEducation')}
      </p>
    );
  }
  return (
    <div>
      {withKeys(list, (x) => JSON.stringify(x)).map(({ key, item: x }, i) => (
        <InfoRow
          key={key}
          icon="education"
          title={x.place}
          last={i === list.length - 1}
          text={[x.degree && t(`review.degrees.${x.degree}`), x.field, x.year]
            .filter(Boolean)
            .join(', ')}
        />
      ))}
    </div>
  );
}

export function ExperienceView({ list }: { list: ResumeExperience[] }) {
  const { t } = useT('resumes');
  const f = useFormat();
  const m = (iso: string) => {
    const d = new Date(iso);
    return `${new Intl.DateTimeFormat(f.locale, { month: 'long' }).format(d)} ${d.getFullYear()}`;
  };
  return (
    <div>
      {withKeys(list, (x) => JSON.stringify(x)).map(({ key, item: x }, i) => (
        <InfoRow
          key={key}
          icon="work"
          title={[x.role, x.company].filter(Boolean).join(', ') || t('review.jobN', { n: i + 1 })}
          last={i === list.length - 1}
          text={`${f.cap(`${m(x.from)} – ${x.to ? m(x.to) : t('review.nowShort')}`)}${x.bullets.some(Boolean) ? ` · ${x.bullets.filter(Boolean).join(', ')}` : ''}`}
        />
      ))}
    </div>
  );
}

export function ProjectsView({ list }: { list: ResumeProject[] }) {
  const { t } = useT('resumes');
  if (list.length === 0) {
    return (
      <p data-text-style="body" className="muted">
        {t('review.noProjects')}
      </p>
    );
  }
  return (
    <div>
      {withKeys(list, (x) => JSON.stringify(x)).map(({ key, item: x }, i) => (
        <InfoRow
          key={key}
          icon="puzzle"
          title={x.role ? `${x.title} (${x.role})` : x.title || t('review.projectN', { n: i + 1 })}
          last={i === list.length - 1}
          text={[x.period, x.place, x.bullets.filter(Boolean).join(', ')]
            .filter(Boolean)
            .join(' · ')}
        />
      ))}
    </div>
  );
}

export function ExtraView({ list }: { list: NonNullable<Resume['extra']> }) {
  const { t } = useT('resumes');
  if (list.length === 0) {
    return (
      <p data-text-style="body" className="muted">
        {t('review.noExtra')}
      </p>
    );
  }
  return (
    <div>
      {withKeys(list, (x) => JSON.stringify(x)).map(({ key, item: x }, i) => (
        <InfoRow key={key} icon="star" title={x.label} text={x.text} last={i === list.length - 1} />
      ))}
    </div>
  );
}
