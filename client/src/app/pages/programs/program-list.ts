import { FilterSheet } from '../../shared/filter-sheet';
import { Reveal } from '../../shared/motion';
import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api } from '../../core/api';
import { Paged, Program } from '../../core/models';
import { ProgramCard } from '../../shared/cards';
import { Loader, UI } from '../../shared/ui';

const SORTS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'rating', label: 'Top rated' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];

@Component({
  selector: 'app-program-list-page',
  imports: [FilterSheet, Reveal, FormsModule, ProgramCard, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head shot="dead" at="50% 38%" title="Training programs" text="Week-by-week programs written by our trainers. Enroll, then tick off each session as you go." />

    <div class="page py-10">
      <!-- Filters -->
      <div class="filter-bar card-pad space-y-4">
        <div class="relative min-w-0 flex-1">
          <label for="program-search" class="sr-only">Search programs</label>
          <app-icon name="search" [size]="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <input id="program-search" type="search" class="input pl-9" placeholder="Search by title or summary" [ngModel]="search()" (ngModelChange)="typed($event)" maxlength="80" />
        </div>
        <app-filter-sheet [active]="(level() ? 1 : 0) + (category() ? 1 : 0) + (free() === 'true' ? 1 : 0)">
          <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="program-level" class="sr-only">Level</label>
            <select id="program-level" class="input" [ngModel]="level() || ''" (ngModelChange)="go({ level: $event || null })">
              <option value="">All levels</option>
              @for (l of options.data()?.levels || []; track l) {
                <option [value]="l">{{ l | label }}</option>
              }
            </select>
          </div>
          <div>
            <label for="program-sort" class="sr-only">Sort by</label>
            <select id="program-sort" class="input" [ngModel]="sort() || 'popular'" (ngModelChange)="go({ sort: $event === 'popular' ? null : $event })">
              @for (s of sorts; track s.value) {
                <option [value]="s.value">{{ s.label }}</option>
              }
            </select>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="chip" [class.active]="!category()" [attr.aria-pressed]="!category()" (click)="go({ category: null })">All</button>
          @for (c of chips(); track c) {
            <button type="button" class="chip" [class.active]="category() === c" [attr.aria-pressed]="category() === c" (click)="go({ category: c })">{{ c | label }}</button>
          }
          <label class="ml-auto inline-flex cursor-pointer items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" class="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500" [checked]="free() === 'true'" (change)="go({ free: $any($event.target).checked ? 'true' : null })" />
            Free programs only
          </label>
        </div>
        </app-filter-sheet>
      </div>


      <!-- Results -->
      <div class="mt-8">
        @if (list.data(); as res) {
          <p class="mb-4 text-sm text-ink-500" aria-live="polite">{{ res.meta.total }} {{ res.meta.total === 1 ? 'program' : 'programs' }}</p>
        }
        @if (list.loading() && !list.data()) {
          <app-skeleton-grid />
        } @else if (list.error()) {
          <app-error [message]="list.error()!" (retry)="list.load()" />
        } @else if (list.data(); as res) {
          <h2 class="sr-only">Programs</h2>
          <div class="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3" [class.opacity-60]="list.loading()">
            @for (p of res.items; track p._id; let i = $index) {
              <app-program-card [program]="p" [appReveal]="(i % 3) * 90" />
            }
          </div>
          @if (!res.items.length) {
            <div class="card">
              <app-empty icon="search" [title]="filtered() ? 'No programs match' : 'No programs yet'" [text]="filtered() ? 'Try another category or level, or clear your search.' : 'Our trainers have not published a program yet. Please check back soon.'">
                @if (filtered()) {
                  <button type="button" class="btn-outline btn-sm" (click)="clear()">Clear filters</button>
                }
              </app-empty>
            </div>
          }
          <app-pager [meta]="res.meta" (go)="go({ page: $event > 1 ? $event : null }, false)" />
        }
      </div>
    </div>
  `,
})
export class ProgramListPage implements OnInit, OnDestroy {
  private api = inject(Api);
  private router = inject(Router);

  // Query string values, bound by the router.
  readonly q = input<string>();
  readonly category = input<string>();
  readonly level = input<string>();
  readonly free = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  readonly sorts = SORTS;
  readonly search = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  readonly options = new Loader(() => this.api.get<{ categories: string[]; levels: string[] }>('/programs/options'));
  /** Category chips. "Beginner" is left out because the level menu next to them already covers it. */
  readonly chips = computed(() => (this.options.data()?.categories || []).filter((c) => c !== 'beginner'));
  readonly query = computed(() => ({
    q: this.q(),
    category: this.category(),
    level: this.level(),
    free: this.free() === 'true' ? 'true' : null,
    sort: this.sort(),
    page: this.page(),
    limit: 12,
  }));
  readonly list = new Loader<Paged<Program>>(() => this.api.page<Program>('/programs', this.query()));
  readonly filtered = computed(() => !!(this.q() || this.category() || this.level() || this.free()));

  constructor() {
    effect(() => {
      this.query();
      untracked(() => this.list.load(true));
    });
    effect(() => {
      const q = this.q() || '';
      // Only when the address really differs, so a space being typed is not taken away.
      untracked(() => q !== this.search().trim() && this.search.set(q));
    });
  }

  ngOnInit(): void {
    this.options.load();
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }

  typed(text: string): void {
    this.search.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.go({ q: text.trim() || null }), 300);
  }

  /** Updates the query string; changing a filter goes back to page 1. */
  go(params: Record<string, string | number | null>, resetPage = true): void {
    this.router.navigate([], { queryParams: resetPage ? { ...params, page: null } : params, queryParamsHandling: 'merge' });
  }

  clear(): void {
    clearTimeout(this.timer);
    this.search.set('');
    this.router.navigate([], { queryParams: {} });
  }
}
