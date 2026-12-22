import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Gym } from '../core/gym';
import { openState } from './open-state';

/** A small live sign: open or closed right now, worked out from the hours in Site settings. */
@Component({
  selector: 'app-open-now',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (state(); as s) {
    <span class="inline-flex items-center gap-2"><span class="h-2.5 w-2.5 shrink-0 rounded-full" [class]="s.open ? 'bg-plate-green ring-2 ring-plate-green/30' : 'bg-plate-red'" aria-hidden="true"></span>{{ s.text }}</span>
  }`,
})
export class OpenNow {
  private readonly gym = inject(Gym);
  private readonly now = signal(new Date());
  readonly state = computed(() => openState(this.gym.hours(), this.gym.settings().timezone || 'Asia/Karachi', this.now()));

  constructor() {
    const every = setInterval(() => this.now.set(new Date()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(every));
  }
}
