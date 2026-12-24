import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { money } from '../../core/labels';
import { Enrollment, Program, ProgramSession, Rating } from '../../core/models';
import { setTitle } from '../../core/titles';
import { Toasts } from '../../core/toast';
import { WeightStack } from '../../shared/equipment';
import { chalkBurst } from '../../shared/motion';
import { coverTone } from '../../shared/plate';
import { programShot } from '../../shared/art';
import { Shot } from '../../shared/scenery';
import { Loader, UI } from '../../shared/ui';
import { Reviews } from './reviews';
import { Dialog } from '../../shared/dialog';

@Component({
  selector: 'app-program-detail-page',
  imports: [RouterLink, Shot, WeightStack, Reviews, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (program.loading() && !program.data()) {
      <div class="page space-y-6 py-12" aria-busy="true">
        <div class="skeleton h-64 w-full"></div>
        <div class="skeleton h-8 w-1/2"></div>
        <div class="skeleton h-4 w-3/4"></div>
      </div>
    } @else if (program.error()) {
      <div class="page py-16">
        <app-error [message]="program.error()!" (retry)="program.load()" />
        <p class="mt-4 text-center"><a routerLink="/programs" class="btn-ghost"><app-icon name="arrow-left" [size]="16" /> All programs</a></p>
      </div>
    } @else if (program.data(); as p) {
      <!-- Header -->
      <section class="banner is-tight under-nav">
        @if (p.cover) {
          <img [src]="p.cover | img" alt="" class="banner-shot h-full w-full object-cover" />
        } @else {
          <app-shot class="banner-shot" [name]="shot()" [eager]="true" sizes="max(100vw, 110vh)" />
        }
        <div class="page banner-body">
          <a routerLink="/programs" class="inline-flex items-center gap-1 text-sm text-ink-300 hover:text-white"><app-icon name="arrow-left" [size]="16" /> All programs</a>
          <div class="mt-5 flex flex-wrap gap-2">
            <span class="badge font-semibold" [class]="tone()">{{ p.category | label }}</span>
            <span class="badge bg-paper/15 text-white">{{ p.level | label }}</span>
            @if (p.status !== 'published') {
              <span class="badge-amber">{{ p.isOwner || auth.user()?.role === 'admin' ? (p.status | label) : 'No longer offered' }}</span>
            }
          </div>
          <h1 class="display mt-4 max-w-4xl animate-fade-up text-5xl text-white sm:text-7xl lg:text-8xl">{{ p.title }}</h1>
          <p class="mt-5 max-w-xl text-lg text-ink-300">{{ p.summary }}</p>
          <div class="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-300">
            <span class="inline-flex items-center gap-1.5"><app-icon name="calendar" [size]="16" /> {{ p.weeks }} weeks</span>
            <span class="inline-flex items-center gap-1.5"><app-icon name="activity" [size]="16" /> {{ p.sessionsPerWeek }} sessions a week</span>
            <span class="inline-flex items-center gap-1.5"><app-icon name="users" [size]="16" /> {{ p.enrolledCount }} enrolled</span>
            <app-stars [value]="p.rating.average" [count]="p.rating.count" [size]="16" />
          </div>
        </div>
      </section>

      <div class="page grid gap-10 py-10 lg:grid-cols-[1fr_22rem]">
        <!-- Main column -->
        <div class="min-w-0 space-y-10">
          @if (p.description) {
            <section>
              <h2 class="display text-2xl">About this program</h2>
              <div class="prose-body mt-4">
                @for (para of paragraphs(); track $index) {
                  <p>{{ para }}</p>
                }
              </div>
            </section>
          }

          @if (p.goals.length || p.equipment.length) {
            <section class="grid gap-6 sm:grid-cols-2">
              @if (p.goals.length) {
                <div class="card-pad">
                  <h3 class="font-semibold">What you will work on</h3>
                  <ul class="mt-3 space-y-2 text-sm text-ink-700">
                    @for (g of p.goals; track g) {
                      <li class="flex gap-2"><app-icon name="check" [size]="16" class="mt-0.5 text-emerald-600" /> {{ g }}</li>
                    }
                  </ul>
                </div>
              }
              @if (p.equipment.length) {
                <div class="card-pad">
                  <h3 class="font-semibold">Equipment</h3>
                  <div class="mt-3 flex flex-wrap gap-1.5">
                    @for (e of p.equipment; track e) {
                      <span class="badge">{{ e }}</span>
                    }
                  </div>
                </div>
              }
            </section>
          }

          <!-- Schedule -->
          <section>
            <div class="flex flex-wrap items-end justify-between gap-3">
              <h2 class="display text-2xl">Weekly schedule</h2>
              @if (enrollment()) {
                <p class="text-sm text-ink-500">Tick a session when you finish it.</p>
              } @else if (p.locked) {
                <p class="text-sm text-ink-500">What to do in each session shows once you have paid.</p>
              }
            </div>
            @if (enrollment(); as e) {
              <div class="card-pad mt-4 flex items-center gap-6 sm:gap-10">
                <app-weight-stack class="w-24 shrink-0 sm:w-32" [total]="weeks().length" [done]="weeksDone()" />
                <div class="min-w-0 flex-1">
                  <p class="narrow text-6xl leading-none sm:text-8xl">{{ percent() }}%</p>
                  <p class="mt-2 text-lg font-bold tracking-tight">{{ e.status === 'completed' ? 'Program completed' : 'Your progress' }}</p>
                  <p class="text-ink-600">{{ doneCount() }} of {{ sessionCount() }} sessions, {{ weeksDone() }} of {{ weeks().length }} full weeks</p>
                  <div class="mt-4 h-2 overflow-hidden rounded-full bg-ink-200" role="progressbar" [attr.aria-valuenow]="percent()" aria-valuemin="0" aria-valuemax="100" aria-label="Program progress">
                    <div class="h-full rounded-full transition-all duration-700" [class]="e.status === 'completed' ? 'bg-plate-green' : 'bg-plate-red'" [style.width.%]="percent()"></div>
                  </div>
                </div>
              </div>
            }
            <div class="mt-4 space-y-4">
              @for (w of weeks(); track w.week) {
                <details class="card group overflow-hidden" [open]="w.week === openWeek()">
                  <summary class="flex cursor-pointer list-none items-center gap-4 px-5 py-4 transition hover:bg-ink-50 [&::-webkit-details-marker]:hidden">
                    <span class="display flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xl"
                      [class]="weekDone(w.sessions) === w.sessions.length && enrollment() ? 'bg-plate-green text-white' : 'bg-ink-950 text-white'">{{ w.week }}</span>
                    <span class="min-w-0 flex-1">
                      <span class="block font-bold text-ink-900">Week {{ w.week }}</span>
                      <span class="block text-xs text-ink-500">
                        {{ w.sessions.length }} {{ w.sessions.length === 1 ? 'session' : 'sessions' }}
                        @if (enrollment()) { · {{ weekDone(w.sessions) }} done }
                      </span>
                    </span>
                    <app-icon name="chevron-down" [size]="18" class="text-ink-500 transition group-open:rotate-180" />
                  </summary>
                  <ul class="divide-y divide-ink-100 border-t border-ink-100">
                    @for (s of w.sessions; track s._id) {
                      <li class="flex items-center gap-4 px-5 py-3">
                        @if (enrollment()) {
                          <button
                            type="button"
                            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition disabled:opacity-50"
                            [class]="isDone(s) ? 'border-plate-green bg-plate-green text-white' : 'border-ink-300 text-transparent hover:border-plate-green'"
                            [attr.aria-pressed]="isDone(s)"
                            [attr.aria-label]="(isDone(s) ? 'Mark as not done: ' : 'Mark as done: ') + s.title"
                            [disabled]="busySession() === s._id"
                            (click)="toggle(s, $event)"
                          >
                            @if (busySession() === s._id) {
                              <app-spinner [size]="12" class="text-ink-500" />
                            } @else {
                              <app-icon name="check" [size]="14" [stroke]="3" />
                            }
                          </button>
                        } @else {
                          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-100 text-xs font-semibold text-ink-600">{{ s.day }}</span>
                        }
                        <div class="min-w-0 flex-1">
                          <p class="font-medium" [class.text-ink-500]="isDone(s)" [class.line-through]="isDone(s)">{{ s.title }}</p>
                          @if (s.focus) {
                            <p class="text-sm text-ink-500">{{ s.focus }}</p>
                          }
                        </div>
                        <div class="shrink-0 text-right text-xs text-ink-500">
                          <p>Day {{ s.day }}</p>
                          @if (s.minutes) {
                            <p>{{ s.minutes }} min</p>
                          }
                        </div>
                      </li>
                    }
                  </ul>
                </details>
              } @empty {
                <div class="card"><app-empty icon="calendar" title="No sessions yet" text="The trainer has not added sessions to this program yet." /></div>
              }
            </div>
          </section>

          <!-- Reviews are closed once a program is taken down; those who paid still see the rest. -->
          @if (p.status === 'published') {
            <app-reviews
              [base]="'/programs/' + p._id"
              [rating]="p.rating"
              [blockedText]="reviewBlock()"
              emptyText="Members who follow this program can leave a review."
              (rated)="setRating($event)"
            />
          }
        </div>

        <!-- Side column -->
        <aside class="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div class="card-pad">
            <p class="display text-3xl">{{ p.price | money }}</p>
            @if (p.price) {
              <p class="mt-1 text-sm text-ink-500">Paid once at the gym's front desk, and it opens when your payment is recorded. No card details are taken online.</p>
            } @else {
              <p class="mt-1 text-sm text-ink-500">Free for everyone with an account.</p>
            }
            <div class="mt-5 space-y-2">
              @if (p.isOwner) {
                <a [routerLink]="['/studio/programs', p._id]" class="btn-dark w-full"><app-icon name="edit" [size]="16" /> Edit in studio</a>
                <p class="hint text-center">This is your program, so you cannot enroll in it.</p>
              } @else if (enrollment()) {
                <p class="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"><app-icon name="check-circle" [size]="16" /> You are enrolled</p>
                <button type="button" class="btn-danger w-full" [disabled]="busy()" (click)="leave()">Leave program</button>
              } @else if (p.requested) {
                <div class="rounded-lg border border-ink-200 p-3">
                  <span class="badge-amber">Waiting to pay</span>
                  <p class="mt-2 text-sm text-ink-600">Pay {{ p.price | money }} at the front desk and the program opens.</p>
                </div>
                <button type="button" class="btn-ghost w-full" [disabled]="busy()" (click)="cancelRequest()">Cancel request</button>
              } @else {
                <button type="button" class="btn-primary btn-lg w-full" [disabled]="busy() || p.status !== 'published'" (click)="enroll()">
                  @if (busy()) {
                    <app-spinner [size]="16" />
                  }
                  {{ mustPay() ? 'Get this program' : 'Enroll in this program' }}
                </button>
                @if (p.price && p.paid) {
                  <p class="hint text-center">You already paid for this program.</p>
                }
              }
              <button type="button" class="btn-outline w-full" [disabled]="favBusy()" [attr.aria-pressed]="favorite()" (click)="toggleFavorite()">
                <app-icon name="heart" [size]="16" [filled]="favorite()" [class.text-brand-600]="favorite()" />
                {{ favorite() ? 'In your favourites' : 'Add to favourites' }}
              </button>
            </div>
          </div>

          @if (p.trainer; as t) {
            <a [routerLink]="['/trainers', t._id]" class="card-pad group flex items-center gap-4 transition hover:shadow-md">
              <app-avatar [name]="t.user.name" [image]="t.photo || t.user.avatar" [size]="56" />
              <div class="min-w-0">
                <p class="text-sm text-ink-600">Your trainer</p>
                <p class="mt-1 font-semibold group-hover:text-brand-700">{{ t.user.name }}</p>
                <p class="line-clamp-2 text-sm text-ink-500">{{ t.headline }}</p>
                @if (t.rating) {
                  <app-stars [value]="t.rating.average" [count]="t.rating.count" />
                }
              </div>
            </a>
          }
        </aside>

        <!-- Phones: the enroll button stays in reach at the bottom while reading the schedule. -->
        @if (!p.isOwner && !enrollment() && p.status === 'published') {
          <div class="h-20 lg:hidden" aria-hidden="true"></div>
          <div class="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-white/10 bg-ink-950/95 px-4 py-3 shadow-2xl backdrop-blur lg:hidden" style="padding-bottom: max(0.75rem, env(safe-area-inset-bottom))">
            <div class="min-w-0 flex-1">
              <p class="display text-xl leading-none text-white">{{ p.price | money }}</p>
              <p class="truncate text-xs text-ink-300">{{ p.requested ? 'Pay at the front desk' : p.weeks + ' weeks, ' + p.sessionsPerWeek + ' a week' }}</p>
            </div>
            @if (p.requested) {
              <span class="badge-amber shrink-0">Waiting to pay</span>
            } @else {
              <button type="button" class="btn-primary shrink-0" [disabled]="busy()" (click)="enroll()">
                @if (busy()) {
                  <app-spinner [size]="16" />
                }
                {{ mustPay() ? 'Get program' : 'Enroll now' }}
              </button>
            }
          </div>
        }
      </div>
    }
  `,
})
export class ProgramDetailPage {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private router = inject(Router);
  private toasts = inject(Toasts);
  private title = inject(Title);
  readonly auth = inject(Auth);

  readonly id = input.required<string>();
  readonly program = new Loader(() => this.api.get<Program>(`/programs/${this.id()}`));

  readonly busy = signal(false);
  readonly favBusy = signal(false);
  readonly busySession = signal<string | null>(null);

  readonly enrollment = computed(() => this.program.data()?.enrollment ?? null);
  /** It has a price the member has not paid yet. */
  readonly mustPay = computed(() => !!this.program.data()?.price && !this.program.data()?.paid);
  readonly shot = computed(() => programShot(this.program.data()?.category || '', this.program.data()?._id));
  readonly tone = computed(() => coverTone(this.program.data()?.category || ''));
  readonly paragraphs = computed(() => (this.program.data()?.description || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean));
  readonly favorite = computed(() => !!this.auth.user()?.favoritePrograms.includes(this.id()));
  readonly sessionCount = computed(() => this.program.data()?.sessions?.length ?? 0);
  readonly doneCount = computed(() => {
    const ids = new Set(this.program.data()?.sessions?.map((s) => s._id));
    return (this.enrollment()?.completedSessions || []).filter((id) => ids.has(id)).length;
  });
  readonly weeksDone = computed(() => this.weeks().filter((w) => w.sessions.length && this.weekDone(w.sessions) === w.sessions.length).length);
  readonly percent = computed(() => (this.sessionCount() ? Math.round((this.doneCount() / this.sessionCount()) * 100) : 0));
  readonly weeks = computed(() => {
    const groups = new Map<number, ProgramSession[]>();
    for (const s of this.program.data()?.sessions || []) groups.set(s.week, [...(groups.get(s.week) || []), s]);
    return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([week, sessions]) => ({ week, sessions: sessions.sort((a, b) => a.day - b.day) }));
  });
  /** The week shown open: the first with an unfinished session for an enrolled member, otherwise week 1. */
  readonly openWeek = computed(() => {
    const weeks = this.weeks();
    if (!weeks.length) return null;
    if (this.enrollment()) return (weeks.find((w) => w.sessions.some((s) => !this.isDone(s))) ?? weeks[0]).week;
    return weeks[0].week;
  });
  readonly reviewBlock = computed(() => {
    const p = this.program.data();
    if (p?.isOwner) return 'You cannot review your own program.';
    if (!this.enrollment()) return 'Enroll in this program to leave a review.';
    return null;
  });

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.program.load());
    });
    effect(() => {
      const p = this.program.data();
      if (p) setTitle(this.title, p.title);
    });
  }

  isDone(s: ProgramSession): boolean {
    return !!this.enrollment()?.completedSessions.includes(s._id);
  }

  private needAccount(): boolean {
    if (this.auth.signedIn()) return false;
    this.router.navigate(['/auth/login'], { queryParams: { next: this.router.url } });
    return true;
  }

  private patch(changes: Partial<Program>): void {
    this.program.data.update((p) => (p ? { ...p, ...changes } : p));
  }

  weekDone(sessions: ProgramSession[]): number {
    return sessions.filter((s) => this.isDone(s)).length;
  }

  async enroll(): Promise<void> {
    if (this.needAccount()) return;
    const price = money(this.program.data()!.price);
    if (this.mustPay() && !await this.dialog.ask(`Get "${this.program.data()!.title}"? It opens when you pay ${price} at the front desk.`, 'Get program')) return;
    this.busy.set(true);
    this.api.post<Enrollment | { pending: true }>(`/programs/${this.id()}/enroll`).subscribe({
      next: (result) => {
        this.busy.set(false);
        if ('pending' in result) {
          this.patch({ requested: true });
          this.toasts.success(`Almost there. Pay ${price} at the front desk.`);
          return;
        }
        const p = this.program.data()!;
        this.patch({ enrollment: result, requested: false, enrolledCount: p.enrollment ? p.enrolledCount : p.enrolledCount + 1 });
        this.toasts.success('You are enrolled. Tick off each session as you finish it.');
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(errorMessage(err, 'You could not be enrolled.'));
      },
    });
  }

  async cancelRequest(): Promise<void> {
    if (!await this.dialog.ask('Cancel your request for this program?')) return;
    this.busy.set(true);
    this.api.delete(`/programs/${this.id()}/enroll`).subscribe({
      next: () => {
        this.busy.set(false);
        this.patch({ requested: false });
        this.toasts.success('Your request is cancelled.');
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(errorMessage(err, 'Your request could not be cancelled.'));
      },
    });
  }

  async leave(): Promise<void> {
    // Someone who joined while it was free would have to pay to come back.
    const warning = this.mustPay() ? ' It has a price now, so coming back needs a payment.' : '';
    if (!await this.dialog.ask(`Leave this program? Your ticked-off sessions will be lost.${warning}`)) return;
    this.busy.set(true);
    this.api.delete(`/programs/${this.id()}/enroll`).subscribe({
      next: () => {
        this.busy.set(false);
        this.patch({ enrollment: null, enrolledCount: Math.max(0, this.program.data()!.enrolledCount - 1) });
        this.toasts.success('You left the program.');
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(errorMessage(err, 'You could not leave the program.'));
      },
    });
  }

  toggle(s: ProgramSession, event: Event): void {
    const button = event.currentTarget as HTMLElement;
    const done = !this.isDone(s);
    this.busySession.set(s._id);
    this.api.put<Enrollment>(`/programs/${this.id()}/sessions/${s._id}`, { done }).subscribe({
      next: (enrollment) => {
        this.busySession.set(null);
        const finished = enrollment.status === 'completed' && this.enrollment()?.status !== 'completed';
        this.patch({ enrollment });
        if (done) chalkBurst(button, finished ? 60 : 18);
        if (finished) this.toasts.success('Program complete. Well done!');
      },
      error: (err) => {
        this.busySession.set(null);
        this.toasts.error(errorMessage(err, 'That session could not be updated.'));
      },
    });
  }

  toggleFavorite(): void {
    if (this.needAccount()) return;
    const on = !this.favorite();
    this.favBusy.set(true);
    const path = `/auth/favorites/programs/${this.id()}`;
    (on ? this.api.post(path) : this.api.delete(path)).subscribe({
      next: () => {
        this.auth.refresh().subscribe({
          next: () => this.favBusy.set(false),
          error: () => this.favBusy.set(false),
        });
        this.toasts.success(on ? 'Added to your favourites.' : 'Removed from your favourites.');
      },
      error: (err) => {
        this.favBusy.set(false);
        this.toasts.error(errorMessage(err, 'Your favourites could not be updated.'));
      },
    });
  }

  setRating(rating: Rating): void {
    this.patch({ rating });
  }
}
