import { useMemo } from 'react';
import type { TFunction } from 'i18next';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { Resume, Vacancy } from '@/shared/model/types';
import { useVacancy } from '@/features/vacancies/model/useVacancies';
import { useResumes } from '@/features/resumes/model/useResumes';
import { useAdaptation } from './store';
import type { Edit, Session } from './store';
import { applyEdits, coverLinks } from './generate';

const dot = (s: string) => `${s}.`.replace(/\.\.$/, '.');
const inline = (s: string) =>
  /^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;

export function packageTexts(
  v: Vacancy,
  r: Resume,
  s: Session,
  { t, list }: { t: TFunction; list: (x: string[]) => string },
) {
  const doc = applyEdits(r, s.edits);
  const made = s.texts;
  const fact = doc.experience[0]?.bullets[0] ?? '';
  const links = coverLinks(v, doc, s);
  const backed = links.flatMap((l) => (l.fact ? [{ req: l.req, fact: l.fact }] : []));
  const named = links.filter((l) => l.source === 'skills').map((l) => l.req);
  const gap = links.find((l) => l.source === 'none' && v.gaps.some((g) => g.text === l.req));
  const cover =
    made?.cover ||
    [
      t('pkg.coverHello'),
      t('pkg.coverIntro', { title: v.title, company: v.company }),
      backed.length > 0 ? backed.map((l) => `— ${l.req}: ${dot(inline(l.fact))}`).join('\n') : '',
      named.length > 0 ? t('pkg.coverNamed', { list: list(named) }) : '',
      gap ? t('pkg.coverGap', { gap: gap.req }) : '',
      t('pkg.coverBye'),
      doc.name,
    ]
      .filter(Boolean)
      .join('\n\n');
  const skills = list(v.matched.slice(0, 3));
  const about = made?.about || t('pkg.hhAboutText', { role: doc.role, fact: dot(fact), skills });
  const qa = made?.qa.length
    ? made.qa
    : (t('pkg.qa', {
        returnObjects: true,
        fact: dot(fact),
        factInline: dot(inline(fact)),
        skills,
      }) as Array<{ q: string; a: string }>);
  const lead = backed[0]?.fact ?? fact;
  const message =
    made?.message ||
    t('pkg.msgText', { name: doc.name.split(' ')[0], title: v.title, fact: dot(inline(lead)) });
  return { doc, cover, about, skills: doc.skills, links, thin: backed.length < 2, qa, message };
}

export function usePackageTexts(vacancyId: string) {
  const { t } = useT('adaptation');
  const f = useFormat();
  const v = useVacancy(vacancyId).data;
  const resumes = useResumes().data;
  const s = useAdaptation((st) => st.sessions[vacancyId]);
  const r = resumes?.find((x) => x.id === s?.resumeId);
  return useMemo(
    () => (v && r && s?.generatedAt ? packageTexts(v, r, s, { t, list: f.list }) : null),
    [v, r, s, t, f.list],
  );
}

export function tellHint(e: Edit, t: TFunction) {
  if (e.tell) {
    return e.tell;
  }
  if (e.section === 'skills') {
    return t('pkg.tell.skills', { first: e.after.split(', ')[0] });
  }
  if (e.source === 'answer') {
    return t('pkg.tell.answer', { gap: e.sourceNote });
  }
  return t('pkg.tell.reworded');
}
