import type { ButtonHTMLAttributes, ComponentProps, CSSProperties, ReactElement, ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ICONS, type IconName } from './icons';
import { Avatar as VAvatar, AvatarFallback, Badge as VBadge, Button as VButton, ButtonBase, Icon as VIcon, Spinner, TextLink, Text, Tooltip, TooltipContent, TooltipTrigger, type IconProps } from './vega';
import type { AppStatus } from '@/shared/model/types';

/**
 * A @vega-ui/icons glyph by name in VegaUI Icon: the size is a VegaUI token, the stroke is the set's own.
 * Without `size` it takes --icon-size from the parent, so a square button sizes its icon itself.
 */
export function Icon({ name, ...rest }: Omit<IconProps, 'children'> & { name: IconName }) {
  const Glyph = ICONS[name];
  return <VIcon {...rest}><Glyph /></VIcon>;
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <span aria-hidden="true" className="cb-logo" style={{ width: size, height: size, borderRadius: size * 0.29 }}>
      <Icon name="logo" width={size / 2} height={size / 2} />
    </span>
  );
}

export type ButtonKind = 'primary' | 'ghost' | 'transparent' | 'negative' | 'danger';
export type Tone = 'info' | 'positive' | 'warning' | 'negative';

/** VegaUI control sizes: sm 32, md 38, lg 44. */
export type ControlSize = 'sm' | 'md' | 'lg';

export interface CbButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  kind?: ButtonKind;
  /** sm (32): rows, cards, status lines. md (38): page actions, headers, dialog and sheet footers, empty states, next to fields. lg (44) is not used. */
  size?: ControlSize;
  icon?: IconName;
  /** In-app route. */
  to?: string;
  /** Search params for `to`. */
  search?: Record<string, unknown>;
  /** External link, opens in a new tab. */
  href?: string;
  tone?: Tone;
  square?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
}

/** A link that only changes search params opens a dialog over the page: the page stays where it was scrolled. Hash history. */
const samePage = (to: string) => typeof window !== 'undefined' && window.location.hash.slice(1).split('?')[0] === to;

/**
 * One black primary per area. Secondary and repeated actions are ghost. Inside a status line, text-only in the line's tone.
 * primary is VegaUI secondary/fill (the ink of the theme), ghost and transparent are VegaUI neutral.
 */
export function Button({ kind = 'primary', size = 'sm', icon, to, search, href, tone, square, loading, fullWidth, children, disabled, style, className, ...rest }: CbButtonProps) {
  const appearance = kind === 'ghost' || kind === 'negative' ? 'ghost' : kind === 'transparent' ? 'transparent' : undefined;
  const inner = (
    <>
      {/* The spinner takes the button's text colour: the theme ink would vanish on a primary (ink) fill. */}
      {loading ? <Spinner size={1} aria-hidden="true" style={{ '--spinner-color': 'currentColor' } as CSSProperties} /> : icon ? <Icon name={icon} size={square ? undefined : size === 'sm' ? 'xs' : 'sm'} /> : null}
      {children}
    </>
  );
  const common = {
    variant: appearance ? 'neutral' : 'secondary', appearance, size, square,
    className: className ? `cb-btn ${className}` : 'cb-btn',
    'data-tone': tone ?? (kind === 'negative' || kind === 'danger' ? 'negative' : undefined),
    style: fullWidth ? { width: '100%', ...style } : style,
    disabled: disabled || loading,
    'aria-busy': loading || undefined,
    ...rest,
  } as Record<string, unknown>;
  if (to && !disabled) {
    return (
      <VButton {...common} asChild>
        <Link to={to} search={search as never} resetScroll={!samePage(to)}>{inner}</Link>
      </VButton>
    );
  }
  if (href && !disabled) {
    return (
      <VButton {...common} asChild>
        <a href={href} target="_blank" rel="noreferrer">{inner}</a>
      </VButton>
    );
  }
  return <VButton type="button" {...common}>{inner}</VButton>;
}

/**
 * VegaUI Tooltip on a focusable trigger: shows on hover and keyboard focus, not on tap.
 * It repeats or adds to the trigger's own name, never replaces it. `off` keeps the tree but never opens, for labels that are on screen.
 */
export function Hint({ label, placement, off, children }: { label: ReactNode; placement?: ComponentProps<typeof Tooltip>['placement']; off?: boolean; children: ReactElement }) {
  return (
    <Tooltip placement={placement} open={off ? false : undefined}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent><Text textStyle="body-sm">{label}</Text></TooltipContent>
    </Tooltip>
  );
}

/** Apple-style close: small grey circle, top-right. Takes the props of DialogClose, SheetClose or PopoverClose through asChild. The X is the one of the VegaUI recipes. */
export function CloseButton({ label, ...rest }: Omit<CbButtonProps, 'kind' | 'square' | 'children'> & { label?: string }) {
  const { t } = useTranslation('common');
  return (
    <Button {...rest} kind="ghost" square className="cb-close" aria-label={label ?? t('close')}>
      <Icon name="close" size="xs" strokeWidth={2.5} />
    </Button>
  );
}

/** VegaUI statuses plus the palette hues of the stages (vega-overrides.css). */
export type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'error' | 'gray' | 'beryl' | 'amethyst' | 'pink' | 'orange';

export function Badge({ children, variant = 'neutral', size = 'xs', className }: { children: ReactNode; variant?: BadgeVariant; size?: 'xs' | 'sm' | 'md'; className?: string }) {
  return <VBadge variant={variant} data-size={size} className={className ? `cb-badge ${className}` : 'cb-badge'}>{children}</VBadge>;
}

/** Stage colours: green good, red bad, amber check, blue waiting, other stages take other palette hues. */
export const STAGE_TONE: Record<AppStatus | 'review', BadgeVariant> = {
  saved: 'gray', sent: 'info', viewed: 'beryl', test_task: 'orange', invited: 'amethyst', interview: 'pink',
  offer: 'success', rejected: 'error', closed: 'gray', review: 'warning',
};

export function StageBadge({ status, review, size = 'xs' }: { status: AppStatus; review?: boolean; size?: 'xs' | 'sm' }) {
  const { t } = useTranslation('common');
  const key = review ? 'review' : status;
  return <Badge variant={STAGE_TONE[key]} size={size}>{t(`stage.${key}`)}</Badge>;
}

export function initials(name: string) {
  const w = name.replace(/[«»"]/g, '').split(/\s+/).filter(Boolean);
  if (w.length >= 2) return (w[0][0] + w[1][0]).toUpperCase();
  const caps = [...(w[0] ?? '')].filter((c) => c === c.toUpperCase() && /\p{L}/u.test(c));
  return caps.length >= 2 ? caps.slice(0, 2).join('') : (w[0] ?? '').slice(0, 2).toUpperCase();
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <VAvatar size={size} className="cb-avatar" aria-hidden="true">
      <AvatarFallback>{initials(name)}</AvatarFallback>
    </VAvatar>
  );
}

/**
 * An icon in a round container the size of Avatar, so rows line up whether they lead with an icon or an avatar.
 * xs next to a line of text, md in rows, sm in dense lists, lg in empty states.
 * The container is bare: a filled tile is for the one thing on a screen that should stand out, never for every row.
 */
export function TileIcon({ name, size = 'md', color, filled }: { name: IconName; size?: 'xs' | 'sm' | 'md' | 'lg'; color?: string; filled?: boolean }) {
  return <span aria-hidden="true" className="cb-tile" data-size={size} data-filled={filled || undefined} style={color ? { color } : undefined}><Icon name={name} size={size === 'lg' ? 'md' : size === 'xs' ? 'xs' : 'sm'} /></span>;
}

export { ButtonBase, Spinner, TextLink };
export { Table, TableHead, TableBody, TableRow, TableHeading, TableData, TableCaption } from './vega';
