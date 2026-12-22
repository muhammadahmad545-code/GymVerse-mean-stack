import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The GymVerse mark: a loaded bar seen from the side, next to the name. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex items-center gap-2.5' },
  template: `<svg viewBox="0 0 44 32" class="h-7 w-auto" aria-hidden="true" focusable="false">
      <rect x="0" y="14" width="44" height="4" rx="1" fill="#99a1a3" />
      <rect x="6" y="6" width="4.5" height="20" rx="1.5" fill="#f0b400" />
      <rect x="11.5" y="1" width="6.5" height="30" rx="1.5" fill="#cf2318" />
      <rect x="26" y="1" width="6.5" height="30" rx="1.5" fill="#cf2318" />
      <rect x="33.5" y="6" width="4.5" height="20" rx="1.5" fill="#f0b400" />
    </svg>
    <span class="display text-xl leading-none">GymVerse</span>`,
})
export class Logo {}
