import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, of, switchMap, tap } from 'rxjs';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { LEVELS, PROGRAM_CATEGORIES } from '../../core/labels';
import { Program } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { ErrorBox, ImagePicker, LabelPipe, Loader, Spinner } from '../../shared/ui';
import { DAYS, ListInput, NoTrainerNote, StatusBadge } from './parts';
import { Dialog } from '../../shared/dialog';
import { UNSAVED_HOST } from '../../shared/unsaved';

interface SessionRow {
  key: number;
  _id?: string;
  week: number;
  day: number;
  title: string;
  focus: string;
  minutes: number | null;
}

let nextKey = 1;

@Component({
  selector: 'app-program-editor-page',
  imports: [FormsModule, RouterLink, Icon, ErrorBox, ImagePicker, LabelPipe, Spinner, ListInput, NoTrainerNote, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: UNSAVED_HOST,
  template: `
    <a routerLink="/studio/programs" class="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><app-icon name="arrow-left" [size]="16" /> My programs</a>

    @if (!id() && auth.has('admin')) {
      <app-no-trainer-note what="Programs" />
    } @else if (loader.loading()) {
      <div class="skeleton h-96"></div>
    } @else if (loader.error()) {
      <app-error [message]="loader.error()!" (retry)="loader.load()" />
    } @else {
      <form (ngSubmit)="save(false)" novalidate>
        <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <h2 class="display text-2xl">{{ id() ? 'Edit program' : 'New program' }}</h2>
            @if (status()) { <app-status [status]="status()!" /> }
          </div>
        </div>

        @if (problems().length) {
          <div class="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            <p class="font-semibold">Please fix these before saving:</p>
            <ul class="mt-1 list-disc pl-5">@for (p of problems(); track $index) { <li>{{ p }}</li> }</ul>
          </div>
        }

        <div class="grid gap-6 lg:grid-cols-3">
          <section class="card-pad space-y-5 lg:col-span-2">
            <h3 class="font-semibold">About the program</h3>
            <div>
              <label class="label" for="title">Title</label>
              <input id="title" name="title" class="input" maxlength="90" [class.invalid]="errors()['title']" [(ngModel)]="f.title" />
              @if (errors()['title']) { <p class="field-error">{{ errors()['title'] }}</p> } @else { <p class="hint">5 to 90 characters.</p> }
            </div>
            <div>
              <label class="label" for="summary">Summary</label>
              <textarea id="summary" name="summary" rows="2" class="input" maxlength="200" [class.invalid]="errors()['summary']" [(ngModel)]="f.summary"></textarea>
              @if (errors()['summary']) { <p class="field-error">{{ errors()['summary'] }}</p> } @else { <p class="hint">Shown on the program card. {{ f.summary.length }} of 200 (at least 20).</p> }
            </div>
            <div>
              <label class="label" for="description">Description</label>
              <textarea id="description" name="description" rows="8" class="input" maxlength="5000" [class.invalid]="errors()['description']" [(ngModel)]="f.description"></textarea>
              @if (errors()['description']) { <p class="field-error">{{ errors()['description'] }}</p> } @else { <p class="hint">Who it is for, how it works, what to expect. {{ f.description.length }} of 5000 (at least 50).</p> }
            </div>
            <div>
              <label class="label" for="goals">What members will achieve</label>
              <app-list-input inputId="goals" placeholder="For example: Squat your body weight" [max]="8" [minLength]="3" [maxLength]="120" [(values)]="f.goals" (valuesChange)="dirty.set(true)" />
            </div>
            <div>
              <label class="label" for="equipment">Equipment needed</label>
              <app-list-input inputId="equipment" placeholder="For example: Barbell" [max]="15" [maxLength]="60" [(values)]="f.equipment" (valuesChange)="dirty.set(true)" />
            </div>
          </section>

          <section class="card-pad h-fit space-y-5">
            <h3 class="font-semibold">Details</h3>
            <div>
              <span class="label">Cover image</span>
              <app-image-picker [(value)]="f.cover" (valueChange)="dirty.set(true)" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="label" for="category">Category</label>
                <select id="category" name="category" class="input" [class.invalid]="errors()['category']" [(ngModel)]="f.category">
                  <option value="" disabled>Choose</option>
                  @for (c of categories; track c) { <option [value]="c">{{ c | label }}</option> }
                </select>
                @if (errors()['category']) { <p class="field-error">{{ errors()['category'] }}</p> }
              </div>
              <div>
                <label class="label" for="level">Level</label>
                <select id="level" name="level" class="input" [class.invalid]="errors()['level']" [(ngModel)]="f.level">
                  <option value="" disabled>Choose</option>
                  @for (l of levels; track l) { <option [value]="l">{{ l | label }}</option> }
                </select>
                @if (errors()['level']) { <p class="field-error">{{ errors()['level'] }}</p> }
              </div>
              <div>
                <label class="label" for="weeks">Weeks</label>
                <input id="weeks" name="weeks" type="number" min="1" max="52" class="input" [class.invalid]="errors()['weeks']" [(ngModel)]="f.weeks" />
                @if (errors()['weeks']) { <p class="field-error">{{ errors()['weeks'] }}</p> }
              </div>
              <div>
                <label class="label" for="spw">Sessions a week</label>
                <input id="spw" name="sessionsPerWeek" type="number" min="1" max="7" class="input" [class.invalid]="errors()['sessionsPerWeek']" [(ngModel)]="f.sessionsPerWeek" />
                @if (errors()['sessionsPerWeek']) { <p class="field-error">{{ errors()['sessionsPerWeek'] }}</p> }
              </div>
            </div>
            <div>
              <label class="label" for="price">Price (PKR)</label>
              <input id="price" name="price" type="number" min="0" max="1000000" class="input" [class.invalid]="errors()['price']" [(ngModel)]="f.price" />
              @if (errors()['price']) { <p class="field-error">{{ errors()['price'] }}</p> } @else { <p class="hint">0 makes it free. With a price, it stays locked until the member pays at the front desk.</p> }
            </div>
          </section>
        </div>

        <!-- Sessions -->
        <section class="card-pad mt-6" aria-labelledby="sessions-title">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 id="sessions-title" class="font-semibold">Sessions <span class="text-sm font-normal text-ink-500">({{ sessions.length }})</span></h3>
              <p class="text-sm text-ink-500">Each session is one workout members tick off. Weeks run from 1 to {{ f.weeks || '?' }}, days from 1 to 7.</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="btn-ghost btn-sm" (click)="sortRows()" [disabled]="sessions.length < 2">Sort by week and day</button>
              <button type="button" class="btn-outline btn-sm" (click)="fillWeeks()"><app-icon name="copy" [size]="14" /> Fill weeks from week 1</button>
              <button type="button" class="btn-dark btn-sm" (click)="addRow()"><app-icon name="plus" [size]="14" /> Add session</button>
            </div>
          </div>
          @if (weekSummary(); as w) { <p class="hint mt-3">{{ w }}</p> }

          <div class="mt-4 space-y-3">
            @for (s of sessions; track s.key; let i = $index; let first = $first; let last = $last) {
              <fieldset class="rounded-xl border p-3" [class]="outside(s) ? 'border-red-300 bg-red-50/50' : 'border-ink-200'">
                <legend class="sr-only">Session {{ i + 1 }}</legend>
                <div class="grid gap-3 sm:grid-cols-12">
                  <div class="sm:col-span-1">
                    <label class="text-xs font-medium text-ink-600" [for]="'s-week-' + s.key">Week</label>
                    <input [id]="'s-week-' + s.key" [name]="'s-week-' + s.key" type="number" min="1" max="52" class="input px-2" [class.invalid]="outside(s)" [(ngModel)]="s.week" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="text-xs font-medium text-ink-600" [for]="'s-day-' + s.key">Day</label>
                    <select [id]="'s-day-' + s.key" [name]="'s-day-' + s.key" class="input" [(ngModel)]="s.day">
                      @for (d of days; track d) { <option [ngValue]="d">Day {{ d }}</option> }
                    </select>
                  </div>
                  <div class="sm:col-span-3">
                    <label class="text-xs font-medium text-ink-600" [for]="'s-title-' + s.key">Title</label>
                    <input [id]="'s-title-' + s.key" [name]="'s-title-' + s.key" class="input" maxlength="80" [(ngModel)]="s.title" placeholder="Squat, bench, row" />
                  </div>
                  <div class="sm:col-span-4">
                    <label class="text-xs font-medium text-ink-600" [for]="'s-focus-' + s.key">Focus <span class="text-ink-500">(optional)</span></label>
                    <input [id]="'s-focus-' + s.key" [name]="'s-focus-' + s.key" class="input" maxlength="200" [(ngModel)]="s.focus" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="text-xs font-medium text-ink-600" [for]="'s-min-' + s.key">Minutes</label>
                    <input [id]="'s-min-' + s.key" [name]="'s-min-' + s.key" type="number" min="5" max="240" class="input px-2" [(ngModel)]="s.minutes" />
                  </div>
                </div>
                <div class="mt-2 flex items-center justify-between">
                  <span class="text-xs text-red-600">{{ outside(s) ? 'This week is after the end of the program.' : '' }}</span>
                  <div class="flex gap-1">
                    <button type="button" class="btn-ghost btn-sm" [disabled]="first" (click)="move(i, -1)" [attr.aria-label]="'Move session ' + (i + 1) + ' up'"><app-icon name="chevron-down" [size]="14" class="rotate-180" /></button>
                    <button type="button" class="btn-ghost btn-sm" [disabled]="last" (click)="move(i, 1)" [attr.aria-label]="'Move session ' + (i + 1) + ' down'"><app-icon name="chevron-down" [size]="14" /></button>
                    <button type="button" class="btn-ghost btn-sm text-red-600" (click)="removeRow(i)" [attr.aria-label]="'Remove session ' + (i + 1)"><app-icon name="trash" [size]="14" /></button>
                  </div>
                </div>
              </fieldset>
            } @empty {
              <p class="rounded-xl border border-dashed border-ink-300 p-6 text-center text-sm text-ink-500">No sessions yet. Add the sessions for week 1, then use "Fill weeks from week 1" to repeat them.</p>
            }
          </div>
        </section>

        <div class="sticky bottom-0 mt-6 flex flex-wrap justify-end gap-2 border-t border-ink-200 bg-ink-50/95 py-4 backdrop-blur">
          <a routerLink="/studio/programs" class="btn-ghost">Cancel</a>
          <button type="submit" class="btn-outline" [disabled]="saving()">
            @if (saving() === 'draft') { <app-spinner [size]="14" /> }
            {{ status() === 'published' ? 'Save changes' : 'Save as draft' }}
          </button>
          @if (status() !== 'published' && status() !== 'hidden') {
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
export class ProgramEditorPage implements OnInit {
  /** True once something was typed and not yet saved. */
  readonly dirty = signal(false);
  private dialog = inject(Dialog);
  private api = inject(Api);
  private router = inject(Router);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);
  readonly id = input<string>();
  readonly categories = PROGRAM_CATEGORIES;
  readonly levels = LEVELS;
  readonly days = DAYS;

  f = {
    title: '',
    summary: '',
    description: '',
    category: '',
    level: '',
    weeks: 4 as number | null,
    sessionsPerWeek: 3 as number | null,
    price: 0 as number | null,
    cover: null as string | null,
    goals: [] as string[],
    equipment: [] as string[],
  };
  sessions: SessionRow[] = [];
  readonly status = signal<Program['status'] | null>(null);
  readonly saving = signal<false | 'draft' | 'publish'>(false);
  readonly errors = signal<Record<string, string>>({});
  readonly problems = signal<string[]>([]);
  readonly loader = new Loader<Program | null>(() => {
    const id = this.id();
    if (!id) return of(null);
    return this.api.get<Program>(`/programs/${id}`).pipe(tap((p) => this.fill(p)));
  });

  ngOnInit(): void {
    this.loader.load();
  }

  private fill(p: Program): void {
    this.f = {
      title: p.title,
      summary: p.summary,
      description: p.description || '',
      category: p.category,
      level: p.level,
      weeks: p.weeks,
      sessionsPerWeek: p.sessionsPerWeek,
      price: p.price,
      cover: p.cover || null,
      goals: [...(p.goals || [])],
      equipment: [...(p.equipment || [])],
    };
    this.sessions = (p.sessions || []).map((s) => ({ key: nextKey++, _id: s._id, week: s.week, day: s.day, title: s.title, focus: s.focus || '', minutes: s.minutes ?? 45 }));
    this.status.set(p.status);
  }

  outside(s: SessionRow): boolean {
    return !!this.f.weeks && Number(s.week) > Number(this.f.weeks);
  }

  weekSummary(): string {
    const spw = Number(this.f.sessionsPerWeek);
    if (!this.sessions.length || !spw) return '';
    const counts = new Map<number, number>();
    for (const s of this.sessions) counts.set(Number(s.week), (counts.get(Number(s.week)) || 0) + 1);
    const off = [...counts.entries()].filter(([, n]) => n !== spw).map(([w]) => w).sort((a, b) => a - b);
    const missing = Array.from({ length: Number(this.f.weeks) || 0 }, (_, i) => i + 1).filter((w) => !counts.has(w));
    const parts: string[] = [];
    if (missing.length) parts.push(`Weeks with no sessions yet: ${missing.slice(0, 10).join(', ')}${missing.length > 10 ? '...' : ''}.`);
    if (off.length) parts.push(`Weeks that do not have ${spw} sessions: ${off.slice(0, 10).join(', ')}${off.length > 10 ? '...' : ''}.`);
    return parts.join(' ');
  }

  addRow(): void {
    this.dirty.set(true);
    const last = this.sessions[this.sessions.length - 1];
    const week = last ? last.week : 1;
    const day = last ? Math.min(7, Number(last.day) + 2) : 1;
    this.sessions = [...this.sessions, { key: nextKey++, week, day, title: '', focus: '', minutes: 45 }];
  }

  removeRow(i: number): void {
    this.dirty.set(true);
    this.sessions = this.sessions.filter((_, x) => x !== i);
  }

  move(i: number, by: number): void {
    this.dirty.set(true);
    const list = [...this.sessions];
    [list[i], list[i + by]] = [list[i + by], list[i]];
    this.sessions = list;
  }

  sortRows(): void {
    this.dirty.set(true);
    this.sessions = [...this.sessions].sort((a, b) => a.week - b.week || a.day - b.day);
  }

  async fillWeeks(): Promise<void> {
    const weeks = Number(this.f.weeks);
    const week1 = this.sessions.filter((s) => Number(s.week) === 1);
    if (!week1.length) return this.toasts.error('Add the sessions for week 1 first.');
    if (!weeks || weeks < 2) return this.toasts.error('Set the program to 2 or more weeks first.');
    const others = this.sessions.filter((s) => Number(s.week) !== 1);
    if (others.length && !await this.dialog.ask(`Replace the ${others.length} sessions in weeks 2 to ${weeks} with copies of week 1? Members who ticked off those sessions will lose that progress.`)) return;
    const copies: SessionRow[] = [];
    for (let w = 2; w <= weeks; w++) for (const s of week1) copies.push({ ...s, key: nextKey++, _id: undefined, week: w });
    this.sessions = [...week1, ...copies];
    this.dirty.set(true);
    this.toasts.success(`Week 1 was copied into weeks 2 to ${weeks}.`);
  }

  private validate(publish: boolean): boolean {
    const f = this.f;
    const e: Record<string, string> = {};
    const problems: string[] = [];
    if (f.title.trim().length < 5) e['title'] = 'Write a title of 5 to 90 characters.';
    if (f.summary.trim().length < 20) e['summary'] = 'Write a summary of 20 to 200 characters.';
    if (f.description.trim().length < 50) e['description'] = 'Write a description of 50 to 5000 characters.';
    if (!f.category) e['category'] = 'Choose a category.';
    if (!f.level) e['level'] = 'Choose a level.';
    const weeks = Number(f.weeks);
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52) e['weeks'] = 'Choose 1 to 52 weeks.';
    const spw = Number(f.sessionsPerWeek);
    if (!Number.isInteger(spw) || spw < 1 || spw > 7) e['sessionsPerWeek'] = 'Choose 1 to 7.';
    const price = Number(f.price || 0);
    if (!Number.isInteger(price) || price < 0 || price > 1000000) e['price'] = 'Enter a whole price from 0 upwards.';
    this.sessions.forEach((s, i) => {
      const n = `Session ${i + 1}`;
      if (!s.title || s.title.trim().length < 2) problems.push(`${n} needs a title.`);
      const w = Number(s.week);
      if (!Number.isInteger(w) || w < 1 || w > 52) problems.push(`${n} needs a week from 1 to 52.`);
      else if (!e['weeks'] && w > weeks) problems.push(`"${s.title || n}" is in week ${w}, but the program has ${weeks} weeks.`);
      if (s.minutes !== null && s.minutes !== undefined && String(s.minutes) !== '' && (Number(s.minutes) < 5 || Number(s.minutes) > 240)) problems.push(`${n}: minutes must be 5 to 240.`);
    });
    if ((publish || this.status() === 'published') && !this.sessions.length) problems.push('Add at least one session before publishing.');
    this.errors.set(e);
    this.problems.set(problems);
    return !Object.keys(e).length && !problems.length;
  }

  save(publish: boolean): void {
    if (!this.validate(publish)) return void this.toasts.error('Please check the highlighted fields.');
    const f = this.f;
    const body = {
      title: f.title.trim(),
      summary: f.summary.trim(),
      description: f.description.trim(),
      category: f.category,
      level: f.level,
      weeks: Number(f.weeks),
      sessionsPerWeek: Number(f.sessionsPerWeek),
      price: Number(f.price || 0),
      cover: f.cover,
      goals: f.goals,
      equipment: f.equipment,
      sessions: this.sessions.map((s) => {
        const row: Record<string, unknown> = { week: Number(s.week), day: Number(s.day), title: s.title.trim(), focus: s.focus.trim() };
        if (s._id) row['_id'] = s._id;
        if (s.minutes !== null && String(s.minutes) !== '') row['minutes'] = Number(s.minutes);
        return row;
      }),
    };
    const id = this.id();
    let savedId = id;
    const request: Observable<Program> = id ? this.api.put<Program>(`/programs/${id}`, body) : this.api.post<Program>('/programs', body);
    this.saving.set(publish ? 'publish' : 'draft');
    request
      .pipe(
        tap((p) => (savedId = p._id)),
        switchMap((p) => (publish && p.status !== 'published' ? this.api.put<Program>(`/programs/${p._id}/status`, { status: 'published' }) : of(p))),
      )
      .subscribe({
        next: (p) => {
          this.dirty.set(false);
          this.saving.set(false);
          this.toasts.success(p.status === 'published' ? (publish ? `"${p.title}" is published.` : 'Your changes are live.') : `"${p.title}" is saved as a draft.`);
          this.router.navigateByUrl('/studio/programs');
        },
        error: (err) => {
          this.saving.set(false);
          if (savedId && !id) {
            // The new program was saved; only publishing failed. Continue on its edit page.
            this.toasts.error(`Saved as a draft, but not published: ${errorMessage(err)}`);
            this.dirty.set(false);
            this.router.navigate(['/studio/programs', savedId], { replaceUrl: true });
            return;
          }
          const fields = fieldErrors(err);
          const known = ['title', 'summary', 'description', 'category', 'level', 'weeks', 'sessionsPerWeek', 'price', 'cover'];
          const other = Object.entries(fields).filter(([k]) => !known.includes(k)).map(([, v]) => v);
          this.errors.set(fields);
          this.problems.set(Object.keys(fields).length ? other : [errorMessage(err, 'The program could not be saved.')]);
          this.toasts.error(errorMessage(err, 'The program could not be saved.'));
        },
      });
  }
}
