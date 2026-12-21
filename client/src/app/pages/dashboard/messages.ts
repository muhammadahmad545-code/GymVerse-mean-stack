import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { Message } from '../../core/models';
import { Icon } from '../../shared/icon';
import { AgoPipe, Empty, ErrorBox, Loader } from '../../shared/ui';
import { Thread, recipientName } from './thread';

@Component({
  selector: 'app-my-messages-page',
  imports: [RouterLink, Icon, AgoPipe, Empty, ErrorBox, Thread],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-lg font-semibold">My messages</h2>
        <p class="text-sm text-ink-500">Questions you sent to trainers or the gym, with their replies.</p>
      </div>
      <div class="flex gap-2">
        <a routerLink="/trainers" class="btn-outline btn-sm"><app-icon name="users" [size]="14" /> Message a trainer</a>
        <a routerLink="/contact" class="btn-outline btn-sm"><app-icon name="mail" [size]="14" /> Contact the gym</a>
      </div>
    </div>

    @if (list.loading()) {
      <div class="grid gap-6 lg:grid-cols-5">
        <div class="space-y-2 lg:col-span-2">@for (i of [1, 2, 3]; track i) { <div class="skeleton h-20"></div> }</div>
        <div class="skeleton hidden h-80 lg:col-span-3 lg:block"></div>
      </div>
    } @else if (list.error()) {
      <app-error [message]="list.error()!" (retry)="list.load()" />
    } @else if (list.data(); as items) {
      @if (!items.length) {
        <div class="card">
          <app-empty icon="message" title="No messages yet" text="Ask a trainer about their program, or write to the gym. Replies show up here.">
            <a routerLink="/trainers" class="btn-primary btn-sm">Find a trainer</a>
            <a routerLink="/contact" class="btn-outline btn-sm">Contact the gym</a>
          </app-empty>
        </div>
      } @else {
        <div class="grid gap-6 *:min-w-0 lg:grid-cols-5">
          <ul class="space-y-2 lg:col-span-2" aria-label="Conversations">
            @for (m of items; track m._id) {
              <li>
                <button
                  type="button"
                  class="card w-full p-4 text-left transition hover:border-ink-300"
                  [class.ring-2]="openId() === m._id"
                  [class.ring-brand-500]="openId() === m._id"
                  [attr.aria-current]="openId() === m._id ? 'true' : null"
                  (click)="open(m._id)"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="truncate text-xs font-medium text-ink-500">To {{ who(m) }}</span>
                    <span class="shrink-0 text-xs text-ink-400">{{ lastAt(m) | ago }}</span>
                  </div>
                  <p class="mt-1 truncate font-semibold">{{ m.subject }}</p>
                  <div class="mt-1 flex items-center justify-between gap-2">
                    <p class="truncate text-sm text-ink-500">{{ preview(m) }}</p>
                    @if (hasNewReply(m)) {
                      <span class="badge-brand shrink-0">Reply</span>
                    } @else if (!m.replies.length) {
                      <span class="badge shrink-0">Waiting</span>
                    }
                  </div>
                </button>
              </li>
            }
          </ul>
          <div class="scroll-mt-20 lg:col-span-3" id="message-thread">
            @if (detail.loading()) {
              <div class="skeleton h-80"></div>
            } @else if (detail.error()) {
              <app-error [message]="detail.error()!" (retry)="detail.load()" />
            } @else if (detail.data(); as d) {
              <app-thread [message]="d" [subtitle]="'Sent to ' + who(d)" hint="Replies are emailed and shown here." (replied)="replied($event)" />
            } @else {
              <div class="card hidden h-full min-h-60 items-center justify-center p-8 text-center text-sm text-ink-500 lg:flex">Choose a conversation to read it.</div>
            }
          </div>
        </div>
      }
    }
  `,
})
export class MyMessagesPage implements OnInit {
  private api = inject(Api);
  private auth = inject(Auth);
  private router = inject(Router);
  readonly id = input<string>();
  readonly list = new Loader(() => this.api.get<Message[]>('/messages/sent'));
  readonly openId = signal<string | null>(null);
  // The single message has no trainer name, so it is taken from the list.
  readonly detail = new Loader(() =>
    this.api.get<Message>(`/messages/${this.openId()}`).pipe(map((m) => ({ ...m, trainer: this.list.data()?.find((x) => x._id === m._id)?.trainer ?? m.trainer }))),
  );

  ngOnInit(): void {
    this.list.load();
    const id = this.id();
    if (id) this.open(id);
  }

  open(id: string): void {
    this.openId.set(id);
    this.detail.load();
    // On phones the conversation opens below the list, so scroll to it once the address has updated.
    this.router.navigate([], { queryParams: { id }, queryParamsHandling: 'merge', replaceUrl: true }).then(() => {
      if (window.matchMedia('(max-width: 1023px)').matches) {
        setTimeout(() => document.getElementById('message-thread')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      }
    });
  }

  who(m: Message): string {
    return recipientName(this.list.data()?.find((x) => x._id === m._id) ?? m);
  }

  lastAt(m: Message): string {
    return m.replies.length ? m.replies[m.replies.length - 1].at : m.createdAt;
  }

  preview(m: Message): string {
    const last = m.replies[m.replies.length - 1];
    return last ? `${last.byName}: ${last.body}` : m.body;
  }

  hasNewReply(m: Message): boolean {
    const last = m.replies[m.replies.length - 1];
    return !!last && last.by !== this.auth.user()?.id;
  }

  replied(m: Message): void {
    const old = this.detail.data();
    // The reply answer has no populated trainer, so keep the one from the list.
    const merged = { ...m, trainer: old?.trainer ?? m.trainer };
    this.detail.data.set(merged);
    this.list.data.update((items) => (items ? [merged, ...items.filter((x) => x._id !== m._id)] : items));
  }
}
