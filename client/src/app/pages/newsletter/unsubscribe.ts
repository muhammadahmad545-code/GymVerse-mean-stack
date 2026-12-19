import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { UI } from '../../shared/ui';

/** Opened from the link at the bottom of every newsletter email. */
@Component({
  selector: 'app-unsubscribe-page',
  imports: [RouterLink, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page flex justify-center py-16 sm:py-24">
      <div class="card-pad w-full max-w-md text-center">
        @if (done()) {
          <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><app-icon name="check-circle" [size]="28" /></span>
          <h1 class="mt-4 text-2xl font-semibold">You are unsubscribed</h1>
          <p class="mt-2 text-sm text-ink-600">{{ done() }}</p>
          <p class="mt-1 text-sm text-ink-500">You can subscribe again any time from the form at the bottom of the site.</p>
          <a routerLink="/" class="btn-outline mt-6">Back to the home page</a>
        } @else if (!valid()) {
          <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600"><app-icon name="alert" [size]="28" /></span>
          <h1 class="mt-4 text-2xl font-semibold">This link is not complete</h1>
          <p class="mt-2 text-sm text-ink-600">Please open the unsubscribe link from the newsletter email again. If it still does not work, contact us and we will remove you by hand.</p>
          <a routerLink="/contact" class="btn-outline mt-6">Contact the gym</a>
        } @else {
          <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-ink-100 text-ink-600"><app-icon name="mail" [size]="26" /></span>
          <h1 class="mt-4 text-2xl font-semibold">Unsubscribe from GymVerse news?</h1>
          <p class="mt-2 text-sm text-ink-600">
            We will stop sending the newsletter to <strong class="break-all text-ink-900">{{ email() }}</strong>. Account emails, like password resets, are not affected.
          </p>
          @if (error()) {
            <p class="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() }}</p>
          }
          <div class="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" class="btn-primary" [disabled]="sending()" (click)="confirm()">
              @if (sending()) {
                <app-spinner [size]="14" />
              }
              Yes, unsubscribe me
            </button>
            <a routerLink="/" class="btn-ghost">Keep me subscribed</a>
          </div>
        }
      </div>
    </div>
  `,
})
export class UnsubscribePage {
  private api = inject(Api);

  readonly email = input<string>();
  readonly token = input<string>();

  readonly valid = computed(() => !!this.email() && /^[0-9a-f]{32}$/i.test(this.token() || ''));
  readonly sending = signal(false);
  readonly error = signal('');
  readonly done = signal('');

  confirm(): void {
    this.sending.set(true);
    this.error.set('');
    this.api.postMessage('/newsletter/unsubscribe', { email: this.email(), token: this.token() }).subscribe({
      next: (message) => {
        this.sending.set(false);
        this.done.set(message);
      },
      error: (err) => {
        this.sending.set(false);
        this.error.set(errorMessage(err, 'You could not be unsubscribed. Please try again.'));
      },
    });
  }
}
