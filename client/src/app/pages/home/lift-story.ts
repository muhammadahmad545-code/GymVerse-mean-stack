import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, NgZone, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Reveal, reducedMotion } from '../../shared/motion';

/** Whether this visitor gets the live scene. Decided before the first paint, so the layout never jumps. */
function wants3d(): boolean {
  if (typeof window === 'undefined' || reducedMotion()) return false;
  const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  return !saver && typeof WebGL2RenderingContext !== 'undefined';
}

/**
 * The second part of the home page: the three steps of joining, then a barbell whose plates spin.
 * The scene is framed around the words, so the bar never covers them.
 * Without 3D (reduced motion, data saver, no hardware WebGL) the last part shows its words alone.
 */
@Component({
  selector: 'app-lift-story',
  imports: [RouterLink, Reveal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="lift">
      <!-- Three steps -->
      <div class="page py-20 sm:py-28">
        <h2 class="display text-[clamp(4rem,17vw,7rem)] leading-[0.86] text-ink-900 lg:text-[clamp(5rem,8vw,10rem)]">Join in<br /><span class="outline-text">three steps.</span></h2>
        <p class="mt-5 max-w-sm text-base text-ink-700 sm:mt-7 sm:text-lg">It is free to start, and we never ask for card details.</p>
        <ol class="mt-14 grid gap-12 md:grid-cols-3 md:gap-8">
          @for (step of steps; track step.title; let i = $index) {
            <li [appReveal]="i * 120">
              <p class="kicker">Step 0{{ i + 1 }} of 03</p>
              <p class="rail" aria-hidden="true">@for (n of steps; track n.title; let j = $index) {<i [class.is-on]="j <= i"></i>}</p>
              <h3 class="display mt-5 text-4xl md:max-lg:min-h-[2.1em]">{{ step.title }}</h3>
              <p class="mt-4 max-w-md text-base text-ink-700">{{ step.text }}</p>
            </li>
          }
        </ol>
      </div>

      <!-- The barbell -->
      <div #stage class="lift-finale" [class.is-live]="live()">
        <canvas #canvas aria-hidden="true" class="absolute inset-0 -z-10 h-full w-full transition-opacity duration-500" [class.opacity-0]="!ready()"></canvas>
        <div class="page flex h-full flex-col items-center pt-[9vh] text-center text-white max-lg:justify-end max-lg:pb-16 lg:pt-[6vh]">
          <div #words class="flex flex-col items-center">
            <p class="display max-w-5xl text-5xl sm:text-7xl lg:text-[min(6rem,11vh)]">Add a little each week. It becomes a lot.</p>
            <p class="mt-4 max-w-md text-base text-ink-300 sm:text-lg">Your dashboard keeps count of every session, so you always know what comes next.</p>
            <a [routerLink]="auth.signedIn() ? auth.home() : '/auth/register'" class="btn-go mt-6">{{ auth.signedIn() ? 'Open my dashboard' : 'Create a free account' }}</a>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class LiftStory {
  readonly auth = inject(Auth);

  readonly live = signal(wants3d());
  readonly ready = signal(false);

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly words = viewChild.required<ElementRef<HTMLElement>>('words');

  readonly steps = [
    { title: 'Create your account', text: 'Sign up free and tell us your goal. Pick a membership whenever you are ready.' },
    { title: 'Choose a program', text: 'Enroll in a program from one of our trainers, or save a workout or diet plan.' },
    { title: 'Tick off each session', text: 'Your dashboard shows what is next and how far you have come.' },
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
              stage: this.stage().nativeElement,
              canvas: this.canvas().nativeElement,
              words: this.words().nativeElement,
            });
            if (gone) return end();
            stop = end;
            zone.run(() => this.ready.set(true));
          } catch {
            // No hardware WebGL, or the download failed: keep the still version.
            if (!gone) zone.run(() => this.live.set(false));
          }
        });
      // Words first; the 3D code is fetched once the browser is idle.
      if ('requestIdleCallback' in window) requestIdleCallback(() => void begin(), { timeout: 1200 });
      else setTimeout(() => void begin(), 300);
    });
  }
}
