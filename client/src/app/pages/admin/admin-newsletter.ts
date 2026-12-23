import { Slide } from '../../shared/fx';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { PageMeta } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, LabelPipe, Loader, Pager, Spinner } from '../../shared/ui';
import { AdminHead, badgeClass } from './admin-shared';
import { Dialog } from '../../shared/dialog';

interface Subscriber {
  _id: string;
  email: string;
  status: 'subscribed' | 'unsubscribed';
  source?: string;
  createdAt: string;
}

interface Issue {
  _id: string;
  subject: string;
  body: string;
  sentAt?: string;
  recipients: number;
  author?: { _id: string; name: string } | null;
  createdAt: string;
}

@Component({
  selector: 'app-admin-newsletter',
  imports: [Slide, FormsModule, DatePipe, Icon, Empty, ErrorBox, LabelPipe, Pager, Spinner, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Newsletter" text="Write an issue and send it to everyone who is subscribed. Each email carries its own one-click unsubscribe link." />

    <div class="grid gap-6 xl:grid-cols-5">
      <section class="card-pad xl:col-span-3" aria-labelledby="compose-title">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="compose-title" class="text-lg font-semibold">Write an issue</h2>
          <div appSlide class="tabs border-none" role="group" aria-label="Editor view">
            <button type="button" class="tab" [class.active]="!preview()" [attr.aria-pressed]="!preview()" (click)="preview.set(false)">Write</button>
            <button type="button" class="tab" [class.active]="preview()" [attr.aria-pressed]="preview()" (click)="preview.set(true)">Preview</button>
          </div>
        </div>

        <form class="mt-4" (ngSubmit)="send()" novalidate>
          @if (!preview()) {
            <div>
              <label for="issue-subject" class="label">Subject</label>
              <input id="issue-subject" name="subject" class="input" maxlength="120" [class.invalid]="errors()['subject']" [(ngModel)]="subject" placeholder="For example: New strength program and holiday hours" />
              @if (errors()['subject']) {
                <p class="field-error">{{ errors()['subject'] }}</p>
              }
            </div>
            <div class="mt-4">
              <label for="issue-body" class="label">Message</label>
              <textarea id="issue-body" name="body" rows="12" maxlength="10000" class="input" [class.invalid]="errors()['body']" [(ngModel)]="body" placeholder="Leave an empty line between paragraphs."></textarea>
              @if (errors()['body']) {
                <p class="field-error">{{ errors()['body'] }}</p>
              } @else {
                <p class="hint">{{ body().trim().length }}/10000 characters, at least 50. Leave an empty line between paragraphs.</p>
              }
            </div>
          } @else {
            <div class="rounded-2xl border border-ink-200 bg-ink-50 p-4 sm:p-6">
              <p class="text-xs text-ink-500">Subject</p>
              <p class="font-semibold text-ink-900">{{ subject().trim() || 'No subject yet' }}</p>
              <div class="mt-4 rounded-xl bg-white p-5 shadow-sm">
                <h3 class="text-lg font-semibold">{{ subject().trim() || 'No subject yet' }}</h3>
                <div class="prose-body mt-3">
                  @for (p of paragraphs(); track $index) {
                    <p>{{ p }}</p>
                  } @empty {
                    <p class="text-ink-500">Nothing written yet.</p>
                  }
                  <p class="text-xs text-ink-500">Unsubscribe: a personal link is added here for each reader.</p>
                </div>
              </div>
            </div>
          }

          <div class="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" class="btn-primary" [disabled]="sending() || !activeCount()">
              @if (sending()) {
                <app-spinner [size]="16" /> Sending to {{ activeCount() }} people
              } @else {
                <app-icon name="send" [size]="16" /> Send to {{ activeCount() }} {{ activeCount() === 1 ? 'subscriber' : 'subscribers' }}
              }
            </button>
            @if (subscribers.data() && !activeCount()) {
              <p class="text-sm text-ink-500">There is no one to send to yet.</p>
            }
          </div>
        </form>
      </section>

      <section class="xl:col-span-2" aria-labelledby="issues-title">
        <h2 id="issues-title" class="mb-3 text-lg font-semibold">Sent issues</h2>
        @if (issues.error()) {
          <app-error [message]="issues.error()!" (retry)="issues.load()" />
        } @else if (!issues.data()) {
          <div class="card-pad space-y-3" aria-busy="true" aria-label="Loading"><div class="skeleton h-4 w-2/3"></div><div class="skeleton h-4 w-1/2"></div></div>
        } @else if (issues.data()!.length) {
          <ul class="card divide-y divide-ink-100">
            @for (i of issues.data()!; track i._id) {
              <li>
                <details class="group p-4">
                  <summary class="flex cursor-pointer list-none items-start justify-between gap-3">
                    <span class="min-w-0">
                      <span class="block truncate text-sm font-medium text-ink-900">{{ i.subject }}</span>
                      <span class="block text-xs text-ink-500">{{ i.sentAt || i.createdAt | date: 'd MMM y' }}, {{ i.recipients }} {{ i.recipients === 1 ? 'reader' : 'readers' }}{{ i.author ? ', by ' + i.author.name : '' }}</span>
                    </span>
                    <app-icon name="chevron-down" [size]="16" class="mt-0.5 shrink-0 text-ink-500 transition group-open:rotate-180" />
                  </summary>
                  <p class="mt-3 whitespace-pre-line text-sm leading-6 text-ink-700">{{ i.body }}</p>
                </details>
              </li>
            }
          </ul>
        } @else {
          <div class="card"><app-empty icon="newspaper" title="No issues sent yet" text="Your first issue will be listed here after you send it." /></div>
        }
      </section>
    </div>

    <section class="mt-10" aria-labelledby="subs-title">
      <div class="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="subs-title" class="text-lg font-semibold">Subscribers</h2>
          @if (subscribers.data(); as s) {
            <p class="text-sm text-ink-500">{{ activeCount() }} subscribed{{ filter() === '' ? ', ' + (s.meta.total - activeCount()) + ' unsubscribed' : '' }}</p>
          }
        </div>
        <div class="flex gap-2" role="group" aria-label="Filter subscribers">
          @for (f of subscriberFilters; track f.value) {
            <button type="button" class="chip" [class.active]="filter() === f.value" [attr.aria-pressed]="filter() === f.value" (click)="setFilter(f.value)">{{ f.text }}</button>
          }
        </div>
      </div>
      @if (subscribers.error()) {
        <app-error [message]="subscribers.error()!" (retry)="subscribers.load(true)" />
      } @else if (!subscribers.data()) {
        <div class="card space-y-3 p-5" aria-busy="true" aria-label="Loading">
          @for (i of [1, 2, 3]; track i) {
            <div class="skeleton h-8 w-full"></div>
          }
        </div>
      } @else if (subscribers.data()!.items.length) {
        <div class="table-wrap" [class.opacity-60]="subscribers.loading()">
          <table class="table">
            <thead>
              <tr>
                <th scope="col">Email</th>
                <th scope="col">Status</th>
                <th scope="col">Signed up from</th>
                <th scope="col">Since</th>
              </tr>
            </thead>
            <tbody>
              @for (s of subscribers.data()!.items; track s._id) {
                <tr>
                  <td class="font-medium text-ink-900">{{ s.email }}</td>
                  <td><span [class]="badge(s.status)">{{ s.status | label }}</span></td>
                  <td>{{ s.source | label }}</td>
                  <td class="whitespace-nowrap">{{ s.createdAt | date: 'd MMM y' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="subscribers.data()!.meta" (go)="goTo($event)" />
      } @else {
        <div class="card"><app-empty icon="mail" title="No subscribers here" text="People join from the newsletter box at the bottom of every page." /></div>
      }
    </section>
  `,
})
export class AdminNewsletterPage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private toasts = inject(Toasts);

  readonly badge = badgeClass;
  readonly subscriberFilters = [
    { value: '', text: 'All' },
    { value: 'subscribed', text: 'Subscribed' },
    { value: 'unsubscribed', text: 'Unsubscribed' },
  ];
  readonly filter = signal('');
  private page = 1;

  readonly subscribers = new Loader(() => this.api.page<Subscriber>('/newsletter/subscribers', { status: this.filter(), page: this.page, limit: 25 }));
  readonly issues = new Loader(() => this.api.get<Issue[]>('/newsletter/issues'));
  readonly activeCount = computed(() => (this.subscribers.data()?.meta as (PageMeta & { active?: number }) | undefined)?.active ?? 0);

  readonly subject = signal('');
  readonly body = signal('');
  readonly preview = signal(false);
  readonly sending = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly paragraphs = computed(() =>
    this.body()
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean),
  );

  ngOnInit(): void {
    this.subscribers.load();
    this.issues.load();
  }

  setFilter(value: string): void {
    this.filter.set(value);
    this.page = 1;
    this.subscribers.load(true);
  }

  goTo(page: number): void {
    this.page = page;
    this.subscribers.load(true);
  }

  async send(): Promise<void> {
    const subject = this.subject().trim();
    const body = this.body().trim();
    const errors: Record<string, string> = {};
    if (subject.length < 5 || subject.length > 120) errors['subject'] = 'Write a subject of 5 to 120 characters.';
    if (body.length < 50 || body.length > 10000) errors['body'] = 'Write at least 50 characters (up to 10000).';
    this.errors.set(errors);
    if (Object.keys(errors).length) {
      this.preview.set(false);
      return;
    }
    const n = this.activeCount();
    if (!await this.dialog.ask(`Send "${subject}" to ${n} ${n === 1 ? 'subscriber' : 'subscribers'} now? Emails cannot be called back once sent.`)) return;
    this.sending.set(true);
    this.api.post<Issue>('/newsletter/issues', { subject, body }).subscribe({
      next: (issue) => {
        this.sending.set(false);
        this.subject.set('');
        this.body.set('');
        this.preview.set(false);
        this.issues.data.update((list) => [issue, ...(list || [])]);
        this.issues.load(true);
        this.toasts.success(`Sending to ${issue.recipients} ${issue.recipients === 1 ? 'subscriber' : 'subscribers'}. It can take a few minutes.`);
      },
      error: (err) => {
        this.sending.set(false);
        const fields = fieldErrors(err);
        this.errors.set(fields);
        if (Object.keys(fields).length) this.preview.set(false);
        this.toasts.error(errorMessage(err, 'The issue could not be sent.'));
      },
    });
  }
}
