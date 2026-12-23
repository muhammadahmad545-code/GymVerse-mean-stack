import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { DietPlan, Exercise, ExercisePlan, Meal } from '../../core/models';
import { setTitle } from '../../core/titles';
import { Toasts } from '../../core/toast';
import { LoadedBar } from '../../shared/plate';
import { goalShot } from '../../shared/art';
import { Shot } from '../../shared/scenery';
import { RestTimer } from '../../shared/rest-timer';
import { Loader, UI } from '../../shared/ui';

type Kind = 'exercise' | 'diet';
const DAY_NAMES = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'];

@Component({
  selector: 'app-plan-detail-page',
  imports: [RouterLink, Shot, LoadedBar, RestTimer, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Printing a plan should show only the plan, not the site's header, footer or toasts.
  encapsulation: ViewEncapsulation.None,
  styles: `
    @media print {
      app-header,
      app-footer,
      app-toasts,
      app-search {
        display: none !important;
      }
      body {
        background: #fff !important;
      }
      .plan-print .card,
      .plan-print .card-pad,
      .plan-print .table-wrap {
        box-shadow: none !important;
        break-inside: avoid;
      }
    }
  `,
  template: `
    @if (plan.loading() && !plan.data()) {
      <div class="page space-y-4 py-12" aria-busy="true">
        <div class="skeleton h-10 w-1/2"></div>
        <div class="skeleton h-4 w-2/3"></div>
        <div class="skeleton mt-8 h-64 w-full"></div>
      </div>
    } @else if (plan.error()) {
      <div class="page py-16">
        <app-error [message]="plan.error()!" (retry)="plan.load()" />
        <p class="mt-4 text-center"><a [routerLink]="listLink()" class="btn-ghost"><app-icon name="arrow-left" [size]="16" /> All {{ kind() === 'diet' ? 'diet' : 'exercise' }} plans</a></p>
      </div>
    } @else if (plan.data(); as p) {
      <div class="plan-print">
        <section class="banner is-tight under-nav print:!min-h-0 print:!bg-none">
          <app-shot class="banner-shot print:!hidden" [name]="shot()" [eager]="true" sizes="max(100vw, 110vh)" />
          <div class="page banner-body">
            <a [routerLink]="listLink()" class="inline-flex items-center gap-1 text-sm text-ink-300 hover:text-white print:hidden">
              <app-icon name="arrow-left" [size]="16" /> All {{ kind() === 'diet' ? 'diet' : 'exercise' }} plans
            </a>
            <div class="mt-5 flex flex-wrap items-start justify-between gap-6">
              <div class="max-w-2xl">
                <app-loaded-bar class="mb-6 w-40 print:hidden" [count]="load()" />
                <h1 class="display mt-2 text-5xl sm:text-7xl">{{ p.title }}</h1>
                <p class="mt-5 max-w-xl text-lg text-ink-600">{{ p.summary }}</p>
                <div class="mt-4 flex flex-wrap gap-1.5">
                  <span class="badge">{{ p.goal | label }}</span>
                  <span class="badge">{{ p.level | label }}</span>
                  @if (exercise(); as e) {
                    <span class="badge">{{ e.daysPerWeek }} days a week</span>
                    <span class="badge">{{ e.exercises.length }} exercises</span>
                  }
                  @if (diet(); as d) {
                    <span class="badge-green">{{ d.diet | label }}</span>
                    <span class="badge">{{ d.meals.length }} meals</span>
                  }
                  @if (p.status !== 'published') {
                    <span class="badge-amber">{{ p.status | label }}</span>
                  }
                </div>
              </div>
              <div class="flex flex-wrap gap-2 print:hidden">
                @if (p.isOwner) {
                  <a [routerLink]="['/studio/plans', kind(), p._id]" class="btn-dark"><app-icon name="edit" [size]="16" /> Edit in studio</a>
                } @else {
                  <button type="button" class="btn-primary" [disabled]="busy() || p.status !== 'published'" [attr.aria-pressed]="!!p.saved" (click)="toggleSave()">
                    @if (busy()) {
                      <app-spinner [size]="14" />
                    } @else {
                      <app-icon name="bookmark" [size]="16" [filled]="!!p.saved" />
                    }
                    {{ p.saved ? 'Saved' : 'Save plan' }}
                  </button>
                }
                <button type="button" class="btn-outline" (click)="print()"><app-icon name="printer" [size]="16" /> Print</button>
              </div>
            </div>
            <p class="mt-4 inline-flex items-center gap-1 text-sm text-ink-500 print:hidden">
              <app-icon name="bookmark" [size]="14" /> Saved by {{ p.savedCount }} {{ p.savedCount === 1 ? 'member' : 'members' }}
            </p>
          </div>
        </section>

        <div class="page grid gap-10 py-10 lg:grid-cols-[1fr_20rem] print:block">
          <div class="min-w-0">
            <!-- Exercise plan: one whiteboard per day -->
            @if (exercise()) {
              <div class="flex flex-wrap items-end justify-between gap-3">
                <h2 class="display text-3xl">The week</h2>
                <p class="text-sm text-ink-600 print:hidden">Tap a circle after each set. The rest timer starts by itself.</p>
              </div>
              <div class="mt-5 space-y-8">
                @for (d of days(); track d.day) {
                  <section class="whiteboard" [attr.aria-labelledby]="'day-' + d.day">
                    <div class="flex items-baseline justify-between gap-4 border-b-2 border-ink-900 pb-3">
                      <h3 [id]="'day-' + d.day" class="display text-2xl">{{ dayName(d.day) }}</h3>
                      <p class="text-sm text-ink-600 print:hidden">
                        @if (dayDone(d)) { {{ dayDone(d) }} of {{ daySets(d) }} sets done } @else { {{ daySets(d) }} sets }
                      </p>
                    </div>
                    <ul class="divide-y divide-ink-200">
                      @for (x of d.exercises; track $index; let i = $index) {
                        <li class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
                          <div class="min-w-[11rem] flex-1">
                            <p class="text-lg font-bold leading-snug tracking-tight">{{ x.name }}</p>
                            <p class="mt-0.5 text-sm text-ink-600">{{ x.sets }} {{ x.sets === 1 ? 'set' : 'sets' }} of {{ x.reps }}@if (x.restSeconds) {, rest {{ rest(x) }}}</p>
                            @if (x.notes) {
                              <p class="mt-0.5 text-sm text-ink-500">{{ x.notes }}</p>
                            }
                          </div>
                          <div class="flex flex-wrap gap-1.5">
                            @for (n of setList(x); track n) {
                              <button type="button" class="set-dot" [class.done]="n <= setsDone(d.day, i)" [attr.aria-pressed]="n <= setsDone(d.day, i)" [attr.aria-label]="'Set ' + n + ' of ' + x.name" (click)="tapSet(d.day, i, n, x)">
                                @if (n <= setsDone(d.day, i)) { <app-icon name="check" [size]="18" [stroke]="3" /> } @else { {{ n }} }
                              </button>
                            }
                          </div>
                        </li>
                      }
                    </ul>
                    <div class="tray" aria-hidden="true"><i class="bg-plate-red"></i><i class="bg-plate-blue"></i><i class="bg-plate-green"></i><b></b></div>
                  </section>
                }
              </div>
              @if (anySets()) {
                <button type="button" class="btn-outline btn-sm mt-5 print:hidden" (click)="clearSets()">Clear my ticks</button>
              }
              <app-rest-timer />
            }

            <!-- Diet plan: meals in time order -->
            @if (diet(); as d) {
              <h2 class="display text-2xl">A day of meals</h2>
              <ol class="mt-4 space-y-4">
                @for (m of meals(); track $index) {
                  <li class="card-pad">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        @if (m.time) {
                          <p class="inline-flex items-center gap-1 text-xs font-semibold text-ink-500"><app-icon name="clock" [size]="13" /> {{ m.time }}</p>
                        }
                        <h3 class="text-lg font-semibold">{{ m.name }}</h3>
                      </div>
                      <p class="display text-xl">{{ m.calories }} <span class="text-sm text-ink-500">kcal</span></p>
                    </div>
                    @if (m.foods.length) {
                      <ul class="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-700">
                        @for (f of m.foods; track $index) {
                          <li>{{ f }}</li>
                        }
                      </ul>
                    }
                    <dl class="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                      <div class="rounded-lg bg-ink-50 py-2"><dt class="text-ink-500">Protein</dt><dd class="font-semibold text-ink-900">{{ m.protein }} g</dd></div>
                      <div class="rounded-lg bg-ink-50 py-2"><dt class="text-ink-500">Carbs</dt><dd class="font-semibold text-ink-900">{{ m.carbs }} g</dd></div>
                      <div class="rounded-lg bg-ink-50 py-2"><dt class="text-ink-500">Fat</dt><dd class="font-semibold text-ink-900">{{ m.fat }} g</dd></div>
                    </dl>
                  </li>
                }
              </ol>
            }
          </div>

          <aside class="space-y-6 lg:sticky lg:top-24 lg:self-start print:mt-8">
            @if (totals(); as t) {
              <div class="card-pad">
                <h2 class="font-semibold">Daily totals</h2>
                <p class="display mt-2 text-3xl">{{ t.calories }} <span class="text-base text-ink-500">kcal</span></p>
                <dl class="mt-4 space-y-3 text-sm">
                  @for (m of macros(); track m.label) {
                    <div>
                      <div class="flex justify-between"><dt class="text-ink-600">{{ m.label }}</dt><dd class="font-semibold">{{ m.grams }} g <span class="font-normal text-ink-500">({{ m.share }}%)</span></dd></div>
                      <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-100" aria-hidden="true"><div class="h-full rounded-full" [class]="m.tone" [style.width.%]="m.share"></div></div>
                    </div>
                  }
                </dl>
                <p class="hint mt-3">Share of calories from each macro, at 4 kcal per gram of protein and carbs and 9 per gram of fat.</p>
              </div>
            }

            @if (p.trainer; as t) {
              <a [routerLink]="['/trainers', t._id]" class="card-pad group flex items-center gap-4 transition hover:shadow-md print:hidden">
                <app-avatar [name]="t.user.name" [image]="t.photo || t.user.avatar" [size]="52" />
                <div class="min-w-0">
                  <p class="text-sm text-ink-600">Written by</p>
                  <p class="mt-1 font-semibold group-hover:text-brand-700">{{ t.user.name }}</p>
                  <p class="line-clamp-2 text-sm text-ink-500">{{ t.headline }}</p>
                </div>
              </a>
              <p class="hidden text-sm text-ink-600 print:block">Written by {{ t.user.name }} for GymVerse.</p>
            }

            <div class="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p class="flex items-start gap-2"><app-icon name="info" [size]="16" class="mt-0.5" />
                {{ kind() === 'diet' ? 'Check with a doctor before changing your diet if you have a health condition or allergy.' : 'Warm up first, and stop if something hurts. Ask a trainer at the gym to check your form.' }}
              </p>
            </div>
          </aside>
        </div>
      </div>
    }
  `,
})
export class PlanDetailPage {
  private api = inject(Api);
  private router = inject(Router);
  private toasts = inject(Toasts);
  private title = inject(Title);
  private auth = inject(Auth);

  readonly id = input.required<string>();
  readonly kind = input<Kind>('exercise');

  readonly path = computed(() => (this.kind() === 'diet' ? '/diet-plans' : '/exercise-plans'));
  readonly listLink = computed(() => this.path());
  readonly plan = new Loader<ExercisePlan | DietPlan>(() => this.api.get<ExercisePlan | DietPlan>(`${this.path()}/${this.id()}`));
  readonly busy = signal(false);

  readonly shot = computed(() => goalShot(this.plan.data()?.goal || ''));
  readonly exercise = computed(() => (this.kind() === 'exercise' ? (this.plan.data() as ExercisePlan | null) : null));
  readonly diet = computed(() => (this.kind() === 'diet' ? (this.plan.data() as DietPlan | null) : null));

  /** Harder plans have more on the bar. */
  readonly load = computed(() => ({ beginner: 1, intermediate: 2, advanced: 3 })[this.plan.data()?.level ?? 'beginner'] ?? 1);
  readonly days = computed(() => {
    const groups = new Map<number, Exercise[]>();
    for (const x of this.exercise()?.exercises || []) groups.set(x.day, [...(groups.get(x.day) || []), x]);
    return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([day, exercises]) => ({ day, exercises }));
  });

  /** Sets ticked today, kept on this device only. A new day starts clean. */
  private readonly timer = viewChild(RestTimer);
  private readonly ticks = signal<Record<string, number>>({});
  readonly anySets = computed(() => Object.values(this.ticks()).some((n) => n > 0));

  setList(x: Exercise): number[] {
    return Array.from({ length: Math.max(0, Math.min(12, x.sets)) }, (_, i) => i + 1);
  }

  setsDone(day: number, i: number): number {
    return this.ticks()[`${day}.${i}`] ?? 0;
  }

  daySets(d: { exercises: Exercise[] }): number {
    return d.exercises.reduce((n, x) => n + this.setList(x).length, 0);
  }

  dayDone(d: { day: number; exercises: Exercise[] }): number {
    return d.exercises.reduce((n, _, i) => n + this.setsDone(d.day, i), 0);
  }

  tapSet(day: number, i: number, n: number, x: Exercise): void {
    const undo = n <= this.setsDone(day, i);
    this.ticks.update((t) => ({ ...t, [`${day}.${i}`]: undo ? n - 1 : n }));
    this.saveSets();
    if (undo) return;
    const more = n < this.setList(x).length;
    const after = this.days().find((d) => d.day === day)?.exercises[i + 1];
    const next = more ? `${x.name}, set ${n + 1} of ${x.sets}` : after ? `Next: ${after.name}` : '';
    if (next && x.restSeconds) this.timer()?.start(x.restSeconds, next);
    else this.timer()?.stop();
  }

  clearSets(): void {
    this.ticks.set({});
    this.timer()?.stop();
    this.saveSets();
  }

  private saveSets(): void {
    try {
      localStorage.setItem(`gymverse.sets.${this.id()}`, JSON.stringify({ on: new Date().toDateString(), ticks: this.ticks() }));
    } catch {
      /* storage blocked: the ticks last until the page closes */
    }
  }

  private loadSets(): void {
    this.ticks.set({});
    try {
      const saved = JSON.parse(localStorage.getItem(`gymverse.sets.${this.id()}`) || 'null');
      if (saved?.on === new Date().toDateString() && saved.ticks) this.ticks.set(saved.ticks);
    } catch {
      /* nothing saved */
    }
  }

  readonly meals = computed<Meal[]>(() => {
    const meals = [...(this.diet()?.meals || [])];
    // Meals with a time go in time order; meals without one keep their place at the end.
    return meals.sort((a, b) => (a.time && b.time ? a.time.localeCompare(b.time) : a.time ? -1 : b.time ? 1 : 0));
  });

  readonly totals = computed(() => {
    const d = this.diet();
    if (!d) return null;
    return (
      d.totals ??
      d.meals.reduce((t, m) => ({ calories: t.calories + m.calories, protein: t.protein + m.protein, carbs: t.carbs + m.carbs, fat: t.fat + m.fat }), {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
      })
    );
  });

  readonly macros = computed(() => {
    const t = this.totals();
    if (!t) return [];
    const kcal = t.protein * 4 + t.carbs * 4 + t.fat * 9 || 1;
    return [
      { label: 'Protein', grams: t.protein, share: Math.round(((t.protein * 4) / kcal) * 100), tone: 'bg-brand-500' },
      { label: 'Carbs', grams: t.carbs, share: Math.round(((t.carbs * 4) / kcal) * 100), tone: 'bg-amber-400' },
      { label: 'Fat', grams: t.fat, share: Math.round(((t.fat * 9) / kcal) * 100), tone: 'bg-sky-500' },
    ];
  });

  constructor() {
    effect(() => {
      this.path();
      this.id();
      untracked(() => {
        this.loadSets();
        this.plan.load();
      });
    });
    effect(() => {
      const p = this.plan.data();
      if (p) setTitle(this.title, p.title);
    });
  }

  dayName(day: number): string {
    return DAY_NAMES[day - 1] || `Day ${day}`;
  }

  rest(x: Exercise): string {
    const s = x.restSeconds ?? 0;
    if (!s) return 'None';
    return s >= 60 && s % 60 === 0 ? `${s / 60} min` : `${s} s`;
  }

  print(): void {
    window.print();
  }

  toggleSave(): void {
    if (!this.auth.signedIn()) {
      this.router.navigate(['/auth/login'], { queryParams: { next: this.router.url } });
      return;
    }
    const p = this.plan.data()!;
    const on = !p.saved;
    this.busy.set(true);
    const url = `${this.path()}/${p._id}/save`;
    (on ? this.api.post(url) : this.api.delete(url)).subscribe({
      next: () => {
        this.busy.set(false);
        this.plan.data.update((old) => (old ? { ...old, saved: on, savedCount: Math.max(0, old.savedCount + (on ? 1 : -1)) } : old));
        this.toasts.success(on ? 'Plan saved. Find it under Saved in your dashboard.' : 'Plan removed from your saved list.');
        this.auth.refresh().subscribe({ error: () => undefined });
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(errorMessage(err, 'The plan could not be saved.'));
      },
    });
  }
}
