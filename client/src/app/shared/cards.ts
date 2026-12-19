import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DietPlan, ExercisePlan, Post, Program, Trainer } from '../core/models';
import { Icon } from './icon';
import { Avatar, ImgPipe, LabelPipe, MoneyPipe, Stars } from './ui';

/** Background used when a program or post has no cover photo: a calm gradient per category. */
export function coverTone(key: string): string {
  const tones: Record<string, string> = {
    strength: 'from-ink-800 to-ink-950',
    'weight-loss': 'from-orange-500 to-brand-700',
    'muscle-gain': 'from-brand-600 to-brand-900',
    endurance: 'from-sky-600 to-indigo-800',
    flexibility: 'from-emerald-500 to-teal-800',
    hiit: 'from-amber-500 to-orange-700',
    beginner: 'from-violet-500 to-indigo-700',
    training: 'from-ink-700 to-ink-950',
    nutrition: 'from-emerald-500 to-emerald-800',
    recovery: 'from-sky-500 to-sky-800',
    mindset: 'from-violet-500 to-violet-800',
    news: 'from-brand-500 to-brand-800',
  };
  return `bg-gradient-to-br ${tones[key] || 'from-ink-700 to-ink-900'}`;
}

@Component({
  selector: 'app-program-card',
  imports: [RouterLink, Icon, Stars, LabelPipe, MoneyPipe, ImgPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = program();
    <a [routerLink]="['/programs', p._id]" class="card group flex h-full flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <div class="relative h-40 overflow-hidden" [class]="p.cover ? '' : tone()">
        @if (p.cover) {
          <img [src]="p.cover | img" [alt]="''" class="h-full w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" />
        } @else {
          <div class="flex h-full items-center justify-center text-white/25"><app-icon name="dumbbell" [size]="72" [stroke]="1.5" /></div>
        }
        <span class="badge absolute left-3 top-3 bg-white/95">{{ p.category | label }}</span>
        <span class="badge absolute right-3 top-3" [class]="p.price ? 'bg-ink-900 text-white' : 'bg-emerald-500 text-white'">{{ p.price | money }}</span>
      </div>
      <div class="flex flex-1 flex-col p-5">
        <h3 class="text-lg font-semibold leading-snug group-hover:text-brand-700">{{ p.title }}</h3>
        <p class="mt-2 line-clamp-2 text-sm text-ink-600">{{ p.summary }}</p>
        <div class="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
          <span class="inline-flex items-center gap-1"><app-icon name="calendar" [size]="14" /> {{ p.weeks }} weeks</span>
          <span class="inline-flex items-center gap-1"><app-icon name="activity" [size]="14" /> {{ p.sessionsPerWeek }}x a week</span>
          <span class="inline-flex items-center gap-1"><app-icon name="trophy" [size]="14" /> {{ p.level | label }}</span>
        </div>
        <div class="mt-auto flex items-center justify-between border-t border-ink-100 pt-4 text-sm">
          <span class="truncate text-ink-600">{{ p.trainer && p.trainer.user.name }}</span>
          <app-stars [value]="p.rating.average" [count]="p.rating.count" />
        </div>
      </div>
    </a>`,
})
export class ProgramCard {
  readonly program = input.required<Program>();
  readonly tone = computed(() => coverTone(this.program().category));
}

@Component({
  selector: 'app-trainer-card',
  imports: [RouterLink, Icon, Stars, Avatar, LabelPipe, ImgPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let t = trainer();
    <a [routerLink]="['/trainers', t._id]" class="card group flex h-full flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <div class="relative h-48 bg-gradient-to-br from-ink-800 to-ink-950">
        @if (t.photo) {
          <img [src]="t.photo | img" [alt]="t.user.name" class="h-full w-full object-cover" loading="lazy" />
        } @else {
          <div class="flex h-full items-center justify-center"><app-avatar [name]="t.user.name" [image]="t.user.avatar" [size]="96" /></div>
        }
      </div>
      <div class="flex flex-1 flex-col p-5">
        <div class="flex items-start justify-between gap-2">
          <h3 class="text-lg font-semibold group-hover:text-brand-700">{{ t.user.name }}</h3>
          <app-stars [value]="t.rating.average" [count]="t.rating.count" />
        </div>
        <p class="mt-1 line-clamp-2 text-sm text-ink-600">{{ t.headline }}</p>
        <div class="mt-3 flex flex-wrap gap-1.5">
          @for (s of t.specialties.slice(0, 3); track s) {
            <span class="badge">{{ s | label }}</span>
          }
        </div>
        <div class="mt-auto flex items-center gap-4 pt-4 text-xs text-ink-500">
          <span class="inline-flex items-center gap-1"><app-icon name="trophy" [size]="14" /> {{ t.experienceYears }} years</span>
          @if (t.city) {
            <span class="inline-flex items-center gap-1"><app-icon name="map-pin" [size]="14" /> {{ t.city }}</span>
          }
        </div>
      </div>
    </a>`,
})
export class TrainerCard {
  readonly trainer = input.required<Trainer>();
}

@Component({
  selector: 'app-plan-card',
  imports: [RouterLink, Icon, LabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = plan();
    <a [routerLink]="[kind() === 'diet' ? '/diet-plans' : '/exercise-plans', p._id]" class="card group flex h-full flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-md">
      <div class="flex items-center justify-between">
        <span class="flex h-10 w-10 items-center justify-center rounded-xl" [class]="kind() === 'diet' ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'">
          <app-icon [name]="kind() === 'diet' ? 'apple' : 'dumbbell'" />
        </span>
        <span class="badge">{{ p.level | label }}</span>
      </div>
      <h3 class="mt-4 text-lg font-semibold leading-snug group-hover:text-brand-700">{{ p.title }}</h3>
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
  imports: [RouterLink, Icon, LabelPipe, ImgPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = post();
    <a [routerLink]="['/blog', p.slug]" class="card group flex h-full flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <div class="h-44 overflow-hidden" [class]="p.cover ? '' : tone()">
        @if (p.cover) {
          <img [src]="p.cover | img" alt="" class="h-full w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" />
        } @else {
          <div class="flex h-full items-end p-5"><span class="display text-3xl leading-none text-white/90">{{ p.category | label }}</span></div>
        }
      </div>
      <div class="flex flex-1 flex-col p-5">
        <span class="eyebrow">{{ p.category | label }}</span>
        <h3 class="mt-2 text-lg font-semibold leading-snug group-hover:text-brand-700">{{ p.title }}</h3>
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
