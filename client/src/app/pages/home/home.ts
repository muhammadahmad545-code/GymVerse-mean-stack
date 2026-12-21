import { CountUp, Reveal, Tilt } from '../../shared/motion';
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { Gym } from '../../core/gym';
import { PROGRAM_CATEGORIES, label } from '../../core/labels';
import { MembershipPlan, PublicStats } from '../../core/models';
import { ProgramCard, TrainerCard } from '../../shared/cards';
import { Icon } from '../../shared/icon';
import { Avatar, ErrorBox, Loader, MoneyPipe, SkeletonGrid, Stars } from '../../shared/ui';

@Component({
  selector: 'app-home-page',
  imports: [Tilt, Reveal, CountUp, RouterLink, Icon, ProgramCard, TrainerCard, Avatar, Stars, SkeletonGrid, ErrorBox, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Hero -->
    <section class="bg-iron edge-slant -mb-10 pb-10">
      <picture><source type="image/webp" srcset="assets/images/hero-800.webp 800w, assets/images/hero.webp 1920w" sizes="100vw" /><img src="assets/images/hero.jpg" alt="" class="absolute inset-0 -z-20 h-full w-full object-cover object-[70%_center] opacity-50" fetchpriority="high" /></picture>
      <div class="absolute inset-0 -z-10 bg-gradient-to-r from-ink-950 via-ink-950/85 to-ink-950/20"></div>
      <div class="page grid items-center gap-12 py-14 sm:py-28 lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[1.25fr_1fr] lg:py-24">
        <div class="animate-fade-up">
          <p class="eyebrow text-brand-400">{{ gym.area() }}</p>
          <h1 class="display-i mt-5 text-[3.25rem] leading-[0.88] text-white sm:text-7xl lg:text-8xl">
            Train with a plan.<br /><span class="text-ember pr-2">Track every session.</span>
          </h1>
          <p class="mt-6 max-w-xl text-lg text-ink-300">
            Follow programs written by our trainers, tick off each workout, save exercise and diet plans, and message your coach, all from one account.
          </p>
          <div class="mt-9 flex flex-wrap gap-3">
            @if (auth.signedIn()) {
              <a [routerLink]="auth.home()" class="btn-primary btn-lg">Go to my dashboard <app-icon name="arrow-right" [size]="18" /></a>
            } @else {
              <a routerLink="/auth/register" class="btn-primary btn-lg">Start training <app-icon name="arrow-right" [size]="18" /></a>
            }
            <a routerLink="/programs" class="btn-light btn-lg">Browse programs</a>
          </div>
          <dl class="mt-12 grid max-w-xl grid-cols-3 gap-4 border-t border-white/10 pt-6">
            @for (item of heroNumbers(); track item.label) {
              <div class="flex flex-col-reverse">
                <dt class="text-xs font-medium uppercase tracking-wider text-ink-400">{{ item.label }}</dt>
                <dd class="display-i text-4xl text-white sm:text-5xl">
                  @if (stats.data()) { <span [appCountUp]="item.value">{{ item.value }}</span> } @else { <span class="skeleton inline-block h-9 w-14 bg-white/10 align-middle"></span> }
                </dd>
              </div>
            }
          </dl>
        </div>

        <!-- Live highlights from the database -->
        <div [appTilt]="10" class="hero-scene relative hidden lg:block" aria-hidden="true">
          <div class="absolute -inset-10 -z-10 animate-glow rounded-full bg-brand-600/25 blur-3xl"></div>
          @if (stats.data()?.featuredPrograms?.[0]; as top) {
            <div style="transform: translateZ(70px) rotate(-2deg)" class="ml-auto max-w-sm animate-float rounded-2xl border border-white/10 bg-white/[0.06] p-6 shadow-2xl backdrop-blur-md">
              <p class="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">Most followed program</p>
              <p class="display-i mt-3 text-3xl leading-none text-white">{{ top.title }}</p>
              <div class="mt-5 flex items-center gap-4 text-sm text-ink-300">
                <span class="inline-flex items-center gap-1.5"><app-icon name="calendar" [size]="15" /> {{ top.weeks }} weeks</span>
                <span class="inline-flex items-center gap-1.5"><app-icon name="users" [size]="15" /> {{ top.enrolledCount }} enrolled</span>
              </div>
              <div class="mt-5 h-2 overflow-hidden rounded-full bg-white/10"><div class="h-full w-2/3 rounded-full bg-gradient-to-r from-brand-500 to-orange-400"></div></div>
            </div>
          }
          @if (stats.data(); as s) {
            <div style="transform: translateZ(120px) rotate(3deg)" class="-mt-4 mr-auto max-w-xs animate-float-slow rounded-2xl border border-white/10 bg-ink-900/80 p-5 shadow-2xl backdrop-blur-md">
              <div class="flex items-center gap-3">
                <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-white"><app-icon name="star" [size]="20" /></span>
                <div>
                  <p class="display-i text-3xl leading-none text-white">{{ s.averageRating || '—' }}<span class="text-lg text-ink-400"> / 5</span></p>
                  <p class="text-xs text-ink-400">from {{ s.reviews }} member reviews</p>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    </section>

    <!-- Disciplines ticker -->
    <div class="relative z-10 -skew-y-1 overflow-hidden bg-gradient-to-r from-brand-700 via-brand-600 to-orange-600 py-3 shadow-ember" aria-hidden="true">
      <div class="flex w-max animate-marquee gap-10 whitespace-nowrap motion-reduce:animate-none">
        @for (round of [1, 2]; track round) {
          @for (d of disciplines; track d) {
            <span class="display-i flex items-center gap-10 text-2xl text-white">{{ d }} <app-icon name="flame" [size]="18" class="text-amber-200" /></span>
          }
        }
      </div>
    </div>

    @if (stats.error()) {
      <div class="page py-16"><app-error [message]="stats.error()!" (retry)="stats.load()" /></div>
    }

    <!-- Featured programs -->
    <section class="bg-gridlines">
      <div class="page py-20 sm:py-24">
        <div class="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p class="eyebrow">Most followed</p>
            <h2 class="display-i mt-3 text-4xl sm:text-5xl">Programs members love</h2>
          </div>
          <a routerLink="/programs" class="btn-outline">All programs <app-icon name="arrow-right" [size]="16" /></a>
        </div>
        @if (stats.loading()) {
          <app-skeleton-grid [count]="3" />
        } @else if (stats.data(); as s) {
          <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            @for (p of s.featuredPrograms; track p._id; let i = $index) {
              <app-program-card [program]="p" [appReveal]="i * 90" />
            } @empty {
              <p class="text-sm text-ink-500">Trainers have not published any programs yet.</p>
            }
          </div>
        }
      </div>
    </section>

    <!-- How it works -->
    <section class="bg-iron">
      <div class="page py-20 sm:py-24">
        <p class="eyebrow text-brand-400">How it works</p>
        <h2 class="display-i mt-3 max-w-2xl text-4xl text-white sm:text-5xl">From sign-up to your first session</h2>
        <ol class="mt-12 grid gap-6 md:grid-cols-3">
          @for (step of steps; track step.title; let i = $index) {
            <li [appReveal]="i * 120" appTilt class="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-7 transition duration-300 hover:-translate-y-1 hover:border-brand-500/50 hover:bg-white/[0.07]">
              <span class="display-i pointer-events-none absolute -right-2 -top-6 text-[8rem] leading-none text-white/[0.06] transition group-hover:text-brand-500/20" aria-hidden="true">0{{ i + 1 }}</span>
              <span class="flex h-12 w-12 -skew-x-6 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-ember"><app-icon [name]="step.icon" /></span>
              <p class="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-orange-400">Step {{ i + 1 }}</p>
              <h3 class="mt-2 text-xl font-bold text-white">{{ step.title }}</h3>
              <p class="mt-2 text-sm leading-6 text-ink-300">{{ step.text }}</p>
            </li>
          }
        </ol>
      </div>
    </section>

    <!-- Trainers -->
    <section class="page py-20 sm:py-24">
      <div class="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow">Coaches</p>
          <h2 class="display-i mt-3 text-4xl sm:text-5xl">Top-rated trainers</h2>
        </div>
        <a routerLink="/trainers" class="btn-outline">Meet them all <app-icon name="arrow-right" [size]="16" /></a>
      </div>
      @if (stats.loading()) {
        <app-skeleton-grid [count]="4" />
      } @else if (stats.data(); as s) {
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          @for (t of s.featuredTrainers; track t._id; let i = $index) {
            <app-trainer-card [trainer]="t" [appReveal]="i * 90" />
          } @empty {
            <p class="text-sm text-ink-500">No trainers have been approved yet.</p>
          }
        </div>
      }
    </section>

    <!-- Reviews -->
    @if (stats.data()?.testimonials?.length) {
      <section class="border-y border-ink-200 bg-white">
        <div class="page py-20 sm:py-24">
          <div class="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p class="eyebrow">From members</p>
              <h2 class="display-i mt-3 text-4xl sm:text-5xl">What members say</h2>
            </div>
            <div class="flex items-center gap-4">
              <p class="display-i text-6xl leading-none text-ink-900">{{ stats.data()!.averageRating }}</p>
              <div>
                <app-stars [value]="stats.data()!.averageRating" [showCount]="false" />
                <p class="mt-1 text-sm text-ink-500">{{ stats.data()!.reviews }} reviews</p>
              </div>
            </div>
          </div>
          <div class="mt-12 grid gap-6 md:grid-cols-3">
            @for (r of stats.data()!.testimonials; track r._id; let i = $index) {
              <figure [appReveal]="i * 110" appTilt class="card card-hover relative flex flex-col p-7">
                <span class="display-i absolute right-6 top-2 text-7xl leading-none text-brand-100" aria-hidden="true">&ldquo;</span>
                <app-stars [value]="r.rating" [showCount]="false" />
                <blockquote class="mt-4 flex-1 text-ink-700">{{ r.comment }}</blockquote>
                <figcaption class="mt-6 flex items-center gap-3 border-t border-ink-100 pt-4 text-sm">
                  <app-avatar [name]="r.user.name" [image]="r.user.avatar" [size]="36" />
                  <span><span class="block font-semibold text-ink-900">{{ r.user.name }}</span><span class="text-xs text-ink-500">GymVerse member</span></span>
                </figcaption>
              </figure>
            }
          </div>
        </div>
      </section>
    }

    <!-- Plans -->
    <section class="bg-gridlines">
      <div class="page py-20 sm:py-24">
        <div class="text-center">
          <p class="eyebrow">Memberships</p>
          <h2 class="display-i mt-3 text-4xl sm:text-5xl">Pick a plan, pay at the front desk</h2>
          <p class="mx-auto mt-4 max-w-xl text-ink-600">Join online in a minute. You pay in person on your first visit, so no card details are ever taken here.</p>
        </div>
        @if (plans.data(); as list) {
          <div class="mt-14 grid items-stretch gap-6 md:grid-cols-3">
            @for (plan of list; track plan._id; let i = $index) {
              <div [appReveal]="i * 110" [appTilt]="4" class="relative flex flex-col rounded-2xl p-7"
                [class]="plan.highlighted ? 'bg-ink-950 bg-[radial-gradient(30rem_18rem_at_85%_-10%,rgba(220,38,38,0.35),transparent_60%)] text-white shadow-ember ring-1 ring-brand-500/60 md:-my-4 md:py-11' : 'card hover:shadow-lift'">
                @if (plan.highlighted) {
                  <span class="absolute -top-3 left-7 -skew-x-6 rounded-md bg-gradient-to-r from-brand-600 to-orange-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-ember">Most popular</span>
                }
                <h3 class="display-i text-3xl" [class.text-white]="plan.highlighted">{{ plan.name }}</h3>
                <p class="mt-1 text-sm" [class]="plan.highlighted ? 'text-ink-300' : 'text-ink-500'">{{ plan.tagline }}</p>
                <p class="mt-6 flex items-baseline gap-1">
                  <span class="display text-5xl" [class.text-white]="plan.highlighted">{{ plan.monthlyPrice | money: plan.currency }}</span>
                  <span class="text-sm" [class]="plan.highlighted ? 'text-ink-400' : 'text-ink-500'">/ month</span>
                </p>
                <ul class="mt-6 flex-1 space-y-3 text-sm" [class]="plan.highlighted ? 'text-ink-200' : 'text-ink-700'">
                  @for (f of plan.features; track f) {
                    <li class="flex gap-2.5"><span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full" [class]="plan.highlighted ? 'bg-brand-600 text-white' : 'bg-emerald-50 text-emerald-600'"><app-icon name="check" [size]="13" /></span> {{ f }}</li>
                  }
                </ul>
                <a routerLink="/memberships" class="mt-8" [class]="plan.highlighted ? 'btn-primary btn-lg' : 'btn-outline btn-lg'">Choose {{ plan.name }}</a>
              </div>
            }
          </div>
        } @else if (plans.loading()) {
          <app-skeleton-grid [count]="3" />
        }
      </div>
    </section>

    <!-- Call to action -->
    <section class="relative isolate overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-ink-950">
      <picture><source type="image/webp" srcset="assets/images/cta-800.webp 800w, assets/images/cta.webp 1600w" sizes="100vw" /><img src="assets/images/cta.jpg" alt="" class="absolute inset-0 -z-10 h-full w-full object-cover opacity-20 mix-blend-luminosity" loading="lazy" /></picture>
      <span class="display-i pointer-events-none absolute -bottom-8 right-0 hidden select-none text-[11rem] leading-none text-white/[0.07] md:block" aria-hidden="true">Coach</span>
      <div class="page flex flex-col items-start justify-between gap-8 py-20 md:flex-row md:items-center">
        <div>
          <p class="eyebrow text-amber-200">For coaches</p>
          <h2 class="display-i mt-3 text-4xl text-white sm:text-5xl">Are you a coach?</h2>
          <p class="mt-3 max-w-xl text-brand-50">Apply to train at GymVerse. Once approved, publish programs, plans and articles, and answer members directly.</p>
        </div>
        <a routerLink="/become-a-trainer" class="btn btn-lg bg-white text-brand-700 shadow-lift hover:-translate-y-0.5 hover:bg-brand-50">Apply as a trainer <app-icon name="arrow-right" [size]="18" /></a>
      </div>
    </section>
  `,
})
export class HomePage implements OnInit {
  private api = inject(Api);
  readonly auth = inject(Auth);
  readonly gym = inject(Gym);
  readonly stats = new Loader(() => this.api.get<PublicStats>('/stats'));
  readonly plans = new Loader(() => this.api.get<MembershipPlan[]>('/memberships'));

  readonly steps = [
    { icon: 'user', title: 'Create your account', text: 'Sign up free and tell us your goal. Pick a membership whenever you are ready.' },
    { icon: 'list', title: 'Choose a program', text: 'Enroll in a program from one of our trainers, or save a workout or diet plan.' },
    { icon: 'check-circle', title: 'Tick off each session', text: 'Your dashboard shows what is next and how far you have come.' },
  ];

  /** The kinds of training on offer, taken from the program categories. */
  readonly disciplines = PROGRAM_CATEGORIES.map(label);

  heroNumbers(): { label: string; value: number }[] {
    const s = this.stats.data();
    return [
      { label: 'Members', value: s?.members ?? 0 },
      { label: 'Trainers', value: s?.trainers ?? 0 },
      { label: 'Programs', value: s?.programs ?? 0 },
    ];
  }

  ngOnInit(): void {
    this.stats.load();
    this.plans.load();
  }
}
