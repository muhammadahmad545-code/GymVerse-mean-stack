import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Competition plate colours. Each kind of training has its own, so a colour always means the same thing. */
export type PlateColor = 'red' | 'blue' | 'yellow' | 'green' | 'black' | 'white' | 'grey';

const PLATES: Record<PlateColor, { face: string; rim: string; dip: string; ink: string }> = {
  red: { face: '#cf2318', rim: '#b51c12', dip: '#c01f15', ink: '#ffffff' },
  blue: { face: '#1b5fb8', rim: '#144d99', dip: '#1856a8', ink: '#ffffff' },
  yellow: { face: '#f0b400', rim: '#d49e00', dip: '#e3aa00', ink: '#151718' },
  green: { face: '#1a7f45', rim: '#146838', dip: '#17733e', ink: '#ffffff' },
  black: { face: '#25292b', rim: '#17191a', dip: '#1e2123', ink: '#ffffff' },
  white: { face: '#f4f5f3', rim: '#d5d8d6', dip: '#e6e8e6', ink: '#151718' },
  grey: { face: '#a3aaad', rim: '#8b9396', dip: '#979ea1', ink: '#151718' },
};

const BY_CATEGORY: Record<string, PlateColor> = {
  // Programs
  strength: 'red',
  'weight-loss': 'yellow',
  'muscle-gain': 'black',
  endurance: 'blue',
  flexibility: 'green',
  hiit: 'white',
  beginner: 'grey',
  // Blog
  training: 'red',
  nutrition: 'green',
  recovery: 'blue',
  mindset: 'yellow',
  news: 'black',
};

export function plateColor(category: string): PlateColor {
  return BY_CATEGORY[category] || 'black';
}

/** Solid block in the category's plate colour, with text that reads on it. */
export function coverTone(category: string): string {
  const tones: Record<PlateColor, string> = {
    red: 'bg-plate-red text-white',
    blue: 'bg-plate-blue text-white',
    yellow: 'bg-plate-yellow text-ink-900',
    green: 'bg-plate-green text-white',
    black: 'bg-ink-800 text-white',
    white: 'bg-ink-200 text-ink-900',
    grey: 'bg-ink-400 text-ink-950',
  };
  return tones[plateColor(category)];
}

let nextId = 0;

/** A bumper plate seen face-on. The lettering carries real details, such as "8 weeks" and "Strength". */
@Component({
  selector: 'app-plate',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block aspect-square', 'aria-hidden': 'true' },
  template: `@let c = colors();
    <svg viewBox="0 0 400 400" class="h-full w-full" focusable="false">
      <defs>
        <path [attr.id]="id + 't'" d="M 62 200 A 138 138 0 0 1 338 200" />
        <path [attr.id]="id + 'b'" d="M 29 200 A 171 171 0 0 0 371 200" />
        <linearGradient [attr.id]="id + 's'" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff" /><stop offset=".45" stop-color="#8e969a" /><stop offset=".55" stop-color="#e3e6e7" /><stop offset="1" stop-color="#6d7579" />
        </linearGradient>
      </defs>
      <circle cx="200" cy="200" r="199" [attr.fill]="c.rim" />
      <circle cx="200" cy="200" r="190" [attr.fill]="c.face" />
      <circle cx="200" cy="200" r="120" [attr.fill]="c.rim" />
      <circle cx="200" cy="200" r="116" [attr.fill]="c.dip" />
      <circle cx="200" cy="200" r="66" [attr.fill]="c.face" />
      <circle cx="200" cy="200" r="50" [attr.fill]="'url(#' + id + 's)'" />
      <circle cx="200" cy="200" r="24" fill="#0c0d0e" />
      <g [attr.fill]="c.ink" class="plate-text" text-anchor="middle">
        <text [style.font-size.px]="topSize()"><textPath [attr.href]="'#' + id + 't'" startOffset="50%">{{ top() }}</textPath></text>
        <text [style.font-size.px]="bottomSize()"><textPath [attr.href]="'#' + id + 'b'" startOffset="50%">{{ bottom() }}</textPath></text>
      </g>
    </svg>`,
})
export class Plate {
  readonly color = input<PlateColor>('red');
  readonly top = input('');
  readonly bottom = input('');
  readonly id = `plate${nextId++}`;
  readonly colors = computed(() => PLATES[this.color()]);
  readonly topSize = computed(() => fit(this.top(), 46, 330));
  readonly bottomSize = computed(() => fit(this.bottom(), 46, 380));
}

/** Shrinks long words so they stay on their arc. */
function fit(text: string, max: number, room: number): number {
  return Math.min(max, room / Math.max(1, text.length * 0.74));
}

/** One end of a barbell from the side, loaded with 1 to 3 plates. Shows "how much is on the bar". */
@Component({
  selector: 'app-loaded-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true' },
  template: `<svg viewBox="0 0 260 120" class="h-full w-full overflow-visible" focusable="false">
    <rect x="0" y="56.5" width="96" height="7" fill="#aab1b4" />
    <rect x="0" y="57.5" width="96" height="2" fill="#e6e9ea" />
    <rect x="96" y="49" width="7" height="22" rx="2" fill="#7c8488" />
    <rect x="103" y="53" width="152" height="14" rx="1.5" fill="#b9bfc2" />
    <rect x="103" y="55" width="152" height="3.5" fill="#eef0f0" />
    @for (p of loaded(); track p.x) {
      <rect class="load-plate" [style.animation-delay.ms]="$index * 140" [attr.x]="p.x" y="2" [attr.width]="p.w" height="116" rx="5" [attr.fill]="p.face" />
      <rect class="load-plate" [style.animation-delay.ms]="$index * 140" [attr.x]="p.x + p.w - 4" y="4" width="4" height="112" rx="2" [attr.fill]="p.rim" />
    }
  </svg>`,
})
export class LoadedBar {
  readonly count = input(1);
  readonly loaded = computed(() => {
    const set: { color: PlateColor; w: number }[] = [
      { color: 'red', w: 30 },
      { color: 'blue', w: 26 },
      { color: 'yellow', w: 21 },
      { color: 'green', w: 16 },
    ];
    let x = 104;
    return set.slice(0, Math.max(0, this.count())).map(({ color, w }) => {
      const p = { x, w, face: PLATES[color].face, rim: PLATES[color].rim };
      x += w + 1.5;
      return p;
    });
  });
}
