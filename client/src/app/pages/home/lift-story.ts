import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, NgZone, afterNextRender, inject, input, signal, viewChild, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Gym } from '../../core/gym';
import { PublicStats } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Magnetic, reducedMotion } from '../../shared/motion';
import { OpenNow } from '../../shared/open-now';
import { LoadedBar } from '../../shared/plate';

/** Whether this visitor gets the live scene. Decided before the first paint, so the layout never jumps. */
function wants3d(): boolean {
  if (typeof window === 'undefined' || reducedMotion()) return false;
  const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  return !saver && typeof WebGL2RenderingContext !== 'undefined';
}

/**
 * The opening of the home page: a barbell that gets a plate heavier with each step of joining, then is lifted.
 * Without 3D (reduced motion, data saver, no hardware WebGL) the same words show with drawn bars and a still picture.
 */
@Component({
  selector: 'app-lift-story',
  imports: [RouterLink, Icon, OpenNow, LoadedBar, Magnetic],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section #root class="lift relative" [class.is-live]="live()">
      <div class="lift-track" aria-hidden="true"><div #stage class="lift-stage">
        <canvas #canvas class="absolute inset-0 h-full w-full transition-opacity duration-500" [class.opacity-0]="!ready()"></canvas>
        <div #night class="lift-night absolute inset-0 opacity-0"></div>
      </div></div>

      <!-- Hero -->
      <div class="lift-panel overflow-hidden">
        <picture class="lift-poster pointer-events-none absolute inset-x-0 top-0 -z-10 transition-opacity duration-500" [class.opacity-0]="ready()">
          <source type="image/webp" media="(max-aspect-ratio: 1/1)" srcset="assets/images/bar-tall.webp" />
          <img src="assets/images/bar-wide.webp" alt="" class="h-full w-full object-cover" fetchpriority="high" />
        </picture>
        <div #copy class="lift-hero page flex h-full flex-col pb-10 pt-10 sm:pt-16 lg:justify-center lg:pb-24 lg:pt-10">
          <h1 class="display text-[clamp(2.7rem,12.5vw,4.5rem)] leading-[0.95] text-ink-900 lg:text-[clamp(4rem,7.1vw,7.75rem)]">
            <span class="line"><span>Lift more</span></span>
            <span class="line"><span style="animation-delay: 90ms">than last</span></span>
            <span class="line"><span style="animation-delay: 180ms">week.</span></span>
          </h1>
          <p class="mt-5 max-w-md animate-fade-up text-base text-ink-700 sm:mt-7 sm:text-lg" style="animation-delay: 260ms">
            Programs written by our trainers, every session ticked off, and a coach you can message.
          </p>
          <div class="mt-6 flex animate-fade-up flex-wrap items-center gap-3 sm:mt-9" style="animation-delay: 340ms">
            @if (auth.signedIn()) {
              <a appMagnetic [routerLink]="auth.home()" class="btn-primary btn-lg">Go to my dashboard <app-icon name="arrow-right" [size]="18" /></a>
            } @else {
              <a appMagnetic routerLink="/auth/register" class="btn-primary btn-lg">Start training <app-icon name="arrow-right" [size]="18" /></a>
            }
            <a routerLink="/programs" class="btn btn-lg text-ink-900 underline decoration-ink-400 underline-offset-8 hover:decoration-ink-900 max-sm:px-3">See programs</a>
          </div>
          <p class="mt-auto hidden items-center gap-6 text-sm text-ink-600 lg:absolute lg:bottom-9 lg:flex">
            <app-open-now />
            <span>{{ gym.area() }}</span>
            @if (stats()?.reviews) {
              <span class="inline-flex items-center gap-1.5"><app-icon name="star" [size]="15" [filled]="true" class="text-plate-yellow" /> {{ stats()!.averageRating }} from {{ stats()!.reviews }} member reviews</span>
            }
          </p>
        </div>
      </div>

      <!-- Three steps, three plates -->
      <h2 class="sr-only">How it works</h2>
      @for (step of steps; track step.title; let i = $index) {
        <div class="lift-panel">
          <div #copy class="lift-copy page">
            <div class="max-w-xl">
              <h3 class="display text-3xl sm:text-5xl lg:text-6xl">{{ step.title }}</h3>
              <p class="mt-4 max-w-md text-base text-ink-700 sm:text-lg">{{ step.text }}</p>
            </div>
            <p class="lift-weight">
              <span class="narrow text-[clamp(5.5rem,13vw,12rem)] leading-[0.8] tracking-tight">{{ step.kg }}</span>
              <span class="ml-2 text-base font-semibold text-ink-600 sm:text-xl">kg on the bar</span>
            </p>
            @if (!live()) {
              <app-loaded-bar class="w-full max-w-sm" [count]="i + 1" />
            }
          </div>
        </div>
      }

      <!-- The lift -->
      <div class="lift-panel lift-finale">
        <div #finale class="page flex h-full flex-col items-center pt-[9vh] text-center text-white max-lg:justify-end max-lg:pb-16 lg:pt-[8vh]">
          <p class="display max-w-4xl text-3xl sm:text-5xl lg:text-6xl">Add a little each week. It becomes a lot.</p>
          <p class="mt-4 max-w-md text-base text-ink-300 sm:text-lg">Your dashboard keeps count of every session, so you always know what comes next.</p>
          <a [routerLink]="auth.signedIn() ? auth.home() : '/auth/register'" class="btn btn-lg mt-7 bg-white text-ink-900 hover:bg-ink-200">{{ auth.signedIn() ? 'Open my dashboard' : 'Create a free account' }}</a>
        </div>
      </div>
    </section>
  `,
})
export class LiftStory {
  readonly stats = input<PublicStats | null>(null);
  readonly auth = inject(Auth);
  readonly gym = inject(Gym);

  readonly live = signal(wants3d());
  readonly ready = signal(false);

  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly night = viewChild.required<ElementRef<HTMLElement>>('night');
  private readonly finale = viewChild.required<ElementRef<HTMLElement>>('finale');

  private readonly copy = viewChildren<ElementRef<HTMLElement>>('copy');

  /** Real plate maths: a 20 kg bar, then a pair of 25s, a pair of 20s and a pair of 15s. */
  readonly steps = [
    { title: 'Create your account', text: 'Sign up free and tell us your goal. Pick a membership whenever you are ready.', kg: 70 },
    { title: 'Choose a program', text: 'Enroll in a program from one of our trainers, or save a workout or diet plan.', kg: 110 },
    { title: 'Tick off each session', text: 'Your dashboard shows what is next and how far you have come.', kg: 140 },
  ];

  constructor() {
    const zone = inject(NgZone);
    let stop: (() => void) | undefined;
    let gone = false;
    inject(DestroyRef).onDestroy(() => {
      gone = true;
      stop?.();
    });

    afterNextRender(() => {
      if (!this.live()) return;
      const begin = () =>
        zone.runOutsideAngular(async () => {
          try {
            const { startLift } = await import('./lift-engine');
            if (gone) return;
            const end = await startLift({
              root: this.root().nativeElement,
              stage: this.stage().nativeElement,
              canvas: this.canvas().nativeElement,
              night: this.night().nativeElement,
              finale: this.finale().nativeElement,
              copy: this.copy().map((c) => c.nativeElement),
            });
            if (gone) return end();
            stop = end;
            zone.run(() => this.ready.set(true));
          } catch {
            // No hardware WebGL, or the download failed: keep the still version.
            if (!gone) zone.run(() => this.live.set(false));
          }
        });
      // Text and picture first; the 3D code is fetched once the browser is idle.
      if ('requestIdleCallback' in window) requestIdleCallback(() => void begin(), { timeout: 1200 });
      else setTimeout(() => void begin(), 300);
    });
  }
}
