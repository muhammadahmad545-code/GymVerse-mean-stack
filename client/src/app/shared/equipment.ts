import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** The weight stack of a cable machine: the plates above the pin are lifted. Shows progress, one plate per part. */
@Component({
  selector: 'app-weight-stack',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true' },
  template: `<svg [attr.viewBox]="'0 0 120 ' + height()" class="h-full w-full" focusable="false">
    <rect x="34" y="0" width="3" [attr.height]="height()" fill="#c4c9c8" />
    <rect x="83" y="0" width="3" [attr.height]="height()" fill="#c4c9c8" />
    <rect class="stack-move" x="58.5" y="-60" width="3" height="66" fill="#99a1a3" [style.transform]="lift()" />
    @for (n of plates(); track n) {
      <g class="stack-move" [style.transform]="n <= done() ? lift() : null">
        <rect x="14" [attr.y]="top(n)" width="92" height="10.5" rx="1.5" [attr.fill]="n <= done() ? '#d4170d' : '#3a3f43'" />
        <circle cx="60" [attr.cy]="top(n) + 5.25" r="2" [attr.fill]="n <= done() ? '#5f0d08' : '#16181a'" />
      </g>
    }
    @if (done() > 0) {
      <g class="stack-move" [style.transform]="lift()">
        <rect x="60" [attr.y]="top(done()) + 3.6" width="50" height="3.4" fill="#99a1a3" />
        <circle cx="112" [attr.cy]="top(done()) + 5.25" r="6" fill="#f0b400" />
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
