import { useState } from 'react';
import {
  Button,
  ComboField,
  DateInput,
  NumberInput,
  Segmented,
  SwitchRow,
  TagEditor,
} from '@/shared/ui';
import { useSuggest } from '@/features/vacancies/model/suggest';
import { useT } from '@/shared/i18n';
import { PACE_PLAN } from '../model/store';
import type { Format, Level, Pace, Profile } from '../model/store';

export function ProfileForm({
  value,
  onChange,
}: {
  value: Profile;
  onChange: (p: Profile) => void;
}) {
  const { t } = useT('profile');
  const [role, setRole] = useState('');
  const [adding, setAdding] = useState(false);
  const set = (p: Partial<Profile>) => onChange({ ...value, ...p });
  const suggest = useSuggest();
  const onAddRole = (r: string) => {
    if (r.trim()) {
      set({ roles: [...value.roles, r.trim()].slice(0, 2) });
    }
    setRole('');
    setAdding(false);
  };
  return (
    <div className="cb-form">
      <div className="cb-field">
        <span data-text-style="label">{t('roles')}</span>
        <div className="row-wrap">
          {value.roles.length > 0 && (
            <TagEditor
              label={t('roles')}
              values={value.roles}
              removeLabel={(r) => t('removeRole', { role: r })}
              onRemove={(r) => set({ roles: value.roles.filter((x) => x !== r) })}
            />
          )}
          {value.roles.length < 2 && !adding && (
            <Button kind="transparent" icon="plus" onClick={() => setAdding(true)}>
              {t('addRole')}
            </Button>
          )}
        </div>
        {adding && (
          <form
            className="row"
            style={{ alignItems: 'flex-end' }}
            onSubmit={(e) => {
              e.preventDefault();
              onAddRole(role);
            }}
          >
            <div style={{ flex: 1 }}>
              <ComboField
                aria-label={t('addRole')}
                placeholder={t('rolePh')}
                value={role}
                onChange={(r) => setRole(r)}
                onPick={onAddRole}
                options={suggest.roles.filter((r) => !value.roles.includes(r))}
                autoFocus
              />
            </div>
            <Button kind="ghost" size="md" type="submit">
              {t('common:save')}
            </Button>
          </form>
        )}
      </div>
      <div className="cb-field">
        <span data-text-style="label">{t('level')}</span>
        <Segmented<Level>
          stretch
          label={t('level')}
          value={value.level ?? 'any'}
          onChange={(v) => set({ level: v })}
          items={(['junior', 'middle', 'senior', 'any'] as const).map((v) => ({
            value: v,
            label: t(`levels.${v}`),
          }))}
        />
      </div>
      <ComboField
        label={t('cities')}
        value={value.cities}
        onChange={(v) => set({ cities: v })}
        options={suggest.cities}
        multi
        hint={t('citiesHint')}
        autoComplete="off"
      />
      <div className="split split-even">
        <NumberInput
          label={t('salary')}
          value={value.salary || Number.NaN}
          onChange={(n) => set({ salary: n || 0 })}
          hint={t('salaryHint')}
        />
        <NumberInput
          label={t('salaryTo')}
          value={value.salaryTo || Number.NaN}
          onChange={(n) => set({ salaryTo: n || undefined })}
          error={value.salaryTo && value.salaryTo < value.salary ? t('salaryToLow') : undefined}
          hint={t('salaryToHint')}
        />
      </div>
      <div className="cb-field">
        <span data-text-style="label">{t('format')}</span>
        <Segmented<Format>
          stretch
          label={t('format')}
          value={value.format}
          onChange={(v) => set({ format: v })}
          items={(['office', 'hybrid', 'remote', 'any'] as const).map((v) => ({
            value: v,
            label: t(`formats.${v}`),
          }))}
        />
      </div>
      <ComboField
        label={t('stop')}
        value={value.stop ?? ''}
        onChange={(v) => set({ stop: v })}
        options={suggest.companies}
        multi
        placeholder={t('stopPh')}
        hint={t('stopHint')}
      />
      <div className="cb-field">
        <SwitchRow
          label={t('employers.title')}
          description={value.employers?.length ? t('employers.text') : t('employers.none')}
          checked={value.hideEmployers}
          onChange={(v) => set({ hideEmployers: v })}
        />
        {value.hideEmployers && (value.employers?.length ?? 0) > 0 && (
          <TagEditor
            label={t('employers.title')}
            values={value.employers}
            removeLabel={(c) => t('employers.remove', { company: c })}
            onRemove={(c) => set({ employers: value.employers.filter((x) => x !== c) })}
          />
        )}
      </div>
      <DateInput
        label={t('until')}
        value={value.until ?? ''}
        onChange={(v) => set({ until: v || undefined })}
        min={new Date().toISOString().slice(0, 10)}
        hint={t('untilHint')}
      />
      <div className="cb-field">
        <span data-text-style="label">{t('pace')}</span>
        <Segmented<Pace>
          stretch
          label={t('pace')}
          value={value.pace}
          onChange={(v) => set({ pace: v })}
          items={(['calm', 'normal', 'hard'] as const).map((v) => ({
            value: v,
            label: t(`paces.${v}`, { n: PACE_PLAN[v] }),
          }))}
        />
      </div>
    </div>
  );
}
