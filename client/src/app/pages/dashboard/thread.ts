import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { Message } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Avatar, Spinner } from '../../shared/ui';

/** Who a message was sent to, in words. */
export function recipientName(m: Message): string {
  if (m.to === 'gym') return 'GymVerse team';
  const t = m.trainer;
  return t && typeof t === 'object' && t.user ? t.user.name : 'Trainer';
}

/** One conversation: the first message, every reply, and a reply box. Used by members and trainers. */
@Component({
  selector: 'app-thread',
  imports: [FormsModule, DatePipe, Avatar, Icon, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let m = message();
    <article class="card flex h-full flex-col">
      <header class="border-b border-ink-100 p-5">
        <h2 class="text-lg font-semibold leading-snug">{{ m.subject }}</h2>
        <p class="mt-1 text-sm text-ink-500">{{ subtitle() }}</p>
      </header>
      <ol class="flex-1 space-y-4 p-5">
        <li class="flex gap-3" [class.flex-row-reverse]="firstIsMine()">
          <app-avatar [name]="m.name" [size]="34" />
          <div class="max-w-[85%] rounded-2xl px-4 py-3" [class]="firstIsMine() ? 'bg-brand-50' : 'bg-ink-100'">
            <p class="text-xs font-semibold text-ink-700">{{ m.name }} <span class="font-normal text-ink-500">· {{ m.createdAt | date: 'd MMM y, h:mm a' }}</span></p>
            <p class="mt-1 whitespace-pre-line text-sm text-ink-800">{{ m.body }}</p>
          </div>
        </li>
        @for (r of m.replies; track r._id) {
          <li class="flex gap-3" [class.flex-row-reverse]="r.by === auth.user()?.id">
            <app-avatar [name]="r.byName" [size]="34" />
            <div class="max-w-[85%] rounded-2xl px-4 py-3" [class]="r.by === auth.user()?.id ? 'bg-brand-50' : 'bg-ink-100'">
              <p class="text-xs font-semibold text-ink-700">{{ r.byName }} <span class="font-normal text-ink-500">· {{ r.at | date: 'd MMM y, h:mm a' }}</span></p>
              <p class="mt-1 whitespace-pre-line text-sm text-ink-800">{{ r.body }}</p>
            </div>
          </li>
        }
      </ol>
      <form class="border-t border-ink-100 p-5" (ngSubmit)="send()">
        <label class="label" for="reply-body">Your reply</label>
        <textarea id="reply-body" name="body" rows="4" class="input" [class.invalid]="error()" [(ngModel)]="body" maxlength="3000" placeholder="Write your reply"></textarea>
        @if (error()) {
          <p class="field-error">{{ error() }}</p>
        }
        <div class="mt-3 flex items-center justify-between gap-3">
          <p class="hint mt-0">{{ hint() }}</p>
          <button type="submit" class="btn-primary" [disabled]="sending()">
            @if (sending()) { <app-spinner [size]="14" /> Sending } @else { <app-icon name="send" [size]="16" /> Send reply }
          </button>
        </div>
      </form>
    </article>`,
})
export class Thread {
  private api = inject(Api);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);
  readonly message = input.required<Message>();
  readonly subtitle = input('');
  readonly hint = input('');
  readonly replied = output<Message>();
  readonly sending = signal(false);
  readonly error = signal('');
  body = '';
  private shownId = '';

  constructor() {
    // A half-written reply belongs to one conversation: clear it when another one is opened.
    effect(() => {
      const id = this.message()._id;
      if (id !== this.shownId) {
        this.shownId = id;
        this.body = '';
        this.error.set('');
      }
    });
  }

  firstIsMine(): boolean {
    const from = this.message().from;
    const id = from && typeof from === 'object' ? from._id : from;
    return !!id && id === this.auth.user()?.id;
  }

  send(): void {
    const text = this.body.trim();
    if (text.length < 2) return this.error.set('Write at least 2 characters.');
    this.error.set('');
    this.sending.set(true);
    this.api.post<Message>(`/messages/${this.message()._id}/reply`, { body: text }).subscribe({
      next: (m) => {
        this.sending.set(false);
        this.body = '';
        this.toasts.success('Reply sent.');
        this.replied.emit(m);
      },
      error: (err) => {
        this.sending.set(false);
        this.error.set(fieldErrors(err)['body'] || errorMessage(err));
      },
    });
  }
}
