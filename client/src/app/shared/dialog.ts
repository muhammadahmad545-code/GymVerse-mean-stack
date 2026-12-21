import { ChangeDetectionStrategy, Component, ElementRef, Injectable, effect, inject, signal, viewChild } from '@angular/core';
import { Icon } from './icon';

interface Ask {
  text: string;
  ok: string;
  danger: boolean;
  resolve: (yes: boolean) => void;
}

/** Words that start a question about something that cannot easily be undone. */
const RISKY = /^(delete|remove|suspend|hide|reject|cancel|leave|take|replace|send)\b/i;
const LABELS: Record<string, string> = { take: 'Take it off', send: 'Send now', replace: 'Replace', cancel: 'Yes, cancel', leave: 'Yes, leave' };

/**
 * A styled replacement for the browser's confirm(): `if (!(await dialog.ask('Delete "x"?'))) return;`.
 * The button says what will happen (Delete, Suspend, ...) taken from the question's first word.
 */
@Injectable({ providedIn: 'root' })
export class Dialog {
  readonly current = signal<Ask | null>(null);

  ask(text: string, ok?: string): Promise<boolean> {
    this.current()?.resolve(false);
    const word = (text.match(/^\w+/)?.[0] || '').toLowerCase();
    const danger = RISKY.test(text) && word !== 'send';
    const label = ok || LABELS[word] || (RISKY.test(text) || /^(make|join|switch|publish)\b/i.test(text) ? word[0].toUpperCase() + word.slice(1) : 'Yes, continue');
    return new Promise((resolve) => this.current.set({ text, ok: label, danger, resolve }));
  }

  answer(yes: boolean): void {
    const c = this.current();
    if (!c) return;
    this.current.set(null);
    c.resolve(yes);
  }
}

@Component({
  selector: 'app-dialog-host',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #box
      class="dialog-box m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-ink-950/70 backdrop:backdrop-blur-sm"
      aria-labelledby="dialog-text"
      (cancel)="$event.preventDefault(); dialog.answer(false)"
      (click)="backdrop($event)"
    >
      @if (dialog.current(); as c) {
        <div class="h-1.5 rounded-t-2xl" [class]="c.danger ? 'bg-gradient-to-r from-red-600 to-orange-500' : 'bg-gradient-to-r from-brand-600 to-orange-500'"></div>
        <div class="flex gap-4 p-6">
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" [class]="c.danger ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-600'">
            <app-icon [name]="c.danger ? 'alert' : 'info'" [size]="22" />
          </span>
          <p id="dialog-text" class="whitespace-pre-line pt-1 text-[15px] leading-relaxed text-ink-800">{{ c.text }}</p>
        </div>
        <div class="flex flex-col-reverse gap-2 border-t border-ink-100 bg-ink-50 px-6 py-4 sm:flex-row sm:justify-end">
          <button type="button" class="btn-outline" (click)="dialog.answer(false)">Keep it</button>
          <button type="button" #ok [class]="c.danger ? 'btn bg-red-600 text-white hover:bg-red-700' : 'btn-primary'" (click)="dialog.answer(true)">{{ c.ok }}</button>
        </div>
      }
    </dialog>
  `,
})
export class DialogHost {
  readonly dialog = inject(Dialog);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private readonly ok = viewChild<ElementRef<HTMLButtonElement>>('ok');

  constructor() {
    effect(() => {
      const open = !!this.dialog.current();
      const el = this.box().nativeElement;
      if (open && !el.open) {
        el.showModal();
        // Focus the safe choice for risky actions, the main button otherwise.
        queueMicrotask(() => (this.dialog.current()?.danger ? el.querySelector<HTMLButtonElement>('.btn-outline') : this.ok()?.nativeElement)?.focus());
      } else if (!open && el.open) el.close();
    });
  }

  /** A click on the dark area around the box counts as "no". */
  backdrop(e: MouseEvent): void {
    if (e.target === this.box().nativeElement) this.dialog.answer(false);
  }
}
