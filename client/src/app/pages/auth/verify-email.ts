import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Spinner } from '../../shared/ui';

@Component({
  selector: 'app-verify-email-page',
  imports: [RouterLink, Icon, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-stage page flex justify-center py-16 sm:py-24">
      <div class="card-pad w-full max-w-md text-center">
        @switch (state()) {
          @case ('checking') {
            <div class="flex justify-center text-brand-600"><app-spinner [size]="32" /></div>
            <h1 class="mt-5 text-xl font-semibold">Confirming your email...</h1>
          }
          @case ('done') {
            <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><app-icon name="check-circle" [size]="28" /></span>
            <h1 class="display-i mt-5 text-3xl">Email confirmed</h1>
            <p class="mt-2 text-sm text-ink-600">{{ message() }} Thanks for confirming, you will now get replies and reminders by email.</p>
            <a [routerLink]="auth.signedIn() ? auth.home() : '/auth/login'" class="btn-primary mt-6">
              {{ auth.signedIn() ? 'Go to my dashboard' : 'Sign in' }}
            </a>
          }
          @case ('failed') {
            <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-700"><app-icon name="alert" [size]="28" /></span>
            <h1 class="display-i mt-5 text-3xl">Link expired</h1>
            <p class="mt-2 text-sm text-ink-600">{{ message() }}</p>
            @if (auth.user(); as u) {
              @if (u.emailVerified) {
                <p class="mt-4 text-sm text-emerald-700">Good news: your email is already confirmed.</p>
                <a [routerLink]="auth.home()" class="btn-primary mt-6">Go to my dashboard</a>
              } @else {
                <p class="mt-4 text-sm text-ink-600">We can send a fresh link to <strong>{{ u.email }}</strong>.</p>
                <button type="button" class="btn-primary mt-5" [disabled]="sending()" (click)="resend()">
                  @if (sending()) { <app-spinner [size]="14" /> Sending } @else { <app-icon name="mail" [size]="16" /> Send a new link }
                </button>
              }
            } @else {
              <p class="mt-4 text-sm text-ink-600">Sign in and we will offer to send you a new link.</p>
              <a routerLink="/auth/login" [queryParams]="{ next: '/dashboard' }" class="btn-primary mt-5">Sign in</a>
            }
          }
        }
      </div>
    </section>
  `,
})
export class VerifyEmailPage implements OnInit {
  private api = inject(Api);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);
  readonly token = input.required<string>();
  readonly state = signal<'checking' | 'done' | 'failed'>('checking');
  readonly message = signal('');
  readonly sending = signal(false);

  ngOnInit(): void {
    this.api.postMessage(`/auth/verify-email/${encodeURIComponent(this.token())}`).subscribe({
      next: (message) => {
        this.message.set(message);
        this.state.set('done');
        if (this.auth.signedIn()) this.auth.refresh().subscribe({ error: () => undefined });
      },
      error: (err) => {
        this.message.set(errorMessage(err, 'This link has expired or was already used.'));
        this.state.set('failed');
      },
    });
  }

  resend(): void {
    this.sending.set(true);
    this.api.postMessage('/auth/resend-verification').subscribe({
      next: (message) => {
        this.sending.set(false);
        this.toasts.success(`${message} Check your inbox.`);
        this.auth.refresh().subscribe({ error: () => undefined });
      },
      error: (err) => {
        this.sending.set(false);
        this.toasts.error(errorMessage(err));
        this.auth.refresh().subscribe({ error: () => undefined });
      },
    });
  }
}
