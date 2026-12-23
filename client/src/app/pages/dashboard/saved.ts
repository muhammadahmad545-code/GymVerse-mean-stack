import { Slide } from '../../shared/fx';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { DietPlan, ExercisePlan, Program, Trainer } from '../../core/models';
import { Toasts } from '../../core/toast';
import { PlanCard, ProgramCard, TrainerCard } from '../../shared/cards';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, Loader, SkeletonGrid } from '../../shared/ui';

type Tab = 'favourites' | 'workouts' | 'diets';

@Component({
  selector: 'app-saved-page',
  imports: [Slide, RouterLink, Icon, ProgramCard, TrainerCard, PlanCard, Empty, ErrorBox, SkeletonGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav appSlide class="tabs" aria-label="Saved items">
      @for (t of tabs; track t.id) {
        <button type="button" class="tab" [class.active]="current() === t.id" [attr.aria-current]="current() === t.id ? 'page' : null" (click)="go(t.id)">
          {{ t.label }} <span class="ml-1 text-xs text-ink-500">{{ countOf(t.id) }}</span>
        </button>
      }
    </nav>

    <div class="mt-6">
      @switch (current()) {
        @case ('favourites') {
          @if (favs.loading()) {
            <app-skeleton-grid [count]="3" />
          } @else if (favs.error()) {
            <app-error [message]="favs.error()!" (retry)="favs.load()" />
          } @else if (favs.data(); as f) {
            @if (!f.programs.length && !f.trainers.length) {
              <div class="card">
                <app-empty icon="heart" title="No favourites yet" text="Tap the heart on a program or trainer to keep it here.">
                  <a routerLink="/programs" class="btn-primary btn-sm">Browse programs</a>
                  <a routerLink="/trainers" class="btn-outline btn-sm">Meet the trainers</a>
                </app-empty>
              </div>
            } @else {
              @if (f.programs.length) {
                <h2 class="mb-4 text-lg font-semibold">Programs</h2>
                <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  @for (p of f.programs; track p._id) {
                    <div class="flex flex-col gap-2">
                      <app-program-card [program]="p" />
                      <button type="button" class="btn-ghost btn-sm self-start text-red-600" [disabled]="busy() === p._id" (click)="unfavourite('programs', p._id, p.title)">
                        <app-icon name="x" [size]="14" /> Remove from favourites
                      </button>
                    </div>
                  }
                </div>
              }
              @if (f.trainers.length) {
                <h2 class="mb-4 text-lg font-semibold" [class.mt-10]="f.programs.length">Trainers</h2>
                <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  @for (t of f.trainers; track t._id) {
                    <div class="flex flex-col gap-2">
                      <app-trainer-card [trainer]="t" />
                      <button type="button" class="btn-ghost btn-sm self-start text-red-600" [disabled]="busy() === t._id" (click)="unfavourite('trainers', t._id, t.user.name)">
                        <app-icon name="x" [size]="14" /> Remove from favourites
                      </button>
                    </div>
                  }
                </div>
              }
            }
          }
        }
        @case ('workouts') {
          @if (workouts.loading()) {
            <app-skeleton-grid [count]="3" />
          } @else if (workouts.error()) {
            <app-error [message]="workouts.error()!" (retry)="workouts.load()" />
          } @else if (workouts.data(); as list) {
            <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              @for (p of list; track p._id) {
                <div class="flex flex-col gap-2">
                  <app-plan-card [plan]="p" kind="exercise" />
                  <button type="button" class="btn-ghost btn-sm self-start text-red-600" [disabled]="busy() === p._id" (click)="unsave('exercise', p._id, p.title)">
                    <app-icon name="x" [size]="14" /> Remove from saved
                  </button>
                </div>
              } @empty {
                <div class="card sm:col-span-2 lg:col-span-3">
                  <app-empty icon="dumbbell" title="No saved workout plans" text="Save a workout plan to keep it one tap away.">
                    <a routerLink="/exercise-plans" class="btn-primary btn-sm">Browse workout plans</a>
                  </app-empty>
                </div>
              }
            </div>
          }
        }
        @case ('diets') {
          @if (diets.loading()) {
            <app-skeleton-grid [count]="3" />
          } @else if (diets.error()) {
            <app-error [message]="diets.error()!" (retry)="diets.load()" />
          } @else if (diets.data(); as list) {
            <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              @for (p of list; track p._id) {
                <div class="flex flex-col gap-2">
                  <app-plan-card [plan]="p" kind="diet" />
                  <button type="button" class="btn-ghost btn-sm self-start text-red-600" [disabled]="busy() === p._id" (click)="unsave('diet', p._id, p.title)">
                    <app-icon name="x" [size]="14" /> Remove from saved
                  </button>
                </div>
              } @empty {
                <div class="card sm:col-span-2 lg:col-span-3">
                  <app-empty icon="apple" title="No saved diet plans" text="Save a diet plan to see its meals and macros here.">
                    <a routerLink="/diet-plans" class="btn-primary btn-sm">Browse diet plans</a>
                  </app-empty>
                </div>
              }
            </div>
          }
        }
      }
    </div>
  `,
})
export class SavedPage implements OnInit {
  private api = inject(Api);
  private auth = inject(Auth);
  private router = inject(Router);
  private toasts = inject(Toasts);
  readonly tab = input<string>();
  readonly current = computed<Tab>(() => (['workouts', 'diets'].includes(this.tab() || '') ? (this.tab() as Tab) : 'favourites'));
  readonly busy = signal<string | null>(null);

  readonly favs = new Loader(() => this.api.get<{ programs: Program[]; trainers: Trainer[] }>('/auth/favorites'));
  readonly workouts = new Loader(() => this.api.get<ExercisePlan[]>('/exercise-plans/saved'));
  readonly diets = new Loader(() => this.api.get<DietPlan[]>('/diet-plans/saved'));

  readonly tabs: { id: Tab; label: string }[] = [
    { id: 'favourites', label: 'Favourites' },
    { id: 'workouts', label: 'Workout plans' },
    { id: 'diets', label: 'Diet plans' },
  ];

  ngOnInit(): void {
    this.favs.load();
    this.workouts.load();
    this.diets.load();
  }

  go(tab: Tab): void {
    this.router.navigate([], { queryParams: { tab: tab === 'favourites' ? null : tab }, queryParamsHandling: 'merge' });
  }

  countOf(tab: Tab): string {
    const n = tab === 'favourites' ? (this.favs.data() ? this.favs.data()!.programs.length + this.favs.data()!.trainers.length : null) : tab === 'workouts' ? this.workouts.data()?.length : this.diets.data()?.length;
    return n === null || n === undefined ? '' : String(n);
  }

  unfavourite(kind: 'programs' | 'trainers', id: string, name: string): void {
    this.busy.set(id);
    this.api.delete(`/auth/favorites/${kind}/${id}`).subscribe({
      next: () => {
        this.busy.set(null);
        this.favs.data.update((f) => (f ? { programs: f.programs.filter((p) => p._id !== id), trainers: f.trainers.filter((t) => t._id !== id) } : f));
        this.toasts.success(`${name} was removed from your favourites.`);
        this.auth.refresh().subscribe({ error: () => undefined });
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }

  unsave(kind: 'exercise' | 'diet', id: string, title: string): void {
    this.busy.set(id);
    this.api.delete(`/${kind}-plans/${id}/save`).subscribe({
      next: () => {
        this.busy.set(null);
        if (kind === 'exercise') this.workouts.data.update((l) => (l ? l.filter((p) => p._id !== id) : l));
        else this.diets.data.update((l) => (l ? l.filter((p) => p._id !== id) : l));
        this.toasts.success(`${title} was removed from your saved plans.`);
        this.auth.refresh().subscribe({ error: () => undefined });
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }
}
