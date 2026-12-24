import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Gym } from '../../core/gym';
import { PublicStats } from '../../core/models';
import { Dumbbell } from '../../shared/dumbbell';
import { Icon } from '../../shared/icon';
import { Spotlight } from '../../shared/fx';
import { Flow } from '../../shared/flow';
import { OpenNow } from '../../shared/open-now';
import { Shot, Sparks } from '../../shared/scenery';

/** The first screen: a lifter at the bar, the headline set huge over them, and a dumbbell turning in the air. */
@Component({
  selector: 'app-flex-hero',
  imports: [RouterLink, Icon, Spotlight, Flow, OpenNow, Shot, Sparks, Dumbbell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section appSpotlight class="hero under-nav">
      <span class="hero-light" aria-hidden="true"></span>
      <div class="hero-shot"><app-shot class="h-full w-full" name="lift" at="54% 40%" [eager]="true" sizes="(min-width: 1024px) max(86vw, 150vh), max(100vw, 92vh)" /></div>
      <p class="hero-ghost outline-text" aria-hidden="true">GymVerse</p>
      <app-dumbbell class="hero-bell" />
      <app-sparks class="z-[1]" [amount]="3" />

      <div class="page hero-body">
        <p class="kicker hero-rise flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>{{ gym.area() }}</span><span class="text-ink-300"><app-open-now /></span>
        </p>
        <h1 class="hero-title display">
          <span class="line"><span>Lift more</span></span>
          <span class="line"><span style="animation-delay: 110ms">than last</span></span>
          <span class="line"><span style="animation-delay: 220ms" class="text-brand-500">week.</span></span>
        </h1>
        <div class="hero-rise mt-6 flex flex-col gap-6 sm:mt-8 lg:flex-row lg:items-center lg:gap-10" style="animation-delay: 0.35s">
          <p class="max-w-xs text-base text-ink-200 sm:text-lg">Programs written by our trainers, every session ticked off, and a coach you can message.</p>
          <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
            @if (auth.signedIn()) {
              <a [routerLink]="auth.home()" class="btn-go">Go to my dashboard <span><app-icon name="arrow-right" [size]="20" /></span></a>
            } @else {
              <a routerLink="/auth/register" class="btn-go">Start training <span><app-icon name="arrow-right" [size]="20" /></span></a>
            }
            <a routerLink="/programs" class="link-line">See programs</a>
          </div>
        </div>
      </div>

      @if (stats(); as s) {
        @if (s.programs || s.trainers) {
        <dl class="hero-stats">
          <!-- A new gym has nothing to count yet, so a zero is left out rather than shown off. -->
          @if (s.members) { <div><dt>{{ s.members === 1 ? 'Member' : 'Members' }}</dt><dd><app-flow [value]="s.members" [from]="0" /></dd></div> }
          @if (s.trainers) { <div><dt>{{ s.trainers === 1 ? 'Coach' : 'Coaches' }}</dt><dd><app-flow [value]="s.trainers" [from]="0" /></dd></div> }
          @if (s.programs) { <div><dt>{{ s.programs === 1 ? 'Program' : 'Programs' }}</dt><dd><app-flow [value]="s.programs" [from]="0" /></dd></div> }
          @if (s.reviews) {
            <div><dt>{{ s.reviews }} {{ s.reviews === 1 ? 'review' : 'reviews' }}</dt><dd><app-flow [value]="s.averageRating" [from]="0" [decimals]="1" /><app-icon name="star" [size]="18" [filled]="true" class="ml-1.5 text-brand-500" /></dd></div>
          }
        </dl>
        }
      }
    </section>
  `,
})
export class FlexHero {
  readonly stats = input<PublicStats | null>(null);
  readonly auth = inject(Auth);
  readonly gym = inject(Gym);
}
