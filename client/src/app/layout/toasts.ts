import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Toasts } from '../core/toast';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-toasts',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:px-6" aria-live="polite">
    @for (t of toasts.items(); track t.id) {
      <div class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-white p-4 shadow-lg" [class]="border(t.kind)" role="status">
        <app-icon [name]="t.kind === 'success' ? 'check-circle' : t.kind === 'error' ? 'alert' : 'info'" [class]="tone(t.kind)" />
        <p class="flex-1 text-sm text-ink-800">{{ t.text }}</p>
        <button type="button" class="text-ink-400 hover:text-ink-700" (click)="toasts.dismiss(t.id)" aria-label="Dismiss"><app-icon name="x" [size]="16" /></button>
      </div>
    }
  </div>`,
})
export class ToastHost {
  readonly toasts = inject(Toasts);
  border(kind: string): string {
    return kind === 'success' ? 'border-emerald-200' : kind === 'error' ? 'border-red-200' : 'border-ink-200';
  }
  tone(kind: string): string {
    return kind === 'success' ? 'text-emerald-600' : kind === 'error' ? 'text-red-600' : 'text-sky-600';
  }
}
