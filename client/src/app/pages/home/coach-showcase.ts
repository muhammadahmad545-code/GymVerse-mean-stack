import { Words } from '../../shared/fx';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Trainer } from '../../core/models';
import { trainerShot } from '../../shared/art';
import { Icon } from '../../shared/icon';
import { Reveal } from '../../shared/motion';
import { Shot } from '../../shared/scenery';
import { ImgPipe, LabelPipe, Stars } from '../../shared/ui';

/** Split screen: the coaches' names on one side, and a picture that wipes to match the one you are on. */
@Component({
  selector: 'app-coach-showcase',
  imports: [Words, RouterLink, Icon, Reveal, Shot, ImgPipe, LabelPipe, Stars],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="bg-rubber coaches" aria-labelledby="coaches-title">
      <div class="coaches-stage" (mouseleave)="active.set(-1)">
        <app-shot class="coach-frame is-on" name="coach" sizes="(min-width: 1024px) 75vw, 100vw" />
        @for (t of trainers(); track t._id; let i = $index) {
          <div class="coach-frame" [class.is-on]="active() === i" aria-hidden="true">
            @if (t.photo) {
              <img [src]="t.photo | img" alt="" loading="lazy" class="h-full w-full object-cover" />
            } @else {
              <app-shot class="h-full w-full" [name]="shot(t.specialties)" sizes="(min-width: 1024px) 75vw, 100vw" />
            }
            <p class="coach-tag kicker">{{ t.specialties[0] | label }}</p>
          </div>
        }
      </div>
      <div class="coaches-list">
        <p class="kicker">The floor team</p>
        <h2 id="coaches-title" class="display mt-4 text-5xl text-white sm:text-7xl"><app-words [text]="rated() ? 'Our top-rated coaches' : 'Meet our coaches'" /></h2>
        <p class="mt-5 max-w-md text-lg text-ink-300">Every coach is approved by the gym. Pick one, follow their programs and send them a message.</p>
        <a routerLink="/trainers" class="btn-light mt-7">Meet all trainers <app-icon name="arrow-right" [size]="16" /></a>
        <ul class="mt-10">
          @for (t of trainers(); track t._id; let i = $index) {
            <li [appReveal]="i * 80" class="border-t border-white/15 last:border-b">
              <a [routerLink]="['/trainers', t._id]" class="coach-row" [class.is-on]="active() === i" (mouseenter)="active.set(i)" (focus)="active.set(i)">
                <span class="coach-thumb" aria-hidden="true">
                  @if (t.photo) {
                    <img [src]="t.photo | img" alt="" loading="lazy" class="h-full w-full object-cover" />
                  } @else {
                    <app-shot class="h-full w-full" [name]="shot(t.specialties)" sizes="12rem" />
                  }
                </span>
                <span class="min-w-0 flex-1">
                  <span class="name display block text-[clamp(2rem,3.9vw,4.25rem)]">{{ t.user.name }}</span>
                  <span class="mt-2 block text-sm text-ink-300">{{ t.headline }}</span>
                  <span class="mt-2 flex flex-wrap items-center gap-x-3 text-ink-300"><app-stars [value]="t.rating.average" [count]="t.rating.count" /> <span class="text-xs">{{ t.experienceYears }} years coaching</span></span>
                </span>
                <span class="go-dot max-sm:hidden"><app-icon name="arrow-right" [size]="18" /></span>
              </a>
            </li>
          } @empty {
            <li class="py-6 text-ink-300">No trainers have been approved yet.</li>
          }
        </ul>
      </div>
    </section>
  `,
})
export class CoachShowcase {
  readonly trainers = input.required<Trainer[]>();
  /** Nobody is called top-rated before anyone has rated them. */
  readonly rated = computed(() => this.trainers().some((t) => t.rating?.count));
  readonly shot = trainerShot;
  /** The coach whose picture is showing; -1 is the gym's own coaching picture. */
  readonly active = signal(-1);
}
