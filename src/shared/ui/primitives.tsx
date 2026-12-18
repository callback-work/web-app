import type {
  ButtonHTMLAttributes,
  ComponentProps,
  CSSProperties,
  ReactElement,
  ReactNode,
} from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ICONS } from './icons';
import type { IconName } from './icons';
import {
  Avatar as VAvatar,
  AvatarFallback,
  Badge as VBadge,
  Button as VButton,
  Icon as VIcon,
  Spinner,
  Text,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from './vega';
import type { IconProps } from './vega';
import { STAGE_TONE } from './stage';
import type { BadgeVariant } from './stage';
import type { AppStatus } from '@/shared/model/types';
import { initials } from './initials';

const SPINNER_CURRENT_COLOR: CSSProperties & Record<'--spinner-color', string> = {
  '--spinner-color': 'currentColor',
};

export function Icon({ name, ...rest }: Omit<IconProps, 'children'> & { name: IconName }) {
  const Glyph = ICONS[name];
  return (
    <VIcon {...rest}>
      <Glyph />
    </VIcon>
  );
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="cb-logo"
      style={{ width: size, height: size, borderRadius: size * 0.29 }}
    >
      <Icon name="logo" width={size / 2} height={size / 2} />
    </span>
  );
}

export type ButtonKind = 'primary' | 'ghost' | 'transparent' | 'negative' | 'danger';
export type Tone = 'info' | 'positive' | 'warning' | 'negative';

export type ControlSize = 'sm' | 'md' | 'lg';

export interface CbButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  kind?: ButtonKind;
  size?: ControlSize;
  icon?: IconName;
  to?: string;
  search?: Record<string, unknown>;
  href?: string;
  tone?: Tone;
  square?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
}

const samePage = (to: string) =>
  typeof window !== 'undefined' && window.location.hash.slice(1).split('?')[0] === to;

export function Button({
  kind = 'primary',
  size = 'sm',
  icon,
  to,
  search,
  href,
  tone,
  square,
  loading,
  fullWidth,
  children,
  disabled,
  style,
  className,
  ...rest
}: CbButtonProps) {
  const appearance =
    kind === 'ghost' || kind === 'negative'
      ? 'ghost'
      : kind === 'transparent'
        ? 'transparent'
        : undefined;
  const inner = (
    <>
      {loading ? (
        <Spinner size={1} aria-hidden="true" style={SPINNER_CURRENT_COLOR} />
      ) : icon ? (
        <Icon name={icon} size={square ? undefined : size === 'sm' ? 'xs' : 'sm'} />
      ) : null}
      {children}
    </>
  );
  const common: Record<string, unknown> = {
    variant: appearance ? 'neutral' : 'secondary',
    appearance,
    size,
    square,
    className: className ? `cb-btn ${className}` : 'cb-btn',
    'data-tone': tone ?? (kind === 'negative' || kind === 'danger' ? 'negative' : undefined),
    style: fullWidth ? { width: '100%', ...style } : style,
    disabled: disabled || loading,
    'aria-busy': loading || undefined,
    ...rest,
  };
  if (to && !disabled) {
    return (
      <VButton {...common} asChild>
        <Link to={to} search={search} resetScroll={!samePage(to)}>
          {inner}
        </Link>
      </VButton>
    );
  }
  if (href && !disabled) {
    return (
      <VButton {...common} asChild>
        <a href={href} target="_blank" rel="noreferrer">
          {inner}
        </a>
      </VButton>
    );
  }
  return (
    <VButton type="button" {...common}>
      {inner}
    </VButton>
  );
}

export function Hint({
  label,
  placement,
  off,
  children,
}: {
  label: ReactNode;
  placement?: ComponentProps<typeof Tooltip>['placement'];
  off?: boolean;
  children: ReactElement;
}) {
  return (
    <Tooltip placement={placement} open={off ? false : undefined}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>
        <Text textStyle="body-sm">{label}</Text>
      </TooltipContent>
    </Tooltip>
  );
}

export function CloseButton({
  label,
  ...rest
}: Omit<CbButtonProps, 'kind' | 'square' | 'children'> & { label?: string }) {
  const { t } = useTranslation('common');
  return (
    <Button {...rest} kind="ghost" square className="cb-close" aria-label={label ?? t('close')}>
      <Icon name="close" size="xs" strokeWidth={2.5} />
    </Button>
  );
}

export function Badge({
  children,
  variant = 'neutral',
  size = 'xs',
  className,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}) {
  return (
    <VBadge
      variant={variant}
      data-size={size}
      className={className ? `cb-badge ${className}` : 'cb-badge'}
    >
      {children}
    </VBadge>
  );
}

export function StageBadge({
  status,
  review,
  size = 'xs',
}: {
  status: AppStatus;
  review?: boolean;
  size?: 'xs' | 'sm';
}) {
  const { t } = useTranslation('common');
  const key = review ? 'review' : status;
  return (
    <Badge variant={STAGE_TONE[key]} size={size}>
      {t(`stage.${key}`)}
    </Badge>
  );
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <VAvatar size={size} className="cb-avatar" aria-hidden="true">
      <AvatarFallback>{initials(name)}</AvatarFallback>
    </VAvatar>
  );
}

export function TileIcon({
  name,
  size = 'md',
  color,
  filled,
}: {
  name: IconName;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  color?: string;
  filled?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className="cb-tile"
      data-size={size}
      data-filled={filled || undefined}
      style={color ? { color } : undefined}
    >
      <Icon name={name} size={size === 'lg' ? 'md' : size === 'xs' ? 'xs' : 'sm'} />
    </span>
  );
}

export {
  ButtonBase,
  Spinner,
  TextLink,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeading,
  TableData,
  TableCaption,
} from './vega';
