import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Billing, Membership, MembershipPlan, MembershipState, Payment } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Dialog } from '../../shared/dialog';
import { Slide } from '../../shared/fx';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, Loader, MoneyPipe, Pager, Spinner } from '../../shared/ui';
import { ScrollRow } from '../../shared/scroll-row';
import { AdminCounts, AdminHead } from './admin-shared';

interface Member {
  _id: string;
  name: string;
  email: string;
  phone: string;
  membership: Membership & { state: MembershipState; rewardDays: number };
}

interface Row extends Payment {
  user: string;
  memberName: string;
  recordedBy?: { name: string } | null;
  voidedAt?: string;
  voidable: boolean;
}

/** A member who asked for a program with a price. */
interface ProgramRequest {
  _id: string;
  createdAt: string;
  user: { _id: string; name: string; email: string; phone: string };
  program: { _id: string; title: string; price: number };
}

interface Summary {
  waiting: number;
  active: number;
  ending: number;
  ended: number;
  received: number;
  currency: string;
}

const STATES: Record<MembershipState, { text: string; badge: string }> = {
  none: { text: 'No plan', badge: 'badge' },
  pending: { text: 'Waiting to pay', badge: 'badge-amber' },
  active: { text: 'Active', badge: 'badge-green' },
  expired: { text: 'Ended', badge: 'badge-red' },
  cancelled: { text: 'Cancelled', badge: 'badge-red' },
};

const METHODS = { cash: 'Cash', card: 'Card', bank: 'Bank transfer', other: 'Other' } as const;

/** Tomorrow as a date input wants it. */
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

/** The front desk: who has paid, who still has to, walk-ins, and every payment written down. */
@Component({
  selector: 'app-admin-members',
  imports: [Slide, FormsModule, DatePipe, RouterLink, Icon, MoneyPipe, Empty, ErrorBox, Pager, Spinner, AdminHead, ScrollRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Members and payments" text="Who has paid, who still has to, and when each membership ends. Record money here after you take it at the desk.">
      <button type="button" class="btn-primary" (click)="startAdd()"><app-icon name="plus" [size]="16" /> Add member</button>
    </app-admin-head>

    <dl class="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      @for (t of tiles(); track t.label) {
        <div class="card p-4">
          <dt class="text-xs text-ink-500">{{ t.label }}</dt>
          <dd class="display mt-1 text-2xl">{{ t.value }}</dd>
        </div>
      }
    </dl>

    @if (adding()) {
      <form #formEl class="card-pad mb-6" (ngSubmit)="add()" novalidate aria-labelledby="add-title">
        <h2 id="add-title" class="text-lg font-semibold">Add a member</h2>
        <p class="mt-1 text-sm text-ink-600">For someone joining at the desk. They get an email to choose their own password.</p>
        <div class="mt-5 grid gap-5 sm:grid-cols-3">
          <div>
            <label for="new-name" class="label">Name</label>
            <input id="new-name" name="name" class="input" [class.invalid]="errors()['name']" [(ngModel)]="person.name" maxlength="60" autocomplete="off" />
            @if (errors()['name']) { <p class="field-error">{{ errors()['name'] }}</p> }
          </div>
          <div>
            <label for="new-email" class="label">Email</label>
            <input id="new-email" name="email" type="email" class="input" [class.invalid]="errors()['email']" [(ngModel)]="person.email" maxlength="120" autocomplete="off" />
            @if (errors()['email']) { <p class="field-error">{{ errors()['email'] }}</p> }
          </div>
          <div>
            <label for="new-phone" class="label">Phone <span class="font-normal text-ink-500">(optional)</span></label>
            <input id="new-phone" name="phone" type="tel" class="input" [class.invalid]="errors()['phone']" [(ngModel)]="person.phone" maxlength="30" autocomplete="off" />
            @if (errors()['phone']) { <p class="field-error">{{ errors()['phone'] }}</p> }
          </div>
        </div>
        <div class="mt-6 flex flex-wrap gap-2">
          <button type="submit" class="btn-primary" [disabled]="saving()">
            @if (saving()) { <app-spinner [size]="16" /> Adding } @else { Add member }
          </button>
          <button type="button" class="btn-ghost" [disabled]="saving()" (click)="close()">Cancel</button>
        </div>
      </form>
    }

    @if (paying(); as who) {
      <form #formEl class="card-pad mb-6" (ngSubmit)="record(who)" novalidate aria-labelledby="pay-title">
        <h2 id="pay-title" class="text-lg font-semibold">Record a payment from {{ who.name }}</h2>
        @if (who.membership.rewardDays) {
          <p class="mt-1 text-sm text-ink-600">{{ who.membership.rewardDays }} free days from referrals will be added.</p>
        }
        <div class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label for="pay-plan" class="label">Plan</label>
            <select id="pay-plan" name="plan" class="input" [class.invalid]="errors()['plan']" [(ngModel)]="payment.plan" (ngModelChange)="reprice()">
              @for (p of plans.data() || []; track p._id) {
                <option [value]="p._id">{{ p.name }}{{ p.active ? '' : ' (retired)' }}</option>
              }
            </select>
            @if (errors()['plan']) { <p class="field-error">{{ errors()['plan'] }}</p> }
          </div>
          <div>
            <label for="pay-billing" class="label">Billing</label>
            <select id="pay-billing" name="billing" class="input" [(ngModel)]="payment.billing" (ngModelChange)="reprice()">
              <option value="monthly">Monthly (30 days)</option>
              <option value="yearly">Yearly (365 days)</option>
            </select>
          </div>
          <div>
            <label for="pay-amount" class="label">Amount received ({{ currency() }})</label>
            <input id="pay-amount" name="amount" type="number" min="0" max="10000000" step="1" inputmode="numeric" class="input" [class.invalid]="errors()['amount']" [(ngModel)]="payment.amount" />
            @if (errors()['amount']) { <p class="field-error">{{ errors()['amount'] }}</p> }
          </div>
          <div>
            <label for="pay-method" class="label">Paid by</label>
            <select id="pay-method" name="method" class="input" [(ngModel)]="payment.method">
              @for (m of methodList; track m[0]) {
                <option [value]="m[0]">{{ m[1] }}</option>
              }
            </select>
          </div>
          <div>
            <label for="pay-until" class="label">Valid until <span class="font-normal text-ink-500">(optional)</span></label>
            <input id="pay-until" name="until" type="date" [min]="minDate" class="input" [class.invalid]="errors()['until']" [(ngModel)]="payment.until" />
            @if (errors()['until']) { <p class="field-error">{{ errors()['until'] }}</p> } @else { <p class="hint">Leave empty to count the days for you. Set it for someone who paid before this site.</p> }
          </div>
          <div>
            <label for="pay-note" class="label">Note <span class="font-normal text-ink-500">(optional)</span></label>
            <input id="pay-note" name="note" class="input" [(ngModel)]="payment.note" maxlength="200" placeholder="For example: receipt 142" />
          </div>
        </div>
        <div class="mt-6 flex flex-wrap gap-2">
          <button type="submit" class="btn-primary" [disabled]="saving() || !plans.data()?.length">
            @if (saving()) { <app-spinner [size]="16" /> Saving } @else { Record payment }
          </button>
          <button type="button" class="btn-ghost" [disabled]="saving()" (click)="close()">Cancel</button>
        </div>
      </form>
    }

    @if (payingFor(); as r) {
      <form #formEl class="card-pad mb-6" (ngSubmit)="recordProgram(r)" novalidate aria-labelledby="program-pay-title">
        <h2 id="program-pay-title" class="text-lg font-semibold">Record a payment from {{ r.user.name }}</h2>
        <p class="mt-1 text-sm text-ink-600">For the program "{{ r.program.title }}". It opens for them once you save this.</p>
        <div class="mt-5 grid gap-5 sm:grid-cols-3">
          <div>
            <label for="program-amount" class="label">Amount received ({{ currency() }})</label>
            <input id="program-amount" name="amount" type="number" min="0" max="10000000" step="1" inputmode="numeric" class="input" [class.invalid]="errors()['amount']" [(ngModel)]="payment.amount" />
            @if (errors()['amount']) { <p class="field-error">{{ errors()['amount'] }}</p> }
          </div>
          <div>
            <label for="program-method" class="label">Paid by</label>
            <select id="program-method" name="method" class="input" [(ngModel)]="payment.method">
              @for (m of methodList; track m[0]) {
                <option [value]="m[0]">{{ m[1] }}</option>
              }
            </select>
          </div>
          <div>
            <label for="program-note" class="label">Note <span class="font-normal text-ink-500">(optional)</span></label>
            <input id="program-note" name="note" class="input" [(ngModel)]="payment.note" maxlength="200" placeholder="For example: receipt 142" />
          </div>
        </div>
        <div class="mt-6 flex flex-wrap gap-2">
          <button type="submit" class="btn-primary" [disabled]="saving()">
            @if (saving()) { <app-spinner [size]="16" /> Saving } @else { Record payment }
          </button>
          <button type="button" class="btn-ghost" [disabled]="saving()" (click)="close()">Cancel</button>
        </div>
      </form>
    }

    <nav appSlide appScrollRow class="tabs mb-5" aria-label="Members">
      @for (t of tabs; track t.value) {
        <a class="tab whitespace-nowrap" [class.active]="tab() === t.value" [routerLink]="[]" [queryParams]="{ view: t.value, page: null }" [attr.aria-current]="tab() === t.value ? 'page' : null">
          {{ t.text }}
          @if (t.value === 'waiting' && summary()?.waiting) { <span class="badge-brand ml-1">{{ summary()!.waiting }}</span> }
        </a>
      }
    </nav>

    @if (tab() === 'payments') {
      @if (payments.error()) {
        <app-error [message]="payments.error()!" (retry)="payments.load(true)" />
      } @else if (!payments.data()) {
        <div class="card space-y-3 p-5" aria-busy="true" aria-label="Loading">@for (i of [1, 2, 3]; track i) { <div class="skeleton h-10 w-full"></div> }</div>
      } @else {
        @let list = payments.data()!;
        @if (list.items.length) {
          <div class="table-wrap" [class.opacity-60]="payments.loading()">
            <table class="table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Member</th>
                  <th scope="col">For</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Paid by</th>
                  <th scope="col">Valid until</th>
                  <th scope="col">Recorded by</th>
                  <th scope="col" class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (p of list.items; track p._id) {
                  <tr [class.opacity-50]="p.voidedAt">
                    <td class="whitespace-nowrap">{{ p.createdAt | date: 'd MMM y' }}</td>
                    <td class="whitespace-nowrap font-medium text-ink-900">{{ p.memberName }}</td>
                    <td class="whitespace-nowrap">{{ p.planName }} <span class="text-xs text-ink-500">({{ p.kind === 'program' ? 'program' : p.billing }})</span></td>
                    <td class="whitespace-nowrap font-semibold" [class.line-through]="p.voidedAt">{{ p.amount | money: p.currency }}</td>
                    <td class="whitespace-nowrap">{{ methods[p.method] }}</td>
                    <td class="whitespace-nowrap">{{ p.kind === 'program' ? 'No end date' : (p.until | date: 'd MMM y') }}</td>
                    <td class="whitespace-nowrap">{{ p.recordedBy?.name || 'Former admin' }}</td>
                    <td class="text-right">
                      @if (p.voidedAt) {
                        <span class="badge-red">Voided</span>
                      } @else if (p.voidable) {
                        <button type="button" class="btn-outline btn-sm" [disabled]="!!busy()" (click)="undo(p)">
                          @if (busy() === p._id) { <app-spinner [size]="12" /> } Void
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [meta]="list.meta" (go)="goTo($event)" />
        } @else {
          <div class="card"><app-empty icon="credit-card" title="No payments yet" text="Payments you record appear here." /></div>
        }
      }
    } @else {
      <div class="mb-4 max-w-md">
        <label for="member-search" class="sr-only">Search members</label>
        <div class="relative">
          <app-icon name="search" [size]="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <input id="member-search" type="search" class="input pl-9" placeholder="Name, email or phone" [ngModel]="search()" (ngModelChange)="typed($event)" />
        </div>
      </div>

      @if (tab() === 'waiting' && requests().length) {
        <section class="mb-6" aria-labelledby="requests-title">
          <h2 id="requests-title" class="mb-2 text-sm font-semibold text-ink-700">Programs to be paid</h2>
          <ul class="card divide-y divide-ink-100">
            @for (r of requests(); track r._id) {
              <li class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
                <div class="min-w-0 sm:flex-1">
                  <p class="truncate font-medium text-ink-900">{{ r.user.name }}</p>
                  <p class="truncate text-xs text-ink-500">{{ r.user.email }}@if (r.user.phone) { · {{ r.user.phone }} }</p>
                </div>
                <div class="text-sm sm:w-64">
                  <p class="font-semibold">{{ r.program.title }}</p>
                  <p class="mt-1 text-xs text-ink-500">{{ r.program.price | money: currency() }} · asked {{ r.createdAt | date: 'd MMM y' }}</p>
                </div>
                <div class="flex shrink-0 flex-wrap gap-2 sm:w-64 sm:justify-end">
                  <button type="button" class="btn-ghost btn-sm" [disabled]="!!busy()" (click)="removeRequest(r)">
                    @if (busy() === r._id) { <app-spinner [size]="12" /> } Remove
                  </button>
                  <button type="button" class="btn-outline btn-sm" (click)="startProgramPayment(r)" [attr.aria-label]="'Record a payment from ' + r.user.name + ' for ' + r.program.title">Record payment</button>
                </div>
              </li>
            }
          </ul>
        </section>
        @if (members.data()?.items?.length) {
          <h2 class="mb-2 text-sm font-semibold text-ink-700">Memberships to be paid</h2>
        }
      }

      @if (members.error()) {
        <app-error [message]="members.error()!" (retry)="members.load(true)" />
      } @else if (!members.data()) {
        <div class="card space-y-3 p-5" aria-busy="true" aria-label="Loading">@for (i of [1, 2, 3]; track i) { <div class="skeleton h-10 w-full"></div> }</div>
      } @else {
        @let list = members.data()!;
        @if (list.items.length) {
          <ul class="card divide-y divide-ink-100" [class.opacity-60]="members.loading()">
            @for (m of list.items; track m._id) {
              <li class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
                <div class="min-w-0 sm:flex-1">
                  <p class="truncate font-medium text-ink-900">{{ m.name }}</p>
                  <p class="truncate text-xs text-ink-500">{{ m.email }}@if (m.phone) { · {{ m.phone }} }</p>
                </div>
                <div class="text-sm sm:w-64">
                  <p class="flex flex-wrap items-center gap-2">
                    @if (planName(m.membership.plan); as name) { <span class="font-semibold">{{ name }}</span> <span class="text-xs text-ink-500">({{ m.membership.billing }})</span> }
                    <span [class]="states[m.membership.state].badge">{{ states[m.membership.state].text }}</span>
                  </p>
                  @if (m.membership.renewsAt && m.membership.state !== 'pending') {
                    <p class="mt-1 text-xs text-ink-500">{{ m.membership.state === 'expired' ? 'Ended' : 'Valid until' }} {{ m.membership.renewsAt | date: 'd MMM y' }}</p>
                  }
                  @if (m.membership.next; as next) {
                    <p class="mt-1 text-xs font-medium text-ink-800">Wants to switch to {{ planName(next.plan) }} ({{ next.billing }})</p>
                  }
                </div>
                <div class="flex shrink-0 flex-wrap gap-2 sm:w-64 sm:justify-end">
                  @if (m.membership.state === 'active' || m.membership.state === 'pending') {
                    <button type="button" class="btn-ghost btn-sm" [disabled]="!!busy()" (click)="end(m)">
                      @if (busy() === m._id) { <app-spinner [size]="12" /> } {{ m.membership.state === 'pending' ? 'Remove' : 'End' }}
                    </button>
                  }
                  <button type="button" class="btn-outline btn-sm" (click)="startPayment(m)" [attr.aria-label]="'Record a payment from ' + m.name">Record payment</button>
                </div>
              </li>
            }
          </ul>
          <app-pager [meta]="list.meta" (go)="goTo($event)" />
        } @else if (tab() !== 'waiting' || !requests().length || q()) {
          <div class="card">
            <app-empty icon="users" [title]="empty().title" [text]="empty().text">
              @if (tab() !== 'all') { <a class="btn-outline btn-sm" [routerLink]="[]" [queryParams]="{ view: 'all', page: null }">Show everyone</a> }
            </app-empty>
          </div>
        }
      }
    }
  `,
})
export class AdminMembersPage implements OnDestroy {
  private api = inject(Api);
  private router = inject(Router);
  private dialog = inject(Dialog);
  private toasts = inject(Toasts);
  private counts = inject(AdminCounts);
  private formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  readonly view = input<string>();
  readonly q = input<string>();
  readonly page = input<string>();

  readonly tabs = [
    { value: 'waiting', text: 'Waiting to pay' },
    { value: 'active', text: 'Active' },
    { value: 'ending', text: 'Ending this week' },
    { value: 'ended', text: 'Ended' },
    { value: 'all', text: 'Everyone' },
    { value: 'payments', text: 'Payments' },
  ];
  readonly tab = computed(() => this.tabs.find((t) => t.value === this.view())?.value ?? 'waiting');
  readonly states = STATES;
  readonly methods = METHODS;
  readonly methodList = Object.entries(METHODS);
  readonly minDate = tomorrow();

  readonly summary = signal<Summary | null>(null);
  readonly search = signal('');
  readonly adding = signal(false);
  readonly paying = signal<Member | null>(null);
  readonly payingFor = signal<ProgramRequest | null>(null);
  readonly requests = signal<ProgramRequest[]>([]);
  readonly saving = signal(false);
  readonly busy = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  person = { name: '', email: '', phone: '' };
  payment = { plan: '', billing: 'monthly' as Billing, amount: 0 as number | null, method: 'cash', note: '', until: '' };
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly plans = new Loader(() => this.api.get<MembershipPlan[]>('/memberships/all'));
  readonly members = new Loader(() => this.api.page<Member>('/admin/billing/members', { filter: this.tab(), q: this.q(), page: this.page(), limit: 20 }));
  readonly payments = new Loader(() => this.api.page<Row>('/admin/billing/payments', { page: this.page(), limit: 25 }));

  readonly currency = computed(() => this.summary()?.currency || 'PKR');
  readonly tiles = computed(() => {
    const s = this.summary();
    const n = (v: number | undefined) => (v === undefined ? '-' : v.toLocaleString('en-US'));
    return [
      { label: 'Waiting to pay', value: n(s?.waiting) },
      { label: 'Active members', value: n(s?.active) },
      { label: 'Ending this week', value: n(s?.ending) },
      { label: 'Received this month', value: s ? `${s.currency} ${n(s.received)}` : '-' },
    ];
  });
  readonly empty = computed(() => {
    if (this.q()) return { title: 'No one matches', text: 'Try another name, email or phone number.' };
    switch (this.tab()) {
      case 'waiting': return { title: 'No one is waiting to pay', text: 'When someone picks a plan or a paid program on the website, they appear here.' };
      case 'ending': return { title: 'Nothing ends this week', text: 'Memberships ending in the next seven days appear here.' };
      case 'ended': return { title: 'No ended memberships', text: 'Memberships that run out or are cancelled appear here.' };
      default: return { title: 'No members yet', text: 'Add someone, or wait for the first sign-up.' };
    }
  });

  constructor() {
    this.plans.load();
    this.loadSummary();
    this.loadRequests();
    effect(() => {
      const tab = this.tab();
      this.q();
      this.page();
      untracked(() => {
        const q = this.q() || '';
        if (q !== this.search().trim()) this.search.set(q);
        if (tab === 'payments') this.payments.load(true);
        else this.members.load();
      });
    });
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  planName(plan: Membership['plan'] | undefined): string {
    return plan && typeof plan === 'object' ? plan.name : '';
  }

  typed(value: string): void {
    this.search.set(value);
    if (this.timer) clearTimeout(this.timer);
    // A search looks through everyone, so a walk-in is found whatever state they are in.
    this.timer = setTimeout(() => this.navigate({ q: value.trim() || null, view: value.trim() ? 'all' : this.tab(), page: null }), 300);
  }

  goTo(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private navigate(queryParams: Record<string, string | number | null>): void {
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: 'q' in queryParams });
  }

  startAdd(): void {
    this.person = { name: '', email: '', phone: '' };
    this.open(null, true);
  }

  startProgramPayment(request: ProgramRequest): void {
    this.payment = { ...this.payment, amount: request.program.price, method: 'cash', note: '' };
    this.open(null, false, request);
  }

  startPayment(member: Member): void {
    const m = member.membership;
    const wanted = m.next ?? m;
    const id = wanted.plan && typeof wanted.plan === 'object' ? wanted.plan._id : '';
    this.payment = { plan: id || this.plans.data()?.[0]?._id || '', billing: wanted.billing || 'monthly', amount: 0, method: 'cash', note: '', until: '' };
    this.reprice();
    this.open(member, false);
  }

  private open(member: Member | null, adding: boolean, request: ProgramRequest | null = null): void {
    this.errors.set({});
    this.adding.set(adding);
    this.paying.set(member);
    this.payingFor.set(request);
    setTimeout(() => {
      const form = this.formEl()?.nativeElement;
      form?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      form?.querySelector<HTMLElement>('input, select')?.focus({ preventScroll: true });
    });
  }

  close(): void {
    this.adding.set(false);
    this.paying.set(null);
    this.payingFor.set(null);
    this.errors.set({});
  }

  reprice(): void {
    const plan = this.plans.data()?.find((p) => p._id === this.payment.plan);
    if (plan) this.payment.amount = this.payment.billing === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
  }

  add(): void {
    this.errors.set({});
    this.saving.set(true);
    this.api.post<Member>('/admin/billing/members', this.person).subscribe({
      next: (member) => {
        this.saving.set(false);
        this.toasts.success(`${member.name} was added. Record their payment now, or later.`);
        this.refresh();
        this.startPayment(member);
      },
      error: (err) => this.failed(err, 'This member could not be added.'),
    });
  }

  async record(who: Member): Promise<void> {
    const { amount, until } = this.payment;
    if (amount === null || !Number.isInteger(amount) || amount < 0) {
      this.errors.set({ amount: 'Enter the amount in whole numbers.' });
      return;
    }
    const plan = this.plans.data()?.find((p) => p._id === this.payment.plan);
    // A different plan starts today, so say what that does to the time already paid for.
    const m = who.membership;
    const current = m.plan && typeof m.plan === 'object' ? m.plan : null;
    const replaces = m.state === 'active' && m.renewsAt && current && (current._id !== this.payment.plan || m.billing !== this.payment.billing);
    const warning = replaces ? ` Their ${current.name} (${m.billing}) runs until ${new Date(m.renewsAt!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}; the new plan replaces it from today.` : '';
    const question = `Record ${this.currency()} ${amount.toLocaleString('en-US')} from ${who.name} for ${plan?.name} (${this.payment.billing})?${warning}`;
    if (!await this.dialog.ask(question, 'Record payment')) return;
    this.saving.set(true);
    this.api.post<Member>(`/admin/billing/members/${who._id}/payments`, { ...this.payment, until: until || undefined }).subscribe({
      next: (member) => {
        this.saving.set(false);
        this.close();
        this.toasts.success(`Payment recorded. ${member.name} has a receipt by email.`);
        this.refresh();
      },
      error: (err) => this.failed(err, 'The payment could not be saved.'),
    });
  }

  async recordProgram(request: ProgramRequest): Promise<void> {
    const { amount, method, note } = this.payment;
    if (amount === null || !Number.isInteger(amount) || amount < 0) {
      this.errors.set({ amount: 'Enter the amount in whole numbers.' });
      return;
    }
    const question = `Record ${this.currency()} ${amount.toLocaleString('en-US')} from ${request.user.name} for "${request.program.title}"?`;
    if (!await this.dialog.ask(question, 'Record payment')) return;
    this.saving.set(true);
    this.api.post(`/admin/billing/programs/${request._id}/payments`, { amount, method, note }).subscribe({
      next: () => {
        this.saving.set(false);
        this.close();
        this.toasts.success(`Payment recorded. The program is open for ${request.user.name}.`);
        this.refresh();
      },
      error: (err) => this.failed(err, 'The payment could not be saved.'),
    });
  }

  async removeRequest(request: ProgramRequest): Promise<void> {
    if (!await this.dialog.ask(`Remove ${request.user.name}'s request for "${request.program.title}"?`, 'Remove')) return;
    this.busy.set(request._id);
    this.api.delete(`/admin/billing/programs/${request._id}`).subscribe({
      next: () => {
        this.busy.set(null);
        this.toasts.success('The request was removed.');
        this.refresh();
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
        this.refresh();
      },
    });
  }

  async end(member: Member): Promise<void> {
    const pending = member.membership.state === 'pending';
    const question = pending
      ? `Remove ${member.name}'s request for this plan?`
      : `Cancel ${member.name}'s membership now? Payments already recorded stay in your books.`;
    if (!await this.dialog.ask(question, pending ? 'Remove' : 'Yes, cancel')) return;
    this.busy.set(member._id);
    this.api.post(`/admin/billing/members/${member._id}/end`).subscribe({
      next: () => {
        this.busy.set(null);
        this.toasts.success(pending ? 'The request was removed.' : `${member.name}'s membership is cancelled.`);
        this.refresh();
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }

  async undo(p: Row): Promise<void> {
    const after = p.kind === 'program' ? 'The program locks again until a payment is recorded.' : 'Their membership goes back to how it was before it.';
    const question = `Take back the ${p.currency} ${p.amount.toLocaleString('en-US')} payment from ${p.memberName}? ${after}`;
    if (!await this.dialog.ask(question, 'Void payment')) return;
    this.busy.set(p._id);
    this.api.post(`/admin/billing/payments/${p._id}/void`).subscribe({
      next: () => {
        this.busy.set(null);
        this.toasts.success('The payment was voided.');
        this.refresh();
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }

  private failed(err: unknown, fallback: string): void {
    this.saving.set(false);
    this.errors.set(fieldErrors(err));
    this.toasts.error(errorMessage(err, fallback));
  }

  private loadSummary(): void {
    this.api.get<Summary>('/admin/billing/summary').subscribe({ next: (s) => this.summary.set(s), error: () => undefined });
  }

  private loadRequests(): void {
    this.api.get<ProgramRequest[]>('/admin/billing/programs').subscribe({ next: (list) => this.requests.set(list), error: () => undefined });
  }

  /** The figures, the list in view and the number in the side menu, after something changed. */
  private refresh(): void {
    this.loadSummary();
    this.loadRequests();
    this.counts.refresh();
    if (this.tab() === 'payments') this.payments.load(true);
    else this.members.load(true);
  }
}
