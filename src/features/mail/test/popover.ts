import { vi } from 'vitest';

class Toggle extends Event {
  readonly oldState: string;
  readonly newState: string;
  constructor(type: string, init: { oldState: string; newState: string }) {
    super(type);
    this.oldState = init.oldState;
    this.newState = init.newState;
  }
}

const toggle = (el: HTMLElement, open: boolean) => {
  if (el.hasAttribute('data-popover-open') === open) return;
  el.toggleAttribute('data-popover-open', open);
  el.dispatchEvent(
    new Toggle('toggle', {
      oldState: open ? 'closed' : 'open',
      newState: open ? 'open' : 'closed',
    }),
  );
};

const matches = Element.prototype.matches;

export function stubPopover() {
  vi.stubGlobal('ToggleEvent', Toggle);
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, sel: string) {
    return matches.call(this, sel.replaceAll(':popover-open', '[data-popover-open]'));
  });
  vi.spyOn(HTMLElement.prototype, 'showPopover').mockImplementation(function (this: HTMLElement) {
    toggle(this, true);
  });
  vi.spyOn(HTMLElement.prototype, 'hidePopover').mockImplementation(function (this: HTMLElement) {
    toggle(this, false);
  });
  vi.spyOn(HTMLElement.prototype, 'togglePopover').mockImplementation(function (
    this: HTMLElement,
    force?: unknown,
  ) {
    const open = typeof force === 'boolean' ? force : !this.hasAttribute('data-popover-open');
    toggle(this, open);
    return open;
  });
}
