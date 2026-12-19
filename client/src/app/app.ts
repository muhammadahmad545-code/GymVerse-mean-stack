import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './layout/footer';
import { Header } from './layout/header';
import { ToastHost } from './layout/toasts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer, ToastHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a href="#main" class="sr-only z-50 rounded bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
    <div class="flex min-h-screen flex-col">
      <app-header />
      <main id="main" class="flex-1" tabindex="-1"><router-outlet /></main>
      <app-footer />
    </div>
    <app-toasts />
  `,
})
export class App {}
