import { Spotlight } from '../shared/fx';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../core/api';
import { Gym } from '../core/gym';
import { Icon } from '../shared/icon';
import { Logo } from './logo';
import { OpenNow } from '../shared/open-now';
import { Spinner } from '../shared/ui';

@Component({
  selector: 'app-footer',
  imports: [Spotlight, RouterLink, FormsModule, Icon, Logo, OpenNow, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="bg-rubber mt-auto text-ink-300">
      <div class="page flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-10 pt-16 sm:pt-24">
        <p class="display text-[clamp(2.6rem,7vw,6rem)] text-white">Your next session<br /><span class="text-brand-500">starts here.</span></p>
        <a routerLink="/memberships" class="btn-go">See memberships <span><app-icon name="arrow-right" [size]="20" /></span></a>
      </div>
      <div class="page grid gap-12 pb-14 pt-16 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.5fr]">
        <div>
          <a routerLink="/" class="text-white" aria-label="GymVerse home"><app-logo /></a>
          <p class="mt-5 max-w-[16rem] text-lg leading-snug text-ink-200">{{ gym.tagline() }}</p>
          <p class="mt-4 text-sm text-ink-400">{{ gym.area() }}</p>
          <p class="mt-2 text-sm text-ink-200"><app-open-now /></p>
        </div>
        <div>
          <h2 class="kicker">Train</h2>
          <ul class="mt-4 space-y-2 text-sm">
            <li><a routerLink="/programs" class="hover:text-white">Programs</a></li>
            <li><a routerLink="/trainers" class="hover:text-white">Trainers</a></li>
            <li><a routerLink="/exercise-plans" class="hover:text-white">Workout plans</a></li>
            <li><a routerLink="/diet-plans" class="hover:text-white">Diet plans</a></li>
            <li><a routerLink="/plate-calculator" class="hover:text-white">Plate calculator</a></li>
            <li><a routerLink="/memberships" class="hover:text-white">Memberships</a></li>
          </ul>
        </div>
        <div>
          <h2 class="kicker">Gym</h2>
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
          <h2 class="kicker">Newsletter</h2>
          <p class="mt-4 text-sm text-ink-400">One email a month: new programs, classes and training tips. Unsubscribe any time.</p>
          <form class="mt-4" (ngSubmit)="subscribe()" novalidate>
            <label for="footer-email" class="sr-only">Email address</label>
            <div class="flex gap-2 lg:flex-col xl:flex-row">
              <input id="footer-email" type="email" name="email" [(ngModel)]="email" class="input !rounded-full px-4 min-w-0 flex-1 border-ink-700 bg-ink-900 text-white placeholder:text-ink-400" placeholder="you@example.com" autocomplete="email" required />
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
      <p appSpotlight class="footer-word display" aria-hidden="true">GymVerse</p>
      <div class="border-t border-white/10">
        <div class="page flex flex-wrap items-center justify-between gap-2 py-6 text-xs text-ink-400">
          <p>&copy; {{ year }} GymVerse. Built by Muhammad Ahmad.</p>
          <p>Members pay at the front desk. No card details are ever collected online. <a routerLink="/privacy" class="underline underline-offset-4 hover:text-white">Privacy</a></p>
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
