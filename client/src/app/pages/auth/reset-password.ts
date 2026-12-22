import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { Session } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Plate } from '../../shared/plate';
import { Spinner } from '../../shared/ui';

@Component({
  selector: 'app-reset-password-page',
  imports: [Plate, FormsModule, RouterLink, Icon, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-stage page flex justify-center py-12 sm:py-16">
      <app-plate class="auth-plate roll-in-now" color="yellow" top="Reset" bottom="GymVerse" />
      <form class="card-pad w-full max-w-md" (ngSubmit)="submit()" novalidate>
        <h1 class="display mt-2 text-3xl">Choose a new password</h1>
        <p class="mt-2 text-sm text-ink-600">Use at least 8 characters with a letter and a number. You will be signed in straight away.</p>

        @if (error()) {
          <div class="mt-5 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
            {{ error() }}
            <a routerLink="/auth/forgot-password" class="ml-1 font-semibold underline">Ask for a new link</a>
          </div>
        }

        <div class="mt-6 space-y-4">
          <div>
            <label class="label" for="password">New password</label>
            <div class="relative">
              <input id="password" name="password" class="input pr-11" autocomplete="new-password" maxlength="100" [type]="show() ? 'text' : 'password'" [class.invalid]="errors()['password']" [(ngModel)]="password" />
              <button type="button" class="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-500 hover:text-ink-800" [attr.aria-label]="show() ? 'Hide password' : 'Show password'" [attr.aria-pressed]="show()" (click)="show.set(!show())">
                <app-icon [name]="show() ? 'eye-off' : 'eye'" [size]="18" />
              </button>
            </div>
            @if (errors()['password']) { <p class="field-error">{{ errors()['password'] }}</p> }
          </div>
          <div>
            <label class="label" for="confirm">Type it again</label>
            <input id="confirm" name="confirm" class="input" autocomplete="new-password" [type]="show() ? 'text' : 'password'" [class.invalid]="errors()['confirm']" [(ngModel)]="confirm" />
            @if (errors()['confirm']) { <p class="field-error">{{ errors()['confirm'] }}</p> }
          </div>
        </div>
        <button type="submit" class="btn-primary mt-6 w-full" [disabled]="busy()">
          @if (busy()) { <app-spinner [size]="16" /> Saving } @else { Save and sign in }
        </button>
      </form>
    </section>
  `,
})
export class ResetPasswordPage {
  private api = inject(Api);
  private auth = inject(Auth);
  private router = inject(Router);
  private toasts = inject(Toasts);
  readonly token = input.required<string>();
  password = '';
  confirm = '';
  readonly show = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly errors = signal<Record<string, string>>({});

  submit(): void {
    const errors: Record<string, string> = {};
    if (this.password.length < 8 || !/[A-Za-z]/.test(this.password) || !/\d/.test(this.password)) errors['password'] = 'Use at least 8 characters with a letter and a number.';
    else if (this.confirm !== this.password) errors['confirm'] = 'The two passwords do not match.';
    this.errors.set(errors);
    this.error.set('');
    if (Object.keys(errors).length) return;
    this.busy.set(true);
    this.api.post<Session>(`/auth/reset-password/${encodeURIComponent(this.token())}`, { password: this.password }).subscribe({
      next: (session) => {
        this.busy.set(false);
        this.auth.start(session);
        this.toasts.success('Your password is changed and you are signed in.');
        this.router.navigateByUrl(this.auth.home());
      },
      error: (err) => {
        this.busy.set(false);
        const fields = fieldErrors(err);
        this.errors.set(fields['password'] ? { password: fields['password'] } : {});
        this.error.set(fields['token'] || errorMessage(err));
      },
    });
  }
}
