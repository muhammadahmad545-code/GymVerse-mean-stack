import { Spotlight, Words } from '../../shared/fx';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, NgZone, effect, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Program } from '../../core/models';
import { programShot } from '../../shared/art';
import { Icon } from '../../shared/icon';
import { reducedMotion } from '../../shared/motion';
import { plateColor } from '../../shared/plate';
import { Shot } from '../../shared/scenery';
import { ImgPipe, LabelPipe, MoneyPipe } from '../../shared/ui';

/**
 * The most followed programs as tall posters in one long strip. On a wide screen scrolling down moves the strip
 * sideways while it holds still; on phones, tablets and with reduced motion it is swiped like any carousel.
 */
@Component({
  selector: 'app-program-reel',
  imports: [Words, Spotlight, RouterLink, Icon, Shot, ImgPipe, LabelPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section #root class="reel" aria-labelledby="programs-title">
      <div #pin class="reel-pin">
        <header class="reel-intro">
          <p class="kicker">{{ followed() ? 'Most followed' : 'Coach-written' }}</p>
          <h2 id="programs-title" class="display mt-4 text-5xl sm:text-7xl xl:text-8xl"><app-words [text]="followed() ? 'The programs members follow most' : 'Programs from our coaches'" /></h2>
          <a routerLink="/programs" class="btn-outline mt-8">All programs <app-icon name="arrow-right" [size]="16" /></a>
        </header>
        <div class="reel-window">
        <div #track class="reel-track">
          @for (p of programs(); track p._id; let i = $index) {
            <a appSpotlight [routerLink]="['/programs', p._id]" class="poster group">
              <div class="poster-media">
                @if (p.cover) {
                  <img [src]="p.cover | img" alt="" loading="lazy" class="h-full w-full object-cover" />
                } @else {
                  <app-shot class="h-full w-full" [name]="shot(p.category, p._id)" sizes="(min-width: 640px) 60rem, 200vw" />
                }
              </div>
              <span class="poster-index display outline-text" aria-hidden="true">0{{ i + 1 }}</span>
              <div class="poster-words">
                <p class="kicker flex items-center gap-2"><span class="plate-dot" [attr.data-color]="color(p.category)"></span>{{ p.category | label }}, {{ p.weeks }} weeks</p>
                <h3 class="display mt-3 text-4xl text-white sm:text-5xl">{{ p.title }}</h3>
                <p class="mt-3 line-clamp-2 max-w-md text-ink-200">{{ p.summary }}</p>
                <p class="mt-4 flex items-center justify-between gap-4 border-t border-white/20 pt-4 text-sm text-ink-200">
                  <span>{{ p.price | money }}, {{ p.sessionsPerWeek }} sessions a week, with {{ p.trainer && p.trainer.user.name }}</span>
                  <span class="go-dot"><app-icon name="arrow-right" [size]="18" /></span>
                </p>
              </div>
            </a>
          } @empty {
            <p class="self-center text-ink-600">Trainers have not published any programs yet.</p>
          }
        </div>
        </div>
        <div class="reel-bar" aria-hidden="true"><i #bar></i></div>
      </div>
    </section>
  `,
})
export class ProgramReel {
  readonly programs = input.required<Program[]>();
  readonly followed = computed(() => this.programs().some((p) => p.enrolledCount));
  readonly shot = programShot;
  readonly color = plateColor;

  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');

  constructor() {
    const zone = inject(NgZone);
    let stop: (() => void) | undefined;
    inject(DestroyRef).onDestroy(() => stop?.());
    effect(() => {
      this.programs();
      const root = this.root().nativeElement;
      const track = this.track().nativeElement;
      const bar = this.bar().nativeElement;
      stop?.();
      zone.runOutsideAngular(() => (stop = drive(root, track, bar)));
    });
  }
}

/** Ties the strip's sideways position to how far the page has scrolled through the section. */
function drive(root: HTMLElement, track: HTMLElement, bar: HTMLElement): () => void {
  const wide = matchMedia('(min-width: 1024px) and (min-height: 620px)');
  let extra = 0;
  let frame = 0;
  const move = () => {
    frame = 0;
    if (!extra) return;
    const done = Math.min(1, Math.max(0, (64 - root.getBoundingClientRect().top) / extra));
    track.style.transform = `translate3d(${(-done * extra).toFixed(1)}px, 0, 0)`;
    bar.style.transform = `scaleX(${done.toFixed(4)})`;
  };
  const queue = () => (frame ||= requestAnimationFrame(move));
  const measure = () => {
    const pinned = wide.matches && !reducedMotion();
    root.classList.toggle('is-pinned', pinned);
    track.style.transform = '';
    extra = pinned ? Math.max(0, track.scrollWidth - track.parentElement!.clientWidth) : 0;
    root.style.height = extra ? `calc(100svh - 4rem + ${extra}px)` : '';
    move();
  };
  // Tabbing to a poster that is off to the side scrolls the page so it comes into view.
  const focus = (e: FocusEvent) => {
    if (!extra) return;
    const at = Math.min(extra, Math.max(0, (e.target as HTMLElement).offsetLeft - track.offsetLeft - 16));
    scrollTo({ top: root.offsetTop - 64 + at });
  };
  const resized = new ResizeObserver(measure);
  resized.observe(track);
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', measure);
  track.addEventListener('focusin', focus);
  measure();
  return () => {
    cancelAnimationFrame(frame);
    resized.disconnect();
    removeEventListener('scroll', queue);
    removeEventListener('resize', measure);
    track.removeEventListener('focusin', focus);
  };
}
