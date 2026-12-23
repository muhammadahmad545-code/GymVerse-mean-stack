import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Gym } from '../../core/gym';
import { MembershipPlan, PublicStats } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Reveal } from '../../shared/motion';
import { LoadedBar, Plate, plateColor } from '../../shared/plate';
import { OpenNow } from '../../shared/open-now';
import { Shot, ShotName, Sparks } from '../../shared/scenery';
import { ErrorBox, LabelPipe, Loader, MoneyPipe, SkeletonGrid, Stars } from '../../shared/ui';
import { FlexHero } from './flex-hero';
import { LiftStory } from './lift-story';

@Component({
  selector: 'app-home-page',
  imports: [FlexHero, LiftStory, OpenNow, Reveal, Shot, Sparks, RouterLink, Icon, Plate, LoadedBar, Stars, SkeletonGrid, ErrorBox, LabelPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-flex-hero [stats]="stats.data()" />

    <!-- Goals: pick a kind of training, land on its programs -->
    <section aria-labelledby="goals-title">
      <h2 id="goals-title" class="display page pb-10 pt-16 text-4xl sm:pb-14 sm:pt-24 sm:text-6xl">What are you training for?</h2>
      <div class="goals">
        @for (g of goals; track g.category) {
          <a class="goal" [class]="'goal-' + g.sparks" routerLink="/programs" [queryParams]="{ category: g.category }">
            <app-shot [name]="g.shot" [at]="g.at" [sizes]="g.sizes ?? '(min-width: 768px) max(36vw, 76vh), 104vw'" />
            <app-sparks [kind]="g.sparks" [amount]="10" />
            <span class="goal-words block w-full p-6 sm:p-8">
              <span class="display block text-5xl lg:text-6xl">{{ g.title }}</span>
              <span class="mt-3 flex items-center gap-2 text-ink-200">{{ g.text }} <app-icon name="arrow-right" [size]="18" class="goal-arrow shrink-0" /></span>
            </span>
          </a>
        }
      </div>
    </section>

    <app-lift-story />

    @if (stats.error()) {
      <div class="page py-16"><app-error [message]="stats.error()!" (retry)="stats.load()" /></div>
    }

    <!-- Programs: plates standing on the floor -->
    <section class="page pb-20 pt-20 sm:pb-32 sm:pt-32" aria-labelledby="programs-title">
      <div class="flex flex-wrap items-end justify-between gap-6">
        <h2 id="programs-title" class="display max-w-3xl text-4xl sm:text-6xl">The programs members follow most</h2>
        <a routerLink="/programs" class="btn-outline">All programs</a>
      </div>
      @if (stats.loading()) {
        <div class="mt-14"><app-skeleton-grid [count]="3" /></div>
      } @else if (stats.data(); as s) {
        <div class="mt-12 grid sm:mt-20 md:grid-cols-3">
          @for (p of s.featuredPrograms; track p._id; let i = $index) {
            <a [routerLink]="['/programs', p._id]" class="group grid grid-cols-[7.5rem_1fr] items-center gap-5 border-b border-ink-300 py-6 md:flex md:flex-col md:items-stretch md:gap-0 md:border-0 md:py-0">
              <div class="md:border-b-[10px] md:border-ink-900 md:px-3 lg:px-5">
                <div [appReveal]="i * 130" class="roll-in"><app-plate class="roll" [color]="color(p.category)" [top]="p.weeks + ' weeks'" [bottom]="p.category | label" /></div>
              </div>
              <div class="md:px-3 md:pt-7 lg:px-5">
                <h3 class="text-xl font-bold leading-tight tracking-tight lg:text-2xl">{{ p.title }}</h3>
                <p class="mt-3 hidden text-ink-600 md:block">{{ p.summary }}</p>
                <p class="mt-2 text-sm text-ink-600 md:mt-4">{{ p.price | money }}, {{ p.sessionsPerWeek }} sessions a week, with {{ p.trainer && p.trainer.user.name }}</p>
              </div>
            </a>
          } @empty {
            <p class="text-ink-600">Trainers have not published any programs yet.</p>
          }
        </div>
      }
    </section>

    <!-- Coaches: a wall of names that widen as you reach for them -->
    <section class="bg-rubber overflow-hidden" aria-labelledby="coaches-title">
      <div class="page py-20 sm:py-28">
        <div class="grid items-center gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12">
          <div>
            <h2 id="coaches-title" class="display text-4xl text-white sm:text-6xl">Our top-rated coaches</h2>
            <p class="mt-5 max-w-md text-lg text-ink-300">Every coach is approved by the gym. Pick one, follow their programs and send them a message.</p>
            <a routerLink="/trainers" class="btn-light mt-7">Meet all trainers</a>
          </div>
          <app-shot class="aspect-[3/2] w-full rounded-2xl" name="coach" sizes="(min-width: 1024px) 60vw, 100vw" />
        </div>
        @if (stats.loading()) {
          <div class="mt-10 space-y-6">
            @for (n of [1, 2, 3, 4]; track n) { <div class="skeleton h-20 bg-paper/10"></div> }
          </div>
        } @else if (stats.data(); as s) {
          <ul class="mt-8 sm:mt-12">
            @for (t of s.featuredTrainers; track t._id; let i = $index) {
              <li [appReveal]="i * 80" class="border-t border-white/15 last:border-b">
                <a [routerLink]="['/trainers', t._id]" class="name-row group block py-5 sm:py-6 lg:flex lg:items-center lg:justify-between lg:gap-10">
                  <span class="name block whitespace-nowrap text-[clamp(2.4rem,7.4vw,6.75rem)] leading-none">{{ t.user.name }}</span>
                  <span class="mt-3 block text-sm text-ink-300 lg:mt-0 lg:w-64 lg:shrink-0 lg:text-base">
                    {{ t.headline }}
                    <span class="mt-2 flex items-center gap-3 text-ink-300"><app-stars [value]="t.rating.average" [count]="t.rating.count" /> <span class="text-xs">{{ t.experienceYears }} years coaching</span></span>
                  </span>
                </a>
              </li>
            } @empty {
              <li class="text-ink-300">No trainers have been approved yet.</li>
            }
          </ul>
        }
      </div>
    </section>

    <!-- The hall: where it is, and whether it is open right now -->
    <section class="hall flex items-end text-white lg:items-center" appReveal aria-labelledby="hall-title">
      <img src="assets/images/gym-hall-off.webp" alt="" loading="lazy" />
      <app-shot name="hall" at="50% 30%" sizes="max(100vw, 164vh)" />
      <span class="hall-glow" aria-hidden="true"></span>
      <app-sparks class="-z-[1]" kind="chalk" [amount]="5" />
      <div class="page py-14 sm:py-20">
        <h2 id="hall-title" class="display text-4xl text-white sm:text-6xl">Come and train<br />under these lights.</h2>
        <p class="mt-6 text-lg font-semibold"><app-open-now /></p>
        <p class="mt-2 text-lg text-ink-200">{{ gym.area() }}</p>
        <dl class="mt-6 grid max-w-sm grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-ink-200">
          @for (h of gym.hours(); track h.days) {
            <dt>{{ h.days }}</dt>
            <dd class="font-semibold text-white">{{ h.time }}</dd>
          }
        </dl>
        <a routerLink="/contact" class="btn btn-lg mt-8 bg-paper text-coal hover:bg-paper/85">Find us on the map</a>
      </div>
    </section>

    <!-- Reviews -->
    @if (stats.data(); as s) {
      @if (s.testimonials.length) {
        <section class="page relative isolate py-20 sm:py-32" aria-labelledby="reviews-title">
          <app-sparks class="-z-[1]" kind="chalk" [amount]="4" />
          <h2 id="reviews-title" class="sr-only">What members say</h2>
          <div class="grid gap-12 lg:grid-cols-[1fr_2.1fr] lg:gap-16">
            <div>
              <p class="narrow text-[clamp(7rem,17vw,15rem)] leading-[0.78] text-ink-900">{{ s.averageRating }}</p>
              <p class="mt-6 text-ink-600">out of 5, from {{ s.reviews }} member reviews</p>
            </div>
            <div>
              @for (r of s.testimonials.slice(0, 1); track r._id) {
                <figure>
                  <blockquote class="display text-3xl leading-[1.12] sm:text-5xl"><span class="ink-fill">{{ r.comment }}</span></blockquote>
                  <figcaption class="mt-6 text-ink-600">{{ r.user.name }}</figcaption>
                </figure>
              }
              <div class="mt-14 grid gap-10 border-t border-ink-300 pt-10 sm:grid-cols-2">
                @for (r of s.testimonials.slice(1, 3); track r._id) {
                  <figure>
                    <blockquote class="text-xl font-medium leading-snug text-ink-900">{{ r.comment }}</blockquote>
                    <figcaption class="mt-4 text-sm text-ink-600">{{ r.user.name }}</figcaption>
                  </figure>
                }
              </div>
            </div>
          </div>
        </section>
      }
    }

    <!-- Memberships: more on the bar with each plan -->
    <section class="relative isolate overflow-hidden bg-white py-20 sm:py-32" aria-labelledby="plans-title">
      <div class="page">
        <h2 id="plans-title" class="display max-w-3xl text-4xl sm:text-6xl">Join online, pay at the front desk</h2>
        <p class="mt-5 max-w-lg text-lg text-ink-600">You pay in person on your first visit, so no card details are ever taken here.</p>
        @if (plans.data(); as list) {
          <div class="mt-14 grid gap-4 md:grid-cols-3 md:items-end lg:gap-6">
            @for (plan of list; track plan._id; let i = $index) {
              <div class="flex flex-col rounded-xl p-6 lg:p-8" [class]="plan.highlighted ? 'bg-brand-600 text-white md:pb-14 md:pt-12' : 'bg-ink-50'">
                <app-loaded-bar class="w-44 self-end" [class.on-red]="plan.highlighted" [appReveal]="i * 120" [count]="i + 1" />
                <h3 class="mt-8 text-2xl font-bold tracking-tight" [class.text-white]="plan.highlighted">{{ plan.name }}</h3>
                <p class="mt-3 flex flex-wrap items-baseline gap-x-2">
                  <span class="narrow text-6xl leading-none lg:text-7xl">{{ plan.monthlyPrice | money: plan.currency }}</span>
                  <span class="text-sm">a month</span>
                </p>
                <ul class="mt-7 space-y-2.5 border-t pt-6" [class]="plan.highlighted ? 'border-white/30' : 'border-ink-300 text-ink-700'">
                  @for (f of plan.features; track f) { <li class="flex gap-2.5"><app-icon name="check" [size]="16" class="mt-1" /> {{ f }}</li> }
                </ul>
                <a routerLink="/memberships" class="btn btn-lg mt-8" [class]="plan.highlighted ? 'bg-paper text-coal hover:bg-paper/85' : 'bg-ink-900 text-white hover:bg-brand-600'">Choose {{ plan.name }}</a>
              </div>
            }
          </div>
        } @else if (plans.loading()) {
          <div class="mt-14"><app-skeleton-grid [count]="3" /></div>
        }
      </div>
    </section>

    <!-- For coaches -->
    <section class="bg-white" aria-labelledby="coach-title">
      <div class="widen relative isolate flex min-h-[85vh] items-end overflow-hidden bg-ink-950 text-white">
        <picture><source type="image/webp" srcset="assets/images/hero-1000.webp 1000w, assets/images/hero.webp 1920w" sizes="100vw" /><img src="assets/images/hero.jpg" alt="" class="drift absolute inset-x-0 -top-[10%] -z-10 h-[120%] w-full object-cover object-[60%_center]" loading="lazy" /></picture>
        <div class="absolute inset-0 -z-10 bg-gradient-to-t from-ink-950/90 via-ink-950/30 to-transparent"></div>
        <div class="page flex flex-wrap items-end justify-between gap-8 pb-14 sm:pb-20">
          <div class="max-w-2xl">
            <h2 id="coach-title" class="display text-4xl text-white sm:text-6xl">Do you coach? Train people here.</h2>
            <p class="mt-5 max-w-lg text-lg text-ink-200">Once the gym approves you, publish programs, plans and articles, and answer members directly.</p>
          </div>
          <a routerLink="/become-a-trainer" class="btn btn-lg bg-paper text-coal hover:bg-paper/85">Apply as a trainer</a>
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
  readonly color = plateColor;
  readonly goals: { title: string; text: string; category: string; shot: ShotName; at: string; sizes?: string; sparks: 'fire' | 'gold' | 'parrot' }[] = [
    { title: 'Strength', text: 'Lift heavier, week by week', category: 'strength', shot: 'bar', at: '50% 45%', sparks: 'fire' },
    { title: 'Muscle', text: 'Add size where you want it', category: 'muscle-gain', shot: 'front', at: '60% 30%', sizes: '(min-width: 768px) max(36vw, 130vh), max(110vw, 43rem)', sparks: 'gold' },
    { title: 'Lean', text: 'Drop fat, keep the muscle', category: 'weight-loss', shot: 'bells', at: '50% 55%', sparks: 'parrot' },
  ];

  ngOnInit(): void {
    this.stats.load();
    this.plans.load();
  }
}
