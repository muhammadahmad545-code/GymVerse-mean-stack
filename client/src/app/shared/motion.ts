import { DestroyRef, Directive, ElementRef, NgZone, OnInit, PLATFORM_ID, effect, inject, input } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/** True when the visitor asked their device for less motion. */
function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Tilts an element in 3D toward the mouse, with a soft light glare.
 * Only on devices with a real mouse, and never when reduced motion is on.
 * Work runs outside Angular and only writes two CSS variables per frame.
 */
@Directive({ selector: '[appTilt]', host: { class: 'tilt' } })
export class Tilt implements OnInit {
  /** Largest tilt in degrees. */
  readonly appTilt = input<number | ''>(6);

  private readonly el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private readonly destroy = inject(DestroyRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  ngOnInit(): void {
    if (!this.browser || reducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const max = Number(this.appTilt()) || 6;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = this.el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        this.el.style.setProperty('--rx', `${((0.5 - y) * max).toFixed(2)}deg`);
        this.el.style.setProperty('--ry', `${((x - 0.5) * max).toFixed(2)}deg`);
        this.el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
        this.el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
      });
    };
    const leave = () => {
      cancelAnimationFrame(frame);
      this.el.style.setProperty('--rx', '0deg');
      this.el.style.setProperty('--ry', '0deg');
    };
    this.zone.runOutsideAngular(() => {
      this.el.addEventListener('pointermove', move);
      this.el.addEventListener('pointerleave', leave);
    });
    this.destroy.onDestroy(() => {
      cancelAnimationFrame(frame);
      this.el.removeEventListener('pointermove', move);
      this.el.removeEventListener('pointerleave', leave);
    });
  }
}

let observer: IntersectionObserver | null = null;
function revealObserver(): IntersectionObserver {
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // Show it when it comes on screen, or if it was already scrolled past.
          if (!e.isIntersecting && e.boundingClientRect.top > 0) continue;
          e.target.classList.add('is-visible');
          observer!.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px 5% 0px', threshold: 0 },
    );
    // Fail open: a very fast fling can skip an element between two observer checks, so after each
    // scroll anything that is now above the bottom of the screen is shown too. Never leaves a blank gap.
    let queued = false;
    const sweep = () => {
      queued = false;
      for (const el of Array.from(document.querySelectorAll<HTMLElement>('.reveal:not(.is-visible)'))) {
        if (el.getBoundingClientRect().top < innerHeight) {
          el.classList.add('is-visible');
          observer!.unobserve(el);
        }
      }
    };
    addEventListener('scroll', () => !queued && (queued = true) && requestAnimationFrame(sweep), { passive: true });
  }
  return observer;
}

/**
 * Fades and lifts an element into view the first time it scrolls on screen.
 * `appReveal` takes an optional delay in ms, for staggering items in a grid.
 * Content is visible by default; the hidden start state only applies once this runs in a browser.
 */
@Directive({ selector: '[appReveal]' })
export class Reveal implements OnInit {
  readonly appReveal = input<number | ''>(0);

  private readonly el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly destroy = inject(DestroyRef);
  private readonly zone = inject(NgZone);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  ngOnInit(): void {
    if (!this.browser || reducedMotion() || typeof IntersectionObserver !== 'function') return;
    const r = this.el.getBoundingClientRect();
    // Already on screen when the page opens: show it straight away, no flash.
    if (r.top < innerHeight && r.bottom > 0) return;
    const delay = Math.min(Number(this.appReveal()) || 0, 600);
    if (delay) this.el.style.transitionDelay = `${delay}ms`;
    this.el.classList.add('reveal');
    // Outside Angular: scrolling and observer callbacks only touch CSS classes, no page data.
    this.zone.runOutsideAngular(() => revealObserver().observe(this.el));
    this.destroy.onDestroy(() => observer?.unobserve(this.el));
  }
}

/** Counts a number up from zero when it first appears. Shows the final value for reduced motion. */
@Directive({ selector: '[appCountUp]' })
export class CountUp {
  readonly appCountUp = input.required<number>();

  private readonly el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private done = false;

  constructor() {
    effect(() => {
      const target = this.appCountUp();
      const format = (n: number) => Math.round(n).toLocaleString('en-US');
      if (!this.browser || this.done || reducedMotion() || target <= 0) {
        this.el.textContent = format(target);
        return;
      }
      this.done = true;
      this.el.setAttribute('aria-label', format(target));
      const start = performance.now();
      const ms = 1100;
      this.zone.runOutsideAngular(() => {
        const step = (now: number) => {
          const t = Math.min((now - start) / ms, 1);
          this.el.textContent = format(target * (1 - Math.pow(1 - t, 3)));
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    });
  }
}
