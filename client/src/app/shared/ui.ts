import { ChangeDetectionStrategy, Component, computed, inject, input, model, output, signal } from '@angular/core';
import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Observable, Subscription } from 'rxjs';
import { Api, errorMessage } from '../core/api';
import { initials, label, money, timeAgo } from '../core/labels';
import { PageMeta } from '../core/models';
import { Toasts } from '../core/toast';
import { Icon } from './icon';
import { Shot, ShotName, Sparks } from './scenery';
import { Plate, PlateColor } from './plate';

/* ---------- Pipes ---------- */

@Pipe({ name: 'label' })
export class LabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return label(value);
  }
}

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(value: number | null | undefined, currency = 'PKR'): string {
    return money(value, currency);
  }
}

@Pipe({ name: 'ago' })
export class AgoPipe implements PipeTransform {
  transform(value: string | Date | null | undefined): string {
    return timeAgo(value);
  }
}

@Pipe({ name: 'img' })
export class ImgPipe implements PipeTransform {
  private api = inject(Api);
  transform(id: string | null | undefined): string | null {
    return this.api.imageUrl(id);
  }
}

/** A privacy-friendly YouTube embed address for a video id. */
@Pipe({ name: 'youtube' })
export class YoutubePipe implements PipeTransform {
  private sanitizer = inject(DomSanitizer);
  transform(id: string): SafeResourceUrl {
    const clean = /^[\w-]{11}$/.test(id) ? id : '';
    return this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${clean}`);
  }
}

/* ---------- Loading state helper ---------- */

/**
 * Holds the state of one request: loading, ready or failed, with the data or the error message.
 * `load()` can be called again to retry or refresh.
 */
export class Loader<T> {
  readonly data = signal<T | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  /** The request in flight. A newer load cancels it, so a slow old answer can never replace a newer one. */
  private pending?: Subscription;

  constructor(private source: () => Observable<T>) {}

  load(keepData = false): void {
    this.pending?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    if (!keepData) this.data.set(null);
    this.pending = this.source().subscribe({
      next: (value) => {
        this.data.set(value);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err, 'This could not be loaded.'));
        this.loading.set(false);
      },
    });
  }
}

/* ---------- Components ---------- */

@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="inline-block animate-spin align-[-0.15em]" [style.width.px]="size()" [style.height.px]="size()" role="status" aria-label="Loading">
    <svg viewBox="0 0 24 24" class="h-full w-full" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="15.9 4" />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </svg>
  </span>`,
})
export class Spinner {
  readonly size = input(18);
}

/** Grey placeholder cards while a list loads. */
@Component({
  selector: 'app-skeleton-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
    @for (i of items(); track i) {
      <div class="card overflow-hidden">
        <div class="skeleton h-40 rounded-none"></div>
        <div class="space-y-3 p-5">
          <div class="skeleton h-4 w-2/3"></div>
          <div class="skeleton h-3 w-full"></div>
          <div class="skeleton h-3 w-5/6"></div>
        </div>
      </div>
    }
  </div>`,
})
export class SkeletonGrid {
  readonly count = input(6);
  readonly items = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}

@Component({
  selector: 'app-empty',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="card-pad flex flex-col items-center px-6 py-12 text-center">
    <!-- An empty bar with one plate, which carries the icon -->
    <div class="mb-6 flex items-center" aria-hidden="true">
      <span class="h-1.5 w-14 bg-ink-300"></span><span class="h-3.5 w-1.5 rounded-sm bg-ink-400"></span>
      <span class="flex h-16 w-16 items-center justify-center rounded-full border-[5px] border-ink-300 bg-ink-100 text-ink-700"><app-icon [name]="icon()" [size]="24" /></span>
      <span class="h-3.5 w-1.5 rounded-sm bg-ink-400"></span><span class="h-1.5 w-14 bg-ink-300"></span>
    </div>
    <h3 class="text-xl font-bold tracking-tight">{{ title() }}</h3>
    @if (text()) {
      <p class="mt-1.5 max-w-md text-ink-600">{{ text() }}</p>
    }
    <div class="mt-5 flex flex-wrap justify-center gap-2"><ng-content /></div>
  </div>`,
})
export class Empty {
  readonly icon = input('inbox');
  readonly title = input.required<string>();
  readonly text = input('');
}

@Component({
  selector: 'app-error',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="card-pad flex flex-col items-center py-10 text-center" role="alert">
    <div class="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
      <app-icon name="alert" />
    </div>
    <p class="text-sm text-ink-700">{{ message() }}</p>
    @if (canRetry()) {
      <button type="button" class="btn-outline btn-sm mt-4" (click)="retry.emit()">
        <app-icon name="refresh" [size]="14" /> Try again
      </button>
    }
  </div>`,
})
export class ErrorBox {
  readonly message = input('This could not be loaded.');
  readonly retry = output<void>();
  /** Trying again cannot bring back something that was removed. */
  readonly canRetry = computed(() => !/not found|no longer|does not exist/i.test(this.message()));
}

@Component({
  selector: 'app-pager',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (meta(); as m) {
    @if (m.pages > 1) {
      <nav class="mt-8 flex items-center justify-center gap-3" aria-label="Pages">
        <button type="button" class="btn-outline btn-sm" [disabled]="m.page <= 1" (click)="go.emit(m.page - 1)">
          <app-icon name="chevron-left" [size]="16" /> Previous
        </button>
        <span class="text-sm text-ink-500">Page {{ m.page }} of {{ m.pages }}</span>
        <button type="button" class="btn-outline btn-sm" [disabled]="m.page >= m.pages" (click)="go.emit(m.page + 1)">
          Next <app-icon name="chevron-right" [size]="16" />
        </button>
      </nav>
    }
  }`,
})
export class Pager {
  readonly meta = input<PageMeta | null | undefined>(null);
  readonly go = output<number>();
}

@Component({
  selector: 'app-stars',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="inline-flex items-center gap-1" [attr.aria-label]="ariaLabel()">
    <span class="inline-flex text-amber-400">
      @for (s of [1, 2, 3, 4, 5]; track s) {
        <app-icon name="star" [size]="size()" [filled]="s <= rounded()" [class.text-ink-200]="s > rounded()" />
      }
    </span>
    @if (showCount()) {
      <span class="text-xs opacity-90">{{ value() ? value().toFixed(1) : 'New' }}@if (count()) { ({{ count() }})}</span>
    }
  </span>`,
})
export class Stars {
  readonly value = input(0);
  readonly count = input(0);
  readonly size = input(14);
  readonly showCount = input(true);
  readonly rounded = computed(() => Math.round(this.value()));
  readonly ariaLabel = computed(() => (this.value() ? `Rated ${this.value().toFixed(1)} out of 5` : 'No ratings yet'));
}

/** Click-to-choose star rating for review forms. */
@Component({
  selector: 'app-star-input',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="flex gap-1" role="radiogroup" aria-label="Your rating">
    @for (s of [1, 2, 3, 4, 5]; track s) {
      <button
        type="button"
        role="radio"
        [attr.aria-checked]="value() === s"
        [attr.aria-label]="s + (s === 1 ? ' star' : ' stars')"
        class="rounded p-0.5 text-amber-400 transition hover:scale-110"
        (click)="value.set(s)"
      >
        <app-icon name="star" [size]="26" [filled]="s <= value()" [class.text-ink-300]="s > value()" />
      </button>
    }
  </div>`,
})
export class StarInput {
  readonly value = model(0);
}

@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (src(); as url) {
      <img [src]="url" [alt]="name()" class="h-full w-full rounded-full object-cover" loading="lazy" />
    } @else {
      <span class="flex h-full w-full items-center justify-center rounded-full font-semibold" [class]="tone()">{{ letters() }}</span>
    }`,
  host: { class: 'inline-flex shrink-0', '[style.width.px]': 'size()', '[style.height.px]': 'size()', '[style.font-size.px]': 'size() * 0.38' },
})
export class Avatar {
  private api = inject(Api);
  readonly name = input('');
  readonly image = input<string | null | undefined>(null);
  readonly size = input(40);
  readonly src = computed(() => this.api.imageUrl(this.image()));
  readonly letters = computed(() => initials(this.name()));
  readonly tone = computed(() => {
    const tones = ['bg-plate-red text-white', 'bg-plate-blue text-white', 'bg-plate-green text-white', 'bg-plate-yellow text-coal', 'bg-ink-700 text-white'];
    const sum = [...this.name()].reduce((a, c) => a + c.charCodeAt(0), 0);
    return tones[sum % tones.length];
  });
}

/** Lets the user pick a JPEG, PNG or WebP image, uploads it, and reports the new image id. */
@Component({
  selector: 'app-image-picker',
  imports: [Icon, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="flex items-center gap-4">
    <div class="flex shrink-0 items-center justify-center overflow-hidden border border-dashed border-ink-300 bg-ink-50 text-ink-500" [class]="round() ? 'h-20 w-20 rounded-full' : 'h-24 w-36 rounded-xl'">
      @if (preview(); as url) {
        <img [src]="url" alt="Selected image" class="h-full w-full object-cover" />
      } @else {
        <app-icon name="image" [size]="26" />
      }
    </div>
    <div class="space-y-2">
      <label class="btn-outline btn-sm cursor-pointer">
        @if (busy()) {
          <app-spinner [size]="14" /> Uploading
        } @else {
          <app-icon name="upload" [size]="14" /> {{ value() ? 'Change image' : 'Upload image' }}
        }
        <input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="pick($event)" [disabled]="busy()" />
      </label>
      @if (value() && clearable()) {
        <button type="button" class="btn-ghost btn-sm text-red-600" (click)="value.set(null)">Remove</button>
      }
      <p class="hint">JPEG, PNG or WebP. Large photos are made smaller for you.</p>
    </div>
  </div>`,
})
export class ImagePicker {
  private api = inject(Api);
  private toasts = inject(Toasts);
  readonly value = model<string | null>(null);
  readonly round = input(false);
  readonly clearable = input(true);
  readonly busy = signal(false);
  readonly preview = computed(() => this.api.imageUrl(this.value()));

  async pick(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const picked = inputEl.files?.[0];
    inputEl.value = '';
    if (!picked) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(picked.type)) return this.toasts.error('Please choose a JPEG, PNG or WebP image.');
    this.busy.set(true);
    const file = await shrinkImage(picked);
    if (file.size > 2 * 1024 * 1024) {
      this.busy.set(false);
      return this.toasts.error('That image is larger than 2 MB. Please choose a smaller one.');
    }
    this.api.upload(file).subscribe({
      next: (img) => {
        this.value.set(img.id);
        this.busy.set(false);
      },
      error: (err) => {
        this.toasts.error(errorMessage(err, 'The image could not be uploaded.'));
        this.busy.set(false);
      },
    });
  }
}

/**
 * Phone photos are often 4000 pixels wide and several MB. Before upload, anything wider than
 * 1600 pixels or over 600 KB is redrawn at most 1600 pixels wide as a WebP (JPEG if the browser
 * cannot make WebP). Uploads get faster and fit the 2 MB limit. If anything fails, the original is used.
 */
async function shrinkImage(file: File, max = 1600): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 600 * 1024) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.82));
    if (!blob || blob.size >= file.size) return file;
    const type = blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    return new File([blob], file.name.replace(/\.\w+$/, type === 'image/webp' ? '.webp' : '.jpg'), { type });
  } catch {
    return file;
  }
}

/** Title block at the top of a page. */
@Component({
  selector: 'app-page-head',
  imports: [Plate, Shot, Sparks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header class="bg-rubber overflow-hidden" [class.person-head]="shot() === 'coach'">
    @if (shot(); as s) {
      <app-shot class="fade-left !absolute inset-y-0 right-0 w-full opacity-40 sm:w-3/4 sm:opacity-100 lg:w-1/2" [name]="s" [at]="at()" [eager]="true" sizes="(min-width: 1024px) 50vw, 100vw" />
      <app-sparks class="left-auto w-full sm:w-3/4 lg:w-1/2" />
    } @else {
      <app-plate class="roll-off pointer-events-none absolute max-[479px]:opacity-20 -right-48 top-8 w-72 sm:-right-52 sm:top-6 sm:w-[26rem] lg:right-[6%]" [color]="color()" [top]="mark()" />
    }
    <div class="page relative pb-12 pt-14 sm:pb-16 sm:pt-24" [class.lg:!py-36]="shot()">
      <div class="max-w-[16.5rem] animate-fade-up sm:max-w-sm lg:max-w-2xl">
        @if (eyebrow()) {
          <p class="mb-3 text-sm font-semibold text-ink-300">{{ eyebrow() }}</p>
        }
        <h1 class="display text-4xl text-white sm:text-6xl">{{ title() }}</h1>
        @if (text()) {
          <p class="mt-5 max-w-lg text-base text-ink-200 sm:text-lg">{{ text() }}</p>
        }
        <div class="mt-6 flex flex-wrap gap-2 empty:hidden"><ng-content /></div>
      </div>
    </div>
  </header>`,
})
export class PageHead {
  /** One of the gym pictures in place of the plate. */
  readonly shot = input<ShotName | null>(null);
  readonly at = input('50% 50%');
  readonly eyebrow = input('');
  readonly title = input.required<string>();
  readonly text = input('');
  /** Colour and lettering of the plate beside the title. */
  readonly color = input<PlateColor>('red');
  readonly mark = input('Strength');
}

export const UI = [Icon, LabelPipe, MoneyPipe, AgoPipe, ImgPipe, YoutubePipe, Spinner, SkeletonGrid, Empty, ErrorBox, Pager, Stars, StarInput, Avatar, ImagePicker, PageHead];
