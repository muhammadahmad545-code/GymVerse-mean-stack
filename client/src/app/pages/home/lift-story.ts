import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, NgZone, afterNextRender, inject, signal, viewChild, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { reducedMotion } from '../../shared/motion';
import { Flow } from '../../shared/flow';
import { LoadedBar } from '../../shared/plate';

/** Whether this visitor gets the live scene. Decided before the first paint, so the layout never jumps. */
function wants3d(): boolean {
  if (typeof window === 'undefined' || reducedMotion()) return false;
  const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  return !saver && typeof WebGL2RenderingContext !== 'undefined';
}

/**
 * The second part of the home page: a barbell that gets a plate heavier with each step of joining, then is lifted.
 * Without 3D (reduced motion, data saver, no hardware WebGL) the same words show with drawn bars and a still picture.
 */
@Component({
  selector: 'app-lift-story',
  imports: [RouterLink, LoadedBar, Flow],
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
          <img src="assets/images/bar-wide.webp" alt="" class="h-full w-full object-cover" loading="lazy" />
        </picture>
        <div #copy class="lift-hero page flex h-full flex-col pb-10 pt-10 sm:pt-16 lg:justify-center lg:pb-24 lg:pt-10">
          <p class="display text-[clamp(4rem,17vw,7rem)] leading-[0.86] text-ink-900 lg:text-[clamp(6rem,11vw,12rem)]">Join in<br /><span class="outline-text">three steps.</span></p>
          <p class="mt-5 max-w-sm text-base text-ink-700 sm:mt-7 sm:text-lg">It is free to start. Every step puts more on the bar.</p>
        </div>
      </div>

      <!-- Three steps, three plates -->
      <h2 class="sr-only">How it works</h2>
      @for (step of steps; track step.title; let i = $index) {
        <div class="lift-panel">
          <div #copy class="lift-copy page">
            <div class="max-w-xl">
              <p class="kicker">Step 0{{ i + 1 }} of 03</p>
              <p class="rail" aria-hidden="true">@for (n of steps; track n.title; let j = $index) {<i [class.is-on]="j <= i"></i>}</p>
              <h3 class="display mt-5 text-4xl sm:text-6xl lg:text-7xl">{{ step.title }}</h3>
              <p class="mt-4 max-w-md text-base text-ink-700 sm:text-lg">{{ step.text }}</p>
            </div>
            <p class="lift-weight">
              <app-flow class="display text-[clamp(7rem,17vw,16rem)] leading-[0.78] text-brand-500" [value]="step.kg" [from]="i ? steps[i - 1].kg : 20" />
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
          <p class="display max-w-5xl text-5xl sm:text-7xl lg:text-8xl">Add a little each week. It becomes a lot.</p>
          <p class="mt-4 max-w-md text-base text-ink-300 sm:text-lg">Your dashboard keeps count of every session, so you always know what comes next.</p>
          <a [routerLink]="auth.signedIn() ? auth.home() : '/auth/register'" class="btn-go mt-8">{{ auth.signedIn() ? 'Open my dashboard' : 'Create a free account' }}</a>
        </div>
      </div>
    </section>
  `,
})
export class LiftStory {
  readonly auth = inject(Auth);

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
