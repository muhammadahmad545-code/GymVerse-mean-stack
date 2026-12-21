import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { Gym } from '../../core/gym';
import { PublicStats } from '../../core/models';
import { Loader, UI } from '../../shared/ui';

@Component({
  selector: 'app-about-page',
  imports: [RouterLink, DecimalPipe, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Intro -->
    <section class="relative isolate overflow-hidden bg-ink-950 text-white">
      <picture><source type="image/webp" srcset="assets/images/cta-800.webp 800w, assets/images/cta.webp 1600w" sizes="100vw" /><img src="assets/images/cta.jpg" alt="" class="absolute inset-0 -z-10 h-full w-full object-cover opacity-25" /></picture>
      <div class="absolute inset-0 -z-10 bg-gradient-to-r from-ink-950 via-ink-950/85 to-ink-950/40"></div>
      <div class="page py-20 sm:py-28">
        <p class="eyebrow text-brand-400">About {{ gym.name }}</p>
        <h1 class="display-i mt-4 max-w-3xl text-5xl leading-[0.95] text-white sm:text-6xl">{{ gym.tagline() }}</h1>
        <p class="mt-6 max-w-2xl text-lg text-ink-300">
          {{ gym.name }} is a gym in {{ gym.area() }} with a website that does real work: it connects members with the trainers on our floor,
          keeps every program and plan in one place, and lets you see your progress session by session.
        </p>
      </div>
    </section>

    <!-- Live numbers -->
    <section class="border-b border-ink-200 bg-white">
      <div class="page py-8">
        @if (stats.error()) {
          <app-error [message]="stats.error()!" (retry)="stats.load()" />
        } @else {
          <dl class="grid grid-cols-2 gap-6 md:grid-cols-4">
            @for (n of numbers(); track n.label) {
              <div class="flex flex-col-reverse">
                <dt class="text-sm text-ink-500">{{ n.label }}</dt>
                <dd class="display text-4xl text-ink-900">
                  @if (stats.data()) {
                    {{ n.value | number: n.format }}
                  } @else {
                    <span class="skeleton inline-block h-8 w-16 align-middle"></span>
                  }
                </dd>
              </div>
            }
          </dl>
          <p class="mt-4 text-xs text-ink-400">Counted live from the site's records.</p>
        }
      </div>
    </section>

    <!-- Values -->
    <section class="page py-16 sm:py-20">
      <p class="eyebrow">What we care about</p>
      <h2 class="display-i mt-2 text-4xl">How we run the place</h2>
      <div class="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        @for (v of values; track v.title) {
          <div class="card-pad">
            <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><app-icon [name]="v.icon" /></span>
            <h3 class="mt-4 font-semibold">{{ v.title }}</h3>
            <p class="mt-2 text-sm text-ink-600">{{ v.text }}</p>
          </div>
        }
      </div>
    </section>

    <!-- How the site works -->
    <section class="bg-white py-16 sm:py-20">
      <div class="page grid gap-10 lg:grid-cols-2">
        <div>
          <p class="eyebrow">For members</p>
          <h2 class="display-i mt-2 text-3xl">Everything for your training, in one account</h2>
          <ul class="mt-6 space-y-4">
            @for (f of memberFeatures; track f.title) {
              <li class="flex gap-3">
                <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-700"><app-icon [name]="f.icon" [size]="16" /></span>
                <div>
                  <p class="font-semibold">{{ f.title }}</p>
                  <p class="text-sm text-ink-600">{{ f.text }}</p>
                </div>
              </li>
            }
          </ul>
          <div class="mt-8 flex flex-wrap gap-2">
            @if (!auth.signedIn()) {
              <a routerLink="/auth/register" class="btn-primary">Join free</a>
            }
            <a routerLink="/programs" class="btn-outline">Browse programs</a>
          </div>
        </div>
        <div>
          <p class="eyebrow">For trainers</p>
          <h2 class="display-i mt-2 text-3xl">A studio for coaches</h2>
          <ul class="mt-6 space-y-4">
            @for (f of trainerFeatures; track f.title) {
              <li class="flex gap-3">
                <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-700"><app-icon [name]="f.icon" [size]="16" /></span>
                <div>
                  <p class="font-semibold">{{ f.title }}</p>
                  <p class="text-sm text-ink-600">{{ f.text }}</p>
                </div>
              </li>
            }
          </ul>
          <div class="mt-8 flex flex-wrap gap-2">
            <a routerLink="/become-a-trainer" class="btn-dark">Apply as a trainer</a>
            <a routerLink="/trainers" class="btn-outline">Meet our trainers</a>
          </div>
        </div>
      </div>
    </section>

    <!-- Visit -->
    <section class="page grid gap-6 py-16 sm:py-20 md:grid-cols-2">
      <div class="card-pad">
        <h2 class="flex items-center gap-2 text-lg font-semibold"><app-icon name="clock" class="text-brand-600" /> Opening hours</h2>
        <dl class="mt-4 space-y-2 text-sm">
          @for (h of gym.hours(); track h.days) {
            <div class="flex justify-between gap-4 border-b border-ink-100 pb-2 last:border-0"><dt class="text-ink-600">{{ h.days }}</dt><dd class="font-medium">{{ h.time }}</dd></div>
          }
        </dl>
      </div>
      <div class="card-pad flex flex-col">
        <h2 class="flex items-center gap-2 text-lg font-semibold"><app-icon name="map-pin" class="text-brand-600" /> Find us</h2>
        <p class="mt-4 text-ink-700">{{ gym.area() }}</p>
        <p class="text-sm text-ink-500">{{ gym.city() }}</p>
        <div class="mt-auto flex flex-wrap gap-2 pt-6">
          <a routerLink="/contact" class="btn-primary">Map and contact form</a>
          <a routerLink="/memberships" class="btn-outline">See memberships</a>
        </div>
      </div>
    </section>
  `,
})
export class AboutPage implements OnInit {
  private api = inject(Api);
  readonly auth = inject(Auth);
  readonly gym = inject(Gym);
  readonly stats = new Loader(() => this.api.get<PublicStats>('/stats'));

  readonly numbers = computed(() => {
    const s = this.stats.data();
    return [
      { label: 'Members', value: s?.members ?? 0, format: '1.0-0' },
      { label: 'Approved trainers', value: s?.trainers ?? 0, format: '1.0-0' },
      { label: 'Published programs', value: s?.programs ?? 0, format: '1.0-0' },
      { label: s?.reviews ? `Average rating from ${s.reviews} reviews` : 'Average rating', value: s?.averageRating ?? 0, format: '1.1-1' },
    ];
  });

  readonly values = [
    { icon: 'users', title: 'Real coaches', text: 'Every trainer on the site applied with a real profile and was approved by the gym team before going live.' },
    { icon: 'list', title: 'A plan, not guesswork', text: 'Programs are laid out week by week, so you always know what today is for.' },
    { icon: 'star', title: 'Honest reviews', text: 'Only members who enrolled in a program can review it, and ratings are worked out from those reviews.' },
    { icon: 'lock', title: 'No surprises', text: 'You pay for memberships at the front desk. The site never asks for card details.' },
  ];

  readonly memberFeatures = [
    { icon: 'check-circle', title: 'Follow programs', text: 'Enroll in a program, tick off each session and watch your progress bar fill up.' },
    { icon: 'bookmark', title: 'Save workout and diet plans', text: 'Keep the exercise and meal plans you like, and print them for the gym floor or the kitchen.' },
    { icon: 'message', title: 'Message your trainer', text: 'Ask a coach a question directly; replies land in your dashboard.' },
    { icon: 'gift', title: 'Invite friends', text: 'Share your invite link. When a friend joins, you both get free membership days.' },
  ];

  readonly trainerFeatures = [
    { icon: 'edit', title: 'Publish programs and plans', text: 'Write multi-week programs, workout plans and diet plans, and publish them when ready.' },
    { icon: 'newspaper', title: 'Write for the blog', text: 'Share what you know. The gym reviews each post before it goes live.' },
    { icon: 'inbox', title: 'One inbox', text: 'Answer questions from members in your studio inbox.' },
    { icon: 'chart', title: 'See what works', text: 'Your studio shows enrollments, students, ratings and recent reviews.' },
  ];

  ngOnInit(): void {
    this.stats.load();
  }
}
