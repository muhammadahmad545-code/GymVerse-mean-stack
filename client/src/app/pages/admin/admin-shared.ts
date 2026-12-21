import { ChangeDetectionStrategy, Component, Injectable, inject, input, signal } from '@angular/core';
import { Api } from '../../core/api';

/** Shapes used only by the admin pages. */
export interface AdminCountsData {
  members: number;
  trainers: number;
  admins: number;
  pendingTrainers: number;
  programs: number;
  publishedPrograms: number;
  enrollments: number;
  newMessages: number;
  pendingPosts: number;
  pendingPhotos: number;
  subscribers: number;
  activeMemberships: number;
}

export interface AdminOverviewData {
  counts: AdminCountsData;
  monthlyIncome: number;
  currency: string;
  membershipsByPlan: Record<string, number>;
  signupsByMonth: { month: string; count: number }[];
  recentUsers: { _id: string; name: string; email: string; role: string; createdAt: string }[];
}

/** The shared demo accounts the server refuses to change (see server/src/config/env.js). */
export const DEMO_EMAILS = ['member@gymverse.demo', 'trainer@gymverse.demo', 'admin@gymverse.demo'];

/** Queue counts for the admin side navigation. Pages call refresh() after changing a queue. */
@Injectable({ providedIn: 'root' })
export class AdminCounts {
  private api = inject(Api);
  readonly counts = signal<AdminCountsData | null>(null);

  refresh(): void {
    this.api.get<AdminOverviewData>('/admin/overview').subscribe({
      next: (data) => this.counts.set(data.counts),
      error: () => undefined,
    });
  }
}

/** Heading block for a page inside the admin area. */
@Component({
  selector: 'app-admin-head',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div class="max-w-2xl">
      <p class="eyebrow mb-1">Admin</p>
      <h1 class="display-i text-3xl sm:text-4xl">{{ title() }}</h1>
      @if (text()) {
        <p class="mt-2 text-sm text-ink-600">{{ text() }}</p>
      }
    </div>
    <div class="flex flex-wrap gap-2"><ng-content /></div>
  </div>`,
})
export class AdminHead {
  readonly title = input.required<string>();
  readonly text = input('');
}

/** Colour of a status badge. */
export function badgeClass(status: string | null | undefined): string {
  switch (status) {
    case 'active':
    case 'approved':
    case 'published':
    case 'subscribed':
    case 'sent':
    case 'replied':
      return 'badge-green';
    case 'pending':
    case 'new':
    case 'stored':
    case 'draft':
      return 'badge-amber';
    case 'rejected':
    case 'suspended':
    case 'failed':
    case 'hidden':
      return 'badge-red';
    default:
      return 'badge';
  }
}
