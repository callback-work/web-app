import { useEffect, useId } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogClose,
  DialogContent,
  Heading,
  Text,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Sheet,
  SheetClose,
  SheetContent,
  SheetHandle,
  Toast,
  ToastClose,
  ToastRegion,
  createToastQueue,
  useToastContext,
} from './vega';
import { Button, CloseButton, Hint, Icon, Spinner } from './primitives';
import { usePhone } from '@/shared/lib/media';
import type { IconName } from './icons';

export function useReleaseScroll(open: boolean) {
  useEffect(() => {
    if (!open) {
      return;
    }
    return () => {
      setTimeout(() => {
        if (!document.querySelector(':modal')) {
          delete document.documentElement.dataset.modalOpen;
        }
      }, 0);
    };
  }, [open]);
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  width = 560,
  sub,
  alert,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  width?: number;
  sub?: ReactNode;
  alert?: boolean;
}) {
  const phone = usePhone();
  const tid = useId();
  const did = useId();
  useReleaseScroll(open);
  const head = (Close: typeof DialogClose) => (
    <div className="cb-modal-head">
      <div>
        <Heading as="h2" textStyle="heading-sm" id={tid}>
          {title}
        </Heading>
        {sub && (
          <Text asChild textStyle="body" className="muted">
            <p id={did}>{sub}</p>
          </Text>
        )}
      </div>
      {!alert && (
        <Close asChild>
          <CloseButton />
        </Close>
      )}
    </div>
  );
  const body = (
    <div className="cb-modal-body">
      {children}
      {footer && <div className="cb-modal-foot">{footer}</div>}
    </div>
  );
  if (phone) {
    return (
      <Sheet open={open} onChangeOpen={(o: boolean) => !o && onClose()}>
        <SheetContent
          className="cb-sheet"
          aria-labelledby={tid}
          aria-describedby={sub ? did : undefined}
          role={alert ? 'alertdialog' : undefined}
          closedBy={alert ? 'none' : 'any'}
        >
          <SheetHandle aria-label={title as string} />
          {head(SheetClose as unknown as typeof DialogClose)}
          {body}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Dialog open={open} onChangeOpen={(o: boolean) => !o && onClose()}>
      <DialogContent
        className="cb-dialog"
        style={{ width }}
        aria-labelledby={tid}
        aria-describedby={sub ? did : undefined}
        role={alert ? 'alertdialog' : undefined}
        closedBy={alert ? 'none' : 'closerequest'}
      >
        {head(DialogClose)}
        {body}
      </DialogContent>
    </Dialog>
  );
}

export function PopoverPanel({
  trigger,
  children,
  label,
  placement = 'bottom-end',
  open,
  onOpenChange,
}: {
  trigger: ReactNode;
  children: ReactNode;
  label: string;
  placement?: string;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
}) {
  return (
    <Popover placement={placement as never} open={open} onChangeOpen={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent role="dialog" aria-label={label} className="cb-popover">
        {children}
      </PopoverContent>
    </Popover>
  );
}

export interface MenuAction {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  icon?: IconName;
}

export function DotsMenu({
  label,
  items,
  size = 'sm',
  kind = 'transparent',
}: {
  label: string;
  items: MenuAction[];
  size?: 'sm' | 'md';
  kind?: 'transparent' | 'ghost';
}) {
  return (
    <Menu placement="bottom-end" size="sm">
      <Hint label={label}>
        <MenuTrigger asChild>
          <Button kind={kind} size={size} square aria-label={label}>
            <Icon name="dots" />
          </Button>
        </MenuTrigger>
      </Hint>
      <MenuContent aria-label={label}>
        {items.map((it) => (
          <MenuItem
            key={it.label}
            onClick={it.onSelect}
            style={it.danger ? { color: 'var(--color-red-accent-700)' } : undefined}
          >
            {it.icon && <Icon name={it.icon} size="sm" />}
            {it.label}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

export interface ToastContent {
  text: string;
  tone?: 'neutral' | 'success' | 'error' | 'loading';
  detail?: ReactNode;
  action?: { label: string; onClick: () => void };
  icon?: IconName;
  badge?: ReactNode;
}
export const toastQueue = createToastQueue<ToastContent>();

function split(text: string): { text: string; detail?: string } {
  const m = /^(.{3,48}?)[.!]\s+(\S.*)$/s.exec(text);
  return m ? { text: m[1], detail: m[2] } : { text };
}

export function toast(text: string, opts: Omit<ToastContent, 'text'> & { timeout?: number } = {}) {
  const {
    timeout = opts.tone === 'error' || opts.tone === 'loading'
      ? undefined
      : opts.action
        ? 8000
        : 5000,
    ...rest
  } = opts;
  return toastQueue.add({ ...(rest.detail ? { text } : split(text)), ...rest }, { timeout });
}

const TOAST_ICON = { success: 'checkCircle', error: 'alertCircle' } as const;

function ToastView() {
  const { content } = useToastContext<ToastContent>();
  const textId = useId();
  const detailId = useId();
  const tone = content.tone ?? 'neutral';
  const action = content.action && (
    <ToastClose asChild>
      <Button kind="ghost" className="cb-toast-action" onClick={content.action.onClick}>
        {content.action.label}
      </Button>
    </ToastClose>
  );
  return (
    <Toast
      className="cb-toast"
      aria-labelledby={textId}
      aria-describedby={typeof content.detail === 'string' ? detailId : undefined}
      data-tone={tone}
      data-detail={content.detail ? '' : undefined}
    >
      {(tone !== 'neutral' || content.icon) && (
        <span className="cb-toast-icon" aria-hidden="true">
          {tone === 'loading' ? (
            <Spinner size={3} />
          ) : (
            <Icon name={content.icon ?? TOAST_ICON[tone as keyof typeof TOAST_ICON]} size="md" />
          )}
        </span>
      )}
      <span className="cb-toast-text">
        <span className="cb-toast-title">
          <span
            id={textId}
            data-text-style={content.detail ? 'label' : 'body'}
            className="truncate"
          >
            {content.text}
          </span>
          {content.badge}
        </span>
        {content.detail && (
          <span
            id={detailId}
            data-text-style="body-sm"
            className="muted"
            aria-hidden={typeof content.detail === 'string' ? undefined : true}
          >
            {content.detail}
          </span>
        )}
        {content.detail && action}
      </span>
      {!content.detail && action}
      <ToastClose asChild>
        <CloseButton />
      </ToastClose>
    </Toast>
  );
}

export function Toasts() {
  const phone = usePhone();
  const { t } = useTranslation('common');
  return (
    <ToastRegion
      className="cb-toasts"
      queue={toastQueue}
      placement={phone ? 'top' : 'bottom-end'}
      limit={3}
      aria-label={t('notifications')}
    >
      <ToastView />
    </ToastRegion>
  );
}
