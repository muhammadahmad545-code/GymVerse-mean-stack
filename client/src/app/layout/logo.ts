import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The GymVerse mark: the letters GV on a hexagon, like the end of a hex dumbbell, next to the name. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex items-center gap-2.5' },
  template: `<svg viewBox="6 2 52 60" class="h-8 w-auto sm:h-9" aria-hidden="true" focusable="false">
      <path class="fill-brand-500" d="M32 2 58 17v30L32 62 6 47V17z" />
      <path fill="#0a0b09" d="M31 21H19l-6 6v11l6 6h6l6-6v-9H21v5h4v2l-2 2h-3l-2-2v-8l2-2h11zM33 21h6.5l3 16 3-16H52l-6 23h-7z" />
    </svg>
    <span class="display text-xl leading-none">GymVerse</span>`,
})
export class Logo {}
