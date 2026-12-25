import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/**
 * For a row of tabs that is wider than a phone: keeps the current tab in view,
 * and fades whichever edge has more tabs hidden past it.
 */
@Directive({ selector: '[appScrollRow]' })
export class ScrollRow {
  constructor() {
    const row = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const fade = () => {
        row.classList.toggle('more-left', row.scrollLeft > 4);
        row.classList.toggle('more-right', row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
      };
      const reveal = () => {
        const current = row.querySelector('[aria-current="page"]');
        if (current) {
          // Centre it, so the tabs either side show too. Only the row moves, never the page.
          const tab = current.getBoundingClientRect();
          const box = row.getBoundingClientRect();
          row.scrollLeft += tab.left + tab.width / 2 - (box.left + box.width / 2);
        }
        fade();
      };

      const resized = new ResizeObserver(reveal);
      resized.observe(row);
      const changed = new MutationObserver(reveal);
      changed.observe(row, { subtree: true, childList: true, attributeFilter: ['aria-current'] });
      row.addEventListener('scroll', fade, { passive: true });
      destroyRef.onDestroy(() => {
        resized.disconnect();
        changed.disconnect();
        row.removeEventListener('scroll', fade);
      });
    });
  }
}
