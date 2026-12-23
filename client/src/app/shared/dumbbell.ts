import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, NgZone, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { reducedMotion } from './motion';

/** The 3D dumbbell. Only on wider screens with hardware graphics; elsewhere the space stays empty. */
@Component({
  selector: 'app-dumbbell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none block', 'aria-hidden': 'true' },
  template: `<canvas #canvas class="h-full w-full transition-opacity duration-1000" [class.opacity-0]="!ready()"></canvas>`,
})
export class Dumbbell {
  readonly ready = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    const zone = inject(NgZone);
    let stop: (() => void) | undefined;
    let gone = false;
    inject(DestroyRef).onDestroy(() => {
      gone = true;
      stop?.();
    });
    afterNextRender(() => {
      const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      if (saver || !matchMedia('(min-width: 768px)').matches || typeof WebGL2RenderingContext === 'undefined') return;
      const begin = () =>
        zone.runOutsideAngular(async () => {
          try {
            const { startDumbbell } = await import('./dumbbell-scene');
            if (gone) return;
            stop = startDumbbell(this.canvas().nativeElement, reducedMotion());
            zone.run(() => this.ready.set(true));
          } catch {
            // No hardware WebGL: the hero stands on its own without it.
          }
        });
      if ('requestIdleCallback' in window) requestIdleCallback(() => void begin(), { timeout: 1500 });
      else setTimeout(() => void begin(), 400);
    });
  }
}
