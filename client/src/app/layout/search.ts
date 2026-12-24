import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, filter, forkJoin, map, of, switchMap } from 'rxjs';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { label } from '../core/labels';
import { Post, Program, Trainer } from '../core/models';
import { Icon } from '../shared/icon';
import { SearchBox } from './search-box';

interface Hit {
  group: string;
  title: string;
  note: string;
  path: string;
}

const PAGES: [title: string, path: string, words: string][] = [
  ['Programs', '/programs', 'training plan weeks strength hiit enroll'],
  ['Trainers', '/trainers', 'coach coaches personal training'],
  ['Workout plans', '/exercise-plans', 'exercise sets reps routine'],
  ['Diet plans', '/diet-plans', 'food meals nutrition calories'],
  ['Memberships', '/memberships', 'price fees join plan cost'],
  ['Plate calculator', '/plate-calculator', 'weight barbell kg load'],
  ['Blog', '/blog', 'articles notes advice'],
  ['Contact', '/contact', 'address map hours message phone'],
  ['About the gym', '/about', 'story who we are'],
  ['Become a trainer', '/become-a-trainer', 'apply job coach'],
];

/** Search the whole site from anywhere: pages, programs, trainers and articles. Arrow keys and Enter work. */
@Component({
  selector: 'app-search',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #box class="search-box" aria-label="Search GymVerse" (cancel)="$event.preventDefault(); search.hide()">
      <div class="search-top">
        <app-icon name="search" [size]="20" />
        <input
          #field
          type="search"
          role="combobox"
          aria-controls="search-results"
          aria-expanded="true"
          [attr.aria-activedescendant]="hits().length ? 'hit-' + active() : null"
          aria-label="Search programs, trainers, articles and pages"
          placeholder="Search programs, trainers, pages"
          autocomplete="off"
          maxlength="80"
          [value]="term()"
          (input)="typed(field.value)"
          (keydown)="keys($event)"
        />
        <button type="button" class="search-close" (click)="search.hide()">Esc</button>
      </div>
      <div id="search-results" role="listbox" class="search-list">
        @for (h of hits(); track h.path; let i = $index) {
          @if (i === 0 || hits()[i - 1].group !== h.group) {
            <p class="kicker search-group" role="presentation">{{ h.group }}</p>
          }
          <button type="button" role="option" [id]="'hit-' + i" class="search-hit" [class.on]="active() === i" [attr.aria-selected]="active() === i" tabindex="-1" (pointermove)="active.set(i)" (click)="go(h)">
            <span class="min-w-0 flex-1">
              <span class="block truncate font-semibold">{{ h.title }}</span>
              @if (h.note) {
                <span class="block truncate text-xs opacity-70">{{ h.note }}</span>
              }
            </span>
            <app-icon name="arrow-right" [size]="16" />
          </button>
        } @empty {
          <p class="px-5 py-8 text-center text-sm text-ink-600">
            {{ searching() ? 'Searching…' : 'Nothing matches “' + term() + '”. Try a kind of training, such as strength or yoga.' }}
          </p>
        }
      </div>
    </dialog>
  `,
})
export class Search {
  readonly search = inject(SearchBox);
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  readonly term = signal('');
  readonly active = signal(0);

  private readonly found = toSignal(
    toObservable(this.term).pipe(
      map((t) => t.trim()),
      debounceTime(220),
      distinctUntilChanged(),
      switchMap((q) =>
        q.length < 2
          ? of({ q, hits: [] as Hit[] })
          : forkJoin([
              this.api.page<Program>('/programs', { q, limit: 4 }).pipe(map((r) => r.items), catchError(() => of([]))),
              this.api.page<Trainer>('/trainers', { q, limit: 3 }).pipe(map((r) => r.items), catchError(() => of([]))),
              this.api.page<Post>('/blog', { q, limit: 3 }).pipe(map((r) => r.items), catchError(() => of([]))),
            ]).pipe(
              map(([programs, trainers, posts]) => ({
                q,
                hits: [
                  ...programs.map((p) => ({ group: 'Programs', title: p.title, note: `${label(p.category)}, ${p.weeks} weeks`, path: `/programs/${p._id}` })),
                  ...trainers.map((t) => ({ group: 'Trainers', title: t.user.name, note: t.headline, path: `/trainers/${t._id}` })),
                  ...posts.map((p) => ({ group: 'Articles', title: p.title, note: label(p.category), path: `/blog/${p.slug}` })),
                ],
              })),
            ),
      ),
    ),
    { initialValue: { q: '', hits: [] as Hit[] } },
  );

  readonly searching = computed(() => this.term().trim().length >= 2 && this.found().q.toLowerCase() !== this.term().trim().toLowerCase());

  readonly hits = computed<Hit[]>(() => {
    const q = this.term().trim().toLowerCase();
    const mine: [string, string, string][] = this.auth.signedIn() ? [['My dashboard', '/dashboard', 'membership progress saved messages']] : [['Sign in', '/auth/login', 'account login']];
    const pages = [...PAGES, ...mine]
      .filter(([title, , words]) => !q || `${title} ${words}`.toLowerCase().includes(q))
      .slice(0, q ? 5 : 11)
      .map(([title, path]) => ({ group: 'Pages', title, note: '', path }));
    // Results for what was typed a moment ago are dropped, so the list never answers the wrong question.
    const found = this.found().q.toLowerCase() === q ? this.found().hits : [];
    return [...found, ...pages];
  });

  constructor() {
    // A click on the dimmed page beside the box closes it (Escape does the same from the keyboard).
    afterNextRender(() => {
      const dialog = this.box().nativeElement;
      dialog.addEventListener('click', (e) => e.target === dialog && this.search.hide());
    });
    effect(() => {
      const open = this.search.open();
      const dialog = this.box().nativeElement;
      if (open && !dialog.open) {
        this.term.set('');
        this.active.set(0);
        this.field().nativeElement.value = '';
        dialog.showModal();
        this.field().nativeElement.focus();
      } else if (!open && dialog.open) dialog.close();
    });
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.search.hide());
  }

  typed(value: string): void {
    this.term.set(value);
    this.active.set(0);
  }

  keys(e: KeyboardEvent): void {
    const n = this.hits().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!n) return;
      this.active.set((this.active() + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
      document.getElementById(`hit-${this.active()}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const hit = this.hits()[this.active()];
      if (hit) this.go(hit);
    }
  }

  go(hit: Hit): void {
    this.search.hide();
    void this.router.navigateByUrl(hit.path);
  }
}
