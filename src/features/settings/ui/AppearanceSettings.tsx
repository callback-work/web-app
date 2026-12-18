import { useId } from 'react';
import { Card, RadioInput } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useTheme } from '../model/theme';
import { THEME_CHOICES } from '../constants/theme';
import type { ThemeChoice } from '../types/theme';

function Preview({ kind }: { kind: ThemeChoice }) {
  return (
    <span className="cb-theme-preview" data-kind={kind} aria-hidden="true">
      <span className="cb-theme-half" data-t={kind === 'dark' ? 'dark' : 'light'}>
        <span />
        <span />
        <span />
      </span>
      {kind === 'system' && (
        <span className="cb-theme-half" data-t="dark">
          <span />
          <span />
          <span />
        </span>
      )}
    </span>
  );
}

export function AppearanceSettings() {
  const { t } = useT('settings');
  const { choice, resolved, setTheme } = useTheme();
  const name = useId();
  return (
    <Card title={t('appearance.title')} gap={16}>
      <div role="radiogroup" aria-label={t('appearance.title')} className="cb-theme-grid">
        {THEME_CHOICES.map((c) => (
          <label key={c} className="cb-theme-tile">
            <Preview kind={c} />
            <span className="cb-theme-label">
              <RadioInput
                name={name}
                value={c}
                checked={choice === c}
                onChange={() => setTheme(c)}
              />
              <span data-text-style={choice === c ? 'label' : 'body-sm'}>
                {t(`appearance.${c}`)}
              </span>
            </span>
          </label>
        ))}
      </div>
      <p data-text-style="body-sm" className="muted" aria-live="polite">
        {choice === 'system'
          ? t('appearance.systemNow', { theme: t(`appearance.now.${resolved}`) })
          : t(`appearance.hint.${choice}`)}
      </p>
    </Card>
  );
}
