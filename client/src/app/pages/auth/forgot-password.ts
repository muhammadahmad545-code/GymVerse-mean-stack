import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Icon } from '../../shared/icon';
import { Plate } from '../../shared/plate';
import { Spinner } from '../../shared/ui';

@Component({
  selector: 'app-forgot-password-page',
  imports: [Plate, FormsModule, RouterLink, Icon, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-stage page flex justify-center py-12 sm:py-16">
      <app-plate class="auth-plate roll-in-now" color="yellow" top="Forgot?" bottom="GymVerse" />
      <div class="card-pad w-full max-w-md">
        <h1 class="display mt-2 text-3xl">Forgot your password?</h1>
        @if (sent(); as message) {
          <div class="mt-6 flex gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
            <app-icon name="mail" class="mt-0.5" />
            <div>
              <p class="font-semibold">{{ message }}</p>
              <p class="mt-1">The link works for one hour. If nothing arrives in a few minutes, check your spam folder or try again.</p>
            </div>
          </div>
          <div class="mt-6 flex flex-wrap gap-2">
            <a routerLink="/auth/login" class="btn-primary">Back to sign in</a>
            <button type="button" class="btn-ghost" (click)="sent.set('')">Use another email</button>
          </div>
        } @else {
          <p class="mt-2 text-sm text-ink-600">Enter the email you signed up with and we will send you a link to choose a new password.</p>
          <form class="mt-6" (ngSubmit)="submit()" novalidate>
            @if (error()) {
              <p class="mb-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">{{ error() }}</p>
            }
            <label class="label" for="email">Email</label>
            <input id="email" name="email" type="email" class="input" autocomplete="email" [class.invalid]="fieldError()" [(ngModel)]="email" />
            @if (fieldError()) { <p class="field-error">{{ fieldError() }}</p> }
            <button type="submit" class="btn-primary mt-5 w-full" [disabled]="busy()">
              @if (busy()) { <app-spinner [size]="16" /> Sending } @else { Send reset link }
            </button>
          </form>
          <p class="mt-5 text-center text-sm text-ink-600">Remembered it? <a routerLink="/auth/login" class="font-semibold text-brand-700 hover:underline">Sign in</a></p>
        }
      </div>
    </section>
  `,
})
export class ForgotPasswordPage {
  private api = inject(Api);
  email = '';
  readonly busy = signal(false);
  readonly sent = signal('');
  readonly error = signal('');
  readonly fieldError = signal('');

  submit(): void {
    this.error.set('');
    if (!/^\S+@\S+\.\S+$/.test(this.email.trim())) return this.fieldError.set('Enter a valid email address.');
    this.fieldError.set('');
    this.busy.set(true);
    this.api.postMessage('/auth/forgot-password', { email: this.email.trim() }).subscribe({
      next: (message) => {
        this.busy.set(false);
        this.sent.set(message);
      },
      error: (err) => {
        this.busy.set(false);
        this.fieldError.set(fieldErrors(err)['email'] || '');
        this.error.set(errorMessage(err));
      },
    });
  }
}
