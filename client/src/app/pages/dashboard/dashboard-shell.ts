import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Avatar, LabelPipe, Spinner } from '../../shared/ui';
import { ScrollRow } from '../../shared/scroll-row';

@Component({
  selector: 'app-dashboard-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Avatar, Spinner, LabelPipe, ScrollRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.user(); as u) {
      @if (!u.emailVerified) {
        <div class="border-b border-amber-200 bg-amber-50">
          <div class="page flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm text-amber-900" role="status">
            <p class="flex items-center gap-2"><app-icon name="mail" [size]="16" /> Please confirm your email: we sent a link to <strong>{{ u.email }}</strong>.</p>
            <button type="button" class="btn-sm btn border border-amber-300 bg-paper text-coal hover:bg-paper/85" [disabled]="sending()" (click)="resend()">
              @if (sending()) { <app-spinner [size]="12" /> Sending } @else { Resend link }
            </button>
          </div>
        </div>
      }

      <header class="bg-rubber">
        <div class="page pt-8 sm:pt-10">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              <app-avatar [name]="u.name" [image]="u.avatar" [size]="56" />
              <div>
                <p class="text-sm font-semibold text-ink-300">My dashboard</p>
                <h1 class="display mt-1 text-3xl text-white sm:text-4xl">Hi, {{ firstName(u.name) }}</h1>
                @if (u.goal) {
                  <p class="text-sm text-ink-300">Goal: {{ u.goal | label }}</p>
                }
              </div>
            </div>
            @if (auth.has('trainer', 'admin')) {
              <div class="flex flex-wrap gap-2">
                <a routerLink="/studio" class="btn-light btn-sm"><app-icon name="dumbbell" [size]="14" /> Trainer studio</a>
                @if (auth.has('admin')) {
                  <a routerLink="/admin" class="btn-primary btn-sm"><app-icon name="shield" [size]="14" /> Admin</a>
                }
              </div>
            }
          </div>
          <nav appScrollRow class="mt-6 flex gap-1 overflow-x-auto" aria-label="Dashboard sections">
            @for (l of links; track l.path) {
              <a [routerLink]="l.path" ariaCurrentWhenActive="page" routerLinkActive="!border-brand-500 !text-white" [routerLinkActiveOptions]="{ exact: l.exact }" class="inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-sm font-medium text-ink-400 transition hover:text-white">
                <app-icon [name]="l.icon" [size]="16" /> {{ l.label }}
              </a>
            }
          </nav>
        </div>
      </header>
    }
    <div class="page py-8 sm:py-10">
      <router-outlet />
    </div>
  `,
})
export class DashboardShell {
  private api = inject(Api);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);
  readonly sending = signal(false);

  readonly links = [
    { path: '/dashboard', label: 'Overview', icon: 'home', exact: true },
    { path: '/dashboard/membership', label: 'Membership', icon: 'credit-card', exact: false },
    { path: '/dashboard/saved', label: 'Saved', icon: 'bookmark', exact: false },
    { path: '/dashboard/referrals', label: 'Invite friends', icon: 'gift', exact: false },
    { path: '/dashboard/messages', label: 'Messages', icon: 'message', exact: false },
    { path: '/dashboard/settings', label: 'Settings', icon: 'settings', exact: false },
  ];

  firstName(name: string): string {
    return name.split(' ')[0];
  }

  resend(): void {
    this.sending.set(true);
    this.api.postMessage('/auth/resend-verification').subscribe({
      next: (message) => {
        this.sending.set(false);
        this.toasts.success(`${message} Check your inbox.`);
      },
      error: (err) => {
        this.sending.set(false);
        this.toasts.error(errorMessage(err));
        // The server says so if the email was confirmed in another tab.
        this.auth.refresh().subscribe({ error: () => undefined });
      },
    });
  }
}
