import { Spotlight, Velocity, Words } from '../../shared/fx';
import { Flow } from '../../shared/flow';
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Gym } from '../../core/gym';
import { MembershipPlan, PublicStats } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Reveal } from '../../shared/motion';
import { LoadedBar } from '../../shared/plate';
import { OpenNow } from '../../shared/open-now';
import { Shot, ShotName, Sparks } from '../../shared/scenery';
import { ErrorBox, LabelPipe, Loader, SkeletonGrid } from '../../shared/ui';
import { FlexHero } from './flex-hero';
import { LiftStory } from './lift-story';
import { CoachShowcase } from './coach-showcase';
import { ProgramReel } from './program-reel';
import { Quotes } from './quotes';

@Component({
  selector: 'app-home-page',
  imports: [Words, Velocity, Spotlight, Flow, FlexHero, LiftStory, ProgramReel, CoachShowcase, Quotes, OpenNow, Reveal, Shot, Sparks, RouterLink, Icon, LoadedBar, SkeletonGrid, ErrorBox, LabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-flex-hero [stats]="stats.data()" />

    <!-- A moving band of training types, each a way into its programs -->
    <nav class="ribbon" aria-label="Programs by kind of training">
      <div class="ribbon-track" appVelocity>
        @for (copy of [0, 1]; track copy) {
          <ul [attr.aria-hidden]="copy ? 'true' : null">
            @for (c of kinds; track c) {
              <li><a routerLink="/programs" [queryParams]="{ category: c }" [attr.tabindex]="copy ? -1 : null">{{ c | label }}</a></li>
            }
          </ul>
        }
      </div>
    </nav>

    <!-- Goals: pick a kind of training, land on its programs -->
    <section class="page pb-24 pt-20 sm:pb-36 sm:pt-32" aria-labelledby="goals-title">
      <div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <h2 id="goals-title" class="display text-[clamp(3.6rem,11vw,10rem)]"><app-words class="block" text="What are you" /><app-words class="outline-text block" text="training for?" /></h2>
        <p class="max-w-xs text-lg text-ink-600 lg:pb-3">Five ways in. Pick the one that sounds like you and see the programs our coaches wrote for it.</p>
      </div>
      <div class="mosaic mt-12 sm:mt-16">
        @for (g of goals; track g.category; let i = $index) {
          <a appSpotlight class="tile" [class]="'tile-' + g.category" [appReveal]="(i % 2) * 120" routerLink="/programs" [queryParams]="{ category: g.category }">
            <app-shot [name]="g.shot" [at]="g.at" [sizes]="g.sizes" />
            <span class="tile-num narrow" aria-hidden="true">0{{ i + 1 }}</span>
            <span class="tile-words">
              <span class="display block text-[clamp(3rem,6.4vw,6rem)]">{{ g.title }}</span>
              <span class="mt-2 block max-w-xs text-ink-200">{{ g.text }}</span>
            </span>
            <span class="tile-go" aria-hidden="true"><app-icon name="arrow-right" [size]="22" /></span>
          </a>
        }
      </div>
    </section>

    <app-lift-story />

    @if (stats.error()) {
      <div class="page py-16"><app-error [message]="stats.error()!" (retry)="stats.load()" /></div>
    }

    @if (stats.loading()) {
      <div class="page py-20"><app-skeleton-grid [count]="3" /></div>
    } @else if (stats.data(); as s) {
      @if (s.featuredPrograms.length) { <app-program-reel [programs]="s.featuredPrograms" /> }
      @if (s.featuredTrainers.length) { <app-coach-showcase [trainers]="s.featuredTrainers" /> }
    }

    <!-- The hall: where it is, and whether it is open right now -->
    <section class="hall flex flex-col justify-end text-white" appReveal aria-labelledby="hall-title">
      <app-shot name="hall" at="50% 30%" sizes="max(100vw, 164vh)" />
      <span class="hall-glow" aria-hidden="true"></span>
      <app-sparks class="-z-[1]" kind="chalk" [amount]="5" />
      <div class="page pb-12 pt-[38svh] sm:pb-16">
        <p class="kicker">Come and find us</p>
        <h2 id="hall-title" class="display mt-4 text-[clamp(3.6rem,11.5vw,11rem)] text-white"><app-words class="scrub block" text="Come and train" /><app-words class="scrub outline-text block" text="under these lights." /></h2>
        <div class="mt-10 grid gap-8 border-t border-white/20 pt-8 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.4fr_auto] lg:items-end">
          <div>
            <p class="display text-3xl">{{ gym.area() }}</p>
            <p class="mt-3 text-lg font-semibold"><app-open-now /></p>
          </div>
          <dl class="grid max-w-sm grid-cols-[auto_1fr] content-start gap-x-6 gap-y-2 text-ink-200">
            @for (h of gym.hours(); track h.days) {
              <dt>{{ h.days }}</dt>
              <dd class="font-semibold text-white">{{ h.time }}</dd>
            }
          </dl>
          <a routerLink="/contact" class="btn-go justify-self-start">{{ gym.known() ? 'Find us on the map' : 'Contact us' }} <span><app-icon name="map-pin" [size]="20" /></span></a>
        </div>
      </div>
    </section>

    @if (stats.data(); as s) {
      @if (s.testimonials.length) {
        <app-quotes [stats]="s" />
      }
    }

    @if (plans.data()?.length !== 0) {
      <!-- Memberships: the popular plan takes the stage, the others line up beside it -->
      <section class="relative isolate overflow-hidden bg-ink-950 py-24 sm:py-36" aria-labelledby="plans-title">
        <p class="plans-ghost display outline-text" aria-hidden="true">Membership</p>
        <div class="page">
          <p class="kicker">Membership</p>
          <h2 id="plans-title" class="display mt-4 max-w-4xl text-5xl sm:text-7xl xl:text-8xl"><app-words text="Join online, pay at the front desk" /></h2>
          <p class="mt-6 max-w-lg text-lg text-ink-600">You pay in person on your first visit, so no card details are ever taken here.</p>
          @if (plans.data(); as list) {
            <div class="pricing mt-14">
              @for (plan of list; track plan._id; let i = $index) {
                <div appSpotlight class="price" [class.is-star]="plan.highlighted" [appReveal]="i * 120">
                  <div class="price-head">
                    <h3 class="display text-4xl sm:text-5xl">{{ plan.name }}</h3>
                    <app-loaded-bar class="w-32 shrink-0" [count]="i + 1" />
                  </div>
                  <p class="price-sum">
                    @if (plan.monthlyPrice) { <app-flow class="price-money display" [value]="plan.monthlyPrice" [from]="0" [prefix]="plan.currency + ' '" /> } @else { <span class="price-money display">Free</span> }
                    <span class="kicker !text-current">a month</span>
                  </p>
                  <ul class="price-list">
                    @for (f of plan.features; track f) { <li class="flex gap-2.5"><app-icon name="check" [size]="16" class="mt-1 shrink-0" /> {{ f }}</li> }
                  </ul>
                  <a routerLink="/memberships" class="price-go">Choose {{ plan.name }} <app-icon name="arrow-right" [size]="18" /></a>
                </div>
              }
            </div>
          } @else if (plans.loading()) {
            <div class="mt-14"><app-skeleton-grid [count]="3" /></div>
          }
        </div>
      </section>
    }

    <!-- For coaches -->
    <section class="bg-white" aria-labelledby="coach-title">
      <div class="widen relative isolate flex min-h-[85vh] items-end overflow-hidden bg-ink-950 text-white">
        <img src="assets/images/coach-ropes-2200.webp" srcset="assets/images/coach-ropes-1200.webp 1200w, assets/images/coach-ropes-2200.webp 2200w, assets/images/coach-ropes-3200.webp 3200w" sizes="max(100vw, 155vh)" alt="" class="drift absolute inset-x-0 -top-[10%] -z-10 h-[120%] w-full object-cover object-[78%_center] sm:object-[60%_center]" loading="lazy" />
        <div class="absolute inset-0 -z-10 bg-gradient-to-t from-ink-950/90 via-ink-950/30 to-transparent"></div>
        <div class="page flex flex-wrap items-end justify-between gap-8 pb-14 sm:pb-20">
          <div class="max-w-2xl">
            <p class="kicker">For coaches</p>
            <h2 id="coach-title" class="display mt-4 text-5xl text-white sm:text-7xl xl:text-8xl"><app-words text="Do you coach? Train people here." /></h2>
            <p class="mt-5 max-w-lg text-lg text-ink-200">Once the gym approves you, publish programs, plans and articles, and answer members directly.</p>
          </div>
          <a routerLink="/become-a-trainer" class="btn-go">Apply as a trainer <span><app-icon name="arrow-right" [size]="20" /></span></a>
        </div>
      </div>
    </section>
  `,
})
export class HomePage implements OnInit {
  readonly gym = inject(Gym);
  private api = inject(Api);
  readonly stats = new Loader(() => this.api.get<PublicStats>('/stats'));
  readonly plans = new Loader(() => this.api.get<MembershipPlan[]>('/memberships'));
  readonly kinds = ['strength', 'muscle-gain', 'weight-loss', 'hiit', 'flexibility', 'endurance'];
  readonly goals: { title: string; text: string; category: string; shot: ShotName; at: string; sizes: string }[] = [
    { title: 'Strength', text: 'Lift heavier, week by week', category: 'strength', shot: 'dead', at: '50% 40%', sizes: '(min-width: 768px) 75vw, 190vw' },
    { title: 'Muscle', text: 'Add size where you want it', category: 'muscle-gain', shot: 'front', at: '62% 24%', sizes: '(min-width: 768px) 50vw, 160vw' },
    { title: 'Lean', text: 'Drop fat, keep the muscle', category: 'weight-loss', shot: 'ropes', at: '66% 40%', sizes: '(min-width: 768px) 50vw, 160vw' },
    { title: 'Fight fit', text: 'Short, hard rounds that build an engine', category: 'hiit', shot: 'box', at: '50% 30%', sizes: '(min-width: 768px) 55vw, 160vw' },
    { title: 'Mobility', text: 'Move freely and recover well', category: 'flexibility', shot: 'yoga', at: '50% 40%', sizes: '(min-width: 768px) 70vw, 160vw' },
  ];

  ngOnInit(): void {
    this.stats.load();
    this.plans.load();
  }
}
