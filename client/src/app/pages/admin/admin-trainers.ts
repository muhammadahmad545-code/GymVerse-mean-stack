import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Trainer, TrainerStatus } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Avatar, Empty, ErrorBox, ImgPipe, LabelPipe, Loader, MoneyPipe, Spinner } from '../../shared/ui';
import { AdminCounts, AdminHead, badgeClass } from './admin-shared';
import { Dialog } from '../../shared/dialog';

type Decision = 'approved' | 'rejected' | 'suspended';
const TABS: { status: TrainerStatus; text: string; empty: string }[] = [
  { status: 'pending', text: 'Pending', empty: 'No applications waiting' },
  { status: 'approved', text: 'Approved', empty: 'No approved trainers yet' },
  { status: 'rejected', text: 'Rejected', empty: 'No rejected applications' },
  { status: 'suspended', text: 'Suspended', empty: 'No suspended trainers' },
];

@Component({
  selector: 'app-admin-trainers',
  imports: [FormsModule, DatePipe, RouterLink, Icon, Avatar, Empty, ErrorBox, ImgPipe, LabelPipe, MoneyPipe, Spinner, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Trainers" text="Read each application in full, then approve it or tell the applicant what to fix. Every decision is emailed to them." />

    <nav class="tabs mb-6" aria-label="Application status">
      @for (t of tabs; track t.status) {
        <a class="tab" [class.active]="current() === t.status" [routerLink]="[]" [queryParams]="{ status: t.status === 'pending' ? null : t.status }" [attr.aria-current]="current() === t.status ? 'page' : null">
          {{ t.text }}
          @if (t.status === 'pending' && pendingCount()) {
            <span class="badge-brand ml-1">{{ pendingCount() }}</span>
          }
        </a>
      }
    </nav>

    @if (list.error()) {
      <app-error [message]="list.error()!" (retry)="list.load()" />
    } @else if (list.loading() && !list.data()) {
      <div class="space-y-4" aria-busy="true" aria-label="Loading">
        @for (i of [1, 2]; track i) {
          <div class="card-pad flex gap-4"><div class="skeleton h-20 w-20 rounded-full"></div><div class="flex-1 space-y-3"><div class="skeleton h-4 w-1/3"></div><div class="skeleton h-3 w-full"></div><div class="skeleton h-3 w-2/3"></div></div></div>
        }
      </div>
    } @else if (list.data(); as items) {
      @if (items.length) {
        <div class="space-y-5">
          @for (t of items; track t._id) {
            <article class="card overflow-hidden">
              <div class="flex flex-col gap-5 p-5 sm:flex-row sm:p-6">
                <div class="shrink-0">
                  @if (t.photo) {
                    <img [src]="t.photo | img" [alt]="t.user.name" class="h-24 w-24 rounded-2xl object-cover" loading="lazy" />
                  } @else {
                    <app-avatar [name]="t.user.name" [image]="t.user.avatar" [size]="96" />
                  }
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div class="min-w-0">
                      <h2 class="text-lg font-semibold">{{ t.user.name }}</h2>
                      <p class="text-sm text-ink-600">{{ t.headline }}</p>
                      <p class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                        <span class="inline-flex items-center gap-1"><app-icon name="mail" [size]="13" /><a [href]="'mailto:' + t.user.email" class="hover:underline">{{ t.user.email }}</a></span>
                        @if (t.city) {
                          <span class="inline-flex items-center gap-1"><app-icon name="map-pin" [size]="13" />{{ t.city }}</span>
                        }
                        <span class="inline-flex items-center gap-1"><app-icon name="calendar" [size]="13" />Applied {{ t.createdAt | date: 'd MMM y' }}</span>
                      </p>
                    </div>
                    <span [class]="badge(t.status)">{{ t.status | label }}</span>
                  </div>

                  <dl class="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                    <div class="rounded-xl bg-ink-50 px-3 py-2"><dt class="text-xs text-ink-500">Experience</dt><dd class="font-medium">{{ t.experienceYears }} {{ t.experienceYears === 1 ? 'year' : 'years' }}</dd></div>
                    <div class="rounded-xl bg-ink-50 px-3 py-2"><dt class="text-xs text-ink-500">Hourly rate</dt><dd class="font-medium">{{ t.hourlyRate | money }}</dd></div>
                    @if (t.availability) {
                      <div class="col-span-2 rounded-xl bg-ink-50 px-3 py-2 sm:col-span-1"><dt class="text-xs text-ink-500">Availability</dt><dd class="font-medium">{{ t.availability }}</dd></div>
                    }
                  </dl>

                  @if (t.specialties.length) {
                    <div class="mt-4">
                      <h3 class="text-xs font-semibold uppercase tracking-wide text-ink-500">Specialties</h3>
                      <div class="mt-1.5 flex flex-wrap gap-1.5">
                        @for (s of t.specialties; track s) {
                          <span class="badge">{{ s | label }}</span>
                        }
                      </div>
                    </div>
                  }
                  @if (t.certifications.length) {
                    <div class="mt-4">
                      <h3 class="text-xs font-semibold uppercase tracking-wide text-ink-500">Certifications</h3>
                      <ul class="mt-1.5 space-y-1 text-sm text-ink-700">
                        @for (c of t.certifications; track $index) {
                          <li class="flex items-start gap-2"><app-icon name="check-circle" [size]="15" class="mt-0.5 text-emerald-600" />{{ c }}</li>
                        }
                      </ul>
                    </div>
                  }
                  <div class="mt-4">
                    <h3 class="text-xs font-semibold uppercase tracking-wide text-ink-500">Bio</h3>
                    <p class="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink-700">{{ t.bio || 'No bio written.' }}</p>
                  </div>
                  @if (t.reviewNote) {
                    <div class="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                      <span class="font-semibold">Note sent to the trainer:</span> {{ t.reviewNote }}
                    </div>
                  }
                </div>
              </div>

              @if (open()?.id === t._id) {
                <form class="border-t border-ink-100 bg-ink-50 px-5 py-4 sm:px-6" (ngSubmit)="decide(t, open()!.kind)">
                  <label [for]="'note-' + t._id" class="label">
                    {{ open()!.kind === 'rejected' ? 'Why is this application not approved?' : 'Reason for suspending (optional)' }}
                  </label>
                  <textarea
                    [id]="'note-' + t._id"
                    name="note"
                    rows="3"
                    maxlength="500"
                    class="input"
                    [class.invalid]="noteError()"
                    [(ngModel)]="note"
                    [placeholder]="open()!.kind === 'rejected' ? 'For example: please add your certification details and a longer bio.' : 'The trainer will see this in their email.'"
                  ></textarea>
                  @if (noteError()) {
                    <p class="field-error">{{ noteError() }}</p>
                  } @else {
                    <p class="hint">{{ note().length }}/500. The trainer gets this by email.</p>
                  }
                  <div class="mt-3 flex flex-wrap gap-2">
                    <button type="submit" class="btn-danger btn-sm" [disabled]="busy() === t._id">
                      @if (busy() === t._id) {
                        <app-spinner [size]="14" />
                      }
                      {{ open()!.kind === 'rejected' ? 'Reject application' : 'Suspend trainer' }}
                    </button>
                    <button type="button" class="btn-ghost btn-sm" (click)="open.set(null)">Cancel</button>
                  </div>
                </form>
              } @else {
                <div class="flex flex-wrap items-center gap-2 border-t border-ink-100 px-5 py-3 sm:px-6">
                  @if (t.status === 'pending') {
                    <button type="button" class="btn-primary btn-sm" [disabled]="!!busy()" (click)="decide(t, 'approved')">
                      @if (busy() === t._id) {
                        <app-spinner [size]="14" />
                      } @else {
                        <app-icon name="check" [size]="14" />
                      }
                      Approve
                    </button>
                    <button type="button" class="btn-danger btn-sm" [disabled]="!!busy()" (click)="ask(t, 'rejected')">Reject</button>
                  }
                  @if (t.status === 'approved') {
                    <a [routerLink]="['/trainers', t._id]" class="btn-outline btn-sm"><app-icon name="eye" [size]="14" /> Public page</a>
                    <button type="button" class="btn-danger btn-sm" [disabled]="!!busy()" (click)="ask(t, 'suspended')">Suspend</button>
                  }
                  @if (t.status === 'rejected' || t.status === 'suspended') {
                    <button type="button" class="btn-primary btn-sm" [disabled]="!!busy()" (click)="decide(t, 'approved')">
                      @if (busy() === t._id) {
                        <app-spinner [size]="14" />
                      }
                      {{ t.status === 'suspended' ? 'Reinstate' : 'Approve after all' }}
                    </button>
                  }
                  <span class="ml-auto text-xs text-ink-400">Last updated {{ $any(t).updatedAt | date: 'd MMM y' }}</span>
                </div>
              }
            </article>
          }
        </div>
      } @else {
        <div class="card">
          <app-empty icon="shield" [title]="emptyTitle()" text="New applications from the Become a trainer page show up here." />
        </div>
      }
    }
  `,
})
export class AdminTrainersPage {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private toasts = inject(Toasts);
  private counts = inject(AdminCounts);

  readonly status = input<string>();
  readonly tabs = TABS;
  readonly current = computed<TrainerStatus>(() => (TABS.some((t) => t.status === this.status()) ? (this.status() as TrainerStatus) : 'pending'));
  readonly emptyTitle = computed(() => TABS.find((t) => t.status === this.current())!.empty);
  readonly pendingCount = computed(() => this.counts.counts()?.pendingTrainers || 0);
  readonly badge = badgeClass;

  readonly list = new Loader(() => this.api.get<Trainer[]>('/admin/trainers', { status: this.current() }));
  readonly busy = signal<string | null>(null);
  readonly open = signal<{ id: string; kind: 'rejected' | 'suspended' } | null>(null);
  readonly note = signal('');
  readonly noteError = signal('');

  constructor() {
    effect(() => {
      this.current();
      untracked(() => {
        this.open.set(null);
        this.list.load();
      });
    });
  }

  ask(t: Trainer, kind: 'rejected' | 'suspended'): void {
    this.note.set('');
    this.noteError.set('');
    this.open.set({ id: t._id, kind });
  }

  async decide(t: Trainer, status: Decision): Promise<void> {
    const note = this.note().trim();
    if (status === 'rejected' && !note) {
      this.noteError.set('Tell the applicant why, so they can fix it.');
      return;
    }
    if (status === 'suspended' && !await this.dialog.ask(`Suspend ${t.user.name}? Their published programs go back to draft and they become a member again.`)) return;
    this.noteError.set('');
    this.busy.set(t._id);
    this.api.put<Trainer>(`/admin/trainers/${t._id}/status`, { status, ...(status !== 'approved' && note ? { note } : {}) }).subscribe({
      next: () => {
        this.busy.set(null);
        this.open.set(null);
        this.list.data.update((items) => (items || []).filter((x) => x._id !== t._id));
        this.counts.refresh();
        const done = { approved: `${t.user.name} is now a trainer.`, rejected: `The application from ${t.user.name} was rejected.`, suspended: `${t.user.name} is suspended.` };
        this.toasts.success(done[status] + ' They were told by email.');
      },
      error: (err) => {
        this.busy.set(null);
        const fields = fieldErrors(err);
        if (fields['note']) this.noteError.set(fields['note']);
        else this.toasts.error(errorMessage(err, 'This decision could not be saved.'));
      },
    });
  }
}
