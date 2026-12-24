import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage, fieldErrors } from '../../core/api';
import { Gym } from '../../core/gym';
import { Auth } from '../../core/auth';
import { Role } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Shot, Sparks } from '../../shared/scenery';
import { Spinner } from '../../shared/ui';

/** A `next` address is followed only if it is a path on this site. */
export function safeNext(next: string | null | undefined): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : null;
}

@Component({
  selector: 'app-login-page',
  imports: [Shot, Sparks, FormsModule, RouterLink, Icon, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-stage page flex justify-center py-12 sm:py-16">
      <div class="auth-photo"><app-shot class="h-full w-full" name="bar" at="50% 45%" sizes="max(52vw, 90vh)" /><app-sparks /></div>
      <div class="w-full max-w-md space-y-6">
        <form class="card-pad" (ngSubmit)="submit()" novalidate>
          <h1 class="display mt-2 text-3xl">Sign in</h1>
          <p class="mt-2 text-sm text-ink-600">Pick up where you left off: your programs, plans and messages.</p>

          @if (error()) {
            <div class="mt-5 flex gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
              <app-icon name="alert" [size]="18" class="mt-0.5" /> {{ error() }}
            </div>
          }

          <div class="mt-6 space-y-4">
            <div>
              <label class="label" for="email">Email</label>
              <input id="email" name="email" type="email" class="input" autocomplete="email" [class.invalid]="errors()['email']" [(ngModel)]="email" required />
              @if (errors()['email']) { <p class="field-error">{{ errors()['email'] }}</p> }
            </div>
            <div>
              <div class="flex items-center justify-between">
                <label class="label" for="password">Password</label>
                <a routerLink="/auth/forgot-password" class="mb-1.5 text-xs font-medium text-brand-700 hover:underline">Forgot password?</a>
              </div>
              <div class="relative">
                <input
                  id="password"
                  name="password"
                  class="input pr-11"
                  autocomplete="current-password"
                  [type]="show() ? 'text' : 'password'"
                  [class.invalid]="errors()['password']"
                  [(ngModel)]="password"
                  required
                />
                <button
                  type="button"
                  class="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-500 hover:text-ink-800"
                  [attr.aria-label]="show() ? 'Hide password' : 'Show password'"
                  [attr.aria-pressed]="show()"
                  (click)="show.set(!show())"
                >
                  <app-icon [name]="show() ? 'eye-off' : 'eye'" [size]="18" />
                </button>
              </div>
              @if (errors()['password']) { <p class="field-error">{{ errors()['password'] }}</p> }
            </div>
          </div>

          <button type="submit" class="btn-primary mt-6 w-full" [disabled]="busy()">
            @if (busy() === 'form') { <app-spinner [size]="16" /> Signing in } @else { Sign in }
          </button>
          <p class="mt-5 text-center text-sm text-ink-600">
            New to GymVerse?
            <a routerLink="/auth/register" [queryParams]="next() ? { next: next() } : {}" class="font-semibold text-brand-700 hover:underline">Create an account</a>
          </p>
        </form>

        @if (gym.demoLogin()) {
          <div class="card-pad">
            <h2 class="text-base font-semibold">Try a demo account</h2>
            <p class="mt-1 text-sm text-ink-600">
              Look around without signing up. Demo accounts are shared, so please keep things friendly. The password for all three is
              <code class="rounded bg-ink-100 px-1.5 py-0.5 text-xs">GymVerse123</code>.
            </p>
            <ul class="mt-4 space-y-3">
              @for (d of demos; track d.role) {
                <li class="flex items-center gap-3 rounded-xl border border-ink-200 p-3">
                  <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-900 text-white"><app-icon [name]="d.icon" /></span>
                  <div class="min-w-0 flex-1">
                    <p class="text-sm font-semibold">{{ d.name }}</p>
                    <p class="text-xs text-ink-500">{{ d.text }}</p>
                  </div>
                  <button type="button" class="btn-dark btn-sm shrink-0" [disabled]="busy()" (click)="demo(d.role)" [attr.aria-label]="'Sign in as the demo ' + d.name.toLowerCase()">
                    @if (busy() === d.role) { <app-spinner [size]="12" /> } @else { Sign in }
                  </button>
                </li>
              }
            </ul>
          </div>
        }
      </div>
    </section>
  `,
})
export class LoginPage {
  private auth = inject(Auth);
  readonly gym = inject(Gym);
  private router = inject(Router);
  private toasts = inject(Toasts);
  readonly next = input<string>();

  email = '';
  password = '';
  readonly show = signal(false);
  readonly busy = signal<false | 'form' | Role>(false);
  readonly error = signal('');
  readonly errors = signal<Record<string, string>>({});

  readonly demos: { role: Role; name: string; icon: string; text: string }[] = [
    { role: 'member', name: 'Member', icon: 'user', text: 'Follow programs, tick off sessions, save plans and message trainers.' },
    { role: 'trainer', name: 'Trainer', icon: 'dumbbell', text: 'Write programs and plans, publish blog posts and answer members.' },
    { role: 'admin', name: 'Admin', icon: 'shield', text: 'Approve trainers, review posts and photos, and run the gym.' },
  ];

  submit(): void {
    const errors: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(this.email.trim())) errors['email'] = 'Enter a valid email address.';
    if (!this.password) errors['password'] = 'Enter your password.';
    this.errors.set(errors);
    this.error.set('');
    if (Object.keys(errors).length) return;
    this.busy.set('form');
    this.auth.login(this.email.trim(), this.password).subscribe({
      next: (s) => this.done(s.user.name),
      error: (err) => this.fail(err),
    });
  }

  demo(role: Role): void {
    this.error.set('');
    this.busy.set(role);
    this.auth.demo(role).subscribe({
      next: (s) => this.done(s.user.name),
      error: (err) => this.fail(err),
    });
  }

  private done(name: string): void {
    this.busy.set(false);
    this.toasts.success(`Welcome back, ${name.split(' ')[0]}.`);
    this.router.navigateByUrl(safeNext(this.next()) || this.auth.home());
  }

  private fail(err: unknown): void {
    this.busy.set(false);
    this.errors.set(fieldErrors(err));
    this.error.set(errorMessage(err, 'Could not sign you in. Please try again.'));
  }
}
