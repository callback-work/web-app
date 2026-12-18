import { sheetOf } from '@/features/resumes/model/sheet';
import { ResumeSheet } from '@/features/resumes/ui/ResumeSheet';
import { useSheetLabels } from '@/features/resumes/model/sheetLabels';
import type { Resume } from '@/shared/model/types';
import { applyEdits } from '../model/generate';
import type { Edit } from '../model/store';

export function ResumeDoc({
  r,
  edits,
  current,
  onPick,
}: {
  r: Resume;
  edits: Edit[];
  current?: string;
  onPick?: (id: string) => void;
}) {
  const labels = useSheetLabels();
  const doc = applyEdits(r, edits);
  const blocks = sheetOf(doc, labels, (text) => {
    const e = edits.find((x) => x.state !== 'reverted' && x.after === text);
    return e && { mark: 'edit', id: e.id };
  });
  return <ResumeSheet blocks={blocks} current={current} onPick={onPick} />;
}
