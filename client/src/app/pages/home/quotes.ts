import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { PublicStats } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Words } from '../../shared/fx';
import { Flow } from '../../shared/flow';
import { Sparks } from '../../shared/scenery';

/** Member reviews set like a magazine pull quote, one at a time. */
@Component({
  selector: 'app-quotes',
  imports: [Icon, Flow, Words, Sparks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="quotes page" aria-labelledby="reviews-title">
      <app-sparks class="-z-[1]" kind="chalk" [amount]="4" />
      <h2 id="reviews-title" class="sr-only">What members say</h2>
      <p class="quote-mark display" aria-hidden="true">&ldquo;</p>
      <div class="quote-score">
        <p class="display text-[clamp(6rem,13vw,12rem)] leading-[0.8] text-brand-500"><app-flow [value]="stats().averageRating" [from]="0" [decimals]="1" /></p>
        <p class="kicker mt-3 !text-ink-600">out of 5, from {{ stats().reviews }} member reviews</p>
      </div>
      <div class="quote-body">
        @for (r of current(); track r._id) {
          <figure class="quote-in" aria-live="polite">
            <blockquote class="display text-[clamp(2.4rem,6vw,5.5rem)] text-ink-900"><app-words [text]="r.comment || ''" /></blockquote>
            <figcaption class="mt-7 flex items-center gap-4"><span class="h-px w-12 bg-brand-500"></span><span class="kicker !text-ink-800">{{ r.user.name }}</span></figcaption>
          </figure>
        }
        @if (list().length > 1) {
          <div class="mt-10 flex items-center gap-4">
            <button type="button" class="round-btn" (click)="step(-1)" aria-label="Previous review"><app-icon name="arrow-left" [size]="18" /></button>
            <button type="button" class="round-btn" (click)="step(1)" aria-label="Next review"><app-icon name="arrow-right" [size]="18" /></button>
            <p class="narrow ml-2 text-xl text-ink-600">{{ at() + 1 }} <span class="text-ink-400">/ {{ list().length }}</span></p>
          </div>
        }
      </div>
    </section>
  `,
})
export class Quotes {
  readonly stats = input.required<PublicStats>();
  readonly list = computed(() => this.stats().testimonials.slice(0, 5));
  readonly at = signal(0);
  readonly current = computed(() => this.list().slice(this.at(), this.at() + 1));

  step(by: number): void {
    const n = this.list().length;
    this.at.set((this.at() + by + n) % n);
  }
}
