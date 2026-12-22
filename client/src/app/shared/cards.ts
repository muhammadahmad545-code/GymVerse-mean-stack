import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DietPlan, ExercisePlan, Post, Program, Trainer } from '../core/models';
import { Icon } from './icon';
import { LoadedBar, Plate, coverTone, plateColor } from './plate';
import { ImgPipe, LabelPipe, MoneyPipe, Stars } from './ui';

@Component({
  selector: 'app-program-card',
  imports: [RouterLink, Icon, Plate, Stars, LabelPipe, MoneyPipe, ImgPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = program();
    <a [routerLink]="['/programs', p._id]" class="card card-hover group flex h-full flex-col overflow-hidden">
      <div class="relative h-52 overflow-hidden bg-ink-100">
        @if (p.cover) {
          <img [src]="p.cover | img" [alt]="''" class="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]" loading="lazy" />
        } @else {
          <div class="absolute -right-14 top-5 w-80"><app-plate class="roll" [color]="color()" [top]="p.weeks + ' weeks'" [bottom]="p.category | label" /></div>
        }
        <span class="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-sm font-semibold text-ink-900">{{ p.price | money }}</span>
      </div>
      <div class="flex flex-1 flex-col p-5">
        <div class="flex items-center justify-between gap-2 text-sm text-ink-600">
          <span class="truncate">{{ p.category | label }}, {{ p.weeks }} weeks</span>
          <span class="inline-flex shrink-0 items-center gap-1.5" [attr.aria-label]="'Level: ' + (p.level | label)">
            <span class="flex items-end gap-0.5" aria-hidden="true">
              @for (n of [1, 2, 3]; track n) {
                <span class="w-1 rounded-sm" [style.height.px]="4 + n * 3" [class]="n <= levelBars() ? 'bg-ink-900' : 'bg-ink-200'"></span>
              }
            </span>
            {{ p.level | label }}
          </span>
        </div>
        <h3 class="mt-2 text-xl font-bold leading-tight tracking-tight text-ink-900">{{ p.title }}</h3>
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
  readonly color = computed(() => plateColor(this.program().category));
  readonly levelBars = computed(() => ({ beginner: 1, intermediate: 2, advanced: 3 })[this.program().level] ?? 1);
}

@Component({
  selector: 'app-trainer-card',
  imports: [RouterLink, Icon, Stars, LabelPipe, ImgPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let t = trainer();
    <a [routerLink]="['/trainers', t._id]" class="card card-hover group flex h-full flex-col overflow-hidden">
      <div class="bg-rubber relative h-60 overflow-hidden">
        @if (t.photo) {
          <img [src]="t.photo | img" [alt]="t.user.name" class="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]" loading="lazy" />
        } @else {
          <span class="display absolute -bottom-7 -left-1 text-[9.5rem] leading-none text-white/[0.13] transition duration-700 group-hover:text-white/30" aria-hidden="true">{{ initials() }}</span>
        }
        <div class="absolute inset-x-0 top-0 p-5" [class]="t.photo ? 'bottom-0 flex flex-col justify-end bg-gradient-to-t from-ink-950/80 to-transparent to-60%' : ''">
          <h3 class="display text-2xl text-white">{{ t.user.name }}</h3>
          <p class="mt-1 text-sm text-ink-300">{{ t.experienceYears }} years coaching</p>
        </div>
      </div>
      <div class="flex flex-1 flex-col p-5">
        <p class="line-clamp-2 text-sm text-ink-600">{{ t.headline }}</p>
        <div class="mt-3 flex flex-wrap gap-1.5">
          @for (s of t.specialties.slice(0, 3); track s) {
            <span class="badge">{{ s | label }}</span>
          }
        </div>
        <div class="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-ink-500">
          <app-stars [value]="t.rating.average" [count]="t.rating.count" />
          <span class="inline-flex items-center gap-1 font-semibold text-ink-900 transition group-hover:gap-2">Profile <app-icon name="arrow-right" [size]="13" /></span>
        </div>
      </div>
    </a>`,
})
export class TrainerCard {
  readonly trainer = input.required<Trainer>();
  readonly initials = computed(() => this.trainer().user.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase());
}

@Component({
  selector: 'app-plan-card',
  imports: [RouterLink, Icon, LoadedBar, LabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = plan();
    <a [routerLink]="[kind() === 'diet' ? '/diet-plans' : '/exercise-plans', p._id]" class="card card-hover group relative flex h-full flex-col overflow-hidden p-5">
      <div class="flex h-24 items-center justify-between gap-4">
        @if (exercise(); as e) {
          <span class="display text-6xl leading-none">{{ e.daysPerWeek }}<span class="narrow ml-2 text-base text-ink-600">days a week</span></span>
        }
        @if (diet(); as d) {
          <span class="display text-5xl leading-none">{{ d.totals?.calories ?? '' }}<span class="narrow ml-2 text-base text-ink-600">kcal a day</span></span>
        }
        <app-loaded-bar class="w-28 shrink-0" [count]="load()" />
      </div>
      <h3 class="mt-4 text-xl font-bold leading-tight tracking-tight">{{ p.title }}</h3>
      <p class="mt-2 line-clamp-2 text-sm text-ink-600">{{ p.summary }}</p>
      <div class="mt-4 flex flex-wrap gap-1.5">
        <span class="badge">{{ p.goal | label }}</span>
        @if (diet(); as d) {
          <span class="badge-green">{{ d.diet | label }}</span>
        }
        <span class="badge">{{ p.level | label }}</span>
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
  /** Harder plans have more on the bar. */
  readonly load = computed(() => ({ beginner: 1, intermediate: 2, advanced: 3 })[this.plan().level] ?? 1);
  readonly diet = computed(() => (this.kind() === 'diet' ? (this.plan() as DietPlan) : null));
  readonly exercise = computed(() => (this.kind() === 'exercise' ? (this.plan() as ExercisePlan) : null));
}

@Component({
  selector: 'app-post-card',
  imports: [RouterLink, Icon, LabelPipe, ImgPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = post();
    <a [routerLink]="['/blog', p.slug]" class="card card-hover group flex h-full flex-col overflow-hidden">
      <div class="relative h-44 overflow-hidden" [class]="tone()">
        @if (p.cover) {
          <img [src]="p.cover | img" alt="" class="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]" loading="lazy" />
        } @else {
          <span class="display absolute bottom-4 left-5 text-4xl">{{ p.category | label }}</span>
        }
      </div>
      <div class="flex flex-1 flex-col p-5">
        <h3 class="text-xl font-bold leading-tight tracking-tight">{{ p.title }}</h3>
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
