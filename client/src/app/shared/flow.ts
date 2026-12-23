import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, effect, inject, input } from '@angular/core';
import type NumberFlow from 'number-flow';

/**
 * A number whose digits roll to their new value (number-flow, a framework-free web component).
 * The plain number is there first, and stays if the component cannot load.
 */
@Component({
  selector: 'app-flow',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
export class Flow {
  readonly value = input.required<number>();
  /** Roll up from here the first time the number is seen. Leave unset to show it as it is. */
  readonly from = input<number | null>(null);
  readonly prefix = input('');
  readonly decimals = input(0);
  /** Show up to this many, only when the number has them (142.5 kg). */
  readonly upTo = input(0);

  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private flow?: NumberFlow;
  private seen = false;

  constructor() {
    let watch: IntersectionObserver | undefined;
    let gone = false;
    inject(DestroyRef).onDestroy(() => {
      gone = true;
      watch?.disconnect();
    });
    effect(() => {
      const value = this.value();
      if (!this.flow) this.host.textContent = this.plain(value);
      else if (this.seen) this.flow.update(value);
    });
    afterNextRender(async () => {
      const Element = await import('number-flow').then((m) => m.default, () => null);
      if (!Element || gone) return;
      const flow = document.createElement('number-flow') as NumberFlow;
      flow.locales = 'en-US';
      flow.format = this.digits();
      flow.numberPrefix = this.prefix();
      this.host.replaceChildren(flow);
      this.flow = flow;
      flow.update(this.from() ?? this.value());
      if (this.from() === null) return void (this.seen = true);
      watch = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          watch?.disconnect();
          this.seen = true;
          flow.update(this.value());
        },
        { threshold: 0.6 },
      );
      watch.observe(this.host);
    });
  }

  private digits() {
    return { minimumFractionDigits: this.decimals(), maximumFractionDigits: Math.max(this.decimals(), this.upTo()) };
  }

  private plain(n: number): string {
    return this.prefix() + n.toLocaleString('en-US', this.digits());
  }
}
