import type { ReactNode } from 'react';
import { Badge, InfoRow } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import type { HonestyFinding, HonestyKind } from '../model/honesty';

const ICON = {
  number: 'chart',
  verb: 'flag',
  role: 'user',
  buzz: 'chat',
  skill: 'help',
  vague: 'help',
  unchecked: 'help',
} as const;
const SKILL: HonestyKind[] = ['skill', 'vague', 'unchecked'];

function marked(line: string, words: string[]): ReactNode[] {
  const re = new RegExp(
    `(${words.map((w) => w.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)).join('|')})`,
    'giu',
  );
  return line.split(re).map((part, i) =>
    i % 2 ? (
      <mark key={i} className="cb-hl">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function HonestyReport({ findings }: { findings: HonestyFinding[] }) {
  const { t } = useT('resumes');
  if (findings.length === 0) {
    return <p data-text-style="body">{t('honesty.clean')}</p>;
  }
  return (
    <div>
      {findings.map((x, i) => {
        const kinds = [...new Set(x.hits.map((h) => h.kind))] as HonestyKind[];
        const skill = SKILL.includes(kinds[0]);
        const ask = kinds
          .map((k) =>
            t(`honesty.ask.${k}`, {
              word: x.hits
                .filter((h) => h.kind === k)
                .map((h) => h.word)
                .join('», «'),
              where: x.hits.find((h) => h.kind === k)?.where,
            }),
          )
          .join(' ');
        return (
          <InfoRow
            key={`${x.line}${i}`}
            icon={ICON[kinds[0]]}
            title={
              skill
                ? x.line
                : marked(
                    x.line,
                    x.hits.map((h) => h.word),
                  )
            }
            text={ask}
            right={
              <span className="row-wrap" style={{ gap: 4, justifyContent: 'flex-end' }}>
                {kinds.map((k) => (
                  <Badge key={k} variant="warning">
                    {t(`honesty.kind.${k}`)}
                  </Badge>
                ))}
              </span>
            }
            last={i === findings.length - 1}
          />
        );
      })}
    </div>
  );
}
