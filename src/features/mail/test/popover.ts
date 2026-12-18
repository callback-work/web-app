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
  if (Object.hasOwn(el.dataset, 'popoverOpen') === open) {
    return;
  }
  el.toggleAttribute('data-popover-open', open);
  el.dispatchEvent(
    new Toggle('toggle', {
      oldState: open ? 'closed' : 'open',
      newState: open ? 'open' : 'closed',
    }),
  );
};

const matches = Reflect.get(Element.prototype, 'matches');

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
    const open = typeof force === 'boolean' ? force : !Object.hasOwn(this.dataset, 'popoverOpen');
    toggle(this, open);
    return open;
  });
}
