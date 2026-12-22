import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** A rack of hex dumbbells seen end-on, lightest to heaviest. Decoration; each one lifts under the mouse. */
@Component({
  selector: 'app-dumbbell-rack',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block overflow-hidden', 'aria-hidden': 'true' },
  template: `<svg viewBox="0 0 1200 96" class="ml-auto block h-auto w-[720px] max-w-none sm:w-full" focusable="false">
    @for (d of bells; track d.kg) {
      <g class="rack-bell">
        <rect [attr.x]="d.x - d.r - 2" y="0" [attr.width]="d.r * 2 + 4" height="84" fill="transparent" />
        <polygon [attr.points]="d.hex" fill="#2b2f31" stroke="#43494c" stroke-width="1.5" stroke-linejoin="round" />
        <circle [attr.cx]="d.x" [attr.cy]="d.y" [attr.r]="d.r * 0.62" fill="#202426" />
        <text [attr.x]="d.x" [attr.y]="d.y" [attr.font-size]="d.r * 0.58" text-anchor="middle" dominant-baseline="central" class="plate-text" fill="#e9ebe9">{{ d.kg }}</text>
      </g>
    }
    <rect x="0" y="82" width="1200" height="6" fill="#7c8488" />
    <rect x="0" y="82" width="1200" height="1.6" fill="#c4c9c8" />
    <rect x="0" y="88" width="1200" height="8" fill="#33393b" />
  </svg>`,
})
export class DumbbellRack {
  readonly bells = (() => {
    const kg = [2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30, 32.5, 35, 40, 45, 50];
    const radius = kg.map((w) => 17 + Math.sqrt(w) * 3.1);
    const gap = (1200 - radius.reduce((a, r) => a + r * 2, 0)) / (kg.length + 1);
    let x = 0;
    return kg.map((w, i) => {
      const r = radius[i];
      x += gap + r;
      const cx = x;
      x += r;
      // A flat side rests on the shelf.
      const y = 82 - r * 0.866;
      const hex = [0, 60, 120, 180, 240, 300].map((a) => `${(cx + r * Math.cos((a * Math.PI) / 180)).toFixed(1)},${(y + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`).join(' ');
      return { kg: w, x: cx, y, r, hex };
    });
  })();
}

/** The weight stack of a cable machine: the plates above the pin are lifted. Shows progress, one plate per part. */
@Component({
  selector: 'app-weight-stack',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true' },
  template: `<svg [attr.viewBox]="'0 0 120 ' + height()" class="h-full w-full" focusable="false">
    <rect x="34" y="0" width="3" [attr.height]="height()" fill="#c4c9c8" />
    <rect x="83" y="0" width="3" [attr.height]="height()" fill="#c4c9c8" />
    <rect class="stack-move" x="58.5" y="-60" width="3" height="66" fill="#25292b" [style.transform]="lift()" />
    @for (n of plates(); track n) {
      <g class="stack-move" [style.transform]="n <= done() ? lift() : null">
        <rect x="14" [attr.y]="top(n)" width="92" height="10.5" rx="1.5" [attr.fill]="n <= done() ? '#25292b' : '#dcdfdd'" />
        <circle cx="60" [attr.cy]="top(n) + 5.25" r="2" [attr.fill]="n <= done() ? '#0f1112' : '#99a1a3'" />
      </g>
    }
    @if (done() > 0) {
      <g class="stack-move" [style.transform]="lift()">
        <rect x="60" [attr.y]="top(done()) + 3.6" width="50" height="3.4" fill="#99a1a3" />
        <circle cx="112" [attr.cy]="top(done()) + 5.25" r="6" fill="#cf2318" />
      </g>
    }
  </svg>`,
})
export class WeightStack {
  readonly total = input.required<number>();
  readonly done = input(0);
  readonly plates = computed(() => Array.from({ length: Math.max(1, this.total()) }, (_, i) => i + 1));
  readonly height = computed(() => 26 + this.plates().length * 12);
  /** The lifted part rises, unless the whole stack is up. */
  readonly lift = computed(() => (this.done() ? 'translateY(-14px)' : 'none'));
  top(n: number): number {
    return 24 + (n - 1) * 12;
  }
}
