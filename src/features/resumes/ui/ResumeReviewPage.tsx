import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import {
  FORM_GAP,
  Badge,
  Button,
  Card,
  ComboField,
  Empty,
  Field,
  InfoRow,
  PageHeader,
  Skeleton,
  StatusLine,
  TagEditor,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useDebounced } from '@/shared/lib/debounce';
import type { Resume } from '@/shared/model/types';
import { useResume, useResumes, useUpdateResume } from '../model/useResumes';
import { useSuggest } from '@/features/vacancies/model/suggest';
import { ProfileDialog } from '@/features/profile/ui/ProfileDialog';
import { checkHonesty } from '../model/honesty';
import { useSkillProof } from '../model/skillProof';
import { useModelReady } from '@/features/models/model/store';
import { HonestyReport } from './HonestyReport';
import {
  ContactsEditor,
  EducationEditor,
  EducationView,
  ExperienceEditor,
  ExperienceView,
  ExtraEditor,
  ExtraView,
  ProjectsEditor,
  ProjectsView,
  SummaryEditor,
} from './ResumeEditors';
import { educationLine, educationsOf } from '../model/education';
import { withKeys } from '../model/keys';

export function ResumeReviewPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const search = useSearch({ strict: false }) as { parsed?: boolean };
  const { t } = useT('resumes');
  const q = useResume(id);
  const [stage, setStage] = useState(search.parsed ? 0 : 4);
  useEffect(() => {
    const h = stage < 4 ? setTimeout(() => setStage((s) => s + 1), 700) : undefined;
    return () => clearTimeout(h);
  }, [stage]);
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
  if (!q.data) {
    return (
      <Card>
        <Skeleton h={200} r={16} />
      </Card>
    );
  }
  return <Review key={q.data.id} r={q.data} stage={stage} fresh={Boolean(search.parsed)} />;
}

function Review({ r, stage, fresh }: { r: Resume; stage: number; fresh: boolean }) {
  const { t } = useT('resumes');
  const navigate = useNavigate();
  const update = useUpdateResume();
  const [d, setD] = useState(r);
  const [edit, setEdit] = useState<string | null>(null);
  const [skill, setSkill] = useState('');
  const suggest = useSuggest();
  const onAddSkill = (s: string) => {
    if (s.trim() && !d.skills.includes(s.trim())) {
      onSave({ skills: [...d.skills, s.trim()] });
    }
    setSkill('');
  };
  const [profile, setProfile] = useState(false);
  const loading = stage < 4;
  const all = useResumes().data ?? [];
  const mainTitle = all.find((x) => x.main && x.id !== r.id)?.title;
  const makeMain = () => {
    for (const x of all) {
      if (x.main && x.id !== r.id) {
        update.mutate({ id: x.id, patch: { main: false } });
      }
    }
    update.mutate(
      { id: r.id, patch: { main: true } },
      {
        onSuccess: () =>
          toast(t('madeMainRescore', { title: d.title }), {
            action: {
              label: t('toVacancies'),
              onClick: () => {
                void navigate({ to: '/vacancies' });
              },
            },
          }),
      },
    );
  };
  const model = useModelReady();
  const proof = useSkillProof(r, !loading && edit === null);
  const unsaved = useRef<Partial<Resume>>({});
  const persist = useDebounced(() => {
    const patch = unsaved.current;
    unsaved.current = {};
    update.mutate({ id: r.id, patch });
  });
  const onSave = (patch: Partial<Resume>) => {
    setD({ ...d, ...patch });
    unsaved.current = { ...unsaved.current, ...patch };
    persist(undefined);
  };
  const editBtn = (block: string) => (
    <Button
      kind="transparent"
      icon={edit === block ? 'check' : 'edit'}
      onClick={() => setEdit(edit === block ? null : block)}
    >
      {edit === block ? t('review.done') : t('review.edit')}
    </Button>
  );
  const onConfirm = () => {
    toast(t('review.confirmed'), { tone: 'success' });
    if (fresh) {
      setProfile(true);
    } else {
      void navigate({ to: '/resumes' });
    }
  };

  if (!loading && d.experience.length === 0 && edit !== 'exp') {
    return (
      <div className="stack-24">
        <PageHeader title={t('review.title')} back="/resumes" />
        <Card>
          <Empty
            icon="doc"
            title={t('review.empty.title')}
            text={t('review.empty.text')}
            actions={
              <>
                <Button
                  size="md"
                  onClick={() => {
                    onSave({
                      experience: [
                        { company: '', role: '', from: new Date().toISOString(), bullets: [''] },
                      ],
                    });
                    setEdit('exp');
                  }}
                >
                  {t('review.empty.steps')}
                </Button>
                <Button size="md" kind="ghost" to="/resumes" search={{ add: true }}>
                  {t('review.empty.paste')}
                </Button>
              </>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="stack-24">
      <PageHeader
        title={loading ? t('review.loading.title') : t('review.title')}
        back="/resumes"
        sub={loading ? t('review.loading.sub') : t('review.sub', { file: d.fileName })}
        actions={
          loading ? (
            <Button size="md" kind="transparent" to="/resumes">
              {t('review.loading.cancel')}
            </Button>
          ) : (
            <Button size="md" icon="check" onClick={onConfirm}>
              {t('review.confirm')}
            </Button>
          )
        }
      />
      {!loading && !r.main && mainTitle && (
        <StatusLine tone="info" action={{ label: t('review.makeMain'), onClick: makeMain }}>
          {t('review.notMain', { title: mainTitle })}
        </StatusLine>
      )}
      {!loading && d.doubts.length > 0 && (
        <StatusLine tone="warning">
          {t('review.doubts')}: {d.doubts.join('. ')}
        </StatusLine>
      )}
      {!loading && (
        <Field
          label={t('review.name')}
          value={d.title}
          onChange={(e) => setD({ ...d, title: e.target.value })}
          onBlur={() => onSave({ title: d.title })}
        />
      )}
      <div className="split split-even">
        <div className="stack-24">
          {!loading && (
            <Card
              title={t('review.summary')}
              gap={edit === 'summary' ? FORM_GAP : 8}
              aside={editBtn('summary')}
            >
              {edit === 'summary' ? (
                <SummaryEditor value={d.summary} onChange={(summary) => onSave({ summary })} />
              ) : (
                <p data-text-style="body" className={d.summary ? undefined : 'muted'}>
                  {d.summary || t('review.noSummary')}
                </p>
              )}
            </Card>
          )}
          <Card
            title={t('review.experience')}
            gap={edit === 'exp' ? FORM_GAP : 4}
            aside={stage > 0 && editBtn('exp')}
          >
            {stage < 1 ? (
              <>
                <Skeleton w="60%" />
                <Skeleton w="40%" h={12} mt={8} />
              </>
            ) : edit === 'exp' ? (
              <ExperienceEditor
                list={d.experience}
                onChange={(experience) => onSave({ experience })}
                roles={suggest.roles}
              />
            ) : (
              <ExperienceView list={d.experience} />
            )}
          </Card>
          {!loading && (
            <Card
              title={t('review.projects')}
              gap={edit === 'projects' ? FORM_GAP : 4}
              aside={editBtn('projects')}
            >
              {edit === 'projects' ? (
                <ProjectsEditor
                  list={d.projects ?? []}
                  onChange={(projects) => onSave({ projects })}
                />
              ) : (
                <ProjectsView list={d.projects ?? []} />
              )}
            </Card>
          )}
          <Card
            title={t('review.education')}
            gap={edit === 'edu' ? FORM_GAP : 4}
            aside={stage > 1 && editBtn('edu')}
          >
            {stage < 2 ? (
              <>
                <Skeleton w="60%" />
                <Skeleton w="40%" h={12} mt={8} />
              </>
            ) : edit === 'edu' ? (
              <EducationEditor
                list={educationsOf(d)}
                onChange={(educations) =>
                  onSave({ educations, education: educationLine(educations) })
                }
              />
            ) : (
              <EducationView list={educationsOf(d)} />
            )}
          </Card>
        </div>
        <div className="stack-24">
          <Card
            title={t('review.contacts')}
            gap={edit === 'contacts' ? FORM_GAP : 4}
            aside={stage > 2 && editBtn('contacts')}
          >
            {stage < 3 ? (
              <>
                <Skeleton w="50%" />
                <Skeleton w="70%" h={12} mt={8} />
              </>
            ) : edit === 'contacts' ? (
              <ContactsEditor r={d} onChange={onSave} />
            ) : (
              <div>
                <InfoRow
                  icon="mail"
                  title={d.email || t('review.unknown')}
                  text={t('review.email')}
                />
                <InfoRow
                  icon="phone"
                  title={d.phone || t('review.unknown')}
                  text={d.phone ? t('review.phoneText') : t('review.phone')}
                />
                <InfoRow
                  icon="globe"
                  title={d.city || t('review.unknown')}
                  text={t('review.city')}
                  last={!d.links?.length}
                />
                {withKeys(d.links ?? [], (x) => x.url).map(({ key, item: x }, i, links) => (
                  <InfoRow
                    key={key}
                    icon="link"
                    title={x.label || x.url}
                    text={x.url}
                    last={i === links.length - 1}
                  />
                ))}
              </div>
            )}
          </Card>
          <Card title={t('review.skills')} gap={12} aside={stage > 3 && editBtn('skills')}>
            {stage < 4 ? (
              <Skeleton w="80%" h={24} r={12} />
            ) : (
              <>
                {edit === 'skills' ? (
                  <TagEditor
                    size="sm"
                    label={t('review.skills')}
                    values={d.skills}
                    removeLabel={(s) => t('review.removeSkill', { skill: s })}
                    onRemove={(s) => onSave({ skills: d.skills.filter((x) => x !== s) })}
                  />
                ) : (
                  <div className="row-wrap">
                    {d.skills.map((s) => (
                      <Badge key={s} size="sm" variant="neutral">
                        {s}
                      </Badge>
                    ))}
                  </div>
                )}
                {edit === 'skills' && (
                  <form
                    className="row"
                    style={{ alignItems: 'flex-end' }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      onAddSkill(skill);
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <ComboField
                        label={t('review.addSkill')}
                        placeholder={t('review.skillPh')}
                        value={skill}
                        onChange={(next) => setSkill(next)}
                        onPick={onAddSkill}
                        options={suggest.skills.filter((s) => !d.skills.includes(s))}
                      />
                    </div>
                    <Button kind="ghost" size="md" icon="plus" type="submit">
                      {t('review.addSkill')}
                    </Button>
                  </form>
                )}
              </>
            )}
          </Card>
          {!loading && (
            <Card
              title={t('review.extra')}
              gap={edit === 'extra' ? FORM_GAP : 4}
              aside={editBtn('extra')}
            >
              {edit === 'extra' ? (
                <ExtraEditor list={d.extra ?? []} onChange={(extra) => onSave({ extra })} />
              ) : (
                <ExtraView list={d.extra ?? []} />
              )}
            </Card>
          )}
        </div>
      </div>
      {!loading &&
        (() => {
          const found = checkHonesty(
            d.experience.flatMap((x) => [x.role, ...x.bullets]),
            d.skills,
            [
              d.role,
              d.summary ?? '',
              ...d.experience.map((x) => x.about ?? ''),
              ...(d.projects ?? []).flatMap((p) => [
                p.title,
                p.role ?? '',
                p.text ?? '',
                ...p.bullets,
              ]),
            ],
            proof.checking ? 'pending' : proof.proofs,
          );
          return (
            <Card
              title={t('honesty.title')}
              gap={12}
              aside={
                !proof.checking && (
                  <span data-text-style="body-sm" className="muted">
                    {t('honesty.result', { count: found.length })}
                  </span>
                )
              }
            >
              <p data-text-style="body-sm" className="muted">
                {t('honesty.text')}
              </p>
              {proof.checking && (
                <StatusLine tone="neutral" busy>
                  {t('honesty.checking')}
                </StatusLine>
              )}
              {proof.failed && (
                <StatusLine
                  tone="warning"
                  action={{ label: t('common:retry'), onClick: proof.retry }}
                >
                  {t('honesty.checkFailed')}
                </StatusLine>
              )}
              {!model && found.some((x) => x.hits[0].kind === 'unchecked') && (
                <p data-text-style="body-sm" className="muted">
                  {t('honesty.checkModel')}
                </p>
              )}
              <HonestyReport findings={found} />
            </Card>
          );
        })()}
      <ProfileDialog
        open={profile}
        onClose={() => {
          setProfile(false);
          void navigate({ to: '/resumes' });
        }}
      />
    </div>
  );
}
