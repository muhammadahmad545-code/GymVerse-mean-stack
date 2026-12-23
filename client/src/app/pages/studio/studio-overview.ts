import { Flow } from '../../shared/flow';
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { Program, Review, Trainer } from '../../core/models';
import { Icon } from '../../shared/icon';
import { AgoPipe, ErrorBox, Loader, Stars } from '../../shared/ui';
import { NoTrainerNote, StatusBadge } from './parts';

interface StudioDashboard {
  trainer: Trainer;
  programs: Pick<Program, '_id' | 'title' | 'status' | 'enrolledCount' | 'rating'>[];
  counts: { programs: number; published: number; enrollments: number; students: number; unreadMessages: number; exercisePlans: number; dietPlans: number };
  recentReviews: (Review & { targetType: string })[];
}

@Component({
  selector: 'app-studio-overview',
  imports: [Flow, RouterLink, Icon, AgoPipe, ErrorBox, Stars, StatusBadge, NoTrainerNote],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.has('admin')) {
      <div class="space-y-6">
        <app-no-trainer-note what="Programs and plans" />
        <section class="grid gap-4 sm:grid-cols-3" aria-label="Quick actions">
          @for (a of adminActions; track a.path) {
            <a [routerLink]="a.path" class="card group p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <span class="flex h-10 w-10 items-center justify-center rounded-full bg-ink-900 text-white"><app-icon [name]="a.icon" /></span>
              <p class="mt-3 font-semibold group-hover:text-brand-700">{{ a.label }}</p>
              <p class="mt-1 text-sm text-ink-500">{{ a.text }}</p>
            </a>
          }
        </section>
      </div>
    } @else if (data.loading()) {
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">@for (i of [1, 2, 3, 4]; track i) { <div class="skeleton h-28"></div> }</div>
      <div class="skeleton mt-6 h-64"></div>
    } @else if (data.error()) {
      @if (noProfile()) {
        <app-no-trainer-note what="Programs and plans" />
      } @else {
        <app-error [message]="data.error()!" (retry)="data.load()" />
      }
    } @else if (data.data(); as d) {
      @if (d.trainer.status !== 'approved') {
        <div class="mb-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <app-icon name="alert" /> Your trainer profile is {{ d.trainer.status }}. Members cannot see it, and you cannot publish new work until it is approved again.
        </div>
      }
      <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Numbers">
        @for (s of stats(d); track s.label) {
          <a [routerLink]="s.path" class="card p-5 transition hover:shadow-md">
            <div class="flex items-center justify-between text-ink-500">
              <span class="text-sm">{{ s.label }}</span>
              <app-icon [name]="s.icon" [size]="18" />
            </div>
            <p class="display mt-2 text-3xl" [class.text-brand-600]="s.highlight"><app-flow [value]="s.value" [from]="0" /></p>
            <p class="text-xs text-ink-500">{{ s.sub }}</p>
          </a>
        }
      </section>

      <div class="mt-6 grid gap-6 lg:grid-cols-3">
        <section class="card-pad lg:col-span-2" aria-labelledby="prog-title">
          <div class="flex items-center justify-between">
            <h2 id="prog-title" class="text-lg font-semibold">Enrollments by program</h2>
            <a routerLink="/studio/programs/new" class="btn-primary btn-sm"><app-icon name="plus" [size]="14" /> New program</a>
          </div>
          <ul class="mt-4 divide-y divide-ink-100">
            @for (p of byEnrollments(d); track p._id) {
              <li class="flex flex-wrap items-center gap-3 py-3">
                <div class="min-w-0 flex-1">
                  <a [routerLink]="['/studio/programs', p._id]" class="font-medium hover:text-brand-700">{{ p.title }}</a>
                  <div class="mt-1 flex items-center gap-2"><app-status [status]="p.status" /><app-stars [value]="p.rating.average" [count]="p.rating.count" /></div>
                </div>
                <div class="w-40">
                  <div class="flex justify-between text-xs text-ink-500"><span>Students</span><span class="font-semibold text-ink-800">{{ p.enrolledCount }}</span></div>
                  <div class="mt-1 h-2 overflow-hidden rounded-full bg-ink-100"><div class="h-full rounded-full bg-brand-600" [style.width.%]="share(d, p.enrolledCount)"></div></div>
                </div>
              </li>
            } @empty {
              <li class="py-8 text-center text-sm text-ink-500">You have not written a program yet. Start with a short beginner block.</li>
            }
          </ul>
        </section>

        <div class="space-y-6">
          <section class="card-pad">
            <h2 class="text-lg font-semibold">Your rating</h2>
            <div class="mt-3 flex items-center gap-3">
              <span class="display text-4xl">{{ d.trainer.rating.average ? d.trainer.rating.average.toFixed(1) : 'New' }}</span>
              <div>
                <app-stars [value]="d.trainer.rating.average" [showCount]="false" [size]="16" />
                <p class="text-xs text-ink-500">{{ d.trainer.rating.count }} {{ d.trainer.rating.count === 1 ? 'review' : 'reviews' }} of you</p>
              </div>
            </div>
            <h3 class="mt-5 text-sm font-semibold text-ink-700">Latest reviews</h3>
            <ul class="mt-2 space-y-3">
              @for (r of d.recentReviews; track r._id) {
                <li class="rounded-xl bg-ink-50 p-3">
                  <div class="flex items-center justify-between gap-2">
                    <app-stars [value]="r.rating" [showCount]="false" [size]="12" />
                    <span class="text-xs text-ink-500">{{ r.createdAt | ago }}</span>
                  </div>
                  @if (r.comment) { <p class="mt-1 line-clamp-3 text-sm text-ink-700">"{{ r.comment }}"</p> }
                  <p class="mt-1 text-xs text-ink-500">{{ r.user.name }} · on {{ r.targetType === 'Trainer' ? 'your profile' : 'a program' }}</p>
                </li>
              } @empty {
                <li class="text-sm text-ink-500">No reviews yet. They appear here as members rate you and your programs.</li>
              }
            </ul>
          </section>

          <section class="card-pad">
            <h2 class="text-lg font-semibold">Quick actions</h2>
            <div class="mt-3 grid gap-2">
              <a routerLink="/studio/inbox" class="btn-outline justify-between">
                <span class="inline-flex items-center gap-2"><app-icon name="inbox" [size]="16" /> Inbox</span>
                @if (d.counts.unreadMessages) { <span class="badge-brand">{{ d.counts.unreadMessages }} new</span> }
              </a>
              <a routerLink="/studio/plans/exercise/new" class="btn-outline justify-start"><app-icon name="dumbbell" [size]="16" /> New workout plan</a>
              <a routerLink="/studio/plans/diet/new" class="btn-outline justify-start"><app-icon name="apple" [size]="16" /> New diet plan</a>
              <a routerLink="/studio/posts/new" class="btn-outline justify-start"><app-icon name="edit" [size]="16" /> Write a blog post</a>
              <a [routerLink]="['/trainers', d.trainer._id]" class="btn-ghost justify-start"><app-icon name="eye" [size]="16" /> See my public profile</a>
            </div>
          </section>
        </div>
      </div>
    }
  `,
})
export class StudioOverview implements OnInit {
  private api = inject(Api);
  readonly auth = inject(Auth);
  readonly data = new Loader(() => this.api.get<StudioDashboard>('/trainers/me/dashboard'));

  readonly adminActions = [
    { path: '/studio/posts', icon: 'newspaper', label: 'Blog posts', text: 'Write articles. As an admin, they go live as soon as you publish.' },
    { path: '/studio/gallery', icon: 'image', label: 'Gallery photos', text: 'Add photos of the gym. Your uploads appear in the gallery at once.' },
    { path: '/admin', icon: 'shield', label: 'Admin area', text: 'Approve trainers, review posts and photos, and manage memberships.' },
  ];

  ngOnInit(): void {
    if (!this.auth.has('admin')) this.data.load();
  }

  noProfile(): boolean {
    return /not found|permission|approved/i.test(this.data.error() || '');
  }

  stats(d: StudioDashboard) {
    const c = d.counts;
    return [
      { label: 'Students', value: c.students, sub: `${c.enrollments} enrollments in total`, icon: 'users', path: '/studio/programs', highlight: false },
      { label: 'Programs', value: c.programs, sub: `${c.published} published`, icon: 'list', path: '/studio/programs', highlight: false },
      { label: 'Plans', value: c.exercisePlans + c.dietPlans, sub: `${c.exercisePlans} workout, ${c.dietPlans} diet`, icon: 'book', path: '/studio/plans', highlight: false },
      { label: 'Unread messages', value: c.unreadMessages, sub: c.unreadMessages ? 'Members are waiting for you' : 'All answered', icon: 'inbox', path: '/studio/inbox', highlight: c.unreadMessages > 0 },
    ];
  }

  byEnrollments(d: StudioDashboard) {
    return [...d.programs].sort((a, b) => b.enrolledCount - a.enrolledCount);
  }

  share(d: StudioDashboard, n: number): number {
    const max = Math.max(1, ...d.programs.map((p) => p.enrolledCount));
    return Math.round((n / max) * 100);
  }
}
