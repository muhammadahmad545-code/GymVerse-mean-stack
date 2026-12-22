import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { Program } from '../../core/models';
import { Toasts } from '../../core/toast';
import { coverTone } from '../../shared/plate';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, ImgPipe, LabelPipe, Loader, MoneyPipe, Stars } from '../../shared/ui';
import { NoTrainerNote, StatusBadge, isForbidden } from './parts';
import { Dialog } from '../../shared/dialog';

@Component({
  selector: 'app-studio-programs-page',
  imports: [RouterLink, DatePipe, Icon, Empty, ErrorBox, ImgPipe, LabelPipe, MoneyPipe, Stars, NoTrainerNote, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-lg font-semibold">My programs</h2>
        <p class="text-sm text-ink-500">Drafts are only visible to you. Publish a program when its sessions are ready.</p>
      </div>
      @if (!blocked()) {
        <a routerLink="/studio/programs/new" class="btn-primary"><app-icon name="plus" [size]="16" /> New program</a>
      }
    </div>

    @if (blocked()) {
      <app-no-trainer-note what="Programs" />
    } @else if (list.loading()) {
      <div class="space-y-3">@for (i of [1, 2, 3]; track i) { <div class="skeleton h-24"></div> }</div>
    } @else if (list.error()) {
      <app-error [message]="list.error()!" (retry)="list.load()" />
    } @else if (list.data(); as items) {
      <ul class="space-y-3">
        @for (p of items; track p._id) {
          <li class="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
            <div class="h-20 w-full shrink-0 overflow-hidden rounded-lg sm:w-32" [class]="p.cover ? '' : tone(p.category)">
              @if (p.cover) {
                <img [src]="p.cover | img" alt="" class="h-full w-full object-cover" loading="lazy" />
              } @else {
                <span class="flex h-full items-center justify-center text-white/40"><app-icon name="dumbbell" [size]="30" /></span>
              }
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <a [routerLink]="['/studio/programs', p._id]" class="font-semibold hover:text-brand-700">{{ p.title }}</a>
                <app-status [status]="p.status" />
              </div>
              <p class="mt-1 text-sm text-ink-500">
                {{ p.category | label }} · {{ p.level | label }} · {{ p.weeks }} weeks · {{ p.price | money }} · updated {{ p.updatedAt | date: 'd MMM y' }}
              </p>
              <div class="mt-1 flex items-center gap-3 text-sm text-ink-600">
                <span class="inline-flex items-center gap-1"><app-icon name="users" [size]="14" /> {{ p.enrolledCount }} enrolled</span>
                <app-stars [value]="p.rating.average" [count]="p.rating.count" />
              </div>
            </div>
            <div class="flex flex-wrap gap-2">
              @if (p.status === 'published') {
                <a [routerLink]="['/programs', p._id]" class="btn-ghost btn-sm"><app-icon name="eye" [size]="14" /> View</a>
                <button type="button" class="btn-outline btn-sm" [disabled]="busy() === p._id" (click)="setStatus(p, 'draft')">Unpublish</button>
              } @else if (p.status === 'draft') {
                <button type="button" class="btn-primary btn-sm" [disabled]="busy() === p._id" (click)="setStatus(p, 'published')">Publish</button>
              }
              <a [routerLink]="['/studio/programs', p._id]" class="btn-outline btn-sm"><app-icon name="edit" [size]="14" /> Edit</a>
              <button type="button" class="btn-danger btn-sm" [disabled]="busy() === p._id" (click)="remove(p)" [attr.aria-label]="'Delete ' + p.title">
                <app-icon name="trash" [size]="14" />
              </button>
            </div>
          </li>
        } @empty {
          <li class="card">
            <app-empty icon="list" title="No programs yet" text="Write a multi-week program with sessions members can tick off one by one.">
              <a routerLink="/studio/programs/new" class="btn-primary btn-sm">Write your first program</a>
            </app-empty>
          </li>
        }
      </ul>
      @if (hasHidden()) {
        <p class="mt-4 text-sm text-ink-500">A program hidden by an admin cannot be published again from here. Please contact the gym about it.</p>
      }
    }
  `,
})
export class StudioProgramsPage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private auth = inject(Auth);
  private toasts = inject(Toasts);
  readonly blocked = signal(false);
  readonly busy = signal<string | null>(null);
  readonly list = new Loader(() =>
    this.api.get<Program[]>('/programs/mine').pipe(
      catchError((err) => {
        this.blocked.set(isForbidden(err));
        return throwError(() => err);
      }),
    ),
  );

  ngOnInit(): void {
    if (this.auth.has('admin')) this.blocked.set(true);
    else this.list.load();
  }

  tone(category: string): string {
    return coverTone(category);
  }

  hasHidden(): boolean {
    return !!this.list.data()?.some((p) => p.status === 'hidden');
  }

  setStatus(p: Program, status: 'draft' | 'published'): void {
    this.busy.set(p._id);
    this.api.put<Program>(`/programs/${p._id}/status`, { status }).subscribe({
      next: () => {
        this.busy.set(null);
        this.list.data.update((items) => items?.map((x) => (x._id === p._id ? { ...x, status } : x)) ?? items);
        this.toasts.success(status === 'published' ? `"${p.title}" is live.` : `"${p.title}" is back to draft.`);
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }

  async remove(p: Program): Promise<void> {
    const extra = p.enrolledCount ? ` ${p.enrolledCount} enrolled members will lose their progress.` : '';
    if (!await this.dialog.ask(`Delete "${p.title}"? This cannot be undone.${extra}`)) return;
    this.busy.set(p._id);
    this.api.delete(`/programs/${p._id}`).subscribe({
      next: () => {
        this.busy.set(null);
        this.list.data.update((items) => items?.filter((x) => x._id !== p._id) ?? items);
        this.toasts.success('Program deleted.');
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }
}
