import { CanDeactivateFn } from '@angular/router';
import { inject, signal } from '@angular/core';
import { Dialog } from './dialog';

/**
 * Editors that can lose typing when someone navigates away. Typing in the page marks it dirty
 * (see `UNSAVED_HOST`), and a successful save clears it.
 */
export interface HasUnsaved {
  readonly dirty: ReturnType<typeof signal<boolean>>;
}

/** Add to an editor's `host` so any typing or picking marks the page as changed. */
export const UNSAVED_HOST = {
  '(input)': 'dirty.set(true)',
  '(change)': 'dirty.set(true)',
  // The browser's own "Leave site?" warning when closing the tab or reloading with unsaved work.
  '(window:beforeunload)': 'dirty() && $event.preventDefault()',
};

/** Asks before leaving an editor with unsaved changes. */
export const unsavedGuard: CanDeactivateFn<HasUnsaved> = (page) =>
  !page?.dirty?.() || inject(Dialog).ask('Leave this page? Your unsaved changes will be lost.', 'Leave without saving');
