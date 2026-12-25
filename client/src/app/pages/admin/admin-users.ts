import { ChangeDetectionStrategy, Component, OnDestroy, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { Paged, Role } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Avatar, Empty, ErrorBox, LabelPipe, Loader, Pager, Spinner } from '../../shared/ui';
import { DEMO_EMAILS } from '../../core/auth';
import { AdminHead, badgeClass } from './admin-shared';
import { Dialog } from '../../shared/dialog';

interface AdminUser {
  _id: string;
  name: string;
  email: string;
  role: Role;
  status: 'active' | 'suspended';
  avatar?: string | null;
  membership?: { plan?: { _id: string; name: string } | null; status: string; billing?: string; renewsAt?: string };
  emailVerified?: boolean;
  createdAt: string;
}

@Component({
  selector: 'app-admin-users',
  imports: [FormsModule, DatePipe, Icon, Avatar, Empty, ErrorBox, LabelPipe, Pager, Spinner, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Users" text="Everyone with an account. Suspended people cannot sign in." />

    <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
      <div class="flex-1">
        <label for="user-search" class="label">Search</label>
        <div class="relative">
          <app-icon name="search" [size]="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <input id="user-search" type="search" class="input pl-9" placeholder="Name or email" [ngModel]="search()" (ngModelChange)="typed($event)" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3 sm:w-80">
        <div>
          <label for="user-role" class="label">Role</label>
          <select id="user-role" class="input" [ngModel]="role() || ''" (ngModelChange)="setFilter('role', $event)">
            <option value="">All roles</option>
            <option value="member">Members</option>
            <option value="trainer">Trainers</option>
            <option value="admin">Admins</option>
          </select>
        </div>
        <div>
          <label for="user-status" class="label">Status</label>
          <select id="user-status" class="input" [ngModel]="status() || ''" (ngModelChange)="setFilter('status', $event)">
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </div>
    </div>

    @if (users.error()) {
      <app-error [message]="users.error()!" (retry)="users.load(true)" />
    } @else if (!users.data()) {
      <div class="card space-y-3 p-5" aria-busy="true" aria-label="Loading">
        @for (i of [1, 2, 3, 4, 5]; track i) {
          <div class="skeleton h-10 w-full"></div>
        }
      </div>
    } @else {
      @let list = users.data()!;
      <p class="mb-2 text-xs text-ink-500" aria-live="polite">{{ list.meta.total }} {{ list.meta.total === 1 ? 'person' : 'people' }} found</p>
      @if (list.items.length) {
        <div class="table-wrap" [class.opacity-60]="users.loading()">
          <table class="table [&_td]:px-3 [&_th]:px-3">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col">Membership</th>
                <th scope="col" class="lg:max-[1439px]:hidden">Joined</th>
                <th scope="col" class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (u of list.items; track u._id) {
                @let locked = lockReason(u);
                <tr>
                  <td>
                    <div class="flex min-w-[14rem] items-center gap-3">
                      <app-avatar [name]="u.name" [image]="u.avatar" [size]="34" />
                      <div class="min-w-0">
                        <p class="truncate font-medium text-ink-900">{{ u.name }}</p>
                        <p class="truncate text-xs text-ink-500">{{ u.email }}</p>
                      </div>
                    </div>
                  </td>
                  <td><span [class]="u.role === 'admin' ? 'badge-brand' : u.role === 'trainer' ? 'badge-green' : 'badge'">{{ u.role | label }}</span></td>
                  <td><span [class]="badge(u.status)">{{ u.status | label }}</span></td>
                  <td class="whitespace-nowrap">
                    @if (u.membership?.plan && (u.membership?.status === 'active' || u.membership?.status === 'pending')) {
                      {{ u.membership!.plan!.name }} <span class="text-xs text-ink-500">({{ u.membership!.billing }})</span>
                      @if (u.membership!.status === 'pending') {
                        <span class="badge-amber ml-1">To pay</span>
                      } @else if (ended(u)) {
                        <span class="badge-red ml-1">Ended</span>
                      }
                    } @else {
                      <span class="text-ink-500">None</span>
                    }
                  </td>
                  <td class="whitespace-nowrap lg:max-[1439px]:hidden">{{ u.createdAt | date: 'd MMM y' }}</td>
                  <td>
                    <div class="flex justify-end gap-1.5 whitespace-nowrap" [attr.title]="locked || null">
                      @if (busy() === u._id) {
                        <app-spinner [size]="16" />
                      }
                      @if (u.status === 'active') {
                        <button type="button" class="btn-outline btn-sm" [disabled]="!!locked || !!busy()" (click)="change(u, { status: 'suspended' })">Suspend</button>
                      } @else {
                        <button type="button" class="btn-outline btn-sm" [disabled]="!!locked || !!busy()" (click)="change(u, { status: 'active' })">Reactivate</button>
                      }
                      @if (u.role === 'admin') {
                        <button type="button" class="btn-outline btn-sm" [disabled]="!!locked || !!busy()" (click)="change(u, { role: 'member' })">Make member</button>
                      } @else {
                        <button
                          type="button"
                          class="btn-outline btn-sm"
                          [disabled]="!!locked || u.role === 'trainer' || !!busy()"
                          [attr.title]="!locked && u.role === 'trainer' ? 'Trainers become admins only after their trainer profile is suspended.' : null"
                          (click)="change(u, { role: 'admin' })"
                        >
                          Make admin
                        </button>
                      }
                      <button type="button" class="btn-danger btn-sm" [disabled]="!!locked || !!busy()" (click)="remove(u)" [attr.aria-label]="'Delete ' + u.name">
                        <app-icon name="trash" [size]="14" />
                      </button>
                    </div>
                    @if (locked) {
                      <p class="ml-auto mt-1 max-w-[14rem] text-right text-[11px] text-ink-500">{{ locked }}</p>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta" (go)="goTo($event)" />
      } @else {
        <div class="card">
          <app-empty icon="users" title="No one matches" text="Try a different name, or clear the role and status filters.">
            <button type="button" class="btn-outline btn-sm" (click)="clearFilters()">Clear filters</button>
          </app-empty>
        </div>
      }
    }
  `,
})
export class AdminUsersPage implements OnDestroy {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private auth = inject(Auth);
  private router = inject(Router);
  private toasts = inject(Toasts);

  readonly q = input<string>();
  readonly role = input<string>();
  readonly status = input<string>();
  readonly page = input<string>();

  readonly search = signal('');
  readonly busy = signal<string | null>(null);
  readonly badge = badgeClass;
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly users = new Loader(() =>
    this.api.page<AdminUser>('/admin/users', { q: this.q(), role: this.role(), status: this.status(), page: this.page(), limit: 20 }),
  );

  constructor() {
    effect(() => {
      this.q();
      this.role();
      this.status();
      this.page();
      untracked(() => {
        const q = this.q() || '';
        if (q !== this.search().trim()) this.search.set(q);
        this.users.load(true);
      });
    });
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  ended(u: AdminUser): boolean {
    const until = u.membership?.renewsAt;
    return !!until && new Date(until).getTime() <= Date.now();
  }

  lockReason(u: AdminUser): string {
    if (u._id === this.auth.user()?.id) return 'This is you. Your own account cannot be changed here.';
    if (DEMO_EMAILS.includes(u.email)) return 'Shared demo account: it cannot be changed.';
    return '';
  }

  typed(value: string): void {
    this.search.set(value);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.navigate({ q: value.trim() || null, page: null }), 300);
  }

  setFilter(key: 'role' | 'status', value: string): void {
    this.navigate({ [key]: value || null, page: null });
  }

  clearFilters(): void {
    if (this.timer) clearTimeout(this.timer);
    this.search.set('');
    this.navigate({ q: null, role: null, status: null, page: null });
  }

  goTo(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private navigate(queryParams: Record<string, string | number | null>): void {
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: 'q' in queryParams });
  }

  async change(u: AdminUser, body: { status?: 'active' | 'suspended'; role?: 'member' | 'admin' }): Promise<void> {
    if (body.status === 'suspended' && !await this.dialog.ask(`Suspend ${u.name}? They will be signed out and cannot sign in until you reactivate them.`)) return;
    if (body.role === 'admin' && !await this.dialog.ask(`Make ${u.name} an admin? They will be able to manage every user, plan and message.`)) return;
    if (body.role === 'member' && !await this.dialog.ask(`Remove admin rights from ${u.name}?`)) return;
    this.busy.set(u._id);
    this.api.put(`/admin/users/${u._id}`, body).subscribe({
      next: () => {
        this.busy.set(null);
        this.patch(u._id, body);
        this.toasts.success(
          body.status === 'suspended' ? `${u.name} is suspended.` : body.status === 'active' ? `${u.name} is active again.` : body.role === 'admin' ? `${u.name} is now an admin.` : `${u.name} is now a member.`,
        );
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err, 'This change could not be saved.'));
      },
    });
  }

  async remove(u: AdminUser): Promise<void> {
    const trainerNote = u.role === 'trainer' ? ' Because they are a trainer, their trainer profile, programs, exercise and diet plans, the reviews on them and their messages are deleted as well.' : '';
    if (
      !await this.dialog.ask(
        `Delete ${u.name} (${u.email}) for good?\n\nThis removes their account, enrollments, reviews, notifications, referrals, uploaded images, gallery photos, blog posts, comments and likes. Their payment records stay in your books.${trainerNote}\n\nThis cannot be undone.`,
      )
    )
      return;
    this.busy.set(u._id);
    this.api.delete(`/admin/users/${u._id}`).subscribe({
      next: () => {
        this.busy.set(null);
        this.toasts.success(`${u.name} was deleted.`);
        this.users.load(true);
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err, 'This account could not be deleted.'));
      },
    });
  }

  private patch(id: string, body: Partial<AdminUser>): void {
    const current = this.users.data();
    if (!current) return;
    this.users.data.set({ ...current, items: current.items.map((u) => (u._id === id ? { ...u, ...body } : u)) } as Paged<AdminUser>);
  }
}
