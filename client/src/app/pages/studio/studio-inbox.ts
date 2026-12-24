import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { Message, Paged } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { AgoPipe, Empty, ErrorBox, LabelPipe, Loader, Pager, Spinner } from '../../shared/ui';
import { Thread } from '../dashboard/thread';
import { NoTrainerNote, isForbidden } from './parts';

const FILTERS = [
  { value: '', label: 'Open' },
  { value: 'new', label: 'New' },
  { value: 'read', label: 'Read' },
  { value: 'replied', label: 'Replied' },
  { value: 'archived', label: 'Archived' },
];

@Component({
  selector: 'app-studio-inbox-page',
  imports: [RouterLink, Icon, AgoPipe, Empty, ErrorBox, Pager, Spinner, Thread, NoTrainerNote, LabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-lg font-semibold">Inbox</h2>
        <p class="text-sm text-ink-500">
          @if (isAdmin()) {
            Messages sent to the gym through the contact form. You can also manage them in <a routerLink="/admin/messages" class="font-medium text-brand-700 hover:underline">the admin gym inbox</a>.
          } @else {
            Questions members sent you from your profile. Your reply is emailed to them and shows in their dashboard.
          }
        </p>
      </div>
      @if (list.data(); as res) {
        @if (res.meta.unread) { <span class="badge-brand">{{ res.meta.unread }} new</span> }
      }
    </div>

    @if (blocked()) {
      <app-no-trainer-note what="Member messages" />
    } @else {
      <div class="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        @for (f of filters; track f.value) {
          <button type="button" class="chip" [class.active]="(status() || '') === f.value" [attr.aria-pressed]="(status() || '') === f.value" (click)="filter(f.value)">{{ f.label }}</button>
        }
      </div>

      @if (list.loading() && !list.data()) {
        <div class="grid gap-6 lg:grid-cols-5">
          <div class="space-y-2 lg:col-span-2">@for (i of [1, 2, 3]; track i) { <div class="skeleton h-20"></div> }</div>
          <div class="skeleton hidden h-80 lg:col-span-3 lg:block"></div>
        </div>
      } @else if (list.error()) {
        <app-error [message]="list.error()!" (retry)="list.load()" />
      } @else if (list.data(); as res) {
        @if (!res.items.length) {
          <div class="card">
            <app-empty icon="inbox" [title]="status() ? 'No messages here' : 'Your inbox is empty'" [text]="status() ? 'Try another filter.' : 'When members message you from your profile, their questions appear here.'" />
          </div>
        } @else {
          <div class="grid gap-6 *:min-w-0 lg:grid-cols-5">
            <div class="lg:col-span-2">
              <ul class="space-y-2" aria-label="Messages" [class.opacity-60]="list.loading()">
                @for (m of res.items; track m._id) {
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
                        <span class="truncate text-sm" [class.font-semibold]="m.status === 'new'">{{ m.name }}</span>
                        <span class="shrink-0 text-xs text-ink-500">{{ m.createdAt | ago }}</span>
                      </div>
                      <p class="mt-1 truncate text-sm" [class.font-semibold]="m.status === 'new'">{{ m.subject }}</p>
                      <div class="mt-1 flex items-center justify-between gap-2">
                        <p class="truncate text-xs text-ink-500">{{ m.body }}</p>
                        <span class="shrink-0" [class]="badge(m.status)">{{ m.status | label }}</span>
                      </div>
                    </button>
                  </li>
                }
              </ul>
              <app-pager [meta]="res.meta" (go)="goPage($event)" />
            </div>
            <div class="scroll-mt-20 lg:col-span-3" id="message-thread">
              @if (detail.loading()) {
                <div class="skeleton h-80"></div>
              } @else if (detail.error()) {
                <app-error [message]="detail.error()!" (retry)="detail.load()" />
              } @else if (detail.data(); as d) {
                <div class="mb-3 flex flex-wrap items-center justify-end gap-2">
                  <a [href]="'mailto:' + d.email" class="btn-ghost btn-sm"><app-icon name="mail" [size]="14" /> {{ d.email }}</a>
                  @if (d.status === 'archived') {
                    <button type="button" class="btn-outline btn-sm" [disabled]="archiving()" (click)="setStatus(d, 'read')">Move back to inbox</button>
                  } @else {
                    <button type="button" class="btn-outline btn-sm" [disabled]="archiving()" (click)="setStatus(d, 'archived')">
                      @if (archiving()) { <app-spinner [size]="12" /> } Archive
                    </button>
                  }
                </div>
                <app-thread [message]="d" [subtitle]="'From ' + d.name" hint="Your reply is emailed to the member." (replied)="replied($event)" />
              } @else {
                <div class="card hidden min-h-60 items-center justify-center p-8 text-center text-sm text-ink-500 lg:flex">Choose a message to read and reply.</div>
              }
            </div>
          </div>
        }
      }
    }
  `,
})
export class StudioInboxPage {
  private api = inject(Api);
  private auth = inject(Auth);
  private router = inject(Router);
  private toasts = inject(Toasts);
  readonly status = input<string>();
  readonly page = input<string>();
  readonly filters = FILTERS;
  readonly pageNumber = computed(() => Math.max(1, Number(this.page()) || 1));
  readonly blocked = signal(false);
  readonly openId = signal<string | null>(null);
  readonly archiving = signal(false);
  readonly list = new Loader<Paged<Message>>(() =>
    this.api.page<Message>('/messages/inbox', { status: this.status(), page: this.pageNumber() }).pipe(
      catchError((err) => {
        if (isForbidden(err)) this.blocked.set(true);
        return throwError(() => err);
      }),
    ),
  );
  readonly detail = new Loader(() => this.api.get<Message>(`/messages/${this.openId()}`));

  constructor() {
    effect(() => {
      this.status();
      this.pageNumber();
      untracked(() => this.list.load(true));
    });
  }

  isAdmin(): boolean {
    return this.auth.has('admin');
  }

  badge(status: string): string {
    return status === 'new' ? 'badge-brand' : status === 'replied' ? 'badge-green' : 'badge';
  }

  filter(value: string): void {
    this.openId.set(null);
    this.detail.data.set(null);
    this.router.navigate([], { queryParams: { status: value || null, page: null }, queryParamsHandling: 'merge' });
  }

  goPage(page: number): void {
    this.router.navigate([], { queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge' });
  }

  open(id: string): void {
    this.openId.set(id);
    this.detail.load();
    // Opening marks a new message as read on the server; show that straight away.
    this.patch(id, (m) => (m.status === 'new' ? { ...m, status: 'read' } : m), true);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      setTimeout(() => document.getElementById('message-thread')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  replied(m: Message): void {
    if (this.openId() === m._id) this.detail.data.set(m);
    this.patch(m._id, () => m);
  }

  setStatus(m: Message, status: 'read' | 'archived'): void {
    this.archiving.set(true);
    this.api.put<Message>(`/messages/${m._id}/status`, { status }).subscribe({
      next: (n) => {
        this.archiving.set(false);
        // Archiving removes it from the open list, and bringing it back removes it from the archive.
        const filter = this.status();
        const leaves = filter === 'archived' ? status !== 'archived' : status === 'archived' || (!!filter && filter !== status);
        if (this.openId() === n._id) this.detail.data.set(n);
        if (leaves) this.list.data.update((res) => res && { ...res, items: res.items.filter((x) => x._id !== n._id) });
        else this.patch(n._id, () => n);
        this.toasts.success(status === 'archived' ? 'Message archived.' : 'Message moved back to your inbox.');
      },
      error: (err) => {
        this.archiving.set(false);
        this.toasts.error(errorMessage(err));
      },
    });
  }

  private patch(id: string, change: (m: Message) => Message, countRead = false): void {
    this.list.data.update((res) => {
      if (!res) return res;
      const before = res.items.find((x) => x._id === id);
      const wasNew = countRead && before?.status === 'new';
      return { items: res.items.map((x) => (x._id === id ? change(x) : x)), meta: { ...res.meta, unread: Math.max(0, (res.meta.unread ?? 0) - (wasNew ? 1 : 0)) } };
    });
  }
}
