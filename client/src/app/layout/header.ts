import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, NgZone, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Auth } from '../core/auth';
import { Gym } from '../core/gym';
import { NotificationCount } from '../core/notifications';
import { Icon } from '../shared/icon';
import { Logo } from './logo';
import { AccountMenu } from './account-menu';
import { SearchBox } from './search-box';
import { Slide } from '../shared/fx';
import { Avatar } from '../shared/ui';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, Icon, Logo, Avatar, AccountMenu, Slide],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Without this the bar could only stick inside its own 64px wrapper.
  host: { class: 'contents' },
  template: `
    <header class="nav" [class.is-solid]="scrolled() || mobileOpen()">
      <div class="page flex h-16 items-center gap-6">
        <a routerLink="/" aria-label="GymVerse home"><app-logo /></a>

        <nav appSlide class="nav-row hidden flex-1 items-center justify-center gap-0.5 xl:flex" aria-label="Main">
          @for (link of links(); track link.path) {
            <a [routerLink]="link.path" routerLinkActive="is-on" class="nav-link"><span>{{ link.label }}</span></a>
          }
        </nav>

        <div class="ml-auto flex items-center gap-2">
          <button type="button" class="search-open" (click)="search.show()" aria-label="Open site search" aria-keyshortcuts="Control+K Meta+K">
            <app-icon name="search" [size]="18" />
            <kbd aria-hidden="true">{{ key }}</kbd>
          </button>
          @if (auth.user(); as u) {
            <a routerLink="/notifications" class="relative rounded-full p-2 text-ink-700 hover:bg-ink-200/70 hover:text-ink-900" [attr.aria-label]="'Notifications' + (count.unread() ? ', ' + count.unread() + ' unread' : '')">
              <app-icon name="bell" />
              @if (count.unread()) {
                <span class="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-coal">{{ count.unread() > 9 ? '9+' : count.unread() }}</span>
              }
            </a>
            @defer (on immediate) {
              <app-account-menu />
            } @placeholder {
              <app-avatar class="mr-2" [name]="u.name" [image]="u.avatar" [size]="32" />
            }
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
  readonly search = inject(SearchBox);
  /** The shortcut as this computer writes it. */
  readonly key = /Mac|iP(hone|ad)/.test(navigator.platform) ? '⌘K' : 'Ctrl K';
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
      });
  }

  @HostListener('document:keydown.escape')
  escape(): void {
    this.mobileOpen.set(false);
  }

  @HostListener('document:keydown', ['$event'])
  shortcut(e: KeyboardEvent): void {
    if (e.key?.toLowerCase() !== 'k' || !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    this.search.show();
  }
}
