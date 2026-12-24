import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { AppNotification, EnrolledProgram, Membership, MembershipPlan, MembershipState, Payment } from '../../core/models';
import { Plate, plateColor } from '../../shared/plate';
import { Icon } from '../../shared/icon';
import { AgoPipe, ErrorBox, ImgPipe, LabelPipe, Loader, MoneyPipe } from '../../shared/ui';

export type MyMembership = Membership & { state: MembershipState; rewardDays: number; payments?: Payment[] };

/** The populated plan of a membership, if the API sent it. */
export function planOf(m: Membership | null | undefined): MembershipPlan | null {
  return m && m.plan && typeof m.plan === 'object' ? m.plan : null;
}

@Component({
  selector: 'app-dashboard-overview',
  imports: [RouterLink, DatePipe, Icon, Plate, LabelPipe, ErrorBox, ImgPipe, MoneyPipe, AgoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-6 lg:grid-cols-3">
      <div class="space-y-6 lg:col-span-2">
        <!-- Programs in progress -->
        <section class="card-pad" aria-labelledby="progress-title">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 id="progress-title" class="text-lg font-semibold">My programs</h2>
            <a routerLink="/programs" class="text-sm font-medium text-brand-700 hover:underline">Find a program</a>
          </div>
          @if (enrolled.loading()) {
            <div class="mt-4 space-y-3">
              @for (i of [1, 2]; track i) { <div class="skeleton h-24"></div> }
            </div>
          } @else if (enrolled.error()) {
            <app-error [message]="enrolled.error()!" (retry)="enrolled.load()" />
          } @else if (enrolled.data(); as list) {
            <ul class="mt-4 space-y-3">
              @for (w of waiting.data() ?? []; track w._id) {
                <li class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 p-3 sm:p-4">
                  <div class="min-w-0">
                    <p class="flex flex-wrap items-center gap-2">
                      <a [routerLink]="['/programs', w.program._id]" class="font-semibold leading-snug hover:text-brand-700">{{ w.program.title }}</a>
                      <span class="badge-amber">Waiting to pay</span>
                    </p>
                    <p class="mt-1 text-sm text-ink-600">Pay {{ w.program.price | money }} at the front desk and it opens.</p>
                  </div>
                  <a [routerLink]="['/programs', w.program._id]" class="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
                    View <app-icon name="arrow-right" [size]="14" />
                  </a>
                </li>
              }
              @for (e of list; track e._id) {
                <li class="flex gap-4 rounded-xl border border-ink-200 p-3 sm:p-4">
                  <a [routerLink]="['/programs', e.program._id]" class="group hidden h-20 w-20 shrink-0 overflow-hidden rounded-full sm:block" tabindex="-1" aria-hidden="true">
                    @if (e.program.cover) {
                      <img [src]="e.program.cover | img" alt="" class="h-full w-full object-cover" loading="lazy" />
                    } @else {
                      <app-plate class="roll" [color]="color(e.program.category)" [top]="e.program.weeks + ' weeks'" [bottom]="e.program.category | label" />
                    }
                  </a>
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-start justify-between gap-2">
                      <a [routerLink]="['/programs', e.program._id]" class="font-semibold leading-snug hover:text-brand-700">{{ e.program.title }}</a>
                      @if (e.status === 'completed') {
                        <span class="badge-green"><app-icon name="trophy" [size]="12" /> Completed</span>
                      } @else {
                        <span class="text-xs text-ink-500">{{ e.progress.done }} of {{ e.progress.total }} sessions</span>
                      }
                    </div>
                    <div class="mt-2 h-2 overflow-hidden rounded-full bg-ink-100" role="progressbar" [attr.aria-valuenow]="e.progress.percent" aria-valuemin="0" aria-valuemax="100" [attr.aria-label]="'Progress in ' + e.program.title">
                      <div class="h-full rounded-full bg-brand-600 transition-all" [style.width.%]="e.progress.percent"></div>
                    </div>
                    <div class="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                      @if (e.progress.next; as n) {
                        <p class="text-ink-600"><span class="text-ink-500">Next:</span> Week {{ n.week }}, day {{ n.day }}: {{ n.title }}</p>
                      } @else {
                        <p class="text-ink-600">Every session is done. Well done!</p>
                      }
                      <a [routerLink]="['/programs', e.program._id]" class="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
                        {{ e.status === 'completed' ? 'View' : 'Continue' }} <app-icon name="arrow-right" [size]="14" />
                      </a>
                    </div>
                  </div>
                </li>
              } @empty {
                @if (!waiting.data()?.length) {
                  <li class="rounded-xl border border-dashed border-ink-300 p-6 text-center">
                    <p class="font-medium">You are not following a program yet</p>
                    <p class="mt-1 text-sm text-ink-500">Pick one from our trainers and tick off each session here.</p>
                    <a routerLink="/programs" class="btn-primary btn-sm mt-4">Browse programs</a>
                  </li>
                }
              }
            </ul>
          }
        </section>

        <!-- Quick links -->
        <section class="grid gap-4 sm:grid-cols-3" aria-label="Quick links">
          @for (q of quick; track q.label) {
            <a [routerLink]="q.path" [queryParams]="q.query" class="card group flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-md">
              <span class="flex h-10 w-10 items-center justify-center rounded-full bg-ink-900 text-white"><app-icon [name]="q.icon" /></span>
              <span class="min-w-0">
                <span class="block text-sm font-semibold group-hover:text-brand-700">{{ q.label }}</span>
                <span class="block text-xs text-ink-500">{{ q.count() }}</span>
              </span>
            </a>
          }
        </section>

        <!-- Notifications -->
        <section class="card-pad" aria-labelledby="notes-title">
          <div class="flex items-center justify-between">
            <h2 id="notes-title" class="text-lg font-semibold">Latest updates</h2>
            <a routerLink="/notifications" class="text-sm font-medium text-brand-700 hover:underline">See all</a>
          </div>
          @if (notes.loading()) {
            <div class="mt-4 space-y-2">@for (i of [1, 2, 3]; track i) { <div class="skeleton h-12"></div> }</div>
          } @else if (notes.error()) {
            <app-error [message]="notes.error()!" (retry)="notes.load()" />
          } @else if (notes.data(); as list) {
            <ul class="mt-3 divide-y divide-ink-100">
              @for (n of list; track n._id) {
                <li class="flex gap-3 py-3">
                  <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" [class]="n.read ? 'bg-ink-200' : 'bg-brand-600'" [attr.aria-label]="n.read ? null : 'Unread'"></span>
                  <div class="min-w-0">
                    <p class="text-sm" [class.font-semibold]="!n.read">{{ n.title }}</p>
                    @if (n.body) { <p class="truncate text-sm text-ink-500">{{ n.body }}</p> }
                    <p class="text-xs text-ink-500">{{ n.createdAt | ago }}</p>
                  </div>
                </li>
              } @empty {
                <li class="py-6 text-center text-sm text-ink-500">Nothing new. Updates about your programs, messages and membership appear here.</li>
              }
            </ul>
          }
        </section>
      </div>

      <!-- Membership -->
      <aside class="space-y-6">
        <section class="card-pad" aria-labelledby="membership-title">
          <h2 id="membership-title" class="text-lg font-semibold">Membership</h2>
          @if (membership.loading()) {
            <div class="mt-4 space-y-2"><div class="skeleton h-6 w-1/2"></div><div class="skeleton h-4 w-3/4"></div></div>
          } @else if (membership.error()) {
            <app-error [message]="membership.error()!" (retry)="membership.load()" />
          } @else if (membership.data(); as m) {
            @if (m.state === 'active' && plan(); as p) {
              <p class="mt-3 flex items-center gap-2">
                <span class="display text-xl">{{ p.name }}</span>
                <span class="badge-green">Active</span>
              </p>
              <p class="mt-1 text-sm text-ink-600">{{ (m.billing === 'yearly' ? p.yearlyPrice : p.monthlyPrice) | money: p.currency }} {{ m.billing === 'yearly' ? 'a year' : 'a month' }}</p>
              <p class="mt-3 text-sm text-ink-600">Valid until <strong>{{ m.renewsAt | date: 'd MMM y' }}</strong></p>
              @if (m.next) { <p class="mt-1 text-sm text-ink-600">A plan switch is waiting for your payment.</p> }
              <a routerLink="/dashboard/membership" class="btn-outline btn-sm mt-4">Manage membership</a>
            } @else if (m.state === 'pending' && plan(); as p) {
              <p class="mt-3 flex flex-wrap items-center gap-2">
                <span class="display text-xl">{{ p.name }}</span>
                <span class="badge-amber">Waiting to pay</span>
              </p>
              <p class="mt-2 text-sm text-ink-600">Pay {{ (m.billing === 'yearly' ? p.yearlyPrice : p.monthlyPrice) | money: p.currency }} at the front desk to start it.</p>
              <a routerLink="/dashboard/membership" class="btn-outline btn-sm mt-4">Manage membership</a>
            } @else {
              <p class="mt-2 text-sm text-ink-600">
                {{ m.state === 'expired' ? 'Your membership has ended.' : m.state === 'cancelled' ? 'Your membership is cancelled.' : 'You do not have a membership yet.' }}
                Choose a plan online and pay at the front desk.
              </p>
              <a routerLink="/dashboard/membership" class="btn-primary btn-sm mt-4">Choose a plan</a>
            }
            <div class="mt-5 flex items-center gap-3 rounded-xl bg-brand-50 p-3">
              <app-icon name="gift" class="text-brand-700" />
              <p class="text-sm text-brand-900">
                @if (m.rewardDays) {
                  <strong>{{ m.rewardDays }} free days</strong> waiting from referrals. They are added when your next payment is recorded.
                } @else {
                  Invite a friend: once they pay, you both get 14 free days.
                }
                <a routerLink="/dashboard/referrals" class="font-semibold underline">Invite friends</a>
              </p>
            </div>
          }
        </section>
      </aside>
    </div>
  `,
})
export class DashboardOverview implements OnInit {
  private api = inject(Api);
  private auth = inject(Auth);
  readonly membership = new Loader(() => this.api.get<MyMembership>('/memberships/mine'));
  readonly enrolled = new Loader(() => this.api.get<EnrolledProgram[]>('/programs/enrolled'));
  readonly waiting = new Loader(() => this.api.get<{ _id: string; program: { _id: string; title: string; price: number } }[]>('/programs/waiting'));
  readonly notes = new Loader(() => this.api.get<AppNotification[]>('/notifications', { limit: 5 }));

  readonly quick = [
    { label: 'Saved workout plans', icon: 'dumbbell', path: '/dashboard/saved', query: { tab: 'workouts' }, count: () => this.count(this.auth.user()?.savedExercisePlans) },
    { label: 'Saved diet plans', icon: 'apple', path: '/dashboard/saved', query: { tab: 'diets' }, count: () => this.count(this.auth.user()?.savedDietPlans) },
    {
      label: 'Favourites',
      icon: 'heart',
      path: '/dashboard/saved',
      query: { tab: 'favourites' },
      count: () => this.count([...(this.auth.user()?.favoritePrograms || []), ...(this.auth.user()?.favoriteTrainers || [])]),
    },
  ];

  plan(): MembershipPlan | null {
    return planOf(this.membership.data());
  }

  readonly color = plateColor;

  private count(list: string[] | undefined): string {
    const n = list?.length || 0;
    return n ? `${n} saved` : 'None yet';
  }

  ngOnInit(): void {
    this.membership.load();
    this.enrolled.load();
    this.waiting.load();
    this.notes.load();
  }
}
