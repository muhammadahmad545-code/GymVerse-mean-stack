import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../core/api';
import { Gym } from '../core/gym';
import { Icon } from '../shared/icon';
import { Spinner } from '../shared/ui';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, FormsModule, Icon, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="bg-iron mt-auto text-ink-300">
      <div class="h-1 bg-gradient-to-r from-transparent via-brand-600 to-transparent"></div>
      <div class="page grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <a routerLink="/" class="flex items-center gap-2">
            <span class="flex h-9 w-9 -skew-x-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-ember"><app-icon name="dumbbell" [size]="20" /></span>
            <span class="display-i text-2xl text-white">Gym<span class="text-ember pr-1">Verse</span></span>
          </a>
          <p class="mt-4 text-sm leading-6 text-ink-400">{{ gym.tagline() }}</p>
          <p class="mt-4 flex items-center gap-2 text-sm"><app-icon name="map-pin" [size]="16" /> {{ gym.area() }}</p>
        </div>
        <div>
          <h2 class="text-sm font-semibold uppercase tracking-wider text-white">Train</h2>
          <ul class="mt-4 space-y-2 text-sm">
            <li><a routerLink="/programs" class="hover:text-white">Programs</a></li>
            <li><a routerLink="/trainers" class="hover:text-white">Trainers</a></li>
            <li><a routerLink="/exercise-plans" class="hover:text-white">Workout plans</a></li>
            <li><a routerLink="/diet-plans" class="hover:text-white">Diet plans</a></li>
            <li><a routerLink="/memberships" class="hover:text-white">Memberships</a></li>
          </ul>
        </div>
        <div>
          <h2 class="text-sm font-semibold uppercase tracking-wider text-white">Gym</h2>
          <ul class="mt-4 space-y-2 text-sm">
            <li><a routerLink="/about" class="hover:text-white">About</a></li>
            <li><a routerLink="/blog" class="hover:text-white">Blog</a></li>
            @if (gym.hasGallery()) {
              <li><a routerLink="/gallery" class="hover:text-white">Gallery</a></li>
            }
            <li><a routerLink="/contact" class="hover:text-white">Contact</a></li>
            <li><a routerLink="/become-a-trainer" class="hover:text-white">Become a trainer</a></li>
          </ul>
          <ul class="mt-6 space-y-1 text-xs text-ink-400">
            @for (h of gym.hours(); track h.days) {
              <li>{{ h.days }}: {{ h.time }}</li>
            }
          </ul>
        </div>
        <div>
          <h2 class="text-sm font-semibold uppercase tracking-wider text-white">Newsletter</h2>
          <p class="mt-4 text-sm text-ink-400">One email a month: new programs, classes and training tips. Unsubscribe any time.</p>
          <form class="mt-4" (ngSubmit)="subscribe()" novalidate>
            <label for="footer-email" class="sr-only">Email address</label>
            <div class="flex gap-2 lg:flex-col xl:flex-row">
              <input id="footer-email" type="email" name="email" [(ngModel)]="email" class="input min-w-0 flex-1 border-ink-700 bg-ink-900 text-white placeholder:text-ink-500" placeholder="you@example.com" autocomplete="email" required />
              <button type="submit" class="btn-primary shrink-0" [disabled]="busy()">
                @if (busy()) { <app-spinner [size]="14" /> } @else { Subscribe }
              </button>
            </div>
            @if (note(); as n) {
              <p class="mt-2 text-xs" [class]="ok() ? 'text-emerald-400' : 'text-red-400'" role="status">{{ n }}</p>
            }
          </form>
        </div>
      </div>
      <div class="border-t border-ink-800">
        <div class="page flex flex-wrap items-center justify-between gap-2 py-6 text-xs text-ink-500">
          <p>&copy; {{ year }} GymVerse. Built by Muhammad Ahmad.</p>
          <p>Members pay at the front desk. No card details are ever collected online.</p>
        </div>
      </div>
    </footer>
  `,
})
export class Footer {
  private api = inject(Api);
  readonly gym = inject(Gym);
  readonly year = new Date().getFullYear();
  email = '';
  readonly busy = signal(false);
  readonly note = signal('');
  readonly ok = signal(false);

  subscribe(): void {
    if (!/^\S+@\S+\.\S+$/.test(this.email.trim())) {
      this.ok.set(false);
      this.note.set('Enter a valid email address.');
      return;
    }
    this.busy.set(true);
    this.api.postMessage('/newsletter/subscribe', { email: this.email.trim(), source: 'footer' }).subscribe({
      next: (msg) => {
        this.ok.set(true);
        this.note.set(msg);
        this.email = '';
        this.busy.set(false);
      },
      error: (err) => {
        this.ok.set(false);
        this.note.set(fieldErrors(err)['email'] || errorMessage(err));
        this.busy.set(false);
      },
    });
  }
}
