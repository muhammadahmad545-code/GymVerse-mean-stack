import { Tilt } from './motion';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DietPlan, ExercisePlan, Post, Program, Trainer } from '../core/models';
import { Icon } from './icon';
import { Avatar, ImgPipe, LabelPipe, MoneyPipe, Stars } from './ui';

/** Background used when a program or post has no cover photo: a calm gradient per category. */
export function coverTone(key: string): string {
  const tones: Record<string, string> = {
    strength: 'from-ink-600 via-ink-800 to-ink-950',
    'weight-loss': 'from-orange-500 via-brand-600 to-brand-900',
    'muscle-gain': 'from-brand-600 via-brand-800 to-ink-950',
    endurance: 'from-sky-600 via-sky-800 to-ink-950',
    flexibility: 'from-emerald-500 via-emerald-800 to-ink-950',
    hiit: 'from-amber-400 via-orange-600 to-brand-800',
    beginner: 'from-brand-500 via-ink-800 to-ink-950',
    training: 'from-ink-600 via-ink-800 to-ink-950',
    nutrition: 'from-emerald-500 via-emerald-800 to-ink-950',
    recovery: 'from-sky-500 via-sky-800 to-ink-950',
    mindset: 'from-orange-500 via-brand-700 to-ink-950',
    news: 'from-brand-500 via-brand-800 to-ink-950',
  };

  return `bg-gradient-to-br ${tones[key] || 'from-ink-700 to-ink-900'}`;
}

@Component({
  selector: 'app-program-card',
  imports: [Tilt, RouterLink, Icon, Stars, LabelPipe, MoneyPipe, ImgPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = program();
    <a [routerLink]="['/programs', p._id]" appTilt class="card card-hover group flex h-full flex-col overflow-hidden">
      <div class="relative h-44 overflow-hidden" [class]="p.cover ? 'bg-ink-900' : tone() + ' cover-art'">
        @if (p.cover) {
          <img [src]="p.cover | img" [alt]="''" class="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
          <div class="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-transparent"></div>
        } @else {
          <app-icon name="dumbbell" [size]="120" [stroke]="1.25" class="absolute -right-4 -top-3 rotate-[-18deg] text-white/15 transition duration-500 group-hover:rotate-0" />
          <span class="display-i absolute bottom-3 left-4 text-4xl leading-none text-white/90">{{ p.category | label }}</span>
        }
        <span class="badge absolute left-3 top-3 bg-ink-950/70 font-semibold text-white backdrop-blur">{{ p.weeks }} weeks</span>
        <span class="badge absolute right-3 top-3 font-bold" [class]="p.price ? 'bg-white text-ink-900' : 'bg-emerald-500 text-white'">{{ p.price | money }}</span>
      </div>
      <div class="flex flex-1 flex-col p-5">
        <div class="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
          <span class="truncate">{{ p.category | label }}</span>
          <span class="inline-flex shrink-0 items-center gap-1.5" [attr.aria-label]="'Level: ' + (p.level | label)">
            <span class="flex items-end gap-0.5" aria-hidden="true">
              @for (n of [1, 2, 3]; track n) {
                <span class="w-1 rounded-sm" [style.height.px]="4 + n * 3" [class]="n <= levelBars() ? 'bg-brand-600' : 'bg-ink-200'"></span>
              }
            </span>
            {{ p.level | label }}
          </span>
        </div>
        <h3 class="mt-2 text-lg font-bold leading-snug text-ink-900 transition group-hover:text-brand-700">{{ p.title }}</h3>
        <p class="mt-2 line-clamp-2 text-sm text-ink-600">{{ p.summary }}</p>
        <div class="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
          <span class="inline-flex items-center gap-1"><app-icon name="activity" [size]="14" /> {{ p.sessionsPerWeek }}x a week</span>
          @if (p.enrolledCount) {
            <span class="inline-flex items-center gap-1"><app-icon name="users" [size]="14" /> {{ p.enrolledCount }} enrolled</span>
          } @else {
            <span class="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">New</span>
          }
        </div>
        <div class="mt-auto flex items-center justify-between gap-2 border-t border-ink-100 pt-4 text-sm">
          <span class="truncate font-medium text-ink-700">{{ p.trainer && p.trainer.user.name }}</span>
          <app-stars [value]="p.rating.average" [count]="p.rating.count" />
        </div>
      </div>
    </a>`,
})
export class ProgramCard {
  readonly program = input.required<Program>();
  readonly tone = computed(() => coverTone(this.program().category));
  readonly levelBars = computed(() => ({ beginner: 1, intermediate: 2, advanced: 3 })[this.program().level] ?? 1);
}

@Component({
  selector: 'app-trainer-card',
  imports: [Tilt, RouterLink, Icon, Stars, Avatar, LabelPipe, ImgPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let t = trainer();
    <a [routerLink]="['/trainers', t._id]" appTilt class="card card-hover group flex h-full flex-col overflow-hidden">
      <div class="bg-iron relative h-56">
        @if (t.photo) {
          <img [src]="t.photo | img" [alt]="t.user.name" class="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
        } @else {
          <div class="flex h-full items-center justify-center pb-8"><app-avatar [name]="t.user.name" [image]="t.user.avatar" [size]="104" /></div>
        }
        <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950 via-ink-950/70 to-transparent px-5 pb-4 pt-12">
          <h3 class="display-i text-2xl leading-none text-white">{{ t.user.name }}</h3>
          <p class="mt-1 flex items-center gap-1.5 text-xs font-medium text-ink-300"><app-icon name="trophy" [size]="13" class="text-orange-400" /> {{ t.experienceYears }} years coaching</p>
        </div>
      </div>
      <div class="flex flex-1 flex-col p-5">
        <p class="line-clamp-2 text-sm text-ink-600">{{ t.headline }}</p>
        <div class="mt-3 flex flex-wrap gap-1.5">
          @for (s of t.specialties.slice(0, 3); track s) {
            <span class="badge-brand">{{ s | label }}</span>
          }
        </div>
        <div class="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-ink-500">
          <app-stars [value]="t.rating.average" [count]="t.rating.count" />
          <span class="inline-flex items-center gap-1 font-semibold text-brand-700 transition group-hover:gap-2">Profile <app-icon name="arrow-right" [size]="13" /></span>
        </div>
      </div>
    </a>`,
})
export class TrainerCard {
  readonly trainer = input.required<Trainer>();
}

@Component({
  selector: 'app-plan-card',
  imports: [Tilt, RouterLink, Icon, LabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = plan();
    <a [routerLink]="[kind() === 'diet' ? '/diet-plans' : '/exercise-plans', p._id]" appTilt class="card card-hover group relative flex h-full flex-col overflow-hidden p-5">
      <span class="absolute inset-x-0 top-0 h-1" [class]="kind() === 'diet' ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-gradient-to-r from-brand-600 to-orange-500'"></span>
      <div class="flex items-center justify-between">
        <span class="flex h-11 w-11 -skew-x-6 items-center justify-center rounded-xl text-white shadow-sm" [class]="kind() === 'diet' ? 'bg-gradient-to-br from-emerald-500 to-teal-700' : 'bg-gradient-to-br from-brand-500 to-brand-800'">
          <app-icon [name]="kind() === 'diet' ? 'apple' : 'dumbbell'" />
        </span>
        <span class="badge">{{ p.level | label }}</span>
      </div>
      <h3 class="mt-4 text-lg font-bold leading-snug transition group-hover:text-brand-700">{{ p.title }}</h3>
      <p class="mt-2 line-clamp-2 text-sm text-ink-600">{{ p.summary }}</p>
      <div class="mt-4 flex flex-wrap gap-1.5">
        <span class="badge-brand">{{ p.goal | label }}</span>
        @if (diet(); as d) {
          <span class="badge-green">{{ d.diet | label }}</span>
          @if (d.totals) {
            <span class="badge">{{ d.totals.calories }} kcal</span>
          }
        }
        @if (exercise(); as e) {
          <span class="badge">{{ e.daysPerWeek }} days a week</span>
        }
      </div>
      <div class="mt-auto flex items-center justify-between border-t border-ink-100 pt-4 text-sm text-ink-500">
        <span class="truncate">{{ p.trainer && p.trainer.user.name }}</span>
        <span class="inline-flex items-center gap-1"><app-icon name="bookmark" [size]="14" /> {{ p.savedCount }}</span>
      </div>
    </a>`,
})
export class PlanCard {
  readonly plan = input.required<ExercisePlan | DietPlan>();
  readonly kind = input<'exercise' | 'diet'>('exercise');
  readonly diet = computed(() => (this.kind() === 'diet' ? (this.plan() as DietPlan) : null));
  readonly exercise = computed(() => (this.kind() === 'exercise' ? (this.plan() as ExercisePlan) : null));
}

@Component({
  selector: 'app-post-card',
  imports: [Tilt, RouterLink, Icon, LabelPipe, ImgPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = post();
    <a [routerLink]="['/blog', p.slug]" appTilt class="card card-hover group flex h-full flex-col overflow-hidden">
      <div class="relative h-44 overflow-hidden" [class]="p.cover ? 'bg-ink-900' : tone() + ' cover-art'">
        @if (p.cover) {
          <img [src]="p.cover | img" alt="" class="h-full w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" />
        } @else {
          <app-icon name="newspaper" [size]="110" [stroke]="1.25" class="absolute -right-3 -top-2 rotate-[-12deg] text-white/15" />
          <div class="flex h-full items-end p-5"><span class="display-i text-4xl leading-none text-white/90">{{ p.category | label }}</span></div>
        }
      </div>
      <div class="flex flex-1 flex-col p-5">
        <span class="eyebrow">{{ p.category | label }}</span>
        <h3 class="mt-2 text-lg font-bold leading-snug transition group-hover:text-brand-700">{{ p.title }}</h3>
        <p class="mt-2 line-clamp-3 text-sm text-ink-600">{{ p.excerpt }}</p>
        <div class="mt-auto flex items-center gap-3 pt-4 text-xs text-ink-500">
          <span>{{ p.author && p.author.name }}</span>
          <span aria-hidden="true">·</span>
          <span>{{ p.publishedAt | date: 'd MMM y' }}</span>
          <span aria-hidden="true">·</span>
          <span>{{ p.readMinutes }} min read</span>
          @if (p.likeCount) {
            <span class="ml-auto inline-flex items-center gap-1"><app-icon name="heart" [size]="13" /> {{ p.likeCount }}</span>
          }
        </div>
      </div>
    </a>`,
})
export class PostCard {
  readonly post = input.required<Post>();
  readonly tone = computed(() => coverTone(this.post().category));
}
