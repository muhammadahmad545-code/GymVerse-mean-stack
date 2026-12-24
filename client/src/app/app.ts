import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './layout/footer';
import { Header } from './layout/header';
import { Search } from './layout/search';
import { SearchBox } from './layout/search-box';
import { Toasts } from './core/toast';
import { ToastHost } from './layout/toasts';
import { DialogHost } from './shared/dialog';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer, ToastHost, DialogHost, Search],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:click)': 'jumpInPage($event)' },
  template: `
    <a href="#main" class="sr-only z-50 rounded bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
    <div class="flex min-h-screen flex-col">
      <div class="scroll-progress" aria-hidden="true"></div>
      <app-header />
      <!-- At least a screen tall, so the footer never flashes into view and jumps away while a page loads. -->
      <main id="main" class="min-h-[calc(100vh-4rem)] flex-1" tabindex="-1"><router-outlet /></main>
      <app-footer />
    </div>
    @defer (when toasts.wanted(); prefetch on idle) {
      <app-toasts />
    }
    @defer (when search.wanted()) {
      <app-search />
    }
    <app-dialog-host />
  `,
})
export class App {
  readonly search = inject(SearchBox);
  readonly toasts = inject(Toasts);

  /**
   * Links such as `#comments` scroll to that part of the page. Left alone, `<base href="/">`
   * would turn them into `/#comments` and load the home page instead.
   */
  jumpInPage(event: MouseEvent): void {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = (event.target as Element).closest?.('a[href^="#"]');
    const target = link && document.getElementById(link.getAttribute('href')!.slice(1));
    if (!target) return;
    event.preventDefault();
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.scrollIntoView();
    target.focus({ preventScroll: true });
  }
}
