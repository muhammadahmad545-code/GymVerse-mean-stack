import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Gym } from '../../core/gym';
import { PublicStats } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Magnetic } from '../../shared/motion';
import { OpenNow } from '../../shared/open-now';
import { Shot, Sparks } from '../../shared/scenery';

/** The first screen: the gym floor as its lights flicker on, with sparks in the air. */
@Component({
  selector: 'app-flex-hero',
  imports: [RouterLink, Icon, Magnetic, OpenNow, Shot, Sparks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flex-hero relative isolate flex overflow-hidden bg-ink-50">
      <div class="flex-photo">
        <img class="lights-off" src="assets/images/gym-floor-off.webp" alt="" />
        <app-shot class="lights-on" name="floor" [eager]="true" sizes="(min-width: 1024px) max(69vw, 149vh), max(100vw, 86vh)" />
      </div>
      <app-sparks class="-z-[1]" [amount]="4" />
      <div class="page relative flex flex-col justify-end pb-10 pt-[46svh] lg:justify-center lg:pb-24 lg:pt-10">
          <h1 class="display text-[clamp(2.7rem,12.5vw,4.5rem)] leading-[0.95] text-white lg:text-[clamp(4.5rem,8.6vw,10rem)]">
            <span class="line"><span>Lift more</span></span>
            <span class="line"><span style="animation-delay: 90ms">than last</span></span>
            <span class="line"><span style="animation-delay: 180ms" class="text-brand-500">week.</span></span>
          </h1>
          <p class="mt-5 max-w-md animate-fade-up text-base text-ink-700 sm:mt-7 sm:text-lg" style="animation-delay: 260ms">
            Programs written by our trainers, every session ticked off, and a coach you can message.
          </p>
          <div class="mt-6 flex animate-fade-up flex-wrap items-center gap-3 sm:mt-9" style="animation-delay: 340ms">
            @if (auth.signedIn()) {
              <a appMagnetic [routerLink]="auth.home()" class="btn-primary btn-lg">Go to my dashboard <app-icon name="arrow-right" [size]="18" /></a>
            } @else {
              <a appMagnetic routerLink="/auth/register" class="btn-primary btn-lg">Start training <app-icon name="arrow-right" [size]="18" /></a>
            }
            <a routerLink="/programs" class="btn btn-lg text-ink-900 underline decoration-ink-400 underline-offset-8 hover:decoration-ink-900 max-sm:px-3">See programs</a>
          </div>
          <p class="mt-auto hidden items-center gap-6 text-sm text-ink-300 lg:absolute lg:bottom-9 lg:flex">
            <app-open-now />
            <span>{{ gym.area() }}</span>
            @if (stats()?.reviews) {
              <span class="inline-flex items-center gap-1.5"><app-icon name="star" [size]="15" [filled]="true" class="text-plate-yellow" /> {{ stats()!.averageRating }} from {{ stats()!.reviews }} member reviews</span>
            }
          </p>
      </div>
    </section>
  `,
})
export class FlexHero {
  readonly stats = input<PublicStats | null>(null);
  readonly auth = inject(Auth);
  readonly gym = inject(Gym);
}
