import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, NgZone, afterNextRender, computed, inject, input, viewChild } from '@angular/core';
import { reducedMotion } from './motion';

/** GymVerse's own 3D pictures, modelled and rendered for this site. Two widths each. */
const SHOTS = {
  floor: [1200, 2400], rack: [1200, 2400], coach: [1200, 2400], hall: [1300, 2600],
  bar: [900, 1800], bells: [900, 1800],
} as const;
export type ShotName = keyof typeof SHOTS;

/** One of the site's gym pictures, filling its box. Decorative, so it has no alt text. */
@Component({
  selector: 'app-shot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<img [src]="src()" [srcset]="set()" [sizes]="sizes()" [style.object-position]="at()" [loading]="eager() ? 'eager' : 'lazy'" [attr.fetchpriority]="eager() ? 'high' : null" decoding="async" alt="" />`,
})
export class Shot {
  readonly name = input.required<ShotName>();
  /** Drawn width. The picture covers its box, so it can be wider than the box itself. */
  readonly sizes = input('100vw');
  readonly at = input('50% 50%');
  readonly eager = input(false);
  readonly src = computed(() => `assets/images/gym-${this.name()}-${SHOTS[this.name()][0]}.webp`);
  readonly set = computed(() => SHOTS[this.name()].map((w) => `assets/images/gym-${this.name()}-${w}.webp ${w}w`).join(', '));
}

/** One of the site's ink drawings of a bodybuilder: vector artwork, sharp at any size. Decorative, so it has no alt text. */
@Component({
  selector: 'app-ink',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<img [src]="'assets/images/ink-' + name() + '.svg'" loading="lazy" decoding="async" alt="" />`,
})
export class Ink {
  readonly name = input.required<'pose' | 'torso'>();
}

const FIRE = ['255,196,74', '255,122,36', '255,72,40'];
const PALETTES = { fire: FIRE, gold: ['255,214,80', '255,170,30', '255,240,190'], parrot: ['150,255,70', '70,230,110', '220,255,120'], chalk: ['255,255,255', '214,222,224'] };

interface Speck { x: number; y: number; vx: number; vy: number; size: number; life: number; age: number; tint: number; phase: number }

/**
 * Sparks that rise and burn out, or chalk that hangs in the light (`chalk`). Fills its positioned parent.
 * Draws only while on screen, reacts to hovering the parent, and stays empty when reduced motion is on.
 */
@Component({
  selector: 'app-sparks',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none absolute inset-0 block overflow-hidden', 'aria-hidden': 'true' },
  template: `<canvas #canvas class="h-full w-full"></canvas>`,
})
export class Sparks {
  readonly kind = input<keyof typeof PALETTES>('fire');
  /** Specks per 100,000 square pixels. */
  readonly amount = input(5);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const zone = inject(NgZone);
    const stops: (() => void)[] = [];
    inject(DestroyRef).onDestroy(() => stops.forEach((s) => s()));
    afterNextRender(() => {
      if (!reducedMotion()) zone.runOutsideAngular(() => this.run(host, stops));
    });
  }

  private run(host: HTMLElement, stops: (() => void)[]): void {
    const canvas = this.canvas().nativeElement;
    const pen = canvas.getContext('2d');
    if (!pen) return;
    const chalk = this.kind() === 'chalk';
    // One soft dot per colour, drawn once and stamped, which is far cheaper than drawing a glow each time.
    const dots = PALETTES[this.kind()].map((rgb) => {
      const dot = document.createElement('canvas');
      dot.width = dot.height = 32;
      const ink = dot.getContext('2d')!;
      const glow = ink.createRadialGradient(16, 16, 0, 16, 16, 16);
      glow.addColorStop(0, `rgba(${chalk ? rgb : '255,250,230'},1)`);
      glow.addColorStop(0.18, `rgba(${rgb},0.95)`);
      glow.addColorStop(0.45, `rgba(${rgb},0.22)`);
      glow.addColorStop(1, `rgba(${rgb},0)`);
      ink.fillStyle = glow;
      ink.fillRect(0, 0, 32, 32);
      return dot;
    });
    let w = 0, h = 0, frame = 0, last = 0, heat = 1, wanted = 1;
    let specks: Speck[] = [];
    const born = (s: Partial<Speck> = {}, anywhere = false): Speck => {
      const life = chalk ? 14 + Math.random() * 14 : 2.4 + Math.random() * 3.6;
      return Object.assign(s, {
        x: Math.random() * w,
        y: chalk || anywhere ? Math.random() * h : h * (0.8 + Math.random() * 0.25),
        vx: (Math.random() - 0.5) * (chalk ? 9 : 26),
        vy: chalk ? -2 - Math.random() * 7 : -h * (0.09 + Math.random() * 0.16),
        size: chalk ? 1.5 + Math.random() * 3.5 : 3.5 + Math.random() ** 3 * 13,
        life, age: anywhere ? Math.random() * life : 0,
        tint: Math.floor(Math.random() * dots.length), phase: Math.random() * 6.3,
      });
    };
    const measure = () => {
      w = host.clientWidth;
      h = host.clientHeight;
      // The glows are soft, so one pixel per point is enough on any screen.
      canvas.width = w;
      canvas.height = h;
      const count = Math.min(110, Math.round((w * h * this.amount()) / 100000));
      specks = Array.from({ length: count }, () => born({}, true));
    };
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      heat += (wanted - heat) * Math.min(1, dt * 3);
      pen.clearRect(0, 0, w, h);
      pen.globalCompositeOperation = 'lighter';
      for (const s of specks) {
        s.age += dt * heat;
        if (s.age > s.life) born(s);
        const t = s.age / s.life;
        s.x += (s.vx + Math.sin(now / (chalk ? 2600 : 700) + s.phase) * (chalk ? 5 : 16)) * dt * heat;
        s.y += s.vy * dt * heat;
        const fade = Math.min(1, t * 6) * (1 - t);
        pen.globalAlpha = chalk ? fade * 0.75 : fade * (0.72 + 0.28 * Math.sin(now / 60 + s.phase * 9));
        const size = chalk ? s.size : s.size * (1 - t * 0.5) * (0.8 + heat * 0.2);
        const long = chalk ? 1 : 1 + (1 - t) * heat * 0.5;
        pen.drawImage(dots[s.tint], s.x - size, s.y - size * long, size * 2, size * 2 * long);
      }
    };
    const start = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const resize = new ResizeObserver(measure);
    resize.observe(host);
    const seen = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()));
    seen.observe(host);
    const parent = host.parentElement;
    const hot = () => (wanted = chalk ? 1 : 2.1);
    const cool = () => (wanted = 1);
    parent?.addEventListener('pointerenter', hot);
    parent?.addEventListener('pointerleave', cool);
    stops.push(stop, () => resize.disconnect(), () => seen.disconnect(), () => {
      parent?.removeEventListener('pointerenter', hot);
      parent?.removeEventListener('pointerleave', cool);
    });
  }
}
