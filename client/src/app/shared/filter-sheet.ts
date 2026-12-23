import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Icon } from './icon';

/**
 * A list's filters. On wider screens they sit on the page; on a phone they would push the results far down,
 * so they wait behind a button and slide up from the bottom. Same controls, one copy of them.
 */
@Component({
  selector: 'app-filter-sheet',
  imports: [CdkTrapFocus, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(keydown.escape)': 'close()' },
  template: `
    <button #opener type="button" class="btn-outline w-full sm:hidden" aria-haspopup="dialog" [attr.aria-expanded]="open()" (click)="show()">
      <app-icon name="settings" [size]="16" /> Filters
      @if (active()) {
        <span class="rounded-full bg-brand-500 px-2 text-xs font-bold text-coal">{{ active() }}</span>
      }
    </button>
    @if (open()) {
      <div class="sheet-shade" aria-hidden="true" (click)="close()"></div>
    }
    <div #panel class="sheet" [class.is-open]="open()" [cdkTrapFocus]="open()" [attr.role]="open() ? 'dialog' : null" [attr.aria-modal]="open() ? 'true' : null" [attr.aria-label]="open() ? 'Filters' : null" tabindex="-1">
      <span class="sheet-grip" aria-hidden="true"></span>
      <ng-content />
      <button type="button" class="btn-primary mt-2 w-full sm:hidden" (click)="close()">Show results</button>
    </div>
  `,
})
export class FilterSheet {
  /** How many filters are set, shown on the button. */
  readonly active = input(0);
  readonly open = signal(false);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly opener = viewChild.required<ElementRef<HTMLButtonElement>>('opener');

  constructor() {
    // The page behind the open sheet stays still.
    effect(() => document.documentElement.classList.toggle('sheet-open', this.open()));
    inject(DestroyRef).onDestroy(() => document.documentElement.classList.remove('sheet-open'));
  }

  show(): void {
    this.open.set(true);
    // Once it is on screen, so the keyboard starts inside it.
    setTimeout(() => this.panel().nativeElement.focus(), 60);
  }

  close(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.opener().nativeElement.focus();
  }
}
