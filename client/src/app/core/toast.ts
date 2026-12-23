import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

/** Short notices in the corner, drawn by ngx-sonner (see layout/toasts.ts). */
@Injectable({ providedIn: 'root' })
export class Toasts {
  /** Set by the first notice: only then is the corner they appear in put on the page. */
  readonly wanted = signal(false);

  private mounted!: () => void;
  // The library empties its list when the corner first appears, so nothing is sent before that.
  private readonly corner = new Promise<void>((done) => (this.mounted = done));

  ready(): void {
    this.mounted();
  }

  show(text: string, kind: ToastKind = 'info', ms = 4500): void {
    this.wanted.set(true);
    void Promise.all([import('ngx-sonner'), this.corner]).then(([{ toast }]) => toast[kind](text, { duration: ms }));
  }

  success(text: string): void {
    this.show(text, 'success');
  }

  error(text: string): void {
    this.show(text, 'error', 7000);
  }
}
