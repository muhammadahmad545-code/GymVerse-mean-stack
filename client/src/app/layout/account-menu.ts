import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import { Router } from '@angular/router';
import { Auth } from '../core/auth';
import { Icon } from '../shared/icon';
import { Avatar } from '../shared/ui';

/** The signed-in person's menu, on Angular CDK: arrow keys, typing a letter, Escape and focus return all work. */
@Component({
  selector: 'app-account-menu',
  imports: [CdkMenu, CdkMenuItem, CdkMenuTrigger, Icon, Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (auth.user(); as u) {
    <button type="button" class="flex items-center gap-2 rounded-full p-0.5 pr-2 text-ink-900 hover:bg-ink-200/70" [cdkMenuTriggerFor]="menu" [cdkMenuPosition]="below" [attr.aria-label]="'Account menu for ' + u.name">
      <app-avatar [name]="u.name" [image]="u.avatar" [size]="32" />
      <span class="hidden max-w-[8rem] truncate text-sm font-medium sm:inline">{{ u.name.split(' ')[0] }}</span>
      <app-icon name="chevron-down" [size]="14" class="hidden sm:inline-flex" />
    </button>
    <ng-template #menu>
      <div cdkMenu class="account-menu">
        <div class="border-b border-ink-100 px-4 py-3">
          <p class="truncate text-sm font-semibold">{{ u.name }}</p>
          <p class="truncate text-xs text-ink-500">{{ u.email }}</p>
        </div>
        @for (item of items(); track item.path) {
          <button type="button" cdkMenuItem class="account-item" (cdkMenuItemTriggered)="go(item.path)"><app-icon [name]="item.icon" [size]="16" /> {{ item.label }}</button>
        }
        <button type="button" cdkMenuItem class="account-item border-t border-ink-100" (cdkMenuItemTriggered)="auth.logout()"><app-icon name="logout" [size]="16" /> Sign out</button>
      </div>
    </ng-template>
  }`,
})
export class AccountMenu {
  readonly auth = inject(Auth);
  private readonly router = inject(Router);
  readonly below: ConnectedPosition[] = [{ originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 }];

  readonly items = computed(() => {
    const role = this.auth.role();
    const items: { path: string; label: string; icon: string }[] = [{ path: '/dashboard', label: 'My dashboard', icon: 'home' }];
    if (role === 'trainer' || role === 'admin') items.push({ path: '/studio', label: 'Trainer studio', icon: 'dumbbell' });
    if (role === 'admin') items.push({ path: '/admin', label: 'Admin', icon: 'shield' });
    items.push({ path: '/dashboard/messages', label: 'Messages', icon: 'message' }, { path: '/dashboard/settings', label: 'Settings', icon: 'settings' });
    return items;
  });

  go(path: string): void {
    void this.router.navigateByUrl(path);
  }
}
