import { useQuery } from '@tanstack/react-query';
import type { Resume } from '@/shared/model/types';
import { ask } from '@/features/models/model/llm';
import { useModelReady } from '@/features/models';
import { readStored, writeStored } from '@/shared/lib/storage';
import { proofLines, unnamed } from './honesty';

/**
 * F-24: a skill can be shown without its name: «наставлял двух джунов» is Mentoring, «проверял пул-реквесты» is Code Review.
 * Words can't see that, so the skills no line names go to the model, which reads the lines for meaning.
 * shown — a line shows the work; vague — a line is close, but the tool isn't clear from it; none — no line.
 */
export type ProofStatus = 'shown' | 'vague' | 'none';
export interface Proof { status: ProofStatus; line?: string }
export type Proofs = Record<string, Proof>;

const SCHEMA = {
  type: 'object',
  properties: {
    skills: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          skill: { type: 'string', description: 'Навык как в списке' },
          status: { type: 'string', enum: ['shown', 'vague', 'none'] },
          line: { type: 'integer', description: 'Номер строки; -1, если none' },
        },
        required: ['skill', 'status', 'line'],
      },
    },
  },
  required: ['skills'],
};

const SYSTEM = `Тебе дают пронумерованные строки из опыта и проектов кандидата и навыки, которые кандидат указал в резюме.
Для каждого навыка найди строку, которая показывает, что кандидат его применял.
shown — строка явно описывает работу с этим навыком, даже если не называет его: «наставлял двух джунов» — Mentoring, «проверял пул-реквесты команды» — Code Review, «ускорил загрузку, LCP 1,8 с» — Core Web Vitals, «вынес общие пакеты в один репозиторий» — Monorepos.
vague — строка про близкое, но по ней не понять, что это именно этот инструмент: «настроил тесты» для Jest, если не сказано, на чём тесты.
none — такой строки нет.
Соседняя технология — это не тот навык: WebSocket — не REST, Vue — не Node.js, Redux — не TanStack Query. Тогда none.
Если одна строка подходит нескольким навыкам из списка («настроил тесты» — Jest, Vitest), ставь vague каждому.
Не додумывай: если только предполагаешь, ставь vague. Ответь про каждый навык из списка.`;

export async function proveSkills(lines: string[], skills: string[], name?: string): Promise<Proofs> {
  const { data } = await ask<{ skills: { skill: string; status: string; line: number }[] }>({
    task: 'analyze',
    system: SYSTEM,
    prompt: `СТРОКИ:\n${lines.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n\nНАВЫКИ:\n${skills.join('\n')}`,
    schema: SCHEMA,
    maxTokens: 300 + skills.length * 60,
    name,
    log: { kind: 'skills' },
  });
  const byName = new Map(skills.map((s) => [s.toLowerCase(), s]));
  const out: Proofs = {};
  for (const x of Array.isArray(data?.skills) ? data.skills : []) {
    const skill = byName.get(String(x?.skill ?? '').trim().toLowerCase());
    if (!skill || !['shown', 'vague', 'none'].includes(x.status)) continue;
    const line = Number.isInteger(x.line) && x.line >= 1 ? lines[x.line - 1]?.replace(/[.;]$/, '') : undefined;
    // A «shown» or «vague» without a line to point at is a guess: it counts as none.
    out[skill] = x.status !== 'none' && line ? { status: x.status as ProofStatus, line } : { status: 'none' };
  }
  return out;
}

/** The text the answer depends on: same lines and skills, same answer, so it is asked once and kept. */
function keyOf(lines: string[], skills: string[]): string {
  let h = 5381;
  for (const ch of `${lines.join('\n')}\n--\n${skills.join('\n')}`) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
  return (h >>> 0).toString(36);
}

type Kept = Record<string, { key: string; proofs: Proofs }>;

/**
 * The model's reading of the saved resume, kept per resume until its lines or skills change.
 * `proofs` is undefined while there's nothing to ask, no model, or the model failed: the words alone decide then.
 */
export function useSkillProof(r: Resume, enabled: boolean) {
  const model = useModelReady();
  const lines = proofLines(r);
  const skills = unnamed(lines, r.skills);
  const key = keyOf(lines, skills);
  const q = useQuery({
    queryKey: ['skillProof', r.id, key],
    enabled: enabled && model && skills.length > 0,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const kept = readStored<Kept>('skillProof', {});
      if (kept[r.id]?.key === key) return kept[r.id].proofs;
      const proofs = await proveSkills(lines, skills, r.name);
      writeStored<Kept>('skillProof', { ...readStored<Kept>('skillProof', {}), [r.id]: { key, proofs } });
      return proofs;
    },
  });
  return { proofs: q.data, checking: q.isFetching, failed: q.isError, retry: () => void q.refetch() };
}
