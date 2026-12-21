import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { GalleryPhoto, Paged } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, ImgPipe, LabelPipe, Loader, Pager, Spinner } from '../../shared/ui';
import { AdminCounts, AdminHead } from './admin-shared';
import { Dialog } from '../../shared/dialog';

@Component({
  selector: 'app-admin-gallery',
  imports: [DatePipe, RouterLink, Icon, Empty, ErrorBox, ImgPipe, LabelPipe, Pager, Spinner, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Gallery review" text="Photos from trainers wait here until you approve them. Your own uploads go up straight away.">
      <a routerLink="/studio/gallery" class="btn-primary"><app-icon name="upload" [size]="16" /> Upload photos</a>
    </app-admin-head>

    <section aria-labelledby="pending-title">
      <h2 id="pending-title" class="mb-3 flex items-center gap-2 text-lg font-semibold">
        Waiting for approval
        @if (pending.data()?.length) {
          <span class="badge-amber">{{ pending.data()!.length }}</span>
        }
      </h2>
      @if (pending.error()) {
        <app-error [message]="pending.error()!" (retry)="pending.load()" />
      } @else if (!pending.data()) {
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
          @for (i of [1, 2, 3]; track i) {
            <div class="card overflow-hidden"><div class="skeleton aspect-[4/3] rounded-none"></div><div class="space-y-2 p-4"><div class="skeleton h-3 w-2/3"></div></div></div>
          }
        </div>
      } @else if (pending.data()!.length) {
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          @for (photo of pending.data()!; track photo._id) {
            <figure class="card overflow-hidden">
              <a [href]="photo.image | img" target="_blank" rel="noopener" class="block bg-ink-100" [attr.aria-label]="'Open full size: ' + photo.caption">
                <img [src]="photo.image | img" [alt]="photo.caption" class="aspect-[4/3] w-full object-cover" loading="lazy" />
              </a>
              <figcaption class="p-4">
                <p class="text-sm font-medium text-ink-900">{{ photo.caption }}</p>
                <p class="mt-1 text-xs text-ink-500">{{ photo.category | label }}, by {{ photo.uploadedBy?.name || 'unknown' }}, {{ photo.createdAt | date: 'd MMM y' }}</p>
                <div class="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" class="btn-primary btn-sm" [disabled]="!!busy()" (click)="decide(photo, 'approved')"><app-icon name="check" [size]="14" /> Approve</button>
                  <button type="button" class="btn-outline btn-sm" [disabled]="!!busy()" (click)="decide(photo, 'rejected')">Reject</button>
                  <button type="button" class="btn-danger btn-sm ml-auto" [disabled]="!!busy()" (click)="remove(photo, 'pending')" [attr.aria-label]="'Delete ' + photo.caption">
                    <app-icon name="trash" [size]="14" />
                  </button>
                  @if (busy() === photo._id) {
                    <app-spinner [size]="16" />
                  }
                </div>
              </figcaption>
            </figure>
          }
        </div>
      } @else {
        <div class="card">
          <app-empty icon="image" title="No photos waiting" text="When a trainer adds a photo to the gallery, it shows up here for you to approve." />
        </div>
      }
    </section>

    <section class="mt-10" aria-labelledby="approved-title">
      <div class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="approved-title" class="text-lg font-semibold">In the gallery now</h2>
        @if (approved.data(); as a) {
          <p class="text-xs text-ink-500">{{ a.meta.total }} {{ a.meta.total === 1 ? 'photo' : 'photos' }}</p>
        }
      </div>
      @if (approved.error()) {
        <app-error [message]="approved.error()!" (retry)="approved.load()" />
      } @else if (!approved.data()) {
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading">
          @for (i of [1, 2, 3, 4]; track i) {
            <div class="skeleton aspect-square"></div>
          }
        </div>
      } @else if (approved.data()!.items.length) {
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          @for (photo of approved.data()!.items; track photo._id) {
            <figure class="group relative overflow-hidden rounded-xl bg-ink-100">
              <img [src]="photo.image | img" [alt]="photo.caption" class="aspect-square w-full object-cover" loading="lazy" />
              <figcaption class="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-ink-950/85 to-transparent p-3 pt-10 text-white">
                <span class="min-w-0">
                  <span class="block truncate text-xs font-medium">{{ photo.caption }}</span>
                  <span class="block text-[11px] text-ink-300">{{ photo.category | label }}</span>
                </span>
                <button
                  type="button"
                  class="shrink-0 rounded-lg bg-white/90 p-1.5 text-red-700 transition hover:bg-white disabled:opacity-50"
                  [disabled]="!!busy()"
                  (click)="remove(photo, 'approved')"
                  [attr.aria-label]="'Delete ' + photo.caption"
                  title="Delete photo"
                >
                  @if (busy() === photo._id) {
                    <app-spinner [size]="14" />
                  } @else {
                    <app-icon name="trash" [size]="14" />
                  }
                </button>
              </figcaption>
            </figure>
          }
        </div>
        <app-pager [meta]="approved.data()!.meta" (go)="goTo($event)" />
      } @else {
        <div class="card">
          <app-empty icon="image" title="The gallery is empty" text="Upload photos of the gym, classes and events to fill it." />
        </div>
      }
    </section>
  `,
})
export class AdminGalleryPage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private toasts = inject(Toasts);
  private counts = inject(AdminCounts);

  private page = 1;
  readonly pending = new Loader(() => this.api.get<GalleryPhoto[]>('/gallery/review', { status: 'pending' }));
  readonly approved = new Loader(() => this.api.page<GalleryPhoto>('/gallery', { page: this.page, limit: 24 }));
  readonly busy = signal<string | null>(null);

  ngOnInit(): void {
    this.pending.load();
    this.approved.load();
  }

  goTo(page: number): void {
    this.page = page;
    this.approved.load(true);
  }

  async decide(photo: GalleryPhoto, status: 'approved' | 'rejected'): Promise<void> {
    if (status === 'rejected' && !await this.dialog.ask(`Reject "${photo.caption}"? It will not appear in the gallery and the uploader is told.`)) return;
    this.busy.set(photo._id);
    this.api.put<GalleryPhoto>(`/gallery/${photo._id}/status`, { status }).subscribe({
      next: () => {
        this.busy.set(null);
        this.pending.data.update((list) => (list || []).filter((p) => p._id !== photo._id));
        if (status === 'approved') this.approved.load(true);
        this.counts.refresh();
        this.toasts.success(status === 'approved' ? 'The photo is in the gallery.' : 'The photo was rejected.');
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err, 'This decision could not be saved.'));
      },
    });
  }

  async remove(photo: GalleryPhoto, from: 'pending' | 'approved'): Promise<void> {
    if (!await this.dialog.ask(`Delete "${photo.caption}" for good? The image file is removed too. This cannot be undone.`)) return;
    this.busy.set(photo._id);
    this.api.delete(`/gallery/${photo._id}`).subscribe({
      next: () => {
        this.busy.set(null);
        if (from === 'pending') {
          this.pending.data.update((list) => (list || []).filter((p) => p._id !== photo._id));
          this.counts.refresh();
        } else {
          const page = this.approved.data();
          if (page) this.approved.data.set({ ...page, items: page.items.filter((p) => p._id !== photo._id), meta: { ...page.meta, total: page.meta.total - 1 } } as Paged<GalleryPhoto>);
        }
        this.toasts.success('The photo was deleted.');
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err, 'The photo could not be deleted.'));
      },
    });
  }
}
