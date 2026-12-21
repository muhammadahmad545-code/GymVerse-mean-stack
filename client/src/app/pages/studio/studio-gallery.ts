import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { GALLERY_CATEGORIES } from '../../core/labels';
import { GalleryPhoto } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, ImagePicker, ImgPipe, LabelPipe, Loader, SkeletonGrid, Spinner } from '../../shared/ui';
import { StatusBadge } from './parts';
import { Dialog } from '../../shared/dialog';

@Component({
  selector: 'app-studio-gallery-page',
  imports: [FormsModule, RouterLink, DatePipe, Icon, Empty, ErrorBox, ImagePicker, ImgPipe, LabelPipe, SkeletonGrid, Spinner, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-6 lg:grid-cols-3">
      <form class="card-pad h-fit" (ngSubmit)="upload()" novalidate>
        <h2 class="text-lg font-semibold">Add a photo</h2>
        <p class="mt-1 text-sm text-ink-500">
          @if (isAdmin()) {
            As an admin, your photos appear in the gallery straight away.
          } @else {
            An admin checks each photo before it appears in the <a routerLink="/gallery" class="font-medium text-brand-700 hover:underline">gallery</a>. You get a notification when it is approved.
          }
        </p>
        <div class="mt-5 space-y-4">
          <div>
            <span class="label">Photo</span>
            <app-image-picker [(value)]="f.image" />
            @if (errors()['image']) { <p class="field-error">{{ errors()['image'] }}</p> }
          </div>
          <div>
            <label class="label" for="caption">Caption</label>
            <input id="caption" name="caption" class="input" maxlength="140" [class.invalid]="errors()['caption']" [(ngModel)]="f.caption" placeholder="For example: Saturday boxing class" />
            @if (errors()['caption']) { <p class="field-error">{{ errors()['caption'] }}</p> } @else { <p class="hint">3 to 140 characters.</p> }
          </div>
          <div>
            <label class="label" for="category">Category</label>
            <select id="category" name="category" class="input" [class.invalid]="errors()['category']" [(ngModel)]="f.category">
              <option value="" disabled>Choose</option>
              @for (c of categories; track c) { <option [value]="c">{{ c | label }}</option> }
            </select>
            @if (errors()['category']) { <p class="field-error">{{ errors()['category'] }}</p> }
          </div>
          <p class="text-xs text-ink-500">Only share photos you took or have permission to use, and ask people before they appear in a photo.</p>
          <button type="submit" class="btn-primary w-full" [disabled]="sending()">
            @if (sending()) { <app-spinner [size]="14" /> Adding } @else { <app-icon name="upload" [size]="16" /> {{ isAdmin() ? 'Add to gallery' : 'Send for review' }} }
          </button>
        </div>
      </form>

      <section class="lg:col-span-2" aria-labelledby="mine-title">
        <h2 id="mine-title" class="mb-4 text-lg font-semibold">My photos</h2>
        @if (list.loading()) {
          <app-skeleton-grid [count]="4" />
        } @else if (list.error()) {
          <app-error [message]="list.error()!" (retry)="list.load()" />
        } @else if (list.data(); as items) {
          @if (items.length) {
            <ul class="grid gap-4 sm:grid-cols-2">
              @for (p of items; track p._id) {
                <li class="card overflow-hidden">
                  <div class="relative aspect-[4/3] bg-ink-100">
                    <img [src]="p.image | img" [alt]="p.caption" class="h-full w-full object-cover" loading="lazy" />
                    <span class="absolute left-3 top-3"><app-status [status]="p.status" /></span>
                  </div>
                  <div class="flex items-start justify-between gap-3 p-4">
                    <div class="min-w-0">
                      <p class="text-sm font-medium">{{ p.caption }}</p>
                      <p class="text-xs text-ink-500">{{ p.category | label }} · {{ p.createdAt | date: 'd MMM y' }}</p>
                      @if (p.status === 'rejected') { <p class="mt-1 text-xs text-red-700">Not approved for the gallery.</p> }
                    </div>
                    <button type="button" class="btn-ghost btn-sm text-red-600" [disabled]="deleting() === p._id" (click)="remove(p)" [attr.aria-label]="'Delete photo ' + p.caption">
                      <app-icon name="trash" [size]="14" />
                    </button>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <div class="card">
              <app-empty icon="image" title="No photos yet" text="Share photos of classes, events and the gym floor." />
            </div>
          }
        }
      </section>
    </div>
  `,
})
export class StudioGalleryPage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private auth = inject(Auth);
  private toasts = inject(Toasts);
  readonly categories = GALLERY_CATEGORIES;
  readonly list = new Loader(() => this.api.get<GalleryPhoto[]>('/gallery/mine'));
  readonly sending = signal(false);
  readonly deleting = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  f = { image: null as string | null, caption: '', category: '' };

  ngOnInit(): void {
    this.list.load();
  }

  isAdmin(): boolean {
    return this.auth.has('admin');
  }

  upload(): void {
    const e: Record<string, string> = {};
    if (!this.f.image) e['image'] = 'Upload a photo first.';
    if (this.f.caption.trim().length < 3) e['caption'] = 'Write a caption of 3 to 140 characters.';
    if (!this.f.category) e['category'] = 'Choose a category.';
    this.errors.set(e);
    if (Object.keys(e).length) return;
    this.sending.set(true);
    this.api.post<GalleryPhoto>('/gallery', { image: this.f.image, caption: this.f.caption.trim(), category: this.f.category }).subscribe({
      next: (photo) => {
        this.sending.set(false);
        this.f = { image: null, caption: '', category: this.f.category };
        this.list.data.update((items) => [photo, ...(items || [])]);
        this.toasts.success(photo.status === 'approved' ? 'Your photo is in the gallery.' : 'Thanks! Your photo was sent for review.');
      },
      error: (err) => {
        this.sending.set(false);
        this.errors.set(fieldErrors(err));
        this.toasts.error(errorMessage(err, 'The photo could not be added.'));
      },
    });
  }

  async remove(p: GalleryPhoto): Promise<void> {
    if (!await this.dialog.ask(`Delete the photo "${p.caption}"? This cannot be undone.`)) return;
    this.deleting.set(p._id);
    this.api.delete(`/gallery/${p._id}`).subscribe({
      next: () => {
        this.deleting.set(null);
        this.list.data.update((items) => items?.filter((x) => x._id !== p._id) ?? items);
        this.toasts.success('Photo deleted.');
      },
      error: (err) => {
        this.deleting.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }
}
