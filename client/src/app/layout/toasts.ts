import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Toasts } from '../core/toast';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-toasts',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:px-6" aria-live="polite">
    @for (t of toasts.items(); track t.id) {
      <div class="toast-in pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-xl border border-white/10 bg-ink-900/95 p-4 pl-5 text-white shadow-2xl shadow-black/40 backdrop-blur" role="status">
        <span class="absolute inset-y-0 left-0 w-1" [class]="bar(t.kind)" aria-hidden="true"></span>
        <app-icon [name]="t.kind === 'success' ? 'check-circle' : t.kind === 'error' ? 'alert' : 'info'" [class]="tone(t.kind)" />
        <p class="flex-1 text-sm leading-relaxed text-ink-100">{{ t.text }}</p>
        <button type="button" class="-m-1 rounded p-1 text-ink-400 hover:bg-paper/10 hover:text-white" (click)="toasts.dismiss(t.id)" aria-label="Dismiss"><app-icon name="x" [size]="16" /></button>
      </div>
    }
  </div>`,
})
export class ToastHost {
  readonly toasts = inject(Toasts);
  bar(kind: string): string {
    return kind === 'success' ? 'bg-emerald-400' : kind === 'error' ? 'bg-red-500' : 'bg-brand-500';
  }
  tone(kind: string): string {
    return kind === 'success' ? 'text-emerald-400' : kind === 'error' ? 'text-red-400' : 'text-brand-400';
  }
}
