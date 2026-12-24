import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, OnInit, computed, effect, inject, viewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import { tap } from 'rxjs';
import { Api } from '../../core/api';
import { Gym } from '../../core/gym';
import { Icon } from '../../shared/icon';
import { AgoPipe, Avatar, ErrorBox, LabelPipe, Loader } from '../../shared/ui';
import { AdminCounts, AdminHead, AdminOverviewData, badgeClass } from './admin-shared';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

@Component({
  selector: 'app-admin-overview',
  imports: [RouterLink, DecimalPipe, Icon, ErrorBox, Avatar, AgoPipe, LabelPipe, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Overview" text="Live numbers from the database, and the queues that need a decision." />

    @if (data.error()) {
      <app-error [message]="data.error()!" (retry)="data.load()" />
    } @else if (!data.data()) {
      <div class="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-busy="true" aria-label="Loading">
        @for (i of [1, 2, 3, 4, 5, 6, 7, 8]; track i) {
          <div class="card-pad"><div class="skeleton h-3 w-20"></div><div class="skeleton mt-3 h-8 w-24"></div></div>
        }
      </div>
    } @else {
      @let d = data.data()!;
      <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        @for (tile of tiles(); track tile.label) {
          <div class="card-pad">
            <div class="flex items-center gap-2 text-ink-500">
              <app-icon [name]="tile.icon" [size]="16" />
              <p class="text-xs font-semibold">{{ tile.label }}</p>
            </div>
            <p class="display mt-2 text-2xl text-ink-900">{{ tile.value }}</p>
            @if (tile.note) {
              <p class="mt-0.5 text-xs text-ink-500">{{ tile.note }}</p>
            }
          </div>
        }
      </div>

      <div class="mt-6 grid gap-6 lg:grid-cols-3">
        <section class="card-pad lg:col-span-1" aria-labelledby="attention-title">
          <h2 id="attention-title" class="text-base font-semibold">Needs your attention</h2>
          @if (attention().length) {
            <ul class="mt-4 space-y-2">
              @for (item of attention(); track item.link) {
                <li>
                  <a [routerLink]="item.link" class="flex items-center gap-3 rounded-xl border border-ink-200 px-4 py-3 transition hover:border-brand-300 hover:bg-brand-50/40">
                    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-900 text-white"><app-icon [name]="item.icon" [size]="17" /></span>
                    <span class="flex-1 text-sm text-ink-700">{{ item.text }}</span>
                    <span class="display text-xl text-ink-900">{{ item.count }}</span>
                    <app-icon name="chevron-right" [size]="16" class="text-ink-500" />
                  </a>
                </li>
              }
            </ul>
          } @else {
            <div class="mt-4 flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <app-icon name="check-circle" [size]="18" /> All caught up. Nothing is waiting for review.
            </div>
          }
        </section>

        <section class="card-pad lg:col-span-2" aria-labelledby="signups-title">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="signups-title" class="text-base font-semibold">Sign-ups per month</h2>
            <p class="text-xs text-ink-500">Last six months, {{ totalSignups() | number }} in all</p>
          </div>
          <div class="relative mt-4 h-64">
            <canvas #chart role="img" [attr.aria-label]="chartLabel()"></canvas>
          </div>
          <table class="sr-only">
            <caption>New accounts per month</caption>
            <thead><tr><th scope="col">Month</th><th scope="col">Sign-ups</th></tr></thead>
            <tbody>
              @for (m of d.signupsByMonth; track m.month) {
                <tr><td>{{ m.month }}</td><td>{{ m.count }}</td></tr>
              }
            </tbody>
          </table>
        </section>
      </div>

      <div class="mt-6 grid gap-6 lg:grid-cols-2">
        <section class="card-pad" aria-labelledby="plans-title">
          <div class="flex items-baseline justify-between gap-2">
            <h2 id="plans-title" class="text-base font-semibold">Active memberships by plan</h2>
            <a routerLink="/admin/memberships" class="text-xs font-semibold text-brand-700 hover:underline">Manage plans</a>
          </div>
          @if (planRows().length) {
            <ul class="mt-4 space-y-4">
              @for (row of planRows(); track row.name) {
                <li>
                  <div class="flex items-baseline justify-between text-sm">
                    <span class="font-medium text-ink-800">{{ row.name }}</span>
                    <span class="text-ink-500">{{ row.count }} {{ row.count === 1 ? 'member' : 'members' }} ({{ row.percent }}%)</span>
                  </div>
                  <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
                    <div class="h-full rounded-full bg-brand-600" [style.width.%]="row.percent"></div>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <p class="mt-4 text-sm text-ink-500">No one has an active membership yet.</p>
          }
        </section>

        <section class="card-pad" aria-labelledby="recent-title">
          <div class="flex items-baseline justify-between gap-2">
            <h2 id="recent-title" class="text-base font-semibold">Recent sign-ups</h2>
            <a routerLink="/admin/users" class="text-xs font-semibold text-brand-700 hover:underline">All users</a>
          </div>
          @if (d.recentUsers.length) {
            <ul class="mt-3 divide-y divide-ink-100">
              @for (u of d.recentUsers; track u._id) {
                <li class="flex items-center gap-3 py-3">
                  <app-avatar [name]="u.name" [size]="36" />
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium text-ink-900">{{ u.name }}</p>
                    <p class="truncate text-xs text-ink-500">{{ u.email }}</p>
                  </div>
                  <div class="text-right">
                    <span [class]="roleBadge(u.role)">{{ u.role | label }}</span>
                    <p class="mt-1 text-xs text-ink-500">{{ u.createdAt | ago }}</p>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <p class="mt-4 text-sm text-ink-500">No accounts yet.</p>
          }
        </section>
      </div>
    }
  `,
})
export class AdminOverview implements OnInit, OnDestroy {
  private api = inject(Api);
  private gym = inject(Gym);
  private counts = inject(AdminCounts);
  readonly data = new Loader(() => this.api.get<AdminOverviewData>('/admin/overview').pipe(tap((d) => this.counts.counts.set(d.counts))));
  private canvas = viewChild<ElementRef<HTMLCanvasElement>>('chart');
  private chart: Chart | null = null;

  readonly tiles = computed(() => {
    const d = this.data.data();
    if (!d) return [];
    const c = d.counts;
    const n = (v: number) => v.toLocaleString('en-US');
    return [
      { label: 'Members', value: n(c.members), icon: 'users', note: `${n(c.admins)} admin${c.admins === 1 ? '' : 's'} not counted` },
      { label: 'Trainers', value: n(c.trainers), icon: 'shield', note: c.pendingTrainers ? `${n(c.pendingTrainers)} waiting for approval` : 'No applications waiting' },
      { label: 'Active memberships', value: n(c.activeMemberships), icon: 'credit-card', note: c.waitingPayments ? `${n(c.waitingPayments)} ${c.waitingPayments === 1 ? 'payment' : 'payments'} waiting` : 'Paid time still running' },
      { label: 'Received this month', value: `${d.currency} ${n(d.receivedThisMonth)}`, icon: 'trophy', note: `Expected a month: ${d.currency} ${n(d.monthlyIncome)}` },
      { label: 'Programs', value: `${n(c.publishedPrograms)} / ${n(c.programs)}`, icon: 'dumbbell', note: 'Published of all' },
      { label: 'Enrollments', value: n(c.enrollments), icon: 'activity', note: 'Members following a program' },
      { label: 'Subscribers', value: n(c.subscribers), icon: 'mail', note: 'Newsletter, still subscribed' },
      { label: 'New messages', value: n(c.newMessages), icon: 'inbox', note: 'Unread in the gym inbox' },
    ];
  });

  readonly attention = computed(() => {
    const c = this.data.data()?.counts;
    if (!c) return [];
    const items = [
      // Visitors see no address or hours until these are saved once.
      { count: this.gym.known() ? 0 : 1, text: 'Add your address and opening hours', link: '/admin/settings', icon: 'map-pin' },
      { count: c.waitingPayments, text: c.waitingPayments === 1 ? 'payment waiting at the desk' : 'payments waiting at the desk', link: '/admin/members', icon: 'credit-card' },
      { count: c.pendingTrainers, text: c.pendingTrainers === 1 ? 'trainer application to review' : 'trainer applications to review', link: '/admin/trainers', icon: 'shield' },
      { count: c.pendingPosts, text: c.pendingPosts === 1 ? 'blog post waiting for review' : 'blog posts waiting for review', link: '/admin/posts', icon: 'newspaper' },
      { count: c.pendingPhotos, text: c.pendingPhotos === 1 ? 'gallery photo to approve' : 'gallery photos to approve', link: '/admin/gallery', icon: 'image' },
      { count: c.newMessages, text: c.newMessages === 1 ? 'new message in the inbox' : 'new messages in the inbox', link: '/admin/messages', icon: 'inbox' },
    ];
    return items.filter((i) => i.count > 0);
  });

  readonly planRows = computed(() => {
    const d = this.data.data();
    if (!d) return [];
    const entries = Object.entries(d.membershipsByPlan);
    const total = entries.reduce((sum, [, n]) => sum + n, 0) || 1;
    return entries.map(([name, count]) => ({ name, count, percent: Math.round((count / total) * 100) })).sort((a, b) => b.count - a.count);
  });

  readonly totalSignups = computed(() => (this.data.data()?.signupsByMonth || []).reduce((sum, m) => sum + m.count, 0));
  readonly chartLabel = computed(() => {
    const months = this.data.data()?.signupsByMonth || [];
    return 'Bar chart of sign-ups per month: ' + months.map((m) => `${m.month}: ${m.count}`).join(', ');
  });

  constructor() {
    effect(() => {
      const el = this.canvas()?.nativeElement;
      const d = this.data.data();
      if (el && d) this.draw(el, d.signupsByMonth);
    });
  }

  ngOnInit(): void {
    this.data.load();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
    this.chart = null;
  }

  roleBadge(role: string): string {
    return role === 'admin' ? 'badge-brand' : role === 'trainer' ? 'badge-green' : badgeClass('');
  }

  private draw(el: HTMLCanvasElement, months: { month: string; count: number }[]): void {
    this.chart?.destroy();
    this.chart = new Chart(el, {
      type: 'bar',
      data: {
        labels: months.map((m) => m.month),
        datasets: [{ label: 'Sign-ups', data: months.map((m) => m.count), backgroundColor: '#b6ea14', hoverBackgroundColor: '#d8ff57', borderRadius: 6, maxBarThickness: 48 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : undefined,
        plugins: { tooltip: { displayColors: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#adb4b5' } },
          y: { beginAtZero: true, ticks: { precision: 0, color: '#adb4b5' }, grid: { color: '#2a2e31' }, border: { display: false } },
        },
      },
    });
  }
}
