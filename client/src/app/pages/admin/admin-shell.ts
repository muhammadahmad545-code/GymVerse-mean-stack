import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Auth } from '../../core/auth';
import { Icon } from '../../shared/icon';
import { ScrollRow } from '../../shared/scroll-row';
import { AdminCounts, AdminCountsData } from './admin-shared';

interface NavLink {
  path: string;
  text: string;
  icon: string;
  exact?: boolean;
  count?: keyof AdminCountsData;
  countLabel?: string;
}

@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, ScrollRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="lg:flex lg:min-h-[calc(100vh-4rem)]">
      <aside class="bg-rubber text-ink-300 lg:w-64 lg:shrink-0">
        <div class="lg:sticky lg:top-16">
          <div class="hidden border-b border-white/10 px-5 py-5 lg:block">
            <p class="font-semibold text-white">Admin</p>
            <p class="mt-1 truncate text-sm text-ink-400">{{ auth.user()?.name }}</p>
          </div>
          <nav appScrollRow aria-label="Admin sections" class="flex gap-1 overflow-x-auto px-3 py-2 lg:flex-col lg:overflow-visible lg:px-3 lg:py-4">
            @for (link of links; track link.path) {
              <a
                [routerLink]="link.path"
                ariaCurrentWhenActive="page"
                routerLinkActive="!bg-brand-500 !text-coal"
                [routerLinkActiveOptions]="{ exact: !!link.exact }"
                class="flex shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-paper/5 hover:text-white"
              >
                <app-icon [name]="link.icon" [size]="17" />
                <span class="lg:flex-1">{{ link.text }}</span>
                @if (badge(link); as n) {
                  <span class="rounded-full bg-brand-500 px-2 py-0.5 text-[11px] font-semibold leading-none text-coal" [attr.aria-label]="n + ' ' + link.countLabel">{{ n }}</span>
                }
              </a>
            }
          </nav>
        </div>
      </aside>
      <main class="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-10">
        <div class="mx-auto max-w-6xl">
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class AdminShell {
  readonly auth = inject(Auth);
  private store = inject(AdminCounts);
  private router = inject(Router);
  private counts = computed(() => this.store.counts());
  private countedFor = '';

  readonly links: NavLink[] = [
    { path: '/admin', text: 'Overview', icon: 'chart', exact: true },
    { path: '/admin/users', text: 'Users', icon: 'users' },
    { path: '/admin/trainers', text: 'Trainers', icon: 'shield', count: 'pendingTrainers', countLabel: 'pending applications' },
    { path: '/admin/programs', text: 'Programs', icon: 'dumbbell' },
    { path: '/admin/posts', text: 'Blog review', icon: 'newspaper', count: 'pendingPosts', countLabel: 'posts waiting' },
    { path: '/admin/gallery', text: 'Gallery review', icon: 'image', count: 'pendingPhotos', countLabel: 'photos waiting' },
    { path: '/admin/members', text: 'Payments', icon: 'credit-card', count: 'waitingPayments', countLabel: 'payments waiting at the desk' },
    { path: '/admin/memberships', text: 'Membership plans', icon: 'list' },
    { path: '/admin/messages', text: 'Inbox', icon: 'inbox', count: 'newMessages', countLabel: 'new messages' },
    { path: '/admin/newsletter', text: 'Newsletter', icon: 'mail' },
    { path: '/admin/outbox', text: 'Email outbox', icon: 'send' },
    { path: '/admin/settings', text: 'Site settings', icon: 'settings' },
  ];

  constructor() {
    // NavigationEnd also fires for the navigation that opened the admin area, so this covers the first load.
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd && e.urlAfterRedirects.startsWith('/admin')),
        takeUntilDestroyed(),
      )
      .subscribe((e) => {
        const path = e.urlAfterRedirects.split('?')[0];
        if (path === this.countedFor) return;
        this.countedFor = path;
        // The overview page asks for the same figures and shares them.
        if (path !== '/admin') this.store.refresh();
      });
  }

  badge(link: NavLink): number {
    const c = this.counts();
    return link.count && c ? c[link.count] : 0;
  }
}
