import { DestroyRef, Directive, ElementRef, NgZone, OnInit, PLATFORM_ID, inject, input } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/** True when the visitor asked their device for less motion. */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Pulls a button a few pixels toward the mouse when it comes near, and lets it spring back.
 * For the one main button of a page. Mouse only, and off when reduced motion is on.
 */
@Directive({ selector: '[appMagnetic]' })
export class Magnetic implements OnInit {
  private readonly el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private readonly destroy = inject(DestroyRef);

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platform) || reducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const reach = 90;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = this.el.getBoundingClientRect();
        const [ox, oy] = (this.el.style.translate || '0 0').split(' ').map((v) => parseFloat(v) || 0);
        const dx = e.clientX - (r.left - ox + r.width / 2);
        const dy = e.clientY - (r.top - oy + r.height / 2);
        const near = Math.abs(dx) < r.width / 2 + reach && Math.abs(dy) < r.height / 2 + reach;
        this.el.style.translate = near ? `${(dx * 0.16).toFixed(1)}px ${(dy * 0.22).toFixed(1)}px` : '';
      });
    };
    this.el.style.transition = 'translate 0.45s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s';
    this.zone.runOutsideAngular(() => addEventListener('pointermove', move, { passive: true }));
    this.destroy.onDestroy(() => {
      cancelAnimationFrame(frame);
      removeEventListener('pointermove', move);
    });
  }

  private readonly platform = inject(PLATFORM_ID);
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

/** A puff of lifting chalk from a button, for a finished session. Draws nothing when reduced motion is on. */
export function chalkBurst(from: HTMLElement, count = 18): void {
  if (reducedMotion() || !from.isConnected || typeof from.animate !== 'function') return;
  const box = from.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `position:fixed;left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px;z-index:60;pointer-events:none`;
  document.body.append(layer);
  for (let i = 0; i < count; i++) {
    const size = 4 + Math.random() * 14;
    const angle = Math.random() * Math.PI * 2;
    const far = 24 + Math.random() * (count > 30 ? 170 : 58);
    const bit = document.createElement('span');
    bit.style.cssText = `position:absolute;width:${size}px;height:${size}px;margin:${-size / 2}px;border-radius:50%;background:radial-gradient(#c4c9c8,rgb(196 201 200 / 0))`;
    layer.append(bit);
    bit.animate(
      [
        { transform: 'scale(0.4)', opacity: 0.95 },
        { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far - 16}px) scale(1.7)`, opacity: 0 },
      ],
      { duration: 650 + Math.random() * 600, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' },
    );
  }
  setTimeout(() => layer.remove(), 1400);
}

/** Counts up to a number the first time it is seen. Shows the number at once when reduced motion is on. */
@Directive({ selector: '[appCount]' })
export class CountUp implements OnInit {
  readonly appCount = input.required<number>();
  readonly decimals = input(0);
  readonly countFrom = input(0);

  private readonly el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly destroy = inject(DestroyRef);

  ngOnInit(): void {
    const end = this.appCount();
    const show = (n: number) => (this.el.textContent = n.toFixed(this.decimals()));
    if (reducedMotion() || typeof IntersectionObserver !== 'function') return void show(end);
    const start = this.countFrom();
    show(start);
    let frame = 0;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      const from = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - from) / 1400);
        show(start + (end - start) * (1 - Math.pow(1 - t, 3)));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    seen.observe(this.el);
    this.destroy.onDestroy(() => {
      cancelAnimationFrame(frame);
      seen.disconnect();
    });
  }
}
