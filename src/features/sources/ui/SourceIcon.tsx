import { Icon } from '@/shared/ui';
import type { Source } from '@/shared/model/types';
import { boardOf } from '../model/sources';

/**
 * A source's mark on a round grey tile, 38×38. Lettermarks in the board's colour rather than copied logos:
 * recognisable next to the name, and nobody's trademark is redrawn.
 */
export function SourceIcon({ id, size = 'md' }: { id: Source; size?: 'md' | 'lg' }) {
  const b = boardOf(id);
  const glyph = size === 'lg' ? 'md' : 'sm';
  return (
    <span className="cb-source-icon" data-size={size} aria-hidden="true" style={{ color: b?.color }}>
      {id === 'telegram' ? <Icon name="send" size={glyph} /> : id === 'site' ? <Icon name="globe" size={glyph} /> : id === 'manual' ? <Icon name="edit" size={glyph} /> : b?.mark}
    </span>
  );
}
