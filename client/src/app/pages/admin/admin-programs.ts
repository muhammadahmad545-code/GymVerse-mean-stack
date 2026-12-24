import { ChangeDetectionStrategy, Component, OnDestroy, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Program } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, ImgPipe, LabelPipe, Loader, MoneyPipe, Pager, Spinner } from '../../shared/ui';
import { AdminHead, badgeClass } from './admin-shared';
import { Dialog } from '../../shared/dialog';

const STATUSES = [
  { value: '', text: 'All' },
  { value: 'published', text: 'Published' },
  { value: 'draft', text: 'Draft' },
  { value: 'hidden', text: 'Hidden' },
];

@Component({
  selector: 'app-admin-programs',
  imports: [FormsModule, DatePipe, RouterLink, Icon, Empty, ErrorBox, ImgPipe, LabelPipe, MoneyPipe, Pager, Spinner, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Programs" text="Every program from every trainer. Hide one to take it off the site without deleting it; its trainer cannot publish it again." />

    <div class="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div class="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        @for (s of statuses; track s.value) {
          <button type="button" class="chip" [class.active]="(status() || '') === s.value" [attr.aria-pressed]="(status() || '') === s.value" (click)="navigate({ status: s.value || null, page: null })">
            {{ s.text }}
          </button>
        }
      </div>
      <div class="relative md:w-72">
        <label for="program-search" class="sr-only">Search programs by title</label>
        <app-icon name="search" [size]="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
        <input id="program-search" type="search" class="input pl-9" placeholder="Search by title" [ngModel]="search()" (ngModelChange)="typed($event)" />
      </div>
    </div>

    @if (programs.error()) {
      <app-error [message]="programs.error()!" (retry)="programs.load(true)" />
    } @else if (!programs.data()) {
      <div class="card space-y-3 p-5" aria-busy="true" aria-label="Loading">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="skeleton h-12 w-full"></div>
        }
      </div>
    } @else {
      @let list = programs.data()!;
      @if (list.items.length) {
        <div class="table-wrap" [class.opacity-60]="programs.loading()">
          <table class="table">
            <thead>
              <tr>
                <th scope="col">Program</th>
                <th scope="col">Trainer</th>
                <th scope="col">Status</th>
                <th scope="col">Enrolled</th>
                <th scope="col">Price</th>
                <th scope="col">Updated</th>
                <th scope="col" class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (p of list.items; track p._id) {
                <tr>
                  <td>
                    <div class="flex min-w-[15rem] items-center gap-3">
                      <div class="h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                        @if (p.cover) {
                          <img [src]="p.cover | img" alt="" class="h-full w-full object-cover" loading="lazy" />
                        }
                      </div>
                      <div class="min-w-0">
                        <p class="truncate font-medium text-ink-900">{{ p.title }}</p>
                        <p class="text-xs text-ink-500">{{ p.category | label }}, {{ p.level | label }}, {{ p.weeks }} weeks</p>
                      </div>
                    </div>
                  </td>
                  <td class="whitespace-nowrap">{{ trainerName(p) }}</td>
                  <td><span [class]="badge(p.status)">{{ p.status | label }}</span></td>
                  <td>{{ p.enrolledCount }}</td>
                  <td class="whitespace-nowrap">{{ p.price | money }}</td>
                  <td class="whitespace-nowrap">{{ p.updatedAt | date: 'd MMM y' }}</td>
                  <td>
                    <div class="flex justify-end gap-1.5 whitespace-nowrap">
                      @if (busy() === p._id) {
                        <app-spinner [size]="16" />
                      }
                      <a [routerLink]="['/programs', p._id]" class="btn-ghost btn-sm" [attr.aria-label]="'View ' + p.title"><app-icon name="eye" [size]="14" /> View</a>
                      @if (p.status === 'hidden') {
                        <button type="button" class="btn-outline btn-sm" [disabled]="!!busy()" (click)="setStatus(p, 'published')">Unhide</button>
                      } @else {
                        <button type="button" class="btn-outline btn-sm" [disabled]="!!busy()" (click)="setStatus(p, 'hidden')">Hide</button>
                      }
                      <button type="button" class="btn-danger btn-sm" [disabled]="!!busy()" (click)="remove(p)" [attr.aria-label]="'Delete ' + p.title">
                        <app-icon name="trash" [size]="14" />
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta" (go)="goTo($event)" />
      } @else {
        <div class="card">
          <app-empty icon="dumbbell" title="No programs found" [text]="q() || status() ? 'Try another search or status.' : 'Trainers have not created any programs yet.'" />
        </div>
      }
    }
  `,
})
export class AdminProgramsPage implements OnDestroy {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private router = inject(Router);
  private toasts = inject(Toasts);

  readonly q = input<string>();
  readonly status = input<string>();
  readonly page = input<string>();

  readonly statuses = STATUSES;
  readonly badge = badgeClass;
  readonly search = signal('');
  readonly busy = signal<string | null>(null);
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly programs = new Loader(() => this.api.page<Program>('/admin/programs', { q: this.q(), status: this.status(), page: this.page(), limit: 20 }));

  constructor() {
    effect(() => {
      this.q();
      this.status();
      this.page();
      untracked(() => {
        const q = this.q() || '';
        if (q !== this.search().trim()) this.search.set(q);
        this.programs.load(true);
      });
    });
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  trainerName(p: Program): string {
    return p.trainer?.user?.name || 'Unknown trainer';
  }

  typed(value: string): void {
    this.search.set(value);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.navigate({ q: value.trim() || null, page: null }, true), 300);
  }

  navigate(queryParams: Record<string, string | number | null>, replaceUrl = false): void {
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl });
  }

  goTo(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async setStatus(p: Program, status: 'hidden' | 'published'): Promise<void> {
    if (status === 'hidden' && !await this.dialog.ask(`Hide "${p.title}"? It disappears from the site and its trainer cannot publish it again until you unhide it.`)) return;
    this.busy.set(p._id);
    this.api.put<Program>(`/programs/${p._id}/status`, { status }).subscribe({
      next: () => {
        this.busy.set(null);
        const current = this.programs.data();
        if (current) this.programs.data.set({ ...current, items: current.items.map((x) => (x._id === p._id ? { ...x, status } : x)) });
        this.toasts.success(status === 'hidden' ? `"${p.title}" is hidden.` : `"${p.title}" is published again.`);
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err, 'The program could not be changed.'));
      },
    });
  }

  async remove(p: Program): Promise<void> {
    if (!await this.dialog.ask(`Delete "${p.title}" for good?\n\nIts ${p.enrolledCount} enrollment(s) and all its reviews are removed too. This cannot be undone.`)) return;
    this.busy.set(p._id);
    this.api.delete(`/programs/${p._id}`).subscribe({
      next: () => {
        this.busy.set(null);
        this.toasts.success(`"${p.title}" was deleted.`);
        this.programs.load(true);
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err, 'The program could not be deleted.'));
      },
    });
  }
}
