import { Injectable, signal } from '@angular/core';

/** Whether the site search is open. The search itself is only downloaded once it is first asked for. */
@Injectable({ providedIn: 'root' })
export class SearchBox {
  readonly wanted = signal(false);
  readonly open = signal(false);

  show(): void {
    this.wanted.set(true);
    this.open.set(true);
  }

  hide(): void {
    this.open.set(false);
  }
}
