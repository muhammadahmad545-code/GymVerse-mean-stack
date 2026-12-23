import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, NgZone, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Auth } from '../core/auth';
import { Gym } from '../core/gym';
import { NotificationCount } from '../core/notifications';
import { Icon } from '../shared/icon';
import { Logo } from './logo';
import { Avatar } from '../shared/ui';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, Icon, Logo, Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Without this the bar could only stick inside its own 64px wrapper.
  host: { class: 'contents' },
  template: `
    <header class="nav" [class.is-solid]="scrolled() || mobileOpen()">
      <div class="page flex h-16 items-center gap-6">
        <a routerLink="/" aria-label="GymVerse home"><app-logo /></a>

        <nav class="hidden flex-1 items-center justify-center gap-0.5 xl:flex" aria-label="Main">
          @for (link of links(); track link.path) {
            <a [routerLink]="link.path" routerLinkActive="is-on" class="nav-link"><span>{{ link.label }}</span></a>
          }
        </nav>

        <div class="ml-auto flex items-center gap-2">
          @if (auth.user(); as u) {
            <a routerLink="/notifications" class="relative rounded-full p-2 text-ink-700 hover:bg-ink-200/70 hover:text-ink-900" [attr.aria-label]="'Notifications' + (count.unread() ? ', ' + count.unread() + ' unread' : '')">
              <app-icon name="bell" />
              @if (count.unread()) {
                <span class="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-coal">{{ count.unread() > 9 ? '9+' : count.unread() }}</span>
              }
            </a>
            <div class="relative">
              <button type="button" class="flex items-center gap-2 rounded-full p-0.5 pr-2 text-ink-900 hover:bg-ink-200/70" (click)="menuOpen.set(!menuOpen()); $event.stopPropagation()" [attr.aria-expanded]="menuOpen()" aria-haspopup="menu" [attr.aria-label]="'Account menu for ' + u.name">
                <app-avatar [name]="u.name" [image]="u.avatar" [size]="32" />
                <span class="hidden max-w-[8rem] truncate text-sm font-medium sm:inline">{{ u.name.split(' ')[0] }}</span>
                <app-icon name="chevron-down" [size]="14" class="hidden sm:inline-flex" />
              </button>
              @if (menuOpen()) {
                <div class="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-ink-200 bg-white py-1 text-ink-800 shadow-lift" role="menu" (click)="$event.stopPropagation()">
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
            <a routerLink="/auth/login" class="btn hidden whitespace-nowrap text-ink-800 hover:bg-ink-200/70 sm:inline-flex">Sign in</a>
            <a routerLink="/auth/register" class="btn-primary whitespace-nowrap !font-bold uppercase tracking-wider">Join now</a>
          }
          <button type="button" class="rounded-full p-2 text-ink-900 hover:bg-ink-200/70 xl:hidden" (click)="mobileOpen.set(!mobileOpen())" [attr.aria-expanded]="mobileOpen()" aria-label="Menu">
            <app-icon [name]="mobileOpen() ? 'x' : 'menu'" />
          </button>
        </div>
      </div>

    </header>

    <!-- Phones and tablets: the whole screen becomes the menu. Outside the header, whose blur would trap a fixed panel. -->
    @if (mobileOpen()) {
      <nav class="bg-rubber menu-in !fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto xl:hidden" aria-label="Main">
        <div class="page flex min-h-full flex-col justify-between gap-10 py-8">
          <ul>
            @for (link of links(); track link.path; let i = $index) {
              <li class="menu-item border-b border-white/10" [style.animation-delay.ms]="i * 45">
                <a [routerLink]="link.path" routerLinkActive="is-on" class="menu-link">
                  <span class="narrow text-sm text-brand-500" aria-hidden="true">0{{ i + 1 }}</span>
                  <span class="display flex-1">{{ link.label }}</span>
                  <app-icon name="arrow-right" [size]="22" />
                </a>
              </li>
            }
          </ul>
          <div class="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6 text-sm text-ink-300">
            <span>{{ gym.area() }}</span>
            @if (!auth.signedIn()) {
              <a routerLink="/auth/login" class="btn-light">Sign in</a>
            }
          </div>
        </div>
      </nav>
    }
  `,
})
export class Header {
  readonly auth = inject(Auth);
  readonly count = inject(NotificationCount);
  readonly menuOpen = signal(false);
  /** True once the page has moved, which gives the bar its own surface. */
  readonly scrolled = signal(false);
  readonly mobileOpen = signal(false);

  readonly gym = inject(Gym);
  readonly links = computed(() =>
    [
      { path: '/programs', label: 'Programs' },
      { path: '/trainers', label: 'Trainers' },
      { path: '/exercise-plans', label: 'Workout plans' },
      { path: '/diet-plans', label: 'Diet plans' },
      { path: '/memberships', label: 'Memberships' },
      { path: '/blog', label: 'Blog' },
      { path: '/gallery', label: 'Gallery' },
      { path: '/contact', label: 'Contact' },
    ].filter((l) => l.path !== '/gallery' || this.gym.hasGallery()),
  );

  readonly menu = computed(() => {
    const role = this.auth.role();
    const items = [{ path: '/dashboard', label: 'My dashboard', icon: 'home' }];
    if (role === 'trainer' || role === 'admin') items.push({ path: '/studio', label: 'Trainer studio', icon: 'dumbbell' });
    if (role === 'admin') items.push({ path: '/admin', label: 'Admin', icon: 'shield' });
    items.push({ path: '/dashboard/messages', label: 'Messages', icon: 'message' }, { path: '/dashboard/settings', label: 'Settings', icon: 'settings' });
    return items;
  });

  constructor() {
    const zone = inject(NgZone);
    const check = () => scrollY > 24 !== this.scrolled() && zone.run(() => this.scrolled.set(scrollY > 24));
    zone.runOutsideAngular(() => addEventListener('scroll', check, { passive: true }));
    inject(DestroyRef).onDestroy(() => removeEventListener('scroll', check));
    // The page behind the open menu stays still.
    effect(() => document.documentElement.classList.toggle('menu-open', this.mobileOpen()));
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
