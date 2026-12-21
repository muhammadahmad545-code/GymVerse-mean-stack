import { Reveal } from '../../shared/motion';
import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Paged, Post } from '../../core/models';
import { PostCard, coverTone } from '../../shared/cards';
import { Loader, UI } from '../../shared/ui';

@Component({
  selector: 'app-blog-list-page',
  imports: [Reveal, FormsModule, RouterLink, DatePipe, PostCard, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head eyebrow="Blog" title="Training notes" text="Articles from our trainers and the gym team on training, food, recovery and staying with it." />

    <div class="page py-10">
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-wrap gap-2" role="group" aria-label="Category">
          <button type="button" class="chip" [class.active]="!category()" [attr.aria-pressed]="!category()" (click)="go({ category: null })">All</button>
          @for (c of categories.data() || []; track c) {
            <button type="button" class="chip" [class.active]="category() === c" [attr.aria-pressed]="category() === c" (click)="go({ category: c })">{{ c | label }}</button>
          }
        </div>
        <div class="relative lg:w-80">
          <label for="blog-search" class="sr-only">Search articles</label>
          <app-icon name="search" [size]="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input id="blog-search" type="search" class="input pl-9" placeholder="Search articles" [ngModel]="search()" (ngModelChange)="typed($event)" maxlength="80" />
        </div>
      </div>

      @if (tag()) {
        <p class="mt-4 flex items-center gap-2 text-sm text-ink-600">
          Tagged
          <span class="badge-brand">#{{ tag() }}</span>
          <button type="button" class="btn-ghost btn-sm" (click)="go({ tag: null })" aria-label="Remove tag filter"><app-icon name="x" [size]="14" /> Clear</button>
        </p>
      }

      <div class="mt-8">
        @if (list.loading() && !list.data()) {
          <app-skeleton-grid [count]="6" />
        } @else if (list.error()) {
          <app-error [message]="list.error()!" (retry)="list.load()" />
        } @else if (list.data(); as res) {
          <div [class.opacity-60]="list.loading()">
            @if (featured(); as f) {
              <a [routerLink]="['/blog', f.slug]" class="card group mb-8 grid overflow-hidden transition hover:shadow-md md:grid-cols-2">
                <div class="h-56 overflow-hidden md:h-full md:min-h-[20rem]" [class]="f.cover ? '' : tone(f.category)">
                  @if (f.cover) {
                    <img [src]="f.cover | img" alt="" class="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                  } @else {
                    <div class="flex h-full items-end p-8"><span class="display text-5xl leading-none text-white/90">{{ f.category | label }}</span></div>
                  }
                </div>
                <div class="flex flex-col justify-center p-6 sm:p-10">
                  <p class="eyebrow">Latest · {{ f.category | label }}</p>
                  <h2 class="display-i mt-3 text-3xl leading-tight group-hover:text-brand-700 sm:text-4xl">{{ f.title }}</h2>
                  <p class="mt-3 text-ink-600">{{ f.excerpt }}</p>
                  <div class="mt-6 flex flex-wrap items-center gap-3 text-sm text-ink-500">
                    <app-avatar [name]="f.author.name" [image]="f.author.avatar" [size]="28" />
                    <span class="font-medium text-ink-700">{{ f.author.name }}</span>
                    <span aria-hidden="true">·</span>
                    <span>{{ f.publishedAt | date: 'd MMM y' }}</span>
                    <span aria-hidden="true">·</span>
                    <span>{{ f.readMinutes }} min read</span>
                  </div>
                </div>
              </a>
            }
            <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              @for (p of rest(); track p._id; let i = $index) {
                <app-post-card [post]="p" [appReveal]="(i % 3) * 90" />
              }
            </div>
          </div>
          @if (!res.items.length) {
            <div class="card">
              <app-empty icon="newspaper" [title]="filtered() ? 'No articles match' : 'No articles yet'" [text]="filtered() ? 'Try another category or clear your search.' : 'Our trainers have not published anything yet.'">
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
export class BlogListPage implements OnInit, OnDestroy {
  private api = inject(Api);
  private router = inject(Router);

  readonly q = input<string>();
  readonly category = input<string>();
  readonly tag = input<string>();
  readonly page = input<string>();

  readonly search = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  readonly categories = new Loader(() => this.api.get<string[]>('/blog/categories'));
  readonly query = computed(() => ({ q: this.q(), category: this.category(), tag: this.tag(), page: this.page(), limit: 9 }));
  readonly list = new Loader<Paged<Post>>(() => this.api.page<Post>('/blog', this.query()));
  readonly filtered = computed(() => !!(this.q() || this.category() || this.tag()));

  /** The newest post on the first page is shown large. */
  readonly featured = computed(() => {
    const res = this.list.data();
    return res && res.meta.page === 1 && res.items.length ? res.items[0] : null;
  });
  readonly rest = computed(() => {
    const items = this.list.data()?.items || [];
    return this.featured() ? items.slice(1) : items;
  });

  constructor() {
    effect(() => {
      this.query();
      untracked(() => this.list.load(true));
    });
    effect(() => {
      const q = this.q() || '';
      untracked(() => this.search.set(q));
    });
  }

  ngOnInit(): void {
    this.categories.load();
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }

  tone(category: string): string {
    return coverTone(category);
  }

  typed(text: string): void {
    this.search.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.go({ q: text.trim() || null }), 300);
  }

  go(params: Record<string, string | number | null>, resetPage = true): void {
    this.router.navigate([], { queryParams: resetPage ? { ...params, page: null } : params, queryParamsHandling: 'merge' });
  }

  clear(): void {
    this.search.set('');
    this.router.navigate([], { queryParams: {} });
  }
}
