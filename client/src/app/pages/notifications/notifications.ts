import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { AppNotification, Paged } from '../../core/models';
import { NotificationCount } from '../../core/notifications';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { AgoPipe, Empty, ErrorBox, Loader, PageHead, Pager, Spinner } from '../../shared/ui';

@Component({
  selector: 'app-notifications-page',
  imports: [RouterLink, Icon, AgoPipe, Empty, ErrorBox, PageHead, Pager, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head color="blue" mark="News" title="Notifications" text="Replies, reviews, membership news and everything else that happened while you were away.">
      @if (unread()) {
        <button type="button" class="btn-light" [disabled]="markingAll()" (click)="markAll()">
          @if (markingAll()) { <app-spinner [size]="14" /> } @else { <app-icon name="check" [size]="16" /> }
          Mark all as read
        </button>
      }
    </app-page-head>

    <section class="page max-w-3xl py-10">
      @if (list.loading() && !list.data()) {
        <div class="space-y-3">@for (i of [1, 2, 3, 4]; track i) { <div class="skeleton h-20"></div> }</div>
      } @else if (list.error()) {
        <app-error [message]="list.error()!" (retry)="list.load()" />
      } @else if (list.data(); as res) {
        @if (!res.items.length) {
          <div class="card">
            <app-empty icon="bell" title="No notifications yet" text="When a trainer replies, a friend joins with your code or your membership changes, you will see it here.">
              <a routerLink="/dashboard" class="btn-primary btn-sm">Go to my dashboard</a>
            </app-empty>
          </div>
        } @else {
          <p class="mb-3 text-sm text-ink-500">{{ unread() ? unread() + ' unread' : 'All caught up' }} · {{ res.meta.total }} in total</p>
          <ul class="card divide-y divide-ink-100 overflow-hidden" [class.opacity-60]="list.loading()">
            @for (n of res.items; track n._id) {
              <li>
                <button type="button" class="flex w-full gap-4 px-5 py-4 text-left transition hover:bg-ink-50" [class.bg-brand-50]="!n.read" (click)="open(n)">
                  <span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full" [class]="n.read ? 'bg-ink-100 text-ink-500' : 'bg-brand-600 text-white'">
                    <app-icon name="bell" [size]="16" />
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="flex items-start justify-between gap-3">
                      <span class="text-sm" [class.font-semibold]="!n.read">{{ n.title }}</span>
                      <span class="shrink-0 text-xs text-ink-500">{{ n.createdAt | ago }}</span>
                    </span>
                    @if (n.body) { <span class="mt-0.5 block text-sm text-ink-600">{{ n.body }}</span> }
                    <span class="mt-1 flex items-center gap-2 text-xs">
                      @if (!n.read) { <span class="badge-brand">New</span> }
                      @if (n.link) { <span class="inline-flex items-center gap-1 font-medium text-brand-700">Open <app-icon name="arrow-right" [size]="12" /></span> }
                    </span>
                  </span>
                </button>
              </li>
            }
          </ul>
          <app-pager [meta]="res.meta" (go)="goPage($event)" />
        }
      }
    </section>
  `,
})
export class NotificationsPage {
  private api = inject(Api);
  private router = inject(Router);
  private toasts = inject(Toasts);
  private count = inject(NotificationCount);
  readonly page = input<string>();
  readonly pageNumber = computed(() => Math.max(1, Number(this.page()) || 1));
  readonly list = new Loader<Paged<AppNotification>>(() => this.api.page<AppNotification>('/notifications', { page: this.pageNumber(), limit: 15 }));
  readonly unread = computed(() => this.list.data()?.meta.unread ?? 0);
  readonly markingAll = signal(false);

  constructor() {
    effect(() => {
      this.pageNumber();
      untracked(() => this.list.load(true));
    });
  }

  goPage(page: number): void {
    this.router.navigate([], { queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge' });
    window.scrollTo({ top: 0 });
  }

  open(n: AppNotification): void {
    if (!n.read) {
      this.setRead((x) => x._id === n._id);
      this.api.put(`/notifications/${n._id}/read`).subscribe({ next: () => this.count.refresh(), error: () => undefined });
    }
    if (n.link?.startsWith('/')) this.router.navigateByUrl(n.link);
  }

  markAll(): void {
    this.markingAll.set(true);
    this.api.put('/notifications/read-all').subscribe({
      next: () => {
        this.markingAll.set(false);
        this.setRead(() => true);
        this.count.refresh();
        this.toasts.success('All notifications are marked as read.');
      },
      error: (err) => {
        this.markingAll.set(false);
        this.toasts.error(errorMessage(err));
      },
    });
  }

  private setRead(match: (n: AppNotification) => boolean): void {
    this.list.data.update((res) => {
      if (!res) return res;
      let changed = 0;
      const items = res.items.map((n) => (!n.read && match(n) ? (changed++, { ...n, read: true }) : n));
      return { items, meta: { ...res.meta, unread: Math.max(0, (res.meta.unread ?? 0) - changed) } };
    });
  }
}
