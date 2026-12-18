import { useId } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link, useRouter } from '@tanstack/react-router';
import type { RouterHistory } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button, ButtonBase, Icon, Logo, Spinner, TextLink, TileIcon } from './primitives';
import type { Tone } from './primitives';
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionIcon,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertContent,
  Card as VCard,
  Heading,
  Text,
  Kbd as VKbd,
  Meter,
  MeterStack,
  MeterStackSegment,
  MeterTrack,
  Separator as VSeparator,
  Skeleton as VSkeleton,
} from './vega';
import { ChevronDownIcon } from '@vega-ui/icons';
import type { IconName } from './icons';

export function PageHeader({
  title,
  back,
  actions,
  sub,
}: {
  title: ReactNode;
  back?: string | true;
  actions?: ReactNode;
  sub?: ReactNode;
}) {
  const { t } = useTranslation('common');
  const router = useRouter();
  return (
    <header className="cb-page-head">
      {back &&
        (typeof back === 'string' ? (
          <Button
            kind="ghost"
            size="md"
            square
            icon="chevLeft"
            to={back}
            aria-label={t('back')}
            className="cb-back"
          />
        ) : (
          <Button
            kind="ghost"
            size="md"
            square
            icon="chevLeft"
            onClick={() => (router.history as RouterHistory).back()}
            aria-label={t('back')}
            className="cb-back"
          />
        ))}
      <div className="cb-page-title">
        <Heading as="h1" textStyle="heading-lg" tabIndex={-1} data-page-title>
          {title}
        </Heading>
        {sub && (
          <Text asChild textStyle="body" className="muted">
            <p>{sub}</p>
          </Text>
        )}
      </div>
      {actions && <div className="cb-page-actions">{actions}</div>}
    </header>
  );
}

export const FORM_GAP = 'var(--form-gap)';

export function Card({
  title,
  aside,
  children,
  tint,
  gap = 16,
  footer,
  className,
  id,
  as = 'section',
  headingLevel = 2,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
  tint?: 'white' | 'amber' | 'subtle';
  gap?: number | string;
  footer?: ReactNode;
  className?: string;
  id?: string;
  as?: 'section' | 'div' | 'article';
  headingLevel?: 2 | 3;
}) {
  const hid = useId();
  const Tag = as;
  return (
    <VCard
      asChild
      size="lg"
      appearance={tint === 'white' ? 'outline' : 'transparent'}
      className={`cb-card ${className ?? ''}`}
      data-tint={tint ?? 'subtle'}
    >
      <Tag aria-labelledby={title ? hid : undefined} id={id}>
        <div className="cb-card-body" style={{ gap }}>
          {(title || aside) && (
            <div className="cb-card-head">
              {title && (
                <Heading as={`h${headingLevel}`} textStyle="title-lg" id={hid}>
                  {title}
                </Heading>
              )}
              {aside && <div className="cb-card-aside">{aside}</div>}
            </div>
          )}
          {children}
        </div>
        {footer && <div className="cb-card-foot">{footer}</div>}
      </Tag>
    </VCard>
  );
}

export function InfoRow({
  icon,
  tile,
  title,
  text,
  right,
  last,
}: {
  icon?: IconName;
  tile?: boolean;
  title: ReactNode;
  text?: ReactNode;
  right?: ReactNode;
  last?: boolean;
}) {
  return (
    <div
      className="cb-info-row"
      data-last={last || undefined}
      data-plain={icon ? undefined : true}
      data-tile={tile && icon ? true : undefined}
    >
      {icon &&
        (tile ? (
          <TileIcon name={icon} />
        ) : (
          <span className="cb-info-icon">
            <TileIcon name={icon} size="xs" />
          </span>
        ))}
      <div className="cb-info-text">
        <div data-text-style="label-lg">{title}</div>
        {text && (
          <div data-text-style="body-sm" className="muted">
            {text}
          </div>
        )}
      </div>
      {right && <div className="cb-info-right">{right}</div>}
    </div>
  );
}

export function ListRow({
  left,
  title,
  tags,
  sub,
  right,
  to,
  search,
  last,
  onClick,
}: {
  left?: ReactNode;
  title: ReactNode;
  tags?: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  to?: string;
  search?: Record<string, unknown>;
  last?: boolean;
  onClick?: () => void;
}) {
  const text = <span className="truncate">{title}</span>;
  const t = to ? (
    <ButtonBase asChild>
      <Link to={to} search={search} className="cb-row-link">
        {text}
      </Link>
    </ButtonBase>
  ) : onClick ? (
    <ButtonBase type="button" className="cb-row-link" onClick={onClick}>
      {text}
    </ButtonBase>
  ) : (
    text
  );
  return (
    <div
      className="cb-list-row"
      data-last={last || undefined}
      data-link={to || onClick ? true : undefined}
    >
      {left && <span className="cb-list-left">{left}</span>}
      <span className="cb-list-main">
        <span data-text-style="label-lg" className="cb-list-title">
          {t}
          {tags && <span className="cb-list-tags">{tags}</span>}
        </span>
        {sub && (
          <span data-text-style="body-sm" className="muted truncate cb-list-sub">
            {sub}
          </span>
        )}
      </span>
      {right && <span className="cb-list-right">{right}</span>}
    </div>
  );
}

export function NavRow({
  left,
  icon,
  title,
  sub,
  meta,
  to,
  search,
  href,
  onClick,
  last,
}: {
  left?: ReactNode;
  icon?: IconName;
  title: ReactNode;
  sub?: ReactNode;
  meta?: ReactNode;
  to?: string;
  search?: Record<string, unknown>;
  href?: string;
  onClick?: () => void;
  last?: boolean;
}) {
  const lead = left ?? (icon && <TileIcon name={icon} />);
  const inner = (
    <>
      {lead && <span className="cb-nav-left">{lead}</span>}
      <span className="cb-nav-text">
        <span data-text-style="label-lg" className="truncate">
          {title}
        </span>
        {sub && (
          <span data-text-style="body-sm" className="muted cb-nav-sub">
            {sub}
          </span>
        )}
      </span>
      {meta && <span className="cb-nav-meta">{meta}</span>}
      <span className="cb-nav-chev" aria-hidden="true">
        <Icon name="chev" size="sm" />
      </span>
    </>
  );
  const common = {
    className: 'cb-nav-row',
    'data-last': last || undefined,
    'data-lead': lead ? true : undefined,
  };
  if (to) {
    return (
      <ButtonBase asChild>
        <Link to={to} search={search} {...common}>
          {inner}
        </Link>
      </ButtonBase>
    );
  }
  if (href) {
    return (
      <ButtonBase asChild>
        <a href={href} target="_blank" rel="noreferrer" {...common}>
          {inner}
        </a>
      </ButtonBase>
    );
  }
  return (
    <ButtonBase type="button" onClick={onClick} {...common}>
      {inner}
    </ButtonBase>
  );
}

export function NavList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="cb-nav-list" role={label ? 'group' : undefined} aria-label={label}>
      {children}
    </div>
  );
}

export interface AccordionEntry {
  value: string;
  icon?: IconName;
  title: ReactNode;
  sub?: ReactNode;
  body: ReactNode;
}

export function AccordionList({
  items,
  headingLevel = 3,
}: {
  items: AccordionEntry[];
  headingLevel?: 2 | 3 | 4;
}) {
  return (
    <Accordion multiple className="cb-acc">
      {items.map((it) => (
        <AccordionItem key={it.value} value={it.value} className="cb-acc-item">
          <AccordionHeader as={`h${headingLevel}`} textStyle="label-lg">
            <AccordionTrigger className="cb-acc-trigger" data-icon={it.icon ? true : undefined}>
              {it.icon && <TileIcon name={it.icon} />}
              <span className="cb-acc-q">
                <span>{it.title}</span>
                {it.sub && (
                  <span data-text-style="body-sm" className="muted">
                    {it.sub}
                  </span>
                )}
              </span>
              <AccordionIcon size="sm" className="cb-acc-chev">
                <ChevronDownIcon />
              </AccordionIcon>
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionContent className="cb-acc-body" data-icon={it.icon ? true : undefined}>
            {it.body}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

const TONES: Record<'neutral' | 'info' | 'success' | 'warning' | 'error', Tone | undefined> = {
  neutral: undefined,
  info: 'info',
  success: 'positive',
  warning: 'warning',
  error: 'negative',
};
export type LineTone = keyof typeof TONES;

export interface LineAction {
  label: string;
  onClick?: () => void;
  to?: string;
  search?: Record<string, unknown>;
  loading?: boolean;
}

export function StatusLine({
  tone = 'info',
  icon,
  children,
  action,
  busy,
}: {
  tone?: LineTone;
  icon?: IconName;
  children: ReactNode;
  action?: LineAction;
  busy?: boolean;
}) {
  const defaultIcon: IconName =
    tone === 'success' ? 'check' : tone === 'error' || tone === 'warning' ? 'alert' : 'info';
  return (
    <Alert
      variant={tone === 'neutral' ? 'info' : tone}
      textStyle="body-sm"
      className="cb-line"
      data-tone={tone}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <span className="cb-line-icon">
        {busy ? <Spinner size={2} /> : <Icon name={icon ?? defaultIcon} size="sm" />}
      </span>
      <AlertContent className="cb-line-text" aria-live={busy ? 'polite' : undefined}>
        {busy ? (
          <span key={typeof children === 'string' ? children : undefined} className="cb-live">
            {children}
          </span>
        ) : (
          children
        )}
      </AlertContent>
      {action && (
        <Button
          kind="transparent"
          tone={TONES[tone]}
          to={action.to}
          search={action.search}
          onClick={action.onClick}
          loading={action.loading}
        >
          {action.label}
        </Button>
      )}
    </Alert>
  );
}

export function ErrorLine({
  text,
  onRetry,
  retryLabel,
}: {
  text?: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const { t } = useTranslation('common');
  const retry = onRetry ? { label: retryLabel ?? t('retry'), onClick: onRetry } : undefined;
  return (
    <StatusLine tone="error" action={retry}>
      {text ?? t('errors.server')}
    </StatusLine>
  );
}

export function Empty({
  icon,
  title,
  text,
  actions,
}: {
  icon: IconName;
  title: ReactNode;
  text?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="cb-empty">
      <span aria-hidden="true" className="cb-empty-icon">
        <Icon name={icon} size="lg" />
      </span>
      <Heading as="h2" textStyle="title-lg">
        {title}
      </Heading>
      {text && (
        <Text asChild textStyle="body" className="muted">
          <p>{text}</p>
        </Text>
      )}
      {actions && <div className="cb-empty-actions">{actions}</div>}
    </div>
  );
}

const trackColor = (color: string): CSSProperties & Record<'--meter-track-color', string> => ({
  '--meter-track-color': color,
});
const segmentColor = (
  color: string,
): CSSProperties & Record<'--meter-stack-segment-color', string> => ({
  '--meter-stack-segment-color': color,
});

export function Skeleton({
  w = '100%',
  h = 14,
  r = 7,
  mt = 0,
}: {
  w?: number | string;
  h?: number;
  r?: number;
  mt?: number;
}) {
  const style: CSSProperties & Record<'--skeleton-radius', string> = {
    width: w,
    height: h,
    marginTop: mt,
    '--skeleton-radius': `${r}px`,
  };
  return <VSkeleton loading aria-hidden="true" className="cb-skel" style={style} />;
}

export function SkeletonRows({ n = 4, avatar = true }: { n?: number; avatar?: boolean }) {
  const { t } = useTranslation('common');
  return (
    <output aria-label={t('loading')} className="cb-skel-rows">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="cb-skel-row">
          {avatar && <Skeleton w={32} h={32} r={16} />}
          <span style={{ flex: 1 }}>
            <Skeleton w={`${60 - (i % 3) * 12}%`} h={14} />
            <Skeleton w={`${40 - (i % 2) * 10}%`} h={12} mt={8} />
          </span>
        </div>
      ))}
    </output>
  );
}

export function ProgressSteps({
  steps,
  current,
  spin = true,
  failed,
}: {
  steps: string[];
  current: number;
  spin?: boolean;
  failed?: boolean;
}) {
  return (
    <ol className="cb-steps" aria-live="polite">
      {steps.map((s, i) => {
        const state = i < current ? 'done' : i === current ? (failed ? 'failed' : 'now') : 'later';
        return (
          <li
            key={s}
            className="cb-step"
            data-state={state}
            aria-current={i === current ? 'step' : undefined}
          >
            <span className="cb-step-mark" aria-hidden="true">
              {state === 'done' ? (
                <Icon name="check" size="xs" />
              ) : state === 'now' && spin ? (
                <Spinner size={2} />
              ) : state === 'failed' ? (
                <Icon name="alert" size="xs" />
              ) : (
                <span className="cb-step-dot" />
              )}
            </span>
            <span data-text-style="body" className={state === 'later' ? 'muted' : undefined}>
              {s}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Stepper({
  steps,
  current,
  label,
}: {
  steps: string[];
  current: number;
  label: string;
}) {
  return (
    <nav aria-label={label} className="cb-stepper">
      <ol>
        {steps.map((s, i) => (
          <li
            key={s}
            data-state={i < current ? 'done' : i === current ? 'now' : 'later'}
            aria-current={i === current ? 'step' : undefined}
          >
            <span className="cb-stepper-n" aria-hidden="true">
              {i < current ? <Icon name="check" size="2xs" /> : i + 1}
            </span>
            <span data-text-style="body-sm">{s}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Bar({
  value,
  max = 100,
  color = 'var(--label)',
  label,
  size = 'sm',
}: {
  value: number;
  max?: number;
  color?: string;
  label?: string;
  size?: 'sm' | 'lg';
}) {
  return (
    <Meter
      value={Math.max(0, Math.min(max, value))}
      min={0}
      max={max}
      className="cb-bar"
      data-bar={size}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={trackColor(color)}
    >
      <MeterTrack />
    </Meter>
  );
}

export function StackBar({
  label,
  items,
}: {
  label: string;
  items: Array<{ key: string; value: number; color: string; label: string }>;
}) {
  const total = items.reduce((sum, it) => sum + it.value, 0);
  return (
    <MeterStack max={Math.max(1, total)} className="cb-stack-bar" aria-label={label}>
      {items.map((it) => (
        <MeterStackSegment
          key={it.key}
          value={it.value}
          aria-label={it.label}
          style={segmentColor(it.color)}
        />
      ))}
    </MeterStack>
  );
}

export function Separator() {
  return <VSeparator className="cb-sep" />;
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <VKbd textStyle="caption" className="cb-kbd">
      {children}
    </VKbd>
  );
}

export function BareFrame({
  children,
  width = 720,
  home = '/today',
}: {
  children: ReactNode;
  width?: number;
  home?: string;
}) {
  return (
    <div className="cb-bare-frame">
      <header className="cb-bare-head">
        <TextLink asChild>
          <Link to={home} className="row cb-home-link">
            <Logo size={32} />
            <span data-text-style="label-lg">Callback</span>
          </Link>
        </TextLink>
      </header>
      <div className="cb-bare-col" style={{ maxWidth: width }}>
        {children}
      </div>
    </div>
  );
}
