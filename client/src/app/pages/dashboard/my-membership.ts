import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { Membership, MembershipPlan } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { ErrorBox, Loader, MoneyPipe, SkeletonGrid, Spinner } from '../../shared/ui';
import { MyMembership, planOf } from './overview';
import { Dialog } from '../../shared/dialog';

@Component({
  selector: 'app-my-membership-page',
  imports: [RouterLink, DatePipe, Icon, ErrorBox, SkeletonGrid, Spinner, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (mine.loading()) {
      <div class="card-pad space-y-3"><div class="skeleton h-7 w-1/3"></div><div class="skeleton h-4 w-2/3"></div><div class="skeleton h-4 w-1/2"></div></div>
    } @else if (mine.error()) {
      <app-error [message]="mine.error()!" (retry)="mine.load()" />
    } @else if (mine.data(); as m) {
      @if (m.status === 'active' && plan(); as p) {
        <section class="card-pad">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p class="eyebrow">Current plan</p>
              <h2 class="display-i mt-1 text-4xl">{{ p.name }}</h2>
              @if (p.tagline) { <p class="mt-1 text-sm text-ink-600">{{ p.tagline }}</p> }
            </div>
            <span class="badge-green text-sm">Active</span>
          </div>
          <dl class="mt-6 grid gap-4 sm:grid-cols-4">
            <div class="rounded-xl bg-ink-50 p-4">
              <dt class="text-xs font-medium uppercase tracking-wide text-ink-500">Billing</dt>
              <dd class="mt-1 font-semibold">{{ m.billing === 'yearly' ? 'Yearly' : 'Monthly' }}</dd>
            </div>
            <div class="rounded-xl bg-ink-50 p-4">
              <dt class="text-xs font-medium uppercase tracking-wide text-ink-500">Price</dt>
              <dd class="mt-1 font-semibold">{{ (m.billing === 'yearly' ? p.yearlyPrice : p.monthlyPrice) | money: p.currency }}</dd>
            </div>
            <div class="rounded-xl bg-ink-50 p-4">
              <dt class="text-xs font-medium uppercase tracking-wide text-ink-500">Started</dt>
              <dd class="mt-1 font-semibold">{{ m.startedAt | date: 'd MMM y' }}</dd>
            </div>
            <div class="rounded-xl bg-ink-50 p-4">
              <dt class="text-xs font-medium uppercase tracking-wide text-ink-500">Renews</dt>
              <dd class="mt-1 font-semibold">{{ m.renewsAt | date: 'd MMM y' }}</dd>
            </div>
          </dl>
          <ul class="mt-6 grid gap-2 text-sm text-ink-700 sm:grid-cols-2">
            @for (f of p.features; track f) {
              <li class="flex gap-2"><app-icon name="check" [size]="16" class="mt-0.5 text-emerald-600" /> {{ f }}</li>
            }
          </ul>
          <div class="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-5">
            <p class="text-sm text-ink-500">You pay at the front desk. Questions about billing? <a routerLink="/contact" class="font-medium text-brand-700 hover:underline">Contact the gym</a>.</p>
            <button type="button" class="btn-danger btn-sm" [disabled]="busy()" (click)="cancel()">
              @if (busy() === 'cancel') { <app-spinner [size]="12" /> } Cancel membership
            </button>
          </div>
        </section>
        @if (m.rewardDays) {
          <p class="mt-4 rounded-xl bg-brand-50 p-4 text-sm text-brand-900">
            You have <strong>{{ m.rewardDays }} free days</strong> from referrals. They are added to your next membership period when you renew.
          </p>
        }
      } @else {
        <section>
          @if (m.status === 'cancelled') {
            <div class="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Your {{ plan()?.name }} membership was cancelled. Join again below whenever you like.
            </div>
          }
          <div class="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 class="display-i text-3xl">Choose a membership</h2>
              <p class="mt-1 max-w-xl text-sm text-ink-600">Join online now and pay at the front desk on your first visit. No card details are taken here.</p>
              @if (m.rewardDays) {
                <p class="mt-2 text-sm font-medium text-brand-700"><app-icon name="gift" [size]="14" /> Your {{ m.rewardDays }} free days from referrals are added to your first period.</p>
              }
            </div>
            <div class="inline-flex rounded-lg border border-ink-200 bg-white p-1" role="radiogroup" aria-label="Billing">
              @for (b of billings; track b.value) {
                <button type="button" role="radio" [attr.aria-checked]="billing() === b.value" class="rounded-md px-3 py-1.5 text-sm font-medium" [class]="billing() === b.value ? 'bg-ink-900 text-white' : 'text-ink-600 hover:text-ink-900'" (click)="billing.set(b.value)">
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
                    <span class="badge absolute -top-3 left-6 bg-brand-600 text-white">Most popular</span>
                  }
                  <h3 class="text-lg font-semibold">{{ p.name }}</h3>
                  <p class="mt-1 text-sm text-ink-500">{{ p.tagline }}</p>
                  <p class="mt-5">
                    <span class="display text-4xl">{{ (billing() === 'yearly' ? p.yearlyPrice : p.monthlyPrice) | money: p.currency }}</span>
                    <span class="text-sm text-ink-500"> / {{ billing() === 'yearly' ? 'year' : 'month' }}</span>
                  </p>
                  <ul class="mt-5 flex-1 space-y-2 text-sm text-ink-700">
                    @for (f of p.features; track f) {
                      <li class="flex gap-2"><app-icon name="check" [size]="16" class="mt-0.5 text-emerald-600" /> {{ f }}</li>
                    }
                  </ul>
                  <button type="button" class="mt-6" [class]="p.highlighted ? 'btn-primary' : 'btn-outline'" [disabled]="busy()" (click)="join(p)">
                    @if (busy() === p._id) { <app-spinner [size]="14" /> Joining } @else { Join {{ p.name }} }
                  </button>
                </div>
              } @empty {
                <p class="text-sm text-ink-500">The gym has no membership plans open right now. Please check back soon.</p>
              }
            </div>
            <p class="mt-6 text-center text-sm text-ink-500">Pay at the front desk on your first visit. You can cancel any time from this page.</p>
          }
        </section>
      }
    }
  `,
})
export class MyMembershipPage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private auth = inject(Auth);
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

  ngOnInit(): void {
    this.mine.load();
    this.plans.load();
  }

  join(plan: MembershipPlan): void {
    const price = this.billing() === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    this.busy.set(plan._id);
    this.api.post<Membership>('/memberships/join', { plan: plan._id, billing: this.billing() }).subscribe({
      next: (m) => {
        this.busy.set(false);
        this.mine.data.set({ ...m, rewardDays: 0 });
        this.toasts.success(`You joined ${plan.name}. Please pay ${plan.currency} ${price.toLocaleString('en-US')} at the front desk on your first visit.`);
        this.auth.refresh().subscribe({ error: () => undefined });
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(errorMessage(err, 'Could not join this plan. Please try again.'));
      },
    });
  }

  async cancel(): Promise<void> {
    const name = this.plan()?.name || 'your';
    if (!await this.dialog.ask(`Cancel your ${name} membership? You can join again at any time.`)) return;
    this.busy.set('cancel');
    this.api.post<Membership>('/memberships/cancel').subscribe({
      next: (m) => {
        this.busy.set(false);
        const old = this.mine.data();
        if (old) this.mine.data.set({ ...old, status: m.status });
        this.toasts.success('Your membership is cancelled.');
        this.auth.refresh().subscribe({ error: () => undefined });
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(errorMessage(err));
      },
    });
  }
}
