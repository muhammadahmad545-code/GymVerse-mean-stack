import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { DietPlan, ExercisePlan } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { ErrorBox, LabelPipe, Loader } from '../../shared/ui';
import { NoTrainerNote, StatusBadge, isForbidden } from './parts';
import { Dialog } from '../../shared/dialog';

type Kind = 'exercise' | 'diet';
type AnyPlan = ExercisePlan | DietPlan;

@Component({
  selector: 'app-studio-plans-page',
  imports: [RouterLink, DatePipe, Icon, ErrorBox, LabelPipe, NoTrainerNote, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (blocked()) {
      <app-no-trainer-note what="Workout and diet plans" />
    } @else {
      <div class="space-y-10">
        @for (s of sections; track s.kind) {
          <section [attr.aria-labelledby]="s.kind + '-title'">
            <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <span class="flex h-10 w-10 items-center justify-center rounded-xl" [class]="s.kind === 'diet' ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'"><app-icon [name]="s.icon" /></span>
                <div>
                  <h2 [id]="s.kind + '-title'" class="text-lg font-semibold">{{ s.title }}</h2>
                  <p class="text-sm text-ink-500">{{ s.text }}</p>
                </div>
              </div>
              <a [routerLink]="['/studio/plans', s.kind, 'new']" class="btn-primary btn-sm"><app-icon name="plus" [size]="14" /> {{ s.newLabel }}</a>
            </div>
            @let l = loaderFor(s.kind);
            @if (l.loading()) {
              <div class="space-y-2">@for (i of [1, 2]; track i) { <div class="skeleton h-16"></div> }</div>
            } @else if (l.error()) {
              <app-error [message]="l.error()!" (retry)="l.load()" />
            } @else if (l.data(); as items) {
              @if (items.length) {
                <div class="table-wrap">
                  <table class="table">
                    <thead>
                      <tr><th scope="col">Plan</th><th scope="col" class="hidden sm:table-cell">Status</th><th scope="col" class="hidden md:table-cell">Saved by</th><th scope="col" class="hidden md:table-cell">Created</th><th scope="col"><span class="sr-only">Actions</span></th></tr>
                    </thead>
                    <tbody>
                      @for (p of items; track p._id) {
                        <tr>
                          <td class="min-w-[12rem]">
                            <a [routerLink]="['/studio/plans', s.kind, p._id]" class="font-medium text-ink-900 hover:text-brand-700">{{ p.title }}</a>
                            <p class="text-xs text-ink-500">{{ p.goal | label }} · {{ p.level | label }} · {{ detail(s.kind, p) }}</p>
                            <app-status class="mt-1.5 inline-block sm:hidden" [status]="p.status" />
                          </td>
                          <td class="hidden sm:table-cell"><app-status [status]="p.status" /></td>
                          <td class="hidden md:table-cell">{{ p.savedCount }}</td>
                          <td class="hidden md:table-cell">{{ p.createdAt | date: 'd MMM y' }}</td>
                          <td>
                            <div class="flex flex-wrap justify-end gap-1.5">
                              @if (p.status === 'published') {
                                <a [routerLink]="[s.kind === 'diet' ? '/diet-plans' : '/exercise-plans', p._id]" class="btn-ghost btn-sm" [attr.aria-label]="'View ' + p.title"><app-icon name="eye" [size]="14" /></a>
                                <button type="button" class="btn-outline btn-sm" [disabled]="busy() === p._id" (click)="setStatus(s.kind, p, 'draft')">Unpublish</button>
                              } @else {
                                <button type="button" class="btn-primary btn-sm" [disabled]="busy() === p._id" (click)="setStatus(s.kind, p, 'published')">Publish</button>
                              }
                              <a [routerLink]="['/studio/plans', s.kind, p._id]" class="btn-outline btn-sm" [attr.aria-label]="'Edit ' + p.title"><app-icon name="edit" [size]="14" /></a>
                              <button type="button" class="btn-danger btn-sm" [disabled]="busy() === p._id" (click)="remove(s.kind, p)" [attr.aria-label]="'Delete ' + p.title"><app-icon name="trash" [size]="14" /></button>
                            </div>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              } @else {
                <div class="card p-6 text-center text-sm text-ink-500">
                  {{ s.empty }}
                  <a [routerLink]="['/studio/plans', s.kind, 'new']" class="ml-1 font-semibold text-brand-700 hover:underline">{{ s.newLabel }}</a>
                </div>
              }
            }
          </section>
        }
      </div>
    }
  `,
})
export class StudioPlansPage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private auth = inject(Auth);
  private toasts = inject(Toasts);
  readonly blocked = signal(false);
  readonly busy = signal<string | null>(null);
  readonly exercise = new Loader(() => this.mine<ExercisePlan>('exercise'));
  readonly diet = new Loader(() => this.mine<DietPlan>('diet'));

  readonly sections = [
    { kind: 'exercise' as Kind, icon: 'dumbbell', title: 'Workout plans', text: 'Weekly exercises with sets, reps and rest.', newLabel: 'New workout plan', empty: 'No workout plans yet.' },
    { kind: 'diet' as Kind, icon: 'apple', title: 'Diet plans', text: 'A day of meals with calories and macros.', newLabel: 'New diet plan', empty: 'No diet plans yet.' },
  ];

  private mine<T>(kind: Kind) {
    return this.api.get<T[]>(`/${kind}-plans/mine`).pipe(
      catchError((err) => {
        if (isForbidden(err)) this.blocked.set(true);
        return throwError(() => err);
      }),
    );
  }

  loaderFor(kind: Kind): Loader<AnyPlan[]> {
    return (kind === 'exercise' ? this.exercise : this.diet) as Loader<AnyPlan[]>;
  }

  ngOnInit(): void {
    if (this.auth.has('admin')) return this.blocked.set(true);
    this.exercise.load();
    this.diet.load();
  }

  detail(kind: Kind, p: AnyPlan): string {
    if (kind === 'diet') {
      const d = p as DietPlan;
      return `${d.meals.length} meals${d.totals ? ', ' + d.totals.calories + ' kcal' : ''}`;
    }
    const e = p as ExercisePlan;
    return `${e.daysPerWeek} days a week, ${e.exercises.length} exercises`;
  }

  setStatus(kind: Kind, p: AnyPlan, status: 'draft' | 'published'): void {
    this.busy.set(p._id);
    this.api.put(`/${kind}-plans/${p._id}/status`, { status }).subscribe({
      next: () => {
        this.busy.set(null);
        this.loaderFor(kind).data.update((items) => items?.map((x) => (x._id === p._id ? { ...x, status } : x)) ?? items);
        this.toasts.success(status === 'published' ? `"${p.title}" is live.` : `"${p.title}" is back to draft.`);
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }

  async remove(kind: Kind, p: AnyPlan): Promise<void> {
    if (!await this.dialog.ask(`Delete "${p.title}"? This cannot be undone.`)) return;
    this.busy.set(p._id);
    this.api.delete(`/${kind}-plans/${p._id}`).subscribe({
      next: () => {
        this.busy.set(null);
        this.loaderFor(kind).data.update((items) => items?.filter((x) => x._id !== p._id) ?? items);
        this.toasts.success('Plan deleted.');
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }
}
