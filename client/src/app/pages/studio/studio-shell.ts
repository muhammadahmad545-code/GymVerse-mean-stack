import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from '../../core/auth';
import { Icon } from '../../shared/icon';
import { ScrollRow } from '../../shared/scroll-row';

@Component({
  selector: 'app-studio-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, ScrollRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="bg-rubber">
      <div class="page pt-8 sm:pt-10">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p class="text-sm font-semibold text-ink-300">Trainer studio</p>
            <h1 class="display mt-1 text-2xl text-white sm:text-3xl">Coach's corner</h1>
            <p class="mt-1 text-sm text-ink-400">Write programs, plans and posts, and answer your members.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <a routerLink="/dashboard" class="btn btn-sm border border-white/20 text-white hover:bg-paper/10"><app-icon name="home" [size]="14" /> My dashboard</a>
            @if (auth.has('admin')) {
              <a routerLink="/admin" class="btn btn-sm bg-paper text-coal hover:bg-paper/85"><app-icon name="shield" [size]="14" /> Admin</a>
            }
          </div>
        </div>
        <nav appScrollRow class="mt-6 flex gap-1 overflow-x-auto" aria-label="Studio sections">
          @for (l of links; track l.path) {
            <a
              [routerLink]="l.path"
              ariaCurrentWhenActive="page"
              routerLinkActive="!border-brand-500 !text-white"
              [routerLinkActiveOptions]="{ exact: l.exact }"
              class="inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-sm font-medium text-ink-400 hover:text-white"
            >
              <app-icon [name]="l.icon" [size]="16" /> {{ l.label }}
            </a>
          }
        </nav>
      </div>
    </header>
    <div class="page py-8 sm:py-10">
      <router-outlet />
    </div>
  `,
})
export class StudioShell {
  readonly auth = inject(Auth);
  readonly links = [
    { path: '/studio', label: 'Overview', icon: 'chart', exact: true },
    { path: '/studio/profile', label: 'Profile', icon: 'user', exact: false },
    { path: '/studio/programs', label: 'Programs', icon: 'list', exact: false },
    { path: '/studio/plans', label: 'Plans', icon: 'book', exact: false },
    { path: '/studio/posts', label: 'Blog posts', icon: 'newspaper', exact: false },
    { path: '/studio/inbox', label: 'Inbox', icon: 'inbox', exact: false },
    { path: '/studio/gallery', label: 'Photos', icon: 'image', exact: false },
  ];
}
