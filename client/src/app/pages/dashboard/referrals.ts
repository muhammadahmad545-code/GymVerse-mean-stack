import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Avatar, ErrorBox, Loader } from '../../shared/ui';

interface MyReferrals {
  code: string;
  link: string;
  rewardDays: number;
  totalEarned: number;
  friends: { name: string; joinedAt: string; rewardDays: number }[];
}

@Component({
  selector: 'app-referrals-page',
  imports: [RouterLink, DatePipe, Icon, Avatar, ErrorBox],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (data.loading()) {
      <div class="grid gap-6 lg:grid-cols-3">
        <div class="skeleton h-56 lg:col-span-2"></div>
        <div class="skeleton h-56"></div>
      </div>
    } @else if (data.error()) {
      <app-error [message]="data.error()!" (retry)="data.load()" />
    } @else if (data.data(); as r) {
      <div class="grid gap-6 lg:grid-cols-3">
        <section class="card relative overflow-hidden bg-ink-900 p-6 text-white sm:p-8 lg:col-span-2">
          <p class="text-sm font-semibold text-ink-300">Invite friends</p>
          <h2 class="display mt-2 text-2xl text-white sm:text-3xl">Give 14 days, get 14 days</h2>
          <p class="mt-2 max-w-xl text-ink-300">Share your code. When a friend signs up with it and pays for the first time, you both get 14 free membership days.</p>

          <div class="mt-6">
            <p class="text-xs font-semibold text-ink-300">Your code</p>
            <p class="display mt-1 text-3xl tracking-[0.2em] text-white">{{ r.code }}</p>
          </div>
          <label for="share-link" class="mt-5 block text-xs font-semibold text-ink-300">Your sign-up link</label>
          <div class="mt-1 flex flex-col gap-2 sm:flex-row">
            <input id="share-link" class="input border-white/20 bg-paper/10 text-white" [value]="r.link" readonly (focus)="$any($event.target).select()" />
            <div class="flex gap-2">
              <button type="button" class="btn shrink-0 bg-paper text-coal hover:bg-paper/85" (click)="copy(r.link)">
                <app-icon [name]="copied() ? 'check' : 'copy'" [size]="16" /> {{ copied() ? 'Copied' : 'Copy' }}
              </button>
              @if (canShare) {
                <button type="button" class="btn-primary shrink-0" (click)="share(r)"><app-icon name="send" [size]="16" /> Share</button>
              }
            </div>
          </div>
        </section>

        <section class="card-pad">
          <h2 class="text-lg font-semibold">Your free days</h2>
          <dl class="mt-4 grid grid-cols-2 gap-3">
            <div class="rounded-xl bg-brand-50 p-4">
              <dt class="text-xs font-medium text-brand-800">Ready to use</dt>
              <dd class="display mt-1 text-2xl text-brand-700">{{ r.rewardDays }}</dd>
            </div>
            <div class="rounded-xl bg-ink-50 p-4">
              <dt class="text-xs font-medium text-ink-600">Earned in total</dt>
              <dd class="display mt-1 text-2xl">{{ r.totalEarned }}</dd>
            </div>
          </dl>
          <p class="mt-4 text-sm text-ink-600">
            @if (r.rewardDays) {
              Your free days are added on top of your next membership period when you join or renew a plan.
              <a routerLink="/dashboard/membership" class="font-medium text-brand-700 hover:underline">Go to membership</a>
            } @else {
              Free days you earn are added when you next join or renew a membership.
            }
          </p>
        </section>
      </div>

      <div class="mt-6 grid gap-6 lg:grid-cols-3">
        <section class="card-pad lg:col-span-2">
          <h2 class="text-lg font-semibold">Friends who joined</h2>
          <ul class="mt-3 divide-y divide-ink-100">
            @for (f of r.friends; track $index) {
              <li class="flex items-center gap-3 py-3">
                <app-avatar [name]="f.name" [size]="36" />
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-medium">{{ f.name }}</p>
                  <p class="text-xs text-ink-500">Joined {{ f.joinedAt | date: 'd MMM y' }}</p>
                </div>
                @if (f.rewardDays) {
                  <span class="badge-green">+{{ f.rewardDays }} days</span>
                } @else {
                  <span class="badge-amber">Not paid yet</span>
                }
              </li>
            } @empty {
              <li class="py-6 text-center text-sm text-ink-500">No one has joined with your code yet. Share your link to get started.</li>
            }
          </ul>
        </section>

        <section class="card-pad">
          <h2 class="text-lg font-semibold">How it works</h2>
          <ol class="mt-3 space-y-3 text-sm text-ink-700">
            <li class="flex gap-3"><span class="badge-brand h-6 w-6 shrink-0 justify-center p-0">1</span> Send your link or code to a friend.</li>
            <li class="flex gap-3"><span class="badge-brand h-6 w-6 shrink-0 justify-center p-0">2</span> They enter the code when they create their GymVerse account.</li>
            <li class="flex gap-3"><span class="badge-brand h-6 w-6 shrink-0 justify-center p-0">3</span> Once they pay at the front desk, you both get 14 free membership days.</li>
            <li class="flex gap-3"><span class="badge-brand h-6 w-6 shrink-0 justify-center p-0">4</span> The days are added to the end of your membership period the next time you join or renew a plan, and then they are used up.</li>
          </ol>
          <p class="mt-4 text-xs text-ink-500">Up to 20 friends can each earn you 14 days.</p>
        </section>
      </div>
    }
  `,
})
export class ReferralsPage implements OnInit {
  private api = inject(Api);
  private toasts = inject(Toasts);
  readonly data = new Loader(() => this.api.get<MyReferrals>('/referrals/mine'));
  readonly copied = signal(false);
  readonly canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  ngOnInit(): void {
    this.data.load();
  }

  copy(link: string): void {
    if (!navigator.clipboard) return this.toasts.error('Copying is not available here. Select the link and copy it.');
    navigator.clipboard.writeText(link).then(
      () => {
        this.copied.set(true);
        this.toasts.success('Link copied.');
        setTimeout(() => this.copied.set(false), 2500);
      },
      () => this.toasts.error('Could not copy. Select the link and copy it.'),
    );
  }

  share(r: MyReferrals): void {
    navigator
      .share({ title: 'Join me at GymVerse', text: `Sign up at GymVerse with my code ${r.code} and we both get 14 free membership days.`, url: r.link })
      .catch(() => undefined);
  }
}
