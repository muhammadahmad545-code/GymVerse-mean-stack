import { Slide, Spotlight } from '../../shared/fx';
import { Flow } from '../../shared/flow';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { money } from '../../core/labels';
import { Membership, MembershipPlan, MembershipState } from '../../core/models';
import { Toasts } from '../../core/toast';
import { LoadedBar } from '../../shared/plate';
import { Loader, UI } from '../../shared/ui';
import { Dialog } from '../../shared/dialog';
import { RadioKeys } from '../../shared/radio-keys';

type Billing = 'monthly' | 'yearly';
type Mine = Membership & { state: MembershipState; rewardDays: number };

@Component({
  selector: 'app-memberships-page',
  imports: [Slide, Spotlight, Flow, RouterLink, DatePipe, LoadedBar, ...UI, RadioKeys],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head shot="cable" at="50% 22%" title="Join the gym" text="Choose a plan and join online in a minute. You pay at the front desk, so no card details are taken here." />

    <div class="page py-10">
      <!-- Current membership -->
      @if (active(); as m) {
        <div class="card-pad mb-8 flex flex-wrap items-center justify-between gap-4 border-emerald-200 bg-emerald-50">
          <div class="flex items-start gap-3">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><app-icon name="check-circle" /></span>
            <div>
              <p class="font-semibold text-emerald-900">You are on the {{ planName(m) }} plan ({{ m.billing }})</p>
              @if (m.renewsAt) {
                <p class="text-sm text-emerald-800">Valid until {{ m.renewsAt | date: 'd MMM y' }}. {{ m.next ? 'A plan switch is waiting for your payment.' : 'To change plans, choose one below and pay at the front desk.' }}</p>
              }
            </div>
          </div>
          <a routerLink="/dashboard/membership" class="btn-outline">Manage my membership</a>
        </div>
      } @else if (mine.data()?.state === 'pending') {
        <div class="card-pad mb-8 flex flex-wrap items-center justify-between gap-4">
          <p class="text-sm text-ink-700">You asked for the {{ planName(mine.data()!) }} plan ({{ mine.data()!.billing }}). Pay at the front desk to start it.</p>
          <a routerLink="/dashboard/membership" class="btn-ghost btn-sm">See details</a>
        </div>
      } @else if (mine.data()?.state === 'cancelled' || mine.data()?.state === 'expired') {
        <div class="card-pad mb-8 flex flex-wrap items-center justify-between gap-4">
          <p class="text-sm text-ink-700">Your {{ planName(mine.data()!) }} membership {{ mine.data()!.state === 'expired' ? 'has ended' : 'was cancelled' }}. Pick a plan below to join again.</p>
          <a routerLink="/dashboard/membership" class="btn-ghost btn-sm">See details</a>
        </div>
      }

      @if (rewardDays() > 0) {
        <div class="mb-8 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
          <app-icon name="gift" class="mt-0.5 text-brand-600" />
          <p>
            You have <strong>{{ rewardDays() }} free {{ rewardDays() === 1 ? 'day' : 'days' }}</strong> from referrals. They are added when your payment is recorded.
          </p>
        </div>
      }

      @if (auth.signedIn() && mine.error()) {
        <app-error class="mb-8 block" [message]="mine.error()!" (retry)="mine.load()" />
      }

      <!-- Billing toggle -->
      <div class="flex flex-col items-center gap-2">
        <div appSlide class="switch" appRadioKeys role="radiogroup" aria-label="Billing period">
          @for (b of billings; track b) {
            <button
              type="button"
              role="radio"
              [attr.aria-checked]="billing() === b"
              (click)="billing.set(b)"
            >
              {{ b === 'monthly' ? 'Monthly' : 'Yearly' }}
            </button>
          }
        </div>
        @if (bestSaving() > 0) {
          <p class="text-sm text-emerald-700">Pay yearly and save up to {{ bestSaving() }}%</p>
        }
      </div>

      <!-- Plans -->
      <div class="mt-10">
        @if (plans.loading()) {
          <app-skeleton-grid [count]="3" />
        } @else if (plans.error()) {
          <app-error [message]="plans.error()!" (retry)="plans.load()" />
        } @else if (plans.data(); as list) {
          <div class="pricing">
            @for (plan of list; track plan._id; let i = $index) {
              <div appSpotlight class="price" [class.is-star]="plan.highlighted">
                <div class="price-head mb-5">
                  <span class="kicker !text-current">{{ plan.highlighted ? 'Most popular' : '' }}</span>
                  <app-loaded-bar class="w-32 shrink-0" [count]="i + 1" />
                </div>
                <h2 class="display text-4xl sm:text-5xl">{{ plan.name }}</h2>
                @if (plan.tagline) {
                  <p class="mt-2 text-sm opacity-75">{{ plan.tagline }}</p>
                }
                <p class="price-sum">
                  @if (price(plan)) { <app-flow class="price-money display" [value]="price(plan)" [prefix]="plan.currency + ' '" /> } @else { <span class="price-money display">Free</span> }
                  <span class="kicker !text-current">/ {{ billing() === 'yearly' ? 'year' : 'month' }}</span>
                </p>
                <p class="mt-1 h-5 text-sm">
                  @if (billing() === 'yearly' && saving(plan) > 0) {
                    <span class="font-semibold">Save {{ savingText(plan) }} a year compared with monthly</span>
                  } @else if (billing() === 'monthly' && plan.yearlyPrice) {
                    <span class="opacity-70">or {{ plan.yearlyPrice | money: plan.currency }} a year</span>
                  }
                </p>
                <ul class="price-list mb-8 flex-1 content-start">
                  @for (f of plan.features; track $index) {
                    <li class="flex gap-2.5"><app-icon name="check" [size]="16" class="mt-0.5" /> {{ f }}</li>
                  }
                </ul>
                @if (isCurrent(plan)) {
                  <p class="mt-6 flex items-center justify-center gap-2 rounded-lg bg-emerald-50 py-2.5 text-sm font-semibold text-emerald-800"><app-icon name="check" [size]="16" /> Your current plan</p>
                } @else if (isAsked(plan)) {
                  <p class="mt-6 flex items-center justify-center gap-2 rounded-lg bg-amber-50 py-2.5 text-sm font-semibold text-amber-900"><app-icon name="clock" [size]="16" /> Waiting for your payment</p>
                } @else {
                  <button type="button" [class]="plan.highlighted ? 'btn btn-lg w-full !bg-coal !text-white hover:!bg-coal/85' : 'btn-outline btn-lg w-full'" [disabled]="!!joining() || mine.loading() || !!mine.error()" (click)="join(plan)">
                    @if (joining() === plan._id) {
                      <app-spinner [size]="14" />
                    }
                    {{ active() ? 'Switch to ' + plan.name : 'Join ' + plan.name }}
                  </button>
                }
              </div>
            } @empty {
              <div class="card md:col-span-3"><app-empty icon="credit-card" title="No plans on offer right now" text="The gym has not published membership plans yet. Please check back soon or contact us." /></div>
            }
          </div>
          <p class="mt-6 text-center text-sm text-ink-500">
            <app-icon name="info" [size]="14" class="align-[-2px]" /> Joining online reserves your plan. Payment is made in person at the front desk on your first visit.
          </p>
        }
      </div>

      <!-- FAQ -->
      <section class="mx-auto mt-16 max-w-3xl">
        <h2 class="display text-center text-3xl">Questions</h2>
        <div class="mt-6 space-y-3">
          @for (item of faq; track item.q) {
            <details class="card group px-5 py-4">
              <summary class="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {{ item.q }}
                <app-icon name="chevron-down" [size]="18" class="text-ink-400 transition group-open:rotate-180" />
              </summary>
              <p class="mt-3 text-sm text-ink-600">{{ item.a }}</p>
            </details>
          }
        </div>
      </section>
    </div>
  `,
})
export class MembershipsPage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private router = inject(Router);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);

  readonly billings: Billing[] = ['monthly', 'yearly'];
  readonly billing = signal<Billing>('monthly');
  readonly joining = signal<string | null>(null);

  readonly plans = new Loader(() => this.api.get<MembershipPlan[]>('/memberships'));
  readonly mine = new Loader(() => this.api.get<Mine>('/memberships/mine'));

  readonly active = computed(() => (this.mine.data()?.state === 'active' ? this.mine.data() : null));
  readonly rewardDays = computed(() => this.mine.data()?.rewardDays ?? this.auth.user()?.rewardDays ?? 0);
  readonly bestSaving = computed(() => Math.max(0, ...(this.plans.data() || []).map((p) => this.savingPercent(p))));

  readonly faq = [
    {
      q: 'How do I pay?',
      a: 'Choose a plan here, then pay at the front desk. The site never asks for card details. You will get an email with the amount, and a receipt once we record your payment.',
    },
    {
      q: 'Can I cancel?',
      a: 'Yes, any time, from My membership in your dashboard. You can join again later from this page.',
    },
    {
      q: 'Can I switch plans?',
      a: 'Yes. Choose another plan on this page. Your current plan stays until you pay at the front desk, and the new one starts that day.',
    },
    {
      q: 'What are referral days?',
      a: 'Every member has an invite link in their dashboard. When a friend signs up with it and pays for the first time, you both get 14 free days. They are added the next time your payment is recorded.',
    },
  ];

  constructor() {
    // Load the member's own plan once we know who is signed in (and again if that changes).
    effect(() => {
      const signedIn = this.auth.signedIn();
      untracked(() => (signedIn ? this.mine.load() : this.mine.data.set(null)));
    });
  }

  ngOnInit(): void {
    this.plans.load();
  }

  price(plan: MembershipPlan): number {
    return this.billing() === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
  }

  saving(plan: MembershipPlan): number {
    return Math.max(0, plan.monthlyPrice * 12 - plan.yearlyPrice);
  }

  savingPercent(plan: MembershipPlan): number {
    return plan.monthlyPrice ? Math.round((this.saving(plan) / (plan.monthlyPrice * 12)) * 100) : 0;
  }

  savingText(plan: MembershipPlan): string {
    return `${money(this.saving(plan), plan.currency)} (${this.savingPercent(plan)}%)`;
  }

  planName(m: Membership): string {
    return typeof m.plan === 'object' && m.plan ? m.plan.name : 'GymVerse';
  }

  /** The plan already asked for and not paid yet. */
  isAsked(plan: MembershipPlan): boolean {
    const m = this.mine.data();
    const asked = m?.state === 'pending' ? m : m?.state === 'active' ? m.next : null;
    return !!asked && typeof asked.plan === 'object' && asked.plan?._id === plan._id && asked.billing === this.billing();
  }

  isCurrent(plan: MembershipPlan): boolean {
    const m = this.active();
    return !!m && typeof m.plan === 'object' && m.plan?._id === plan._id && m.billing === this.billing();
  }

  async join(plan: MembershipPlan): Promise<void> {
    if (!this.auth.signedIn()) {
      this.router.navigate(['/auth/login'], { queryParams: { next: this.router.url } });
      return;
    }
    const billing = this.billing();
    const amount = money(this.price(plan), plan.currency);
    const question = this.active()
      ? `Switch to ${plan.name} (${billing})? Your current plan stays until you pay ${amount} at the front desk.`
      : `Join ${plan.name} (${billing})? It starts when you pay ${amount} at the front desk.`;
    if (!await this.dialog.ask(question)) return;
    this.joining.set(plan._id);
    this.api.post<Membership>('/memberships/join', { plan: plan._id, billing }).subscribe({
      next: () => {
        this.joining.set(null);
        this.toasts.success(`Almost there. Pay ${amount} at the front desk to start ${plan.name}.`);
        this.mine.load(true);
        this.auth.refresh().subscribe({ error: () => undefined });
      },
      error: (err) => {
        this.joining.set(null);
        this.toasts.error(errorMessage(err, 'You could not join this plan.'));
      },
    });
  }
}
