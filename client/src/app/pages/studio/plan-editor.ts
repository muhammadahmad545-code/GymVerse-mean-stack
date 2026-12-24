import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, of, switchMap, tap } from 'rxjs';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { DIETS, GOALS, LEVELS } from '../../core/labels';
import { DietPlan, ExercisePlan } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { ErrorBox, LabelPipe, Loader, Spinner } from '../../shared/ui';
import { DAYS, ListInput, NoTrainerNote, StatusBadge } from './parts';
import { UNSAVED_HOST } from '../../shared/unsaved';

interface ExerciseRow { key: number; day: number; name: string; sets: number | null; reps: string; restSeconds: number | null; notes: string }
interface MealRow { key: number; name: string; time: string; foods: string[]; calories: number | null; protein: number | null; carbs: number | null; fat: number | null }

let nextKey = 1;
const n = (v: number | null | undefined) => Number(v) || 0;

@Component({
  selector: 'app-plan-editor-page',
  imports: [FormsModule, RouterLink, Icon, ErrorBox, LabelPipe, Spinner, ListInput, NoTrainerNote, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: UNSAVED_HOST,
  template: `
    <a routerLink="/studio/plans" class="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><app-icon name="arrow-left" [size]="16" /> My plans</a>

    @if (!validKind()) {
      <div class="card-pad text-center">
        <p class="font-semibold">This plan type does not exist.</p>
        <a routerLink="/studio/plans" class="btn-outline btn-sm mt-4">Back to my plans</a>
      </div>
    } @else if (!id() && auth.has('admin')) {
      <app-no-trainer-note what="Workout and diet plans" />
    } @else if (loader.loading()) {
      <div class="skeleton h-96"></div>
    } @else if (loader.error()) {
      <app-error [message]="loader.error()!" (retry)="loader.load()" />
    } @else {
      <form (ngSubmit)="save(false)" novalidate>
        <div class="mb-6 flex flex-wrap items-center gap-3">
          <h2 class="display text-2xl">{{ id() ? 'Edit' : 'New' }} {{ isDiet() ? 'diet' : 'workout' }} plan</h2>
          @if (status()) { <app-status [status]="status()!" /> }
        </div>

        @if (problems().length) {
          <div class="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            <p class="font-semibold">Please fix these before saving:</p>
            <ul class="mt-1 list-disc pl-5">@for (p of problems(); track $index) { <li>{{ p }}</li> }</ul>
          </div>
        }

        <section class="card-pad grid gap-5 md:grid-cols-2">
          <div class="md:col-span-2">
            <label class="label" for="title">Title</label>
            <input id="title" name="title" class="input" maxlength="90" [class.invalid]="errors()['title']" [(ngModel)]="f.title" />
            @if (errors()['title']) { <p class="field-error">{{ errors()['title'] }}</p> } @else { <p class="hint">5 to 90 characters.</p> }
          </div>
          <div class="md:col-span-2">
            <label class="label" for="summary">Summary</label>
            <textarea id="summary" name="summary" rows="3" class="input" maxlength="300" [class.invalid]="errors()['summary']" [(ngModel)]="f.summary"></textarea>
            @if (errors()['summary']) { <p class="field-error">{{ errors()['summary'] }}</p> } @else { <p class="hint">Who it suits and how to use it. {{ f.summary.length }} of 300 (at least 20).</p> }
          </div>
          <div>
            <label class="label" for="goal">Goal</label>
            <select id="goal" name="goal" class="input" [class.invalid]="errors()['goal']" [(ngModel)]="f.goal">
              <option value="" disabled>Choose</option>
              @for (g of goals; track g) { <option [value]="g">{{ g | label }}</option> }
            </select>
            @if (errors()['goal']) { <p class="field-error">{{ errors()['goal'] }}</p> }
          </div>
          <div>
            <label class="label" for="level">Level</label>
            <select id="level" name="level" class="input" [class.invalid]="errors()['level']" [(ngModel)]="f.level">
              <option value="" disabled>Choose</option>
              @for (l of levels; track l) { <option [value]="l">{{ l | label }}</option> }
            </select>
            @if (errors()['level']) { <p class="field-error">{{ errors()['level'] }}</p> }
          </div>
          @if (isDiet()) {
            <div>
              <label class="label" for="diet">Diet type</label>
              <select id="diet" name="diet" class="input" [(ngModel)]="f.diet">
                @for (d of diets; track d) { <option [value]="d">{{ d === 'any' ? 'Any (no restriction)' : (d | label) }}</option> }
              </select>
            </div>
          } @else {
            <div>
              <label class="label" for="dpw">Training days a week</label>
              <input id="dpw" name="daysPerWeek" type="number" min="1" max="7" class="input" [class.invalid]="errors()['daysPerWeek']" [(ngModel)]="f.daysPerWeek" />
              @if (errors()['daysPerWeek']) { <p class="field-error">{{ errors()['daysPerWeek'] }}</p> }
            </div>
          }
        </section>

        @if (isDiet()) {
          <section class="card-pad mt-6" aria-labelledby="meals-title">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 id="meals-title" class="font-semibold">Meals <span class="text-sm font-normal text-ink-500">({{ meals.length }} of 10)</span></h3>
                <p class="text-sm text-ink-500">One day of eating. Totals update as you type.</p>
              </div>
              <button type="button" class="btn-dark btn-sm" [disabled]="meals.length >= 10" (click)="addMeal(); dirty.set(true)"><app-icon name="plus" [size]="14" /> Add meal</button>
            </div>

            <dl class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-live="polite">
              @for (t of totals(); track t.label) {
                <div class="rounded-xl bg-ink-50 p-3">
                  <dt class="text-xs text-ink-500">{{ t.label }}</dt>
                  <dd class="display text-xl">{{ t.value }} <span class="font-sans text-xs font-normal normal-case text-ink-500">{{ t.unit }}</span></dd>
                </div>
              }
            </dl>

            <div class="mt-4 space-y-4">
              @for (m of meals; track m.key; let i = $index) {
                <fieldset class="rounded-xl border border-ink-200 p-4">
                  <legend class="px-1 text-sm font-semibold">Meal {{ i + 1 }}</legend>
                  <div class="grid gap-3 sm:grid-cols-6">
                    <div class="sm:col-span-4">
                      <label class="text-xs font-medium text-ink-600" [for]="'m-name-' + m.key">Name</label>
                      <input [id]="'m-name-' + m.key" [name]="'m-name-' + m.key" class="input" maxlength="60" placeholder="Breakfast" [(ngModel)]="m.name" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="text-xs font-medium text-ink-600" [for]="'m-time-' + m.key">Time <span class="text-ink-500">(optional)</span></label>
                      <input [id]="'m-time-' + m.key" [name]="'m-time-' + m.key" type="time" class="input" [(ngModel)]="m.time" />
                    </div>
                    <div class="grid grid-cols-2 gap-3 sm:col-span-6 sm:grid-cols-4">
                    @for (field of macroFields; track field.key) {
                      <div>
                        <label class="text-xs font-medium text-ink-600" [for]="'m-' + field.key + '-' + m.key">{{ field.label }}</label>
                        <input [id]="'m-' + field.key + '-' + m.key" [name]="'m-' + field.key + '-' + m.key" type="number" min="0" [max]="field.max" class="input px-2" [(ngModel)]="m[field.key]" />
                      </div>
                    }
                    </div>
                    <div class="sm:col-span-6">
                      <label class="text-xs font-medium text-ink-600" [for]="'m-foods-' + m.key">Foods</label>
                      <app-list-input [inputId]="'m-foods-' + m.key" placeholder="For example: 3 boiled eggs" [max]="15" [minLength]="1" [maxLength]="120" [(values)]="m.foods" (valuesChange)="dirty.set(true)" />
                    </div>
                  </div>
                  <div class="mt-2 flex justify-end">
                    <button type="button" class="btn-ghost btn-sm text-red-600" (click)="removeMeal(i); dirty.set(true)"><app-icon name="trash" [size]="14" /> Remove meal</button>
                  </div>
                </fieldset>
              } @empty {
                <p class="rounded-xl border border-dashed border-ink-300 p-6 text-center text-sm text-ink-500">Add at least one meal.</p>
              }
            </div>
          </section>
        } @else {
          <section class="card-pad mt-6" aria-labelledby="ex-title">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 id="ex-title" class="font-semibold">Exercises <span class="text-sm font-normal text-ink-500">({{ exercises.length }} of 80)</span></h3>
                <p class="text-sm text-ink-500">Group them by training day. Reps can be a range or a time, like "8-12" or "30 s".</p>
              </div>
              <div class="flex gap-2">
                <button type="button" class="btn-ghost btn-sm" [disabled]="exercises.length < 2" (click)="sortExercises(); dirty.set(true)">Sort by day</button>
                <button type="button" class="btn-dark btn-sm" [disabled]="exercises.length >= 80" (click)="addExercise(); dirty.set(true)"><app-icon name="plus" [size]="14" /> Add exercise</button>
              </div>
            </div>
            <div class="mt-4 space-y-3">
              @for (e of exercises; track e.key; let i = $index) {
                <fieldset class="rounded-xl border border-ink-200 p-3">
                  <legend class="sr-only">Exercise {{ i + 1 }}</legend>
                  <div class="grid gap-3 sm:grid-cols-12">
                    <div class="sm:col-span-2">
                      <label class="text-xs font-medium text-ink-600" [for]="'e-day-' + e.key">Day</label>
                      <select [id]="'e-day-' + e.key" [name]="'e-day-' + e.key" class="input" [(ngModel)]="e.day">
                        @for (d of days; track d) { <option [ngValue]="d">Day {{ d }}</option> }
                      </select>
                    </div>
                    <div class="sm:col-span-4">
                      <label class="text-xs font-medium text-ink-600" [for]="'e-name-' + e.key">Exercise</label>
                      <input [id]="'e-name-' + e.key" [name]="'e-name-' + e.key" class="input" maxlength="80" placeholder="Goblet squat" [(ngModel)]="e.name" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="text-xs font-medium text-ink-600" [for]="'e-sets-' + e.key">Sets</label>
                      <input [id]="'e-sets-' + e.key" [name]="'e-sets-' + e.key" type="number" min="1" max="20" class="input px-2" [(ngModel)]="e.sets" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="text-xs font-medium text-ink-600" [for]="'e-reps-' + e.key">Reps</label>
                      <input [id]="'e-reps-' + e.key" [name]="'e-reps-' + e.key" class="input px-2" maxlength="20" placeholder="8-12" [(ngModel)]="e.reps" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="text-xs font-medium text-ink-600" [for]="'e-rest-' + e.key">Rest (s)</label>
                      <input [id]="'e-rest-' + e.key" [name]="'e-rest-' + e.key" type="number" min="0" max="600" class="input px-2" [(ngModel)]="e.restSeconds" />
                    </div>
                    <div class="sm:col-span-10">
                      <label class="text-xs font-medium text-ink-600" [for]="'e-notes-' + e.key">Notes <span class="text-ink-500">(optional)</span></label>
                      <input [id]="'e-notes-' + e.key" [name]="'e-notes-' + e.key" class="input" maxlength="200" [(ngModel)]="e.notes" />
                    </div>
                    <div class="flex items-end justify-end sm:col-span-2">
                      <button type="button" class="btn-ghost btn-sm text-red-600" (click)="removeExercise(i); dirty.set(true)" [attr.aria-label]="'Remove exercise ' + (i + 1)"><app-icon name="trash" [size]="14" /> Remove</button>
                    </div>
                  </div>
                </fieldset>
              } @empty {
                <p class="rounded-xl border border-dashed border-ink-300 p-6 text-center text-sm text-ink-500">Add at least one exercise.</p>
              }
            </div>
          </section>
        }

        <div class="sticky bottom-0 mt-6 flex flex-wrap justify-end gap-2 border-t border-ink-200 bg-ink-50/95 py-4 backdrop-blur">
          <a routerLink="/studio/plans" class="btn-ghost">Cancel</a>
          <button type="submit" class="btn-outline" [disabled]="saving()">
            @if (saving() === 'draft') { <app-spinner [size]="14" /> }
            {{ status() === 'published' ? 'Save changes' : 'Save as draft' }}
          </button>
          @if (status() !== 'published') {
            <button type="button" class="btn-primary" [disabled]="saving()" (click)="save(true)">
              @if (saving() === 'publish') { <app-spinner [size]="14" /> }
              Save and publish
            </button>
          }
        </div>
      </form>
    }
  `,
})
export class PlanEditorPage implements OnInit {
  /** True once something was typed and not yet saved. */
  readonly dirty = signal(false);
  private api = inject(Api);
  private router = inject(Router);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);
  readonly kind = input<string>('exercise');
  readonly id = input<string>();
  readonly validKind = computed(() => this.kind() === 'exercise' || this.kind() === 'diet');
  readonly isDiet = computed(() => this.kind() === 'diet');
  readonly goals = GOALS;
  readonly levels = LEVELS;
  readonly diets = ['any', ...DIETS];
  readonly days = DAYS;
  readonly macroFields: { key: 'calories' | 'protein' | 'carbs' | 'fat'; label: string; max: number }[] = [
    { key: 'calories', label: 'Calories', max: 5000 },
    { key: 'protein', label: 'Protein (g)', max: 500 },
    { key: 'carbs', label: 'Carbs (g)', max: 800 },
    { key: 'fat', label: 'Fat (g)', max: 400 },
  ];

  f = { title: '', summary: '', goal: '', level: '', daysPerWeek: 3 as number | null, diet: 'any' };
  exercises: ExerciseRow[] = [];
  meals: MealRow[] = [];
  readonly status = signal<'draft' | 'published' | 'hidden' | null>(null);
  readonly saving = signal<false | 'draft' | 'publish'>(false);
  readonly errors = signal<Record<string, string>>({});
  readonly problems = signal<string[]>([]);
  readonly loader = new Loader<unknown>(() => {
    const id = this.id();
    if (!id || !this.validKind()) return of(null);
    return this.api.get<ExercisePlan | DietPlan>(`/${this.kind()}-plans/${id}`).pipe(tap((p) => this.fill(p)));
  });

  private get base(): string {
    return `/${this.kind()}-plans`;
  }

  ngOnInit(): void {
    this.loader.load();
    if (!this.id()) {
      if (this.isDiet()) this.addMeal();
      else this.addExercise();
    }
  }

  private fill(p: ExercisePlan | DietPlan): void {
    this.f = { title: p.title, summary: p.summary, goal: p.goal, level: p.level, daysPerWeek: 3, diet: 'any' };
    if ('exercises' in p) {
      this.f.daysPerWeek = p.daysPerWeek;
      this.exercises = p.exercises.map((e) => ({ key: nextKey++, day: e.day, name: e.name, sets: e.sets, reps: e.reps, restSeconds: e.restSeconds ?? 60, notes: e.notes || '' }));
    } else {
      this.f.diet = p.diet || 'any';
      this.meals = p.meals.map((m) => ({ key: nextKey++, name: m.name, time: m.time || '', foods: [...(m.foods || [])], calories: m.calories, protein: m.protein, carbs: m.carbs, fat: m.fat }));
    }
    this.status.set(p.status);
  }

  totals() {
    const t = this.meals.reduce((a, m) => ({ cal: a.cal + n(m.calories), p: a.p + n(m.protein), c: a.c + n(m.carbs), f: a.f + n(m.fat) }), { cal: 0, p: 0, c: 0, f: 0 });
    return [
      { label: 'Calories', value: t.cal, unit: 'kcal' },
      { label: 'Protein', value: t.p, unit: 'g' },
      { label: 'Carbs', value: t.c, unit: 'g' },
      { label: 'Fat', value: t.f, unit: 'g' },
    ];
  }

  addExercise(): void {
    const last = this.exercises[this.exercises.length - 1];
    this.exercises = [...this.exercises, { key: nextKey++, day: last ? last.day : 1, name: '', sets: 3, reps: '8-12', restSeconds: 60, notes: '' }];
  }

  removeExercise(i: number): void {
    this.exercises = this.exercises.filter((_, x) => x !== i);
  }

  sortExercises(): void {
    this.exercises = [...this.exercises].sort((a, b) => a.day - b.day);
  }

  addMeal(): void {
    this.meals = [...this.meals, { key: nextKey++, name: '', time: '', foods: [], calories: null, protein: null, carbs: null, fat: null }];
  }

  removeMeal(i: number): void {
    this.meals = this.meals.filter((_, x) => x !== i);
  }

  private validate(): boolean {
    const f = this.f;
    const e: Record<string, string> = {};
    const problems: string[] = [];
    if (f.title.trim().length < 5) e['title'] = 'Write a title of 5 to 90 characters.';
    if (f.summary.trim().length < 20) e['summary'] = 'Write a summary of 20 to 300 characters.';
    if (!f.goal) e['goal'] = 'Choose a goal.';
    if (!f.level) e['level'] = 'Choose a level.';
    const int = (v: unknown, min: number, max: number) => Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max;
    if (this.isDiet()) {
      if (!this.meals.length) problems.push('Add at least one meal.');
      this.meals.forEach((m, i) => {
        const label = m.name.trim() || `Meal ${i + 1}`;
        if (m.name.trim().length < 2) problems.push(`Meal ${i + 1} needs a name.`);
        if (m.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time)) problems.push(`${label}: use a time like 08:30.`);
        if (m.calories === null || String(m.calories) === '' || !int(m.calories, 0, 5000)) problems.push(`${label}: calories must be a whole number from 0 to 5000.`);
        for (const [key, max] of [['protein', 500], ['carbs', 800], ['fat', 400]] as const) {
          const v = m[key];
          if (v !== null && String(v) !== '' && !int(v, 0, max)) problems.push(`${label}: ${key} must be 0 to ${max} g.`);
        }
      });
    } else {
      if (!int(f.daysPerWeek, 1, 7)) e['daysPerWeek'] = 'Choose 1 to 7 days a week.';
      if (!this.exercises.length) problems.push('Add at least one exercise.');
      this.exercises.forEach((x, i) => {
        const label = x.name.trim() || `Exercise ${i + 1}`;
        if (x.name.trim().length < 2) problems.push(`Exercise ${i + 1} needs a name.`);
        if (!int(x.sets, 1, 20)) problems.push(`${label}: sets must be 1 to 20.`);
        if (!x.reps.trim()) problems.push(`${label}: write the reps, for example 8-12.`);
        if (x.restSeconds !== null && String(x.restSeconds) !== '' && !int(x.restSeconds, 0, 600)) problems.push(`${label}: rest must be 0 to 600 seconds.`);
      });
    }
    this.errors.set(e);
    this.problems.set(problems);
    return !Object.keys(e).length && !problems.length;
  }

  private body(): Record<string, unknown> {
    const f = this.f;
    const common = { title: f.title.trim(), summary: f.summary.trim(), goal: f.goal, level: f.level };
    const opt = (v: number | null) => (v === null || String(v) === '' ? undefined : Number(v));
    if (this.isDiet()) {
      return {
        ...common,
        diet: f.diet,
        meals: this.meals.map((m) => ({ name: m.name.trim(), time: m.time || '', foods: m.foods, calories: Number(m.calories), protein: opt(m.protein) ?? 0, carbs: opt(m.carbs) ?? 0, fat: opt(m.fat) ?? 0 })),
      };
    }
    return {
      ...common,
      daysPerWeek: Number(f.daysPerWeek),
      exercises: this.exercises.map((x) => ({ day: Number(x.day), name: x.name.trim(), sets: Number(x.sets), reps: x.reps.trim(), restSeconds: opt(x.restSeconds), notes: x.notes.trim() })),
    };
  }

  save(publish: boolean): void {
    if (!this.validate()) return void this.toasts.error('Please check the highlighted fields.');
    const id = this.id();
    let savedId = id;
    type Plan = ExercisePlan | DietPlan;
    const request: Observable<Plan> = id ? this.api.put<Plan>(`${this.base}/${id}`, this.body()) : this.api.post<Plan>(this.base, this.body());
    this.saving.set(publish ? 'publish' : 'draft');
    request
      .pipe(
        tap((p) => (savedId = p._id)),
        switchMap((p) => (publish && p.status !== 'published' ? this.api.put<Plan>(`${this.base}/${p._id}/status`, { status: 'published' }) : of(p))),
      )
      .subscribe({
        next: (p) => {
          this.dirty.set(false);
          this.saving.set(false);
          this.toasts.success(p.status === 'published' ? (publish ? `"${p.title}" is published.` : 'Your changes are live.') : `"${p.title}" is saved as a draft.`);
          this.router.navigateByUrl('/studio/plans');
        },
        error: (err) => {
          this.saving.set(false);
          if (savedId && !id) {
            this.toasts.error(`Saved as a draft, but not published: ${errorMessage(err)}`);
            this.dirty.set(false);
            this.router.navigate(['/studio/plans', this.kind(), savedId], { replaceUrl: true });
            return;
          }
          const fields = fieldErrors(err);
          const known = ['title', 'summary', 'goal', 'level', 'daysPerWeek', 'diet'];
          this.errors.set(fields);
          const other = Object.entries(fields).filter(([k]) => !known.includes(k)).map(([, v]) => v);
          this.problems.set(Object.keys(fields).length ? other : [errorMessage(err, 'The plan could not be saved.')]);
          this.toasts.error(errorMessage(err, 'The plan could not be saved.'));
        },
      });
  }
}
