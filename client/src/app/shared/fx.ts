import { ChangeDetectionStrategy, Component, DestroyRef, Directive, ElementRef, NgZone, afterNextRender, computed, inject, input } from '@angular/core';
import { reducedMotion } from './motion';

const finePointer = () => typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Listens without waking Angular, and stops listening when the element goes. */
function quiet<K extends keyof HTMLElementEventMap>(el: HTMLElement, name: K, run: (e: HTMLElementEventMap[K]) => void): void {
  const zone = inject(NgZone);
  zone.runOutsideAngular(() => el.addEventListener(name, run as EventListener, { passive: true }));
  inject(DestroyRef).onDestroy(() => el.removeEventListener(name, run as EventListener));
}

/** A lime light that follows the mouse across a surface. */
@Directive({ selector: '[appSpotlight]', host: { class: 'spotlight' } })
export class Spotlight {
  constructor() {
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    if (!finePointer()) return;
    const glare = document.createElement('i');
    glare.className = 'glare';
    glare.setAttribute('aria-hidden', 'true');
    el.append(glare);
    quiet(el, 'pointermove', (e) => {
      const box = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - box.left}px`);
      el.style.setProperty('--my', `${e.clientY - box.top}px`);
    });
  }
}

/** The card leans toward the mouse in 3D. Mouse only, and not for people who ask for less motion. */
@Directive({ selector: '[appTilt]', host: { class: 'tilt' } })
export class Tilt {
  readonly appTilt = input<number | ''>('');

  constructor() {
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    if (!finePointer() || reducedMotion()) return;
    const lean = (x: number, y: number) => {
      el.style.setProperty('--rx', `${y}deg`);
      el.style.setProperty('--ry', `${x}deg`);
    };
    quiet(el, 'pointermove', (e) => {
      const box = el.getBoundingClientRect();
      const max = this.appTilt() || 8;
      lean(((e.clientX - box.left) / box.width - 0.5) * max, -((e.clientY - box.top) / box.height - 0.5) * max);
    });
    quiet(el, 'pointerleave', () => lean(0, 0));
  }
}

/**
 * A headline that comes up word by word as it is reached. The words stay ordinary text,
 * so screen readers and search engines read the sentence as written.
 */
@Component({
  selector: 'app-words',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'words' },
  template: `@for (w of words(); track $index) {<span class="word"><span [style.--i]="$index">{{ w }}</span></span>{{ ' ' }}}`,
})
export class Words {
  readonly text = input.required<string>();
  readonly words = computed(() => this.text().split(' ').filter(Boolean));

  constructor() {
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    let watch: IntersectionObserver | undefined;
    inject(DestroyRef).onDestroy(() => watch?.disconnect());
    afterNextRender(() => {
      if (reducedMotion() || typeof IntersectionObserver !== 'function') return void el.classList.add('is-in');
      watch = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          el.classList.add('is-in');
          watch?.disconnect();
        },
        { rootMargin: '0px 0px -8% 0px' },
      );
      watch.observe(el);
    });
  }
}

/**
 * One marker that glides between the items of a menu or tab row: it follows the mouse and the keyboard,
 * and otherwise rests on the chosen item (.is-on, .active or aria-checked). The item under it carries data-under.
 */
@Directive({ selector: '[appSlide]', host: { class: 'slides' } })
export class Slide {
  constructor() {
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const zone = inject(NgZone);
    const destroy = inject(DestroyRef);
    afterNextRender(() =>
      zone.runOutsideAngular(() => {
        const mark = document.createElement('i');
        mark.className = 'slide-mark';
        mark.setAttribute('aria-hidden', 'true');
        el.prepend(mark);
        let pointed: HTMLElement | null = null;
        let under: HTMLElement | null = null;
        const item = (t: EventTarget | null) => (t as HTMLElement | null)?.closest<HTMLElement>('a, button') ?? null;
        const place = () => {
          const to = pointed ?? el.querySelector<HTMLElement>('.is-on, .active, [aria-checked="true"]');
          under?.removeAttribute('data-under');
          under = to;
          to?.setAttribute('data-under', '');
          mark.style.opacity = to ? '1' : '0';
          if (!to) return;
          mark.style.width = `${to.offsetWidth}px`;
          mark.style.height = `${to.offsetHeight}px`;
          mark.style.transform = `translate(${to.offsetLeft}px, ${to.offsetTop}px)`;
        };
        const point = (e: Event) => {
          pointed = item(e.target);
          place();
        };
        const leave = () => {
          pointed = null;
          place();
        };
        el.addEventListener('pointerover', point);
        el.addEventListener('focusin', point);
        el.addEventListener('pointerleave', leave);
        el.addEventListener('focusout', leave);
        const changed = new MutationObserver((list) => list.some((m) => m.target !== mark) && place());
        changed.observe(el, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-checked'], childList: true });
        const resized = new ResizeObserver(place);
        resized.observe(el);
        void document.fonts?.ready.then(place);
        destroy.onDestroy(() => {
          changed.disconnect();
          resized.disconnect();
        });
      }),
    );
  }
}

/** The moving band runs faster while the page is being scrolled, and turns round when scrolling back up. */
@Directive({ selector: '[appVelocity]' })
export class Velocity {
  constructor() {
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const zone = inject(NgZone);
    const destroy = inject(DestroyRef);
    if (reducedMotion()) return;
    zone.runOutsideAngular(() => {
      let last = scrollY;
      let rate = 1;
      let way = 1;
      let frame = 0;
      const ease = () => {
        const run = el.getAnimations?.()[0];
        rate += (way - rate) * 0.05;
        if (run) run.playbackRate = rate;
        frame = Math.abs(way - rate) > 0.02 ? requestAnimationFrame(ease) : 0;
      };
      const scrolled = () => {
        const moved = scrollY - last;
        last = scrollY;
        if (!moved) return;
        way = Math.sign(moved);
        rate = way * Math.min(7, 1 + Math.abs(moved) / 12);
        frame ||= requestAnimationFrame(ease);
      };
      // A backwards-running animation stops at its start, so give it room to run either way.
      const run = el.getAnimations?.()[0];
      if (run) run.currentTime = Number(run.effect?.getComputedTiming().duration ?? 0) * 1000;
      addEventListener('scroll', scrolled, { passive: true });
      destroy.onDestroy(() => {
        removeEventListener('scroll', scrolled);
        cancelAnimationFrame(frame);
      });
    });
  }
}
