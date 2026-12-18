import { useState } from 'react';
import { Button, ChoiceTiles, Chips, Field, TextAreaField } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import type { Vacancy } from '@/shared/model/types';
import { lines } from '../model/debrief';
import type { How } from '../model/debrief';

export interface DebriefDraft {
  how?: How;
  asked: string[];
  stuck: string[];
  next: string;
}

export const draftOf = (d?: {
  how: How;
  asked: string;
  stuck: string;
  next: string;
}): DebriefDraft => ({
  how: d?.how,
  asked: lines(d?.asked ?? ''),
  stuck: lines(d?.stuck ?? ''),
  next: d?.next ?? '',
});

export function DebriefFields({
  value,
  onChange,
  v,
  full,
}: {
  value: DebriefDraft;
  onChange: (d: DebriefDraft) => void;
  v?: Vacancy;
  full?: boolean;
}) {
  const { t } = useT('events');
  const [own, setOwn] = useState('');
  const base = t('debrief.topics', { returnObjects: true }) as string[];
  const skills = [...(v?.matched ?? []), ...(v?.gaps ?? []).map((g) => g.text)]
    .filter((s) => s.length <= 24)
    .slice(0, 6);
  const topics = [...new Set([...base, ...skills, ...value.asked, ...value.stuck])];
  const set = (patch: Partial<DebriefDraft>) => onChange({ ...value, ...patch });
  const add = () => {
    const x = own.trim();
    if (x) {
      set({ asked: [...new Set([...value.asked, x])] });
    }
    setOwn('');
  };
  return (
    <div className="stack" style={{ gap: 24 }}>
      <section className="stack-8" aria-labelledby="db-how">
        <h3 id="db-how" data-text-style="label-lg">
          {t('debrief.how')}
        </h3>
        <ChoiceTiles<How>
          label={t('debrief.how')}
          value={value.how}
          onChange={(how) => set({ how })}
          items={[
            { value: 'good', title: t('after.good'), icon: 'smile' },
            { value: 'unsure', title: t('after.unsure'), icon: 'meh' },
            { value: 'bad', title: t('after.bad'), icon: 'frown' },
          ]}
        />
        {value.how && (
          <p data-text-style="body-sm" className="muted">
            {t(`after.${value.how}Text`)}
          </p>
        )}
      </section>
      <section className="stack-8" aria-labelledby="db-asked">
        <h3 id="db-asked" data-text-style="label-lg">
          {t('debrief.asked')}
        </h3>
        <Chips
          label={t('debrief.asked')}
          options={topics}
          value={value.asked}
          onChange={(asked) => set({ asked, stuck: value.stuck.filter((s) => asked.includes(s)) })}
        />
        <form
          className="row"
          style={{ alignItems: 'flex-end' }}
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <div style={{ flex: 1 }}>
            <Field
              label={<span className="sr-only">{t('debrief.own')}</span>}
              placeholder={t('debrief.ownPh')}
              value={own}
              onChange={(e) => setOwn(e.target.value)}
            />
          </div>
          <Button kind="ghost" size="md" icon="plus" type="submit" disabled={!own.trim()}>
            {t('debrief.add')}
          </Button>
        </form>
      </section>
      {full && (
        <section className="stack-8" aria-labelledby="db-stuck">
          <h3 id="db-stuck" data-text-style="label-lg">
            {t('debrief.stuck')}
          </h3>
          {value.asked.length > 0 ? (
            <>
              <Chips
                label={t('debrief.stuck')}
                options={value.asked}
                value={value.stuck}
                onChange={(stuck) => set({ stuck })}
              />
              <p data-text-style="body-sm" className="muted">
                {t('debrief.stuckHint')}
              </p>
            </>
          ) : (
            <p data-text-style="body-sm" className="muted">
              {t('debrief.stuckEmpty')}
            </p>
          )}
        </section>
      )}
      {full && (
        <TextAreaField
          label={t('debrief.next')}
          hint={t('debrief.nextHint')}
          value={value.next}
          onChange={(next) => set({ next })}
          rows={3}
        />
      )}
    </div>
  );
}
