import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { money } from '../../core/labels';
import { Membership, MembershipPlan } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Loader, UI } from '../../shared/ui';
import { Dialog } from '../../shared/dialog';

type Billing = 'monthly' | 'yearly';
type Mine = Membership & { rewardDays: number };

@Component({
  selector: 'app-memberships-page',
  imports: [RouterLink, DatePipe, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head eyebrow="Memberships" title="Join the gym" text="Choose a plan and join online in a minute. You pay at the front desk on your first visit, so no card details are taken here." />

    <div class="page py-10">
      <!-- Current membership -->
      @if (active(); as m) {
        <div class="card-pad mb-8 flex flex-wrap items-center justify-between gap-4 border-emerald-200 bg-emerald-50">
          <div class="flex items-start gap-3">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><app-icon name="check-circle" /></span>
            <div>
              <p class="font-semibold text-emerald-900">You are on the {{ planName(m) }} plan ({{ m.billing }})</p>
              @if (m.renewsAt) {
                <p class="text-sm text-emerald-800">Renews on {{ m.renewsAt | date: 'd MMM y' }}. Choosing another plan below switches you to it from today.</p>
              }
            </div>
          </div>
          <a routerLink="/dashboard/membership" class="btn-outline">Manage my membership</a>
        </div>
      } @else if (mine.data()?.status === 'cancelled') {
        <div class="card-pad mb-8 flex flex-wrap items-center justify-between gap-4">
          <p class="text-sm text-ink-700">Your {{ planName(mine.data()!) }} membership was cancelled. Pick a plan below to join again.</p>
          <a routerLink="/dashboard/membership" class="btn-ghost btn-sm">See details</a>
        </div>
      }

      @if (rewardDays() > 0) {
        <div class="mb-8 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
          <app-icon name="gift" class="mt-0.5 text-brand-600" />
          <p>
            You have <strong>{{ rewardDays() }} free {{ rewardDays() === 1 ? 'day' : 'days' }}</strong> from referrals. They are added to your first period when you join a plan.
          </p>
        </div>
      }

      <!-- Billing toggle -->
      <div class="flex flex-col items-center gap-2">
        <div class="inline-flex rounded-full border border-ink-200 bg-white p-1" role="radiogroup" aria-label="Billing period">
          @for (b of billings; track b) {
            <button
              type="button"
              role="radio"
              [attr.aria-checked]="billing() === b"
              class="rounded-full px-5 py-2 text-sm font-semibold transition"
              [class]="billing() === b ? 'bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-ember' : 'text-ink-600 hover:text-ink-900'"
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
          <div class="grid items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
            @for (plan of list; track plan._id) {
              <div class="relative flex flex-col rounded-2xl p-7 transition duration-300 hover:-translate-y-1"
                [class]="plan.highlighted ? 'bg-ink-950 bg-[radial-gradient(30rem_18rem_at_85%_-10%,rgba(220,38,38,0.35),transparent_60%)] text-white shadow-ember ring-1 ring-brand-500/60 lg:-my-4 lg:py-11' : 'card hover:shadow-lift'">
                @if (plan.highlighted) {
                  <span class="absolute -top-3 left-7 -skew-x-6 rounded-md bg-gradient-to-r from-brand-600 to-orange-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-ember">Most popular</span>
                }
                <h2 class="display-i text-3xl" [class.text-white]="plan.highlighted">{{ plan.name }}</h2>
                @if (plan.tagline) {
                  <p class="mt-1 text-sm" [class]="plan.highlighted ? 'text-ink-300' : 'text-ink-500'">{{ plan.tagline }}</p>
                }
                <p class="mt-6">
                  <span class="display text-5xl" [class.text-white]="plan.highlighted">{{ price(plan) | money: plan.currency }}</span>
                  <span class="text-sm" [class]="plan.highlighted ? 'text-ink-400' : 'text-ink-500'"> / {{ billing() === 'yearly' ? 'year' : 'month' }}</span>
                </p>
                <p class="mt-1 h-5 text-sm">
                  @if (billing() === 'yearly' && saving(plan) > 0) {
                    <span [class]="plan.highlighted ? 'text-emerald-400' : 'text-emerald-700'">Save {{ savingText(plan) }} a year compared with monthly</span>
                  } @else if (billing() === 'monthly' && plan.yearlyPrice) {
                    <span [class]="plan.highlighted ? 'text-ink-400' : 'text-ink-500'">or {{ plan.yearlyPrice | money: plan.currency }} a year</span>
                  }
                </p>
                <ul class="mt-6 flex-1 space-y-3 text-sm" [class]="plan.highlighted ? 'text-ink-200' : 'text-ink-700'">
                  @for (f of plan.features; track f) {
                    <li class="flex gap-2.5"><span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full" [class]="plan.highlighted ? 'bg-brand-600 text-white' : 'bg-emerald-50 text-emerald-600'"><app-icon name="check" [size]="13" /></span> {{ f }}</li>
                  }
                </ul>
                @if (isCurrent(plan)) {
                  <p class="mt-6 flex items-center justify-center gap-2 rounded-lg bg-emerald-50 py-2.5 text-sm font-semibold text-emerald-800"><app-icon name="check" [size]="16" /> Your current plan</p>
                } @else {
                  <button type="button" class="mt-8" [class]="plan.highlighted ? 'btn-primary btn-lg' : 'btn-outline btn-lg'" [disabled]="!!joining()" (click)="join(plan)">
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
        <h2 class="display-i text-center text-4xl">Questions</h2>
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

  readonly active = computed(() => (this.mine.data()?.status === 'active' ? this.mine.data() : null));
  readonly rewardDays = computed(() => this.mine.data()?.rewardDays ?? this.auth.user()?.rewardDays ?? 0);
  readonly bestSaving = computed(() => Math.max(0, ...(this.plans.data() || []).map((p) => this.savingPercent(p))));

  readonly faq = [
    {
      q: 'How do I pay?',
      a: 'Join a plan here, then pay at the front desk on your first visit. The site never asks for card details. You will get an email with the amount to pay.',
    },
    {
      q: 'Can I cancel?',
      a: 'Yes, any time, from My membership in your dashboard. You can join again later from this page.',
    },
    {
      q: 'Can I switch plans?',
      a: 'Yes. Choose another plan on this page and your membership switches to it from that day.',
    },
    {
      q: 'What are referral days?',
      a: 'Every member has an invite link in their dashboard. When a friend signs up with it, you both get 14 free days, which are added to your membership period the next time you join a plan.',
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
      ? `Switch to ${plan.name} (${billing})? Your new period starts today, and you pay ${amount} at the front desk.`
      : `Join ${plan.name} (${billing})? You pay ${amount} at the front desk on your first visit.`;
    if (!await this.dialog.ask(question)) return;
    this.joining.set(plan._id);
    this.api.post<Membership>('/memberships/join', { plan: plan._id, billing }).subscribe({
      next: () => {
        this.joining.set(null);
        this.toasts.success(`You joined ${plan.name}. Please pay ${amount} at the front desk on your first visit.`);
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
