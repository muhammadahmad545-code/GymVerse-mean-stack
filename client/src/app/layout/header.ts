import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Auth } from '../core/auth';
import { NotificationCount } from '../core/notifications';
import { Icon } from '../shared/icon';
import { Avatar } from '../shared/ui';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, Icon, Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="sticky top-0 z-40 border-b border-ink-200/80 bg-white/90 backdrop-blur">
      <div class="page flex h-16 items-center gap-6">
        <a routerLink="/" class="flex items-center gap-2" aria-label="GymVerse home">
          <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white"><app-icon name="dumbbell" [size]="20" /></span>
          <span class="display text-2xl text-ink-900">GymVerse</span>
        </a>

        <nav class="hidden flex-1 items-center gap-0.5 xl:flex" aria-label="Main">
          @for (link of links; track link.path) {
            <a [routerLink]="link.path" routerLinkActive="text-ink-900 bg-ink-100" class="whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-ink-600 hover:text-ink-900">{{ link.label }}</a>
          }
        </nav>

        <div class="ml-auto flex items-center gap-2">
          @if (auth.user(); as u) {
            <a routerLink="/notifications" class="relative rounded-lg p-2 text-ink-600 hover:bg-ink-100" [attr.aria-label]="'Notifications' + (count.unread() ? ', ' + count.unread() + ' unread' : '')">
              <app-icon name="bell" />
              @if (count.unread()) {
                <span class="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">{{ count.unread() > 9 ? '9+' : count.unread() }}</span>
              }
            </a>
            <div class="relative">
              <button type="button" class="flex items-center gap-2 rounded-full p-0.5 pr-2 hover:bg-ink-100" (click)="menuOpen.set(!menuOpen()); $event.stopPropagation()" [attr.aria-expanded]="menuOpen()" aria-haspopup="menu" [attr.aria-label]="'Account menu for ' + u.name">
                <app-avatar [name]="u.name" [image]="u.avatar" [size]="32" />
                <span class="hidden max-w-[8rem] truncate text-sm font-medium sm:inline">{{ u.name.split(' ')[0] }}</span>
                <app-icon name="chevron-down" [size]="14" class="hidden sm:inline-flex" />
              </button>
              @if (menuOpen()) {
                <div class="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-ink-200 bg-white py-1 shadow-lg" role="menu" (click)="$event.stopPropagation()">
                  <div class="border-b border-ink-100 px-4 py-3">
                    <p class="truncate text-sm font-semibold">{{ u.name }}</p>
                    <p class="truncate text-xs text-ink-500">{{ u.email }}</p>
                  </div>
                  @for (item of menu(); track item.path) {
                    <a [routerLink]="item.path" class="flex items-center gap-3 px-4 py-2 text-sm text-ink-700 hover:bg-ink-50" role="menuitem" (click)="menuOpen.set(false)">
                      <app-icon [name]="item.icon" [size]="16" /> {{ item.label }}
                    </a>
                  }
                  <button type="button" class="flex w-full items-center gap-3 border-t border-ink-100 px-4 py-2 text-left text-sm text-ink-700 hover:bg-ink-50" role="menuitem" (click)="auth.logout(); menuOpen.set(false)">
                    <app-icon name="logout" [size]="16" /> Sign out
                  </button>
                </div>
              }
            </div>
          } @else {
            <a routerLink="/auth/login" class="btn-ghost hidden whitespace-nowrap sm:inline-flex">Sign in</a>
            <a routerLink="/auth/register" class="btn-primary whitespace-nowrap">Join now</a>
          }
          <button type="button" class="rounded-lg p-2 text-ink-700 hover:bg-ink-100 xl:hidden" (click)="mobileOpen.set(!mobileOpen())" [attr.aria-expanded]="mobileOpen()" aria-label="Menu">
            <app-icon [name]="mobileOpen() ? 'x' : 'menu'" />
          </button>
        </div>
      </div>

      @if (mobileOpen()) {
        <nav class="border-t border-ink-200 bg-white xl:hidden" aria-label="Main">
          <div class="page grid gap-1 py-3">
            @for (link of links; track link.path) {
              <a [routerLink]="link.path" routerLinkActive="bg-ink-100 text-ink-900" class="rounded-lg px-3 py-2.5 text-sm font-medium text-ink-700">{{ link.label }}</a>
            }
            @if (!auth.signedIn()) {
              <a routerLink="/auth/login" class="rounded-lg px-3 py-2.5 text-sm font-medium text-ink-700">Sign in</a>
            }
          </div>
        </nav>
      }
    </header>
  `,
})
export class Header {
  readonly auth = inject(Auth);
  readonly count = inject(NotificationCount);
  readonly menuOpen = signal(false);
  readonly mobileOpen = signal(false);

  readonly links = [
    { path: '/programs', label: 'Programs' },
    { path: '/trainers', label: 'Trainers' },
    { path: '/exercise-plans', label: 'Workouts' },
    { path: '/diet-plans', label: 'Diet plans' },
    { path: '/memberships', label: 'Memberships' },
    { path: '/blog', label: 'Blog' },
    { path: '/gallery', label: 'Gallery' },
    { path: '/contact', label: 'Contact' },
  ];

  readonly menu = computed(() => {
    const role = this.auth.role();
    const items = [{ path: '/dashboard', label: 'My dashboard', icon: 'home' }];
    if (role === 'trainer' || role === 'admin') items.push({ path: '/studio', label: 'Trainer studio', icon: 'dumbbell' });
    if (role === 'admin') items.push({ path: '/admin', label: 'Admin', icon: 'shield' });
    items.push({ path: '/dashboard/messages', label: 'Messages', icon: 'message' }, { path: '/dashboard/settings', label: 'Settings', icon: 'settings' });
    return items;
  });

  constructor() {
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.mobileOpen.set(false);
        this.menuOpen.set(false);
      });
  }

  @HostListener('document:click')
  closeMenu(): void {
    this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  escape(): void {
    this.menuOpen.set(false);
    this.mobileOpen.set(false);
  }
}
