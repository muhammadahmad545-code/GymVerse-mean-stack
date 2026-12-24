import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, OnInit, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { GalleryPhoto, Paged } from '../../core/models';
import { Loader, UI } from '../../shared/ui';

@Component({
  selector: 'app-gallery-page',
  imports: [RouterLink, DatePipe, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <app-page-head shot="rings" at="50% 25%" title="Inside the gym" text="Photos of the floor, the kit, our classes and events, added by our trainers and the gym team.">
      @if (auth.has('trainer', 'admin')) {
        <a routerLink="/studio/gallery" class="btn-primary"><app-icon name="upload" [size]="16" /> Add photos</a>
      }
    </app-page-head>

    <div class="page py-10">
      <div class="flex flex-wrap gap-2" role="group" aria-label="Category">
        <button type="button" class="chip" [class.active]="!category()" [attr.aria-pressed]="!category()" (click)="go({ category: null })">All</button>
        @for (c of categories.data() || []; track c) {
          <button type="button" class="chip" [class.active]="category() === c" [attr.aria-pressed]="category() === c" (click)="go({ category: c })">{{ c | label }}</button>
        }
      </div>

      <div class="mt-8">
        @if (list.loading() && !list.data()) {
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading">
            @for (i of [1, 2, 3, 4, 5, 6, 7, 8]; track i) {
              <div class="skeleton aspect-square"></div>
            }
          </div>
        } @else if (list.error()) {
          <app-error [message]="list.error()!" (retry)="list.load()" />
        } @else if (list.data(); as res) {
          @if (res.items.length) {
            <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" [class.opacity-60]="list.loading()">
              @for (photo of res.items; track photo._id; let i = $index) {
                <li>
                  <button type="button" class="group relative block aspect-square w-full overflow-hidden rounded-xl bg-ink-200" (click)="open(i, $event)" [attr.aria-label]="'View photo: ' + photo.caption">
                    <img [src]="photo.image | img" [alt]="photo.caption" class="h-full w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" />
                    <span class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/80 to-transparent p-3 text-left text-xs font-medium text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                      {{ photo.caption }}
                    </span>
                  </button>
                </li>
              }
            </ul>
          } @else {
            <div class="card">
              <app-empty
                icon="image"
                [title]="category() ? 'No ' + (category() | label).toLowerCase() + ' photos yet' : 'No photos yet'"
                [text]="category() ? 'Try another category.' : 'Our trainers and the gym team have not added photos yet.'"
              >
                @if (category()) {
                  <button type="button" class="btn-outline btn-sm" (click)="go({ category: null })">Show all photos</button>
                }
                @if (auth.has('trainer', 'admin')) {
                  <a routerLink="/studio/gallery" class="btn-primary btn-sm">Add photos</a>
                }
              </app-empty>
            </div>
          }
          <app-pager [meta]="res.meta" (go)="go({ page: $event > 1 ? $event : null }, false)" />
        }
      </div>
    </div>

    <!-- Lightbox -->
    @if (current(); as photo) {
      <div class="fixed inset-0 z-50 flex flex-col bg-ink-950/95" role="dialog" aria-modal="true" [attr.aria-label]="photo.caption" tabindex="-1" (click)="backdrop($event)" (keydown.escape)="close()">
        <div class="flex items-center justify-between gap-4 p-4 text-sm text-ink-300">
          <span>{{ index()! + 1 }} of {{ items().length }}</span>
          <button #closeButton type="button" class="rounded-full p-2 text-white hover:bg-paper/10" (click)="close()" aria-label="Close"><app-icon name="x" [size]="24" /></button>
        </div>
        <div class="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-16">
          <img [src]="photo.image | img" [alt]="photo.caption" class="max-h-full max-w-full rounded-lg object-contain" />
          @if (items().length > 1) {
            <button type="button" class="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-paper/10 p-3 text-white hover:bg-paper/20 sm:left-4" (click)="move(-1, $event)" aria-label="Previous photo">
              <app-icon name="chevron-left" [size]="24" />
            </button>
            <button type="button" class="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-paper/10 p-3 text-white hover:bg-paper/20 sm:right-4" (click)="move(1, $event)" aria-label="Next photo">
              <app-icon name="chevron-right" [size]="24" />
            </button>
          }
        </div>
        <div class="p-4 text-center" data-keep>
          <p class="font-medium text-white">{{ photo.caption }}</p>
          <p class="mt-1 text-xs text-ink-500">
            {{ photo.category | label }}
            @if (photo.uploadedBy) {
              · by {{ photo.uploadedBy.name }}
            }
            · {{ photo.createdAt | date: 'd MMM y' }}
          </p>
        </div>
      </div>
    }
  `,
})
export class GalleryPage implements OnInit, OnDestroy {
  private api = inject(Api);
  private router = inject(Router);
  readonly auth = inject(Auth);

  readonly category = input<string>();
  readonly page = input<string>();

  readonly categories = new Loader(() => this.api.get<string[]>('/gallery/categories'));
  readonly query = computed(() => ({ category: this.category(), page: this.page(), limit: 24 }));
  readonly list = new Loader<Paged<GalleryPhoto>>(() => this.api.page<GalleryPhoto>('/gallery', this.query()));
  readonly items = computed(() => this.list.data()?.items || []);

  readonly index = signal<number | null>(null);
  readonly current = computed(() => {
    const i = this.index();
    return i === null ? null : (this.items()[i] ?? null);
  });
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  private opener: HTMLElement | null = null;

  constructor() {
    effect(() => {
      this.query();
      untracked(() => {
        this.close();
        this.list.load(true);
      });
    });
    // Move focus into the lightbox when it opens.
    effect(() => this.closeButton()?.nativeElement.focus());
  }

  ngOnInit(): void {
    this.categories.load();
  }

  ngOnDestroy(): void {
    document.body.style.overflow = '';
  }

  go(params: Record<string, string | number | null>, resetPage = true): void {
    this.router.navigate([], { queryParams: resetPage ? { ...params, page: null } : params, queryParamsHandling: 'merge' });
  }

  open(i: number, event: Event): void {
    this.opener = event.currentTarget as HTMLElement;
    this.index.set(i);
    document.body.style.overflow = 'hidden';
  }

  close(): void {
    if (this.index() === null) return;
    this.index.set(null);
    document.body.style.overflow = '';
    this.opener?.focus();
    this.opener = null;
  }

  /** A click on the dark area around the photo closes it; Escape does the same from the keyboard. */
  backdrop(event: Event): void {
    if (!(event.target as Element).closest('img, button, [data-keep]')) this.close();
  }

  move(step: number, event?: Event): void {
    event?.stopPropagation();
    const n = this.items().length;
    const i = this.index();
    if (i === null || !n) return;
    this.index.set((i + step + n) % n);
  }

  onKey(event: KeyboardEvent): void {
    if (this.index() === null) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.move(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.move(-1);
    } else if (event.key === 'Tab') {
      // Keep keyboard focus inside the lightbox.
      const buttons = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] button'));
      if (!buttons.length) return;
      const at = buttons.indexOf(document.activeElement as HTMLElement);
      const next = event.shiftKey ? (at <= 0 ? buttons.length - 1 : at - 1) : at === -1 || at === buttons.length - 1 ? 0 : at + 1;
      event.preventDefault();
      buttons[next].focus();
    }
  }
}
