import { Directive, ElementRef, afterEveryRender, inject } from '@angular/core';

/**
 * The keyboard behaviour a row of radio buttons should have: one Tab stop for the whole row,
 * and the arrow keys move to the next choice and pick it.
 */
@Directive({ selector: '[appRadioKeys]', host: { '(keydown)': 'move($event)' } })
export class RadioKeys {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterEveryRender(() => {
      const radios = this.radios();
      const current = radios.find((r) => r.getAttribute('aria-checked') === 'true') ?? radios[0];
      for (const r of radios) r.tabIndex = r === current ? 0 : -1;
    });
  }

  move(event: KeyboardEvent): void {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const radios = this.radios();
    const at = radios.indexOf(event.target as HTMLElement);
    if (!step || at < 0) return;
    event.preventDefault();
    const next = radios[(at + step + radios.length) % radios.length];
    next.focus();
    next.click();
  }

  private radios(): HTMLElement[] {
    return [...this.host.nativeElement.querySelectorAll<HTMLElement>('[role="radio"]')];
  }
}
