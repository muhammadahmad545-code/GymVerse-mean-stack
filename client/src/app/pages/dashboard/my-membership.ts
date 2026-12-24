import { Flow } from '../../shared/flow';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { Membership, MembershipPlan } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Logo } from '../../layout/logo';
import { Shot } from '../../shared/scenery';
import { LoadedBar } from '../../shared/plate';
import { Icon } from '../../shared/icon';
import { ErrorBox, Loader, MoneyPipe, SkeletonGrid, Spinner } from '../../shared/ui';
import { MyMembership, planOf } from './overview';
import { Dialog } from '../../shared/dialog';
import { RadioKeys } from '../../shared/radio-keys';
import { Slide } from '../../shared/fx';

@Component({
  selector: 'app-my-membership-page',
  imports: [Slide, Flow, RouterLink, DatePipe, Icon, Logo, LoadedBar, Shot, ErrorBox, SkeletonGrid, Spinner, MoneyPipe, RadioKeys],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (mine.loading()) {
      <div class="card-pad space-y-3"><div class="skeleton h-7 w-1/3"></div><div class="skeleton h-4 w-2/3"></div><div class="skeleton h-4 w-1/2"></div></div>
    } @else if (mine.error()) {
      <app-error [message]="mine.error()!" (retry)="mine.load()" />
    } @else if (mine.data(); as m) {
      @if (m.state === 'active' && plan(); as p) {
        @if (m.next; as next) {
          <div class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p>You asked to switch to <strong>{{ nextName() }} ({{ next.billing }})</strong>. Pay {{ nextPrice() | money: p.currency }} at the front desk. Your current plan stays until then.</p>
            <button type="button" class="btn-outline btn-sm" [disabled]="busy()" (click)="withdraw()">Cancel request</button>
          </div>
        }
        <section class="card-pad">
          <div class="grid items-center gap-8 lg:grid-cols-[25rem_1fr] lg:gap-12">
            <div class="bg-rubber flex aspect-[1.586] max-w-md flex-col justify-between overflow-hidden rounded-2xl p-5 shadow-lift ring-1 ring-inset ring-white/15 sm:p-6">
              <app-shot class="fade-left !absolute inset-y-0 right-0 -z-10 w-3/4 opacity-60" name="bar" at="50% 45%" sizes="20rem" />
              <div class="flex items-start justify-between gap-4 text-white">
                <app-logo />
                <span class="badge bg-plate-green font-semibold text-white">Active</span>
              </div>
              <div class="flex items-center justify-between gap-4">
                <h2 class="display min-w-0 text-3xl text-white sm:text-4xl">{{ p.name }}</h2>
                <app-loaded-bar class="w-20 shrink-0 sm:w-32" [count]="level()" />
              </div>
              <div class="flex items-end justify-between gap-4 text-sm">
                <p class="min-w-0"><span class="block text-ink-300">Member</span><span class="block truncate font-semibold text-white">{{ auth.user()?.name }}</span></p>
                <p class="shrink-0 text-right"><span class="block text-ink-300">Valid until</span><span class="block font-semibold text-white">{{ m.renewsAt | date: 'd MMM y' }}</span></p>
              </div>
            </div>
            <div>
              @if (p.tagline) { <p class="mb-5 text-lg font-bold tracking-tight">{{ p.tagline }}</p> }
              <dl class="divide-y divide-ink-200 border-y border-ink-200">
                <div class="flex justify-between gap-4 py-3"><dt class="text-ink-600">Billing</dt><dd class="font-semibold">{{ m.billing === 'yearly' ? 'Yearly' : 'Monthly' }}</dd></div>
                <div class="flex justify-between gap-4 py-3"><dt class="text-ink-600">Price</dt><dd class="font-semibold">{{ (m.billing === 'yearly' ? p.yearlyPrice : p.monthlyPrice) | money: p.currency }}</dd></div>
                <div class="flex justify-between gap-4 py-3"><dt class="text-ink-600">Started</dt><dd class="font-semibold">{{ m.startedAt | date: 'd MMM y' }}</dd></div>
                <div class="flex justify-between gap-4 py-3"><dt class="text-ink-600">Valid until</dt><dd class="font-semibold">{{ m.renewsAt | date: 'd MMM y' }}</dd></div>
              </dl>
            </div>
          </div>
          <ul class="mt-6 grid gap-2 text-sm text-ink-700 sm:grid-cols-2">
            @for (f of p.features; track $index) {
              <li class="flex gap-2"><app-icon name="check" [size]="16" class="mt-0.5 text-emerald-600" /> {{ f }}</li>
            }
          </ul>
          <div class="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-5">
            <p class="text-sm text-ink-500">Pay at the front desk to add more time. Questions about billing? <a routerLink="/contact" class="font-medium text-brand-700 hover:underline">Contact the gym</a>.</p>
            <button type="button" class="btn-danger btn-sm" [disabled]="busy()" (click)="cancel()">
              @if (busy() === 'cancel') { <app-spinner [size]="12" /> } Cancel membership
            </button>
          </div>
        </section>
        @if (m.rewardDays) {
          <p class="mt-4 rounded-xl bg-brand-50 p-4 text-sm text-brand-900">
            You have <strong>{{ m.rewardDays }} free days</strong> from referrals. They are added when your next payment is recorded.
          </p>
        }
      } @else {
        <section>
          @if (m.state === 'pending' && plan(); as p) {
            <div class="card-pad mb-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span class="badge-amber">Waiting for your payment</span>
                <h2 class="display mt-3 text-2xl">{{ p.name }} ({{ m.billing }})</h2>
                <p class="mt-1 text-sm text-ink-600">Pay <strong>{{ (m.billing === 'yearly' ? p.yearlyPrice : p.monthlyPrice) | money: p.currency }}</strong> at the front desk. Your membership starts when we record it.</p>
              </div>
              <button type="button" class="btn-outline btn-sm" [disabled]="busy()" (click)="withdraw()">
                @if (busy() === 'cancel') { <app-spinner [size]="12" /> } Cancel request
              </button>
            </div>
          } @else if (m.state === 'expired') {
            <div class="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Your {{ plan()?.name }} membership ended on {{ m.renewsAt | date: 'd MMM y' }}. Choose a plan below, then pay at the front desk to renew.
            </div>
          } @else if (m.state === 'cancelled') {
            <div class="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Your {{ plan()?.name }} membership was cancelled. Join again below whenever you like.
            </div>
          }
          <div class="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 class="display text-2xl">{{ m.state === 'pending' ? 'Or choose another plan' : 'Choose a membership' }}</h2>
              <p class="mt-1 max-w-xl text-sm text-ink-600">Choose online and pay at the front desk. No card details are taken here.</p>
              @if (m.rewardDays) {
                <p class="mt-2 text-sm font-medium text-brand-700"><app-icon name="gift" [size]="14" /> Your {{ m.rewardDays }} free days from referrals are added when your payment is recorded.</p>
              }
            </div>
            <div appSlide class="switch" appRadioKeys role="radiogroup" aria-label="Billing">
              @for (b of billings; track b.value) {
                <button type="button" role="radio" [attr.aria-checked]="billing() === b.value" (click)="billing.set(b.value)">
                  {{ b.label }}
                </button>
              }
            </div>
          </div>

          @if (plans.loading()) {
            <div class="mt-6"><app-skeleton-grid [count]="3" /></div>
          } @else if (plans.error()) {
            <app-error [message]="plans.error()!" (retry)="plans.load()" />
          } @else if (plans.data(); as list) {
            <div class="mt-6 grid gap-6 md:grid-cols-3">
              @for (p of list; track p._id) {
                <div class="card-pad relative flex flex-col" [class.ring-2]="p.highlighted" [class.ring-brand-600]="p.highlighted">
                  @if (p.highlighted) {
                    <span class="badge absolute -top-3 left-6 bg-brand-500 text-coal">Most popular</span>
                  }
                  <h3 class="text-lg font-semibold">{{ p.name }}</h3>
                  <p class="mt-1 text-sm text-ink-500">{{ p.tagline }}</p>
                  <p class="mt-5">
                    @if (billing() === 'yearly' ? p.yearlyPrice : p.monthlyPrice) { <app-flow class="display text-3xl" [value]="billing() === 'yearly' ? p.yearlyPrice : p.monthlyPrice" [prefix]="p.currency + ' '" /> } @else { <span class="display text-3xl">Free</span> }
                    <span class="text-sm text-ink-500"> / {{ billing() === 'yearly' ? 'year' : 'month' }}</span>
                  </p>
                  <ul class="mt-5 flex-1 space-y-2 text-sm text-ink-700">
                    @for (f of p.features; track $index) {
                      <li class="flex gap-2"><app-icon name="check" [size]="16" class="mt-0.5 text-emerald-600" /> {{ f }}</li>
                    }
                  </ul>
                  <button type="button" class="mt-6" [class]="p.highlighted ? 'btn-primary' : 'btn-outline'" [disabled]="busy() || isAsked(p)" (click)="join(p)">
                    @if (busy() === p._id) { <app-spinner [size]="14" /> Joining } @else if (isAsked(p)) { Waiting for payment } @else { Join {{ p.name }} }
                  </button>
                </div>
              } @empty {
                <p class="text-sm text-ink-500">The gym has no membership plans open right now. Please check back soon.</p>
              }
            </div>
            <p class="mt-6 text-center text-sm text-ink-500">Pay at the front desk. You can cancel any time from this page.</p>
          }
        </section>
      }

      @if (m.payments?.length) {
        <section class="mt-10" aria-labelledby="paid-title">
          <h2 id="paid-title" class="display text-2xl">Your payments</h2>
          <ul class="card mt-4 divide-y divide-ink-100">
            @for (paid of m.payments; track paid._id) {
              <li class="flex items-start justify-between gap-4 p-4">
                <div>
                  <p class="font-semibold">{{ paid.planName }} <span class="text-xs font-normal text-ink-500">({{ paid.kind === 'program' ? 'program' : paid.billing }})</span></p>
                  <p class="mt-1 text-xs text-ink-500">Paid {{ paid.createdAt | date: 'd MMM y' }}</p>
                </div>
                <div class="shrink-0 whitespace-nowrap text-right">
                  <p class="font-semibold">{{ paid.amount | money: paid.currency }}</p>
                  @if (paid.until) {
                    <p class="mt-1 text-xs text-ink-500">Valid until {{ paid.until | date: 'd MMM y' }}</p>
                  }
                </div>
              </li>
            }
          </ul>
        </section>
      }
    }
  `,
})
export class MyMembershipPage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  readonly auth = inject(Auth);
  private toasts = inject(Toasts);
  readonly mine = new Loader(() => this.api.get<MyMembership>('/memberships/mine'));
  readonly plans = new Loader(() => this.api.get<MembershipPlan[]>('/memberships'));
  readonly billing = signal<'monthly' | 'yearly'>('monthly');
  readonly busy = signal<string | false>(false);
  readonly billings = [
    { value: 'monthly' as const, label: 'Monthly' },
    { value: 'yearly' as const, label: 'Yearly' },
  ];

  plan(): MembershipPlan | null {
    return planOf(this.mine.data());
  }

  /** Plates on the card: one for the first plan in the list, two for the next, and so on. */
  level(): number {
    return Math.max(0, (this.plans.data() ?? []).findIndex((p) => p._id === this.plan()?._id)) + 1;
  }

  ngOnInit(): void {
    this.mine.load();
    this.plans.load();
  }

  isAsked(plan: MembershipPlan): boolean {
    const m = this.mine.data();
    return m?.state === 'pending' && this.plan()?._id === plan._id && m.billing === this.billing();
  }

  nextName(): string {
    const plan = this.mine.data()?.next?.plan;
    return plan && typeof plan === 'object' ? plan.name : '';
  }

  nextPrice(): number {
    const next = this.mine.data()?.next;
    const plan = next?.plan;
    if (!plan || typeof plan !== 'object') return 0;
    return next.billing === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
  }

  async join(plan: MembershipPlan): Promise<void> {
    const price = this.billing() === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    const amount = `${plan.currency} ${price.toLocaleString('en-US')}`;
    const running = this.mine.data()?.state === 'active';
    const question = running
      ? `Switch to ${plan.name} (${this.billing()})? Your current plan stays until you pay ${amount} at the front desk.`
      : `Join ${plan.name} (${this.billing()})? It starts when you pay ${amount} at the front desk.`;
    if (!await this.dialog.ask(question)) return;
    this.busy.set(plan._id);
    this.api.post<Membership>('/memberships/join', { plan: plan._id, billing: this.billing() }).subscribe({
      next: () => {
        this.toasts.success(`Almost there. Pay ${amount} at the front desk.`);
        this.changed();
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(errorMessage(err, 'Could not choose this plan. Please try again.'));
      },
    });
  }

  /** Takes back a request that has not been paid yet. */
  async withdraw(): Promise<void> {
    if (!await this.dialog.ask('Cancel your request for this plan?')) return;
    this.stop('Your request is cancelled.');
  }

  async cancel(): Promise<void> {
    const name = this.plan()?.name || 'your';
    if (!await this.dialog.ask(`Cancel your ${name} membership? You can join again at any time.`)) return;
    // A waiting switch is taken back first, so one click here ends the membership itself.
    if (this.mine.data()?.next) this.api.post('/memberships/cancel').subscribe({ next: () => this.stop('Your membership is cancelled.'), error: (err) => this.toasts.error(errorMessage(err)) });
    else this.stop('Your membership is cancelled.');
  }

  private stop(done: string): void {
    this.busy.set('cancel');
    this.api.post<Membership>('/memberships/cancel').subscribe({
      next: () => {
        this.toasts.success(done);
        this.changed();
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(errorMessage(err));
      },
    });
  }

  private changed(): void {
    this.busy.set(false);
    this.mine.load(true);
    this.auth.refresh().subscribe({ error: () => undefined });
  }
}
