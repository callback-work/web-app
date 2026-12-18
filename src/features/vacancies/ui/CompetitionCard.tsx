import {
  Badge,
  Button,
  Card,
  Table,
  TableBody,
  TableData,
  TableHead,
  TableHeading,
  TableRow,
} from '@/shared/ui';
import type { BadgeVariant } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useProfile } from '@/features/profile/model/store';
import { competition, REPORT_DATE } from '../model/competition';
import type { Level } from '../model/competition';

const TONE: Record<Level, BadgeVariant> = {
  low: 'success',
  normal: 'neutral',
  high: 'warning',
  veryHigh: 'error',
};

export function CompetitionCard() {
  const { t } = useT('vacancies');
  const f = useFormat();
  const roles = useProfile((p) => p.roles);
  const cities = useProfile((p) => p.cities);
  const rows = competition(roles, cities);
  if (rows.length === 0) {
    return (
      <Card title={t('market.title')} gap={12}>
        <p data-text-style="body" className="muted">
          {t('market.noRoles')}
        </p>
        <div className="row">
          <Button kind="ghost" to="/settings/profile">
            {t('market.setRoles')}
          </Button>
        </div>
      </Card>
    );
  }
  const top = rows.reduce((a, b) => (b.index > a.index ? b : a));
  const delta = (r: (typeof rows)[number]) => {
    const d = Math.round((r.index - r.prev) * 10) / 10;
    return d === 0
      ? t('market.same')
      : t(d > 0 ? 'market.up' : 'market.down', { n: f.number(Math.abs(d)) });
  };
  return (
    <Card title={t('market.title')} gap={12}>
      <p data-text-style="body" className="muted">
        {t('market.text')}
      </p>
      <Table>
        <TableHead>
          <TableRow>
            <TableHeading scope="col">{t('market.role')}</TableHeading>
            <TableHeading scope="col">{t('market.region')}</TableHeading>
            <TableHeading scope="col">{t('market.index')}</TableHeading>
            <TableHeading scope="col">{t('market.month')}</TableHeading>
            <TableHeading scope="col">{t('market.level')}</TableHeading>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={`${r.role}-${r.region}`}>
              <TableHeading scope="row">{r.role}</TableHeading>
              <TableData>{t(`market.regions.${r.region}`)}</TableData>
              <TableData>{f.number(r.index)}</TableData>
              <TableData>{delta(r)}</TableData>
              <TableData>
                <Badge variant={TONE[r.level]}>{t(`market.levels.${r.level}`)}</Badge>
              </TableData>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p data-text-style="body">
        {t(`market.advice.${top.level}`, { role: top.role, n: f.number(Math.floor(top.index)) })}
      </p>
      <p data-text-style="body-sm" className="muted">
        {t('market.source', { date: f.day(REPORT_DATE) })}
      </p>
    </Card>
  );
}
