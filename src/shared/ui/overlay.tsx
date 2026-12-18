import { useEffect, useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog, DialogClose, DialogContent, Heading, Text, Menu, MenuContent, MenuItem, MenuTrigger, Popover, PopoverContent, PopoverTrigger,
  Sheet, SheetClose, SheetContent, SheetHandle, Toast, ToastClose, ToastRegion, createToastQueue, useToastContext,
} from './vega';
import { Button, CloseButton, Hint, Icon, Spinner } from './primitives';
import { usePhone } from '@/shared/lib/media';
import type { IconName } from './icons';

/**
 * VegaUI puts `data-modal-open` on <html> (overflow: hidden) when a dialog opens and takes it off on the dialog's
 * `close` event. A dialog unmounted while open never fires that event, so the page stayed without scrolling.
 * When this window closes or unmounts, the flag goes if no other modal is open.
 */
export function useReleaseScroll(open: boolean) {
  useEffect(() => {
    if (!open) return;
    return () => {
      setTimeout(() => { if (!document.querySelector(':modal')) document.documentElement.removeAttribute('data-modal-open'); });
    };
  }, [open]);
}

/**
 * Modal window. Desktop: centred dialog. Phone: bottom sheet with a handle.
 * Both are native <dialog>: focus is trapped and returns to the trigger, Escape closes.
 */
export function Modal({ open, onClose, title, children, footer, width = 560, sub, alert }: {
  open: boolean; onClose: () => void; title: ReactNode; children?: ReactNode; footer?: ReactNode; width?: number; sub?: ReactNode;
  /** Destructive confirmation (X-04): role alertdialog, closed only by a button. */
  alert?: boolean;
}) {
  const phone = usePhone();
  const tid = useId();
  const did = useId();
  useReleaseScroll(open);
  const head = (Close: typeof DialogClose) => (
    <div className="cb-modal-head">
      <div>
        <Heading as="h2" textStyle="heading-sm" id={tid}>{title}</Heading>
        {sub && <Text asChild textStyle="body" className="muted"><p id={did}>{sub}</p></Text>}
      </div>
      {!alert && <Close asChild><CloseButton /></Close>}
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
        <SheetContent className="cb-sheet" aria-labelledby={tid} aria-describedby={sub ? did : undefined} role={alert ? 'alertdialog' : undefined} closedBy={alert ? 'none' : 'any'}>
          <SheetHandle aria-label={title as string} />
          {head(SheetClose as unknown as typeof DialogClose)}
          {body}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Dialog open={open} onChangeOpen={(o: boolean) => !o && onClose()}>
      <DialogContent className="cb-dialog" style={{ width }} aria-labelledby={tid} aria-describedby={sub ? did : undefined} role={alert ? 'alertdialog' : undefined} closedBy={alert ? 'none' : 'closerequest'}>
        {head(DialogClose)}
        {body}
      </DialogContent>
    </Dialog>
  );
}

/** Small panel anchored to a trigger (D-02 «Почему?», T-03 status). */
export function PopoverPanel({ trigger, children, label, placement = 'bottom-end', open, onOpenChange }: {
  trigger: ReactNode; children: ReactNode; label: string; placement?: string; open?: boolean; onOpenChange?: (o: boolean) => void;
}) {
  return (
    <Popover placement={placement as never} open={open} onChangeOpen={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent role="dialog" aria-label={label} className="cb-popover">{children}</PopoverContent>
    </Popover>
  );
}

export interface MenuAction { label: string; onSelect: () => void; danger?: boolean; icon?: IconName }

/** Row menus are a quiet sm square. Next to a page action it takes the action's size and kind: `size="md" kind="ghost"`. */
export function DotsMenu({ label, items, size = 'sm', kind = 'transparent' }: { label: string; items: MenuAction[]; size?: 'sm' | 'md'; kind?: 'transparent' | 'ghost' }) {
  return (
    <Menu placement="bottom-end" size="sm">
      <Hint label={label}>
        <MenuTrigger asChild>
          <Button kind={kind} size={size} square aria-label={label}><Icon name="dots" /></Button>
        </MenuTrigger>
      </Hint>
      <MenuContent aria-label={label}>
        {items.map((it) => (
          <MenuItem key={it.label} onClick={it.onSelect} style={it.danger ? { color: 'var(--color-red-accent-700)' } : undefined}>
            {it.icon && <Icon name={it.icon} size="sm" />}{it.label}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

/* ---------- toasts ---------- */

export interface ToastContent {
  text: string;
  /** loading: work that goes on in the background. The code closes it with `toastQueue.close(key)` and adds the result. */
  tone?: 'neutral' | 'success' | 'error' | 'loading';
  /** Second line. It may be live, like a counter: it is hidden from the screen reader, so the region announces only the title. */
  detail?: ReactNode;
  action?: { label: string; onClick: () => void };
  /** What the toast is about, when a glyph says it faster than the words: copied, downloaded, in the calendar. The tone keeps its colour. */
  icon?: IconName;
  /** A badge after the title, as in the lists: the new status of an application. */
  badge?: ReactNode;
}
export const toastQueue = createToastQueue<ToastContent>();

/**
 * Two kinds of toast: plain text, or a title with text under it. Copy of two sentences with a short first one
 * («Пауза снята. Дела вернутся завтра утром.») becomes a title and its text; anything else stays one line.
 */
function split(text: string): { text: string; detail?: string } {
  const m = /^(.{3,48}?)[.!]\s+(\S.*)$/s.exec(text);
  return m ? { text: m[1], detail: m[2] } : { text };
}

/** An error and a progress toast stay until they are closed, a toast with an action (Undo) gets more time to reach it, the rest close after 5 s. */
export function toast(text: string, opts: Omit<ToastContent, 'text'> & { timeout?: number } = {}) {
  const { timeout = opts.tone === 'error' || opts.tone === 'loading' ? undefined : opts.action ? 8000 : 5000, ...rest } = opts;
  return toastQueue.add({ ...(rest.detail ? { text } : split(text)), ...rest }, { timeout });
}

const TOAST_ICON = { success: 'checkCircle', error: 'alertCircle' } as const;

/** VegaUI Toast as in its reference template: the surface, size and motion are the toast's own. Success and error carry an icon in their color, a progress toast a Spinner. The region announces it. */
function ToastView() {
  const { content } = useToastContext<ToastContent>();
  const textId = useId();
  const detailId = useId();
  const tone = content.tone ?? 'neutral';
  // With a second line the action goes under the text and the close to the top corner, as in the VegaUI template.
  const action = content.action && <ToastClose asChild><Button kind="ghost" className="cb-toast-action" onClick={content.action.onClick}>{content.action.label}</Button></ToastClose>;
  return (
    <Toast className="cb-toast" aria-labelledby={textId} aria-describedby={typeof content.detail === 'string' ? detailId : undefined} data-tone={tone} data-detail={content.detail ? '' : undefined}>
      {(tone !== 'neutral' || content.icon) && (
        <span className="cb-toast-icon" aria-hidden="true">
          {tone === 'loading' ? <Spinner size={3} /> : <Icon name={content.icon ?? TOAST_ICON[tone as keyof typeof TOAST_ICON]} size="md" />}
        </span>
      )}
      <span className="cb-toast-text">
        <span className="cb-toast-title">
          <span id={textId} data-text-style={content.detail ? 'label' : 'body'} className="truncate">{content.text}</span>
          {content.badge}
        </span>
        {/* A live detail (a counter) is hidden from the reader, so the region doesn't repeat it on every tick. Text is read. */}
        {content.detail && <span id={detailId} data-text-style="body-sm" className="muted" aria-hidden={typeof content.detail === 'string' ? undefined : true}>{content.detail}</span>}
        {content.detail && action}
      </span>
      {!content.detail && action}
      <ToastClose asChild><CloseButton /></ToastClose>
    </Toast>
  );
}

export function Toasts() {
  const phone = usePhone();
  const { t } = useTranslation('common');
  return (
    <ToastRegion className="cb-toasts" queue={toastQueue} placement={phone ? 'top' : 'bottom-end'} limit={3} aria-label={t('notifications')}>
      <ToastView />
    </ToastRegion>
  );
}
