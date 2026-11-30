import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Testing Library only cleans up on its own when the runner exposes globals; ours does not.
afterEach(cleanup);

// jsdom has no layout, so it does not scroll. ScrollRestoration calls these on every navigation;
// without the no-ops jsdom logs "Not implemented" (scrollTo) or throws (scrollIntoView).
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};

// jsdom has no media queries. "Matches" stands for a wide screen; tests replace it when needed.
window.matchMedia = (query: string) =>
  ({
    media: query,
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;

// jsdom knows <dialog> but not its methods. This covers opening, closing and the "close" event;
// the focus trap and the Escape key are the browser's job and are checked in a real one.
HTMLDialogElement.prototype.showModal = function () {
  if (this.open) throw new DOMException('The dialog is already open.', 'InvalidStateError');
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  if (!this.open) return;
  this.open = false;
  queueMicrotask(() => this.dispatchEvent(new Event('close')));
};
