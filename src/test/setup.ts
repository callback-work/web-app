import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { setMaxListeners } from 'node:events';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

setMaxListeners(100);

if (!('supports' in CSS)) {
  Object.assign(CSS, { supports: () => false });
}
if (typeof window.matchMedia !== 'function') {
  Object.assign(window, {
    matchMedia: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
if (!('ResizeObserver' in window)) {
  Object.assign(window, {
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
}
window.scrollTo = () => {};
if (!Reflect.has(Element.prototype, 'getAnimations')) {
  Element.prototype.getAnimations = () => [];
}
if (!Reflect.has(HTMLElement.prototype, 'showPopover')) {
  HTMLElement.prototype.showPopover = function showPopover(this: HTMLElement) {
    this.dataset.popoverOpen = '';
  };
}
if (!Reflect.has(HTMLElement.prototype, 'hidePopover')) {
  HTMLElement.prototype.hidePopover = function hidePopover(this: HTMLElement) {
    delete this.dataset.popoverOpen;
  };
}
if (!Reflect.has(HTMLElement.prototype, 'togglePopover')) {
  HTMLElement.prototype.togglePopover = function togglePopover(this: HTMLElement) {
    return this.toggleAttribute('data-popover-open');
  };
}
if (!Reflect.has(HTMLDialogElement.prototype, 'showModal')) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
}
if (!Reflect.has(HTMLDialogElement.prototype, 'show')) {
  HTMLDialogElement.prototype.show = function show(this: HTMLDialogElement) {
    this.open = true;
  };
}
if (!Reflect.has(HTMLDialogElement.prototype, 'close')) {
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}
if (!Reflect.has(Element.prototype, 'scrollIntoView')) {
  Element.prototype.scrollIntoView = () => {};
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});
