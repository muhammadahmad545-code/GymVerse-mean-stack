import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, LabelPipe, Loader, Pager, Spinner } from '../../shared/ui';
import { AdminHead, badgeClass } from './admin-shared';

interface OutboxEmail {
  _id: string;
  to: string;
  subject: string;
  html: string;
  kind: string;
  status: 'sent' | 'stored' | 'failed';
  error?: string;
  createdAt: string;
}

interface Health {
  status: string;
  database: string;
  email: 'smtp' | 'outbox only';
}

@Component({
  selector: 'app-admin-outbox',
  imports: [DatePipe, Icon, Empty, ErrorBox, LabelPipe, Pager, Spinner, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Email outbox" text="Every email the site has sent or kept: password resets, replies, approvals, newsletters and more.">
      <button type="button" class="btn-primary" [disabled]="testing()" (click)="sendTest()">
        @if (testing()) {
          <app-spinner [size]="16" />
        } @else {
          <app-icon name="send" [size]="16" />
        }
        Send a test email to me
      </button>
    </app-admin-head>

    @if (health.data(); as h) {
      @if (h.email === 'smtp') {
        <div class="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <app-icon name="check-circle" [size]="18" class="mt-0.5 shrink-0" />
          <p><span class="font-semibold">Email is switched on.</span> SMTP settings are in place, so emails are really sent. A copy of each one is kept here, marked Sent or Failed.</p>
        </div>
      } @else {
        <div class="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <app-icon name="info" [size]="18" class="mt-0.5 shrink-0" />
          <p>
            <span class="font-semibold">Outbox only.</span> No SMTP settings are set on the server, so emails are not sent: they are kept here, marked Stored, so you can read
            exactly what would have gone out. Add the SMTP settings to the server's environment to start sending.
          </p>
        </div>
      }
    } @else if (health.error()) {
      <div class="mb-6 rounded-2xl border border-ink-200 bg-white p-4 text-sm text-ink-600" role="status">
        The email mode could not be checked. Without SMTP settings, emails are kept here instead of being sent.
      </div>
    }

    @if (emails.error()) {
      <app-error [message]="emails.error()!" (retry)="emails.load(true)" />
    } @else if (!emails.data()) {
      <div class="card space-y-3 p-5" aria-busy="true" aria-label="Loading">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="skeleton h-10 w-full"></div>
        }
      </div>
    } @else if (emails.data()!.items.length) {
      <p class="mb-2 text-xs text-ink-500">{{ emails.data()!.meta.total }} {{ emails.data()!.meta.total === 1 ? 'email' : 'emails' }}</p>
      <div class="table-wrap" [class.opacity-60]="emails.loading()">
        <table class="table">
          <thead>
            <tr>
              <th scope="col">To</th>
              <th scope="col">Subject</th>
              <th scope="col">Kind</th>
              <th scope="col">Status</th>
              <th scope="col">Date</th>
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            @for (e of emails.data()!.items; track e._id) {
              <tr [class.bg-brand-50]="selected()?._id === e._id">
                <td class="whitespace-nowrap">{{ e.to }}</td>
                <td class="min-w-[14rem]">{{ e.subject }}</td>
                <td><span class="badge">{{ e.kind | label }}</span></td>
                <td>
                  <span [class]="badge(e.status)" [attr.title]="e.error || null">{{ e.status | label }}</span>
                </td>
                <td class="whitespace-nowrap">{{ e.createdAt | date: 'd MMM y, h:mm a' }}</td>
                <td class="text-right">
                  <button type="button" class="btn-ghost btn-sm" [attr.aria-expanded]="selected()?._id === e._id" aria-controls="email-viewer" (click)="view(e)">
                    <app-icon [name]="selected()?._id === e._id ? 'eye-off' : 'eye'" [size]="14" /> {{ selected()?._id === e._id ? 'Close' : 'View' }}
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager [meta]="emails.data()!.meta" (go)="goTo($event)" />
    } @else {
      <div class="card">
        <app-empty icon="mail" title="No emails yet" text="Emails appear here as soon as the site sends one, for example after a sign-up or a reply. Try the test email button.">
        </app-empty>
      </div>
    }

    @if (selected(); as e) {
      <section id="email-viewer" class="card mt-6 overflow-hidden" aria-labelledby="viewer-title">
        <header class="flex flex-wrap items-start justify-between gap-3 border-b border-ink-100 p-5">
          <div class="min-w-0">
            <h2 id="viewer-title" class="text-base font-semibold">{{ e.subject }}</h2>
            <p class="text-xs text-ink-500">To {{ e.to }}, {{ e.createdAt | date: 'd MMM y, h:mm a' }}, <span [class]="badge(e.status)">{{ e.status | label }}</span></p>
            @if (e.error) {
              <p class="mt-1 text-xs text-red-700">Error: {{ e.error }}</p>
            }
          </div>
          <button type="button" class="btn-ghost btn-sm" (click)="selected.set(null)"><app-icon name="x" [size]="14" /> Close</button>
        </header>
        <iframe sandbox="" [srcdoc]="html()" [title]="'Email: ' + e.subject" class="block h-[32rem] w-full bg-white"></iframe>
      </section>
    }
  `,
})
export class AdminOutboxPage implements OnInit {
  private api = inject(Api);
  private auth = inject(Auth);
  private toasts = inject(Toasts);
  private sanitizer = inject(DomSanitizer);

  readonly badge = badgeClass;
  private page = 1;
  readonly emails = new Loader(() => this.api.page<OutboxEmail>('/admin/outbox', { page: this.page, limit: 20 }));
  readonly health = new Loader(() => this.api.get<Health>('/health'));
  readonly selected = signal<OutboxEmail | null>(null);
  readonly testing = signal(false);

  /**
   * The email is shown inside an iframe with an empty sandbox: no scripts, no forms, no
   * navigation and a unique origin, so trusting the markup here cannot affect this page.
   */
  readonly html = computed<SafeHtml>(() => this.sanitizer.bypassSecurityTrustHtml(this.selected()?.html || ''));

  ngOnInit(): void {
    this.emails.load();
    this.health.load();
  }

  goTo(page: number): void {
    this.page = page;
    this.selected.set(null);
    this.emails.load(true);
  }

  view(e: OutboxEmail): void {
    this.selected.set(this.selected()?._id === e._id ? null : e);
    if (this.selected()) setTimeout(() => document.getElementById('email-viewer')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  sendTest(): void {
    this.testing.set(true);
    this.api.post<OutboxEmail>('/admin/outbox/test').subscribe({
      next: (email) => {
        this.testing.set(false);
        const to = this.auth.user()?.email || 'you';
        if (email.status === 'sent') this.toasts.success(`Test email sent to ${to}.`);
        else if (email.status === 'stored') this.toasts.show(`Test email stored in the outbox (no SMTP settings), addressed to ${to}.`, 'info');
        else this.toasts.error(`The test email failed${email.error ? ': ' + email.error : '.'}`);
        this.page = 1;
        this.emails.load(true);
        this.selected.set(email);
      },
      error: (err) => {
        this.testing.set(false);
        this.toasts.error(errorMessage(err, 'The test email could not be sent.'));
      },
    });
  }
}
