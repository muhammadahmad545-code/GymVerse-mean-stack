import { Spotlight, Tilt } from './fx';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DietPlan, ExercisePlan, Post, Program, Trainer } from '../core/models';
import { Icon } from './icon';
import { LoadedBar, plateColor } from './plate';
import { postShot, programShot, trainerShot } from './art';
import { Shot } from './scenery';
import { ImgPipe, LabelPipe, MoneyPipe, Stars } from './ui';

@Component({
  selector: 'app-program-card',
  imports: [RouterLink, Icon, Shot, Stars, LabelPipe, MoneyPipe, ImgPipe, Tilt, Spotlight],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = program();
    <a [routerLink]="['/programs', p._id]" class="feature group">
      <div appTilt appSpotlight class="feature-frame aspect-[4/5]">
        <div class="feature-media">
          @if (p.cover) {
            <img [src]="p.cover | img" alt="" class="h-full w-full object-cover" loading="lazy" />
          } @else {
            <app-shot class="h-full w-full" [name]="shot()" sizes="(min-width: 640px) 45rem, 160vw" />
          }
        </div>
        <span class="absolute left-4 top-4 rounded-full bg-brand-500 px-3 py-1 text-sm font-bold text-coal">{{ p.price | money }}</span>
        <span class="go-dot absolute right-4 top-4" aria-hidden="true"><app-icon name="arrow-right" [size]="18" /></span>
        <div class="feature-words">
          <p class="kicker flex items-center gap-2"><span class="plate-dot" [attr.data-color]="color()"></span>{{ p.category | label }}, {{ p.weeks }} weeks</p>
          <h3 class="display mt-3 text-4xl text-white">{{ p.title }}</h3>
        </div>
      </div>
      <p class="mt-4 line-clamp-2 text-sm text-ink-600">{{ p.summary }}</p>
      <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
        <span class="inline-flex items-center gap-1.5" [attr.aria-label]="'Level: ' + (p.level | label)">
          <span class="flex items-end gap-0.5" aria-hidden="true">
            @for (n of [1, 2, 3]; track n) {
              <span class="w-1 rounded-sm" [style.height.px]="4 + n * 3" [class]="n <= levelBars() ? 'bg-brand-500' : 'bg-ink-200'"></span>
            }
          </span>
          {{ p.level | label }}
        </span>
        <span class="inline-flex items-center gap-1"><app-icon name="activity" [size]="14" /> {{ p.sessionsPerWeek }}x a week</span>
        @if (p.enrolledCount) {
          <span class="inline-flex items-center gap-1"><app-icon name="users" [size]="14" /> {{ p.enrolledCount }} enrolled</span>
        } @else {
          <span class="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">New</span>
        }
      </div>
      <div class="mt-auto flex items-center justify-between gap-2 border-t border-ink-200 pt-3 text-sm">
        <span class="truncate font-medium text-ink-700">{{ p.trainer && p.trainer.user.name }}</span>
        <app-stars [value]="p.rating.average" [count]="p.rating.count" />
      </div>
    </a>`,
})
export class ProgramCard {
  readonly program = input.required<Program>();
  readonly color = computed(() => plateColor(this.program().category));
  readonly shot = computed(() => programShot(this.program().category, this.program()._id));
  readonly levelBars = computed(() => ({ beginner: 1, intermediate: 2, advanced: 3 })[this.program().level] ?? 1);
}

@Component({
  selector: 'app-trainer-card',
  imports: [RouterLink, Icon, Shot, Stars, LabelPipe, ImgPipe, Tilt, Spotlight],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let t = trainer();
    <a [routerLink]="['/trainers', t._id]" class="feature group">
      <div appTilt appSpotlight class="feature-frame aspect-[3/4]">
        <div class="feature-media">
          @if (t.photo) {
            <img [src]="t.photo | img" [alt]="t.user.name" class="h-full w-full object-cover" loading="lazy" />
          } @else {
            <app-shot class="h-full w-full" [name]="shot()" sizes="(min-width: 640px) 45rem, 170vw" />
          }
        </div>
        <span class="go-dot absolute right-4 top-4" aria-hidden="true"><app-icon name="arrow-right" [size]="18" /></span>
        <div class="feature-words">
          <p class="kicker">{{ t.experienceYears }} years coaching</p>
          <h3 class="display mt-2 text-4xl text-white">{{ t.user.name }}</h3>
        </div>
      </div>
      <p class="mt-4 line-clamp-2 text-sm text-ink-600">{{ t.headline }}</p>
      <div class="mt-3 flex flex-wrap gap-1.5">
        @for (s of t.specialties.slice(0, 3); track s) {
          <span class="badge">{{ s | label }}</span>
        }
      </div>
      <div class="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-ink-500">
        <app-stars [value]="t.rating.average" [count]="t.rating.count" />
        <span class="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-brand-700">Profile <app-icon name="arrow-right" [size]="13" /></span>
      </div>
    </a>`,
})
export class TrainerCard {
  readonly trainer = input.required<Trainer>();
  readonly shot = computed(() => trainerShot(this.trainer().specialties));
}

@Component({
  selector: 'app-plan-card',
  imports: [RouterLink, Icon, LoadedBar, LabelPipe, Spotlight],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = plan();
    <a appSpotlight [routerLink]="[kind() === 'diet' ? '/diet-plans' : '/exercise-plans', p._id]" class="card card-hover plan-card group relative flex h-full flex-col overflow-hidden p-6">
      <div class="flex h-24 items-center justify-between gap-4">
        @if (exercise(); as e) {
          <span class="display text-7xl leading-none text-brand-700">{{ e.daysPerWeek }}<span class="narrow ml-2 text-base text-ink-600">days a week</span></span>
        }
        @if (diet(); as d) {
          <span class="display text-6xl leading-none text-brand-700">{{ d.totals?.calories ?? '' }}<span class="narrow ml-2 text-base text-ink-600">kcal a day</span></span>
        }
        <app-loaded-bar class="w-28 shrink-0" [count]="load()" />
      </div>
      <h3 class="display mt-4 text-3xl">{{ p.title }}</h3>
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
  imports: [RouterLink, Icon, Shot, LabelPipe, ImgPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = post();
    <a [routerLink]="['/blog', p.slug]" class="feature group">
      <div class="feature-frame aspect-[4/3]">
        <div class="feature-media">
          @if (p.cover) {
            <img [src]="p.cover | img" alt="" class="h-full w-full object-cover" loading="lazy" />
          } @else {
            <app-shot class="h-full w-full" [name]="shot()" sizes="(min-width: 640px) 34rem, 100vw" />
          }
        </div>
        @if (p.category) {
          <span class="absolute left-4 top-4 rounded-full bg-brand-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-coal">{{ p.category | label }}</span>
        }
      </div>
      <h3 class="display mt-4 text-3xl transition-colors group-hover:text-brand-700">{{ p.title }}</h3>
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
    </a>`,
})
export class PostCard {
  readonly post = input.required<Post>();
  readonly shot = computed(() => postShot(this.post().category));
}
