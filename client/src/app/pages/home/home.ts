import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { MembershipPlan, PublicStats } from '../../core/models';
import { ProgramCard, TrainerCard } from '../../shared/cards';
import { Icon } from '../../shared/icon';
import { Avatar, ErrorBox, Loader, MoneyPipe, SkeletonGrid, Stars } from '../../shared/ui';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, DecimalPipe, Icon, ProgramCard, TrainerCard, Avatar, Stars, SkeletonGrid, ErrorBox, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Hero -->
    <section class="relative isolate overflow-hidden bg-ink-950 text-white">
      <img src="assets/images/hero.jpg" alt="" class="absolute inset-0 -z-10 h-full w-full object-cover opacity-40" fetchpriority="high" />
      <div class="absolute inset-0 -z-10 bg-gradient-to-r from-ink-950 via-ink-950/80 to-transparent"></div>
      <div class="page py-24 sm:py-32">
        <div class="max-w-2xl">
          <p class="eyebrow text-brand-400">Gym, coaches and plans in one place</p>
          <h1 class="display mt-4 text-5xl leading-[0.95] text-white sm:text-7xl">Train with a plan.<br />Track every session.</h1>
          <p class="mt-6 text-lg text-ink-300">
            Follow programs written by our trainers, tick off each workout, save exercise and diet plans, and message your coach, all from one account.
          </p>
          <div class="mt-8 flex flex-wrap gap-3">
            @if (auth.signedIn()) {
              <a [routerLink]="auth.home()" class="btn-primary btn-lg">Go to my dashboard <app-icon name="arrow-right" [size]="18" /></a>
            } @else {
              <a routerLink="/auth/register" class="btn-primary btn-lg">Join GymVerse <app-icon name="arrow-right" [size]="18" /></a>
            }
            <a routerLink="/programs" class="btn btn-lg border border-white/30 text-white hover:bg-white/10">Browse programs</a>
          </div>
        </div>
      </div>
    </section>

    <!-- Live numbers -->
    <section class="border-b border-ink-200 bg-white">
      <div class="page grid grid-cols-2 gap-6 py-8 md:grid-cols-4">
        @for (item of numbers(); track item.label) {
          <div>
            <p class="display text-4xl text-ink-900">
              @if (stats.data()) { {{ item.value | number }} } @else { <span class="skeleton inline-block h-8 w-16 align-middle"></span> }
            </p>
            <p class="text-sm text-ink-500">{{ item.label }}</p>
          </div>
        }
      </div>
    </section>

    @if (stats.error()) {
      <div class="page py-16"><app-error [message]="stats.error()!" (retry)="stats.load()" /></div>
    }

    <!-- Featured programs -->
    <section class="page py-16 sm:py-20">
      <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow">Most followed</p>
          <h2 class="display mt-2 text-4xl">Programs members love</h2>
        </div>
        <a routerLink="/programs" class="btn-outline">All programs <app-icon name="arrow-right" [size]="16" /></a>
      </div>
      @if (stats.loading()) {
        <app-skeleton-grid [count]="3" />
      } @else if (stats.data(); as s) {
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (p of s.featuredPrograms; track p._id) {
            <app-program-card [program]="p" />
          } @empty {
            <p class="text-sm text-ink-500">Trainers have not published any programs yet.</p>
          }
        </div>
      }
    </section>

    <!-- How it works -->
    <section class="bg-white py-16 sm:py-20">
      <div class="page">
        <p class="eyebrow">How it works</p>
        <h2 class="display mt-2 text-4xl">From sign-up to your first session</h2>
        <div class="mt-10 grid gap-6 md:grid-cols-3">
          @for (step of steps; track step.title; let i = $index) {
            <div class="card-pad">
              <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><app-icon [name]="step.icon" /></span>
              <p class="mt-4 text-xs font-semibold text-ink-400">STEP {{ i + 1 }}</p>
              <h3 class="mt-1 text-lg font-semibold">{{ step.title }}</h3>
              <p class="mt-2 text-sm text-ink-600">{{ step.text }}</p>
            </div>
          }
        </div>
      </div>
    </section>

    <!-- Trainers -->
    <section class="page py-16 sm:py-20">
      <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow">Coaches</p>
          <h2 class="display mt-2 text-4xl">Top-rated trainers</h2>
        </div>
        <a routerLink="/trainers" class="btn-outline">Meet them all <app-icon name="arrow-right" [size]="16" /></a>
      </div>
      @if (stats.loading()) {
        <app-skeleton-grid [count]="4" />
      } @else if (stats.data(); as s) {
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          @for (t of s.featuredTrainers; track t._id) {
            <app-trainer-card [trainer]="t" />
          } @empty {
            <p class="text-sm text-ink-500">No trainers have been approved yet.</p>
          }
        </div>
      }
    </section>

    <!-- Reviews -->
    @if (stats.data()?.testimonials?.length) {
      <section class="bg-ink-900 py-16 text-white sm:py-20">
        <div class="page">
          <p class="eyebrow text-brand-400">From members</p>
          <h2 class="display mt-2 text-4xl text-white">
            Rated {{ stats.data()!.averageRating }} out of 5 in {{ stats.data()!.reviews }} reviews
          </h2>
          <div class="mt-10 grid gap-6 md:grid-cols-3">
            @for (r of stats.data()!.testimonials; track r._id) {
              <figure class="rounded-2xl border border-white/10 bg-white/5 p-6">
                <app-stars [value]="r.rating" [showCount]="false" />
                <blockquote class="mt-4 text-ink-200">"{{ r.comment }}"</blockquote>
                <figcaption class="mt-5 flex items-center gap-3 text-sm">
                  <app-avatar [name]="r.user.name" [image]="r.user.avatar" [size]="32" />
                  <span class="font-medium">{{ r.user.name }}</span>
                </figcaption>
              </figure>
            }
          </div>
        </div>
      </section>
    }

    <!-- Plans -->
    <section class="page py-16 sm:py-20">
      <div class="text-center">
        <p class="eyebrow">Memberships</p>
        <h2 class="display mt-2 text-4xl">Pick a plan, pay at the front desk</h2>
        <p class="mx-auto mt-3 max-w-xl text-ink-600">Join online in a minute. You pay in person on your first visit, so no card details are ever taken here.</p>
      </div>
      @if (plans.data(); as list) {
        <div class="mt-10 grid gap-6 md:grid-cols-3">
          @for (plan of list; track plan._id) {
            <div class="card-pad relative flex flex-col" [class.ring-2]="plan.highlighted" [class.ring-brand-600]="plan.highlighted">
              @if (plan.highlighted) {
                <span class="badge-brand absolute -top-3 left-6 bg-brand-600 text-white">Most popular</span>
              }
              <h3 class="text-lg font-semibold">{{ plan.name }}</h3>
              <p class="mt-1 text-sm text-ink-500">{{ plan.tagline }}</p>
              <p class="mt-5"><span class="display text-4xl">{{ plan.monthlyPrice | money: plan.currency }}</span> <span class="text-sm text-ink-500">/ month</span></p>
              <ul class="mt-5 flex-1 space-y-2 text-sm text-ink-700">
                @for (f of plan.features; track f) {
                  <li class="flex gap-2"><app-icon name="check" [size]="16" class="mt-0.5 text-emerald-600" /> {{ f }}</li>
                }
              </ul>
              <a routerLink="/memberships" class="mt-6" [class]="plan.highlighted ? 'btn-primary' : 'btn-outline'">Choose {{ plan.name }}</a>
            </div>
          }
        </div>
      } @else if (plans.loading()) {
        <app-skeleton-grid [count]="3" />
      }
    </section>

    <!-- Call to action -->
    <section class="relative isolate overflow-hidden bg-brand-700">
      <img src="assets/images/cta.jpg" alt="" class="absolute inset-0 -z-10 h-full w-full object-cover opacity-20" loading="lazy" />
      <div class="page flex flex-col items-start justify-between gap-6 py-16 md:flex-row md:items-center">
        <div>
          <h2 class="display text-4xl text-white">Are you a coach?</h2>
          <p class="mt-2 max-w-xl text-brand-50">Apply to train at GymVerse. Once approved, publish programs, plans and articles, and answer members directly.</p>
        </div>
        <a routerLink="/become-a-trainer" class="btn btn-lg bg-white text-brand-700 hover:bg-brand-50">Apply as a trainer</a>
      </div>
    </section>
  `,
})
export class HomePage implements OnInit {
  private api = inject(Api);
  readonly auth = inject(Auth);
  readonly stats = new Loader(() => this.api.get<PublicStats>('/stats'));
  readonly plans = new Loader(() => this.api.get<MembershipPlan[]>('/memberships'));

  readonly steps = [
    { icon: 'user', title: 'Create your account', text: 'Sign up free and tell us your goal. Pick a membership whenever you are ready.' },
    { icon: 'list', title: 'Choose a program', text: 'Enroll in a program from one of our trainers, or save a workout or diet plan.' },
    { icon: 'check-circle', title: 'Tick off each session', text: 'Your dashboard shows what is next and how far you have come.' },
  ];

  numbers(): { label: string; value: number }[] {
    const s = this.stats.data();
    return [
      { label: 'Members', value: s?.members ?? 0 },
      { label: 'Approved trainers', value: s?.trainers ?? 0 },
      { label: 'Published programs', value: s?.programs ?? 0 },
      { label: 'Program enrollments', value: s?.enrollments ?? 0 },
    ];
  }

  ngOnInit(): void {
    this.stats.load();
    this.plans.load();
  }
}
