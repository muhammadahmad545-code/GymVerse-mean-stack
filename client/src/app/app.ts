import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './layout/footer';
import { Header } from './layout/header';
import { ToastHost } from './layout/toasts';
import { DialogHost } from './shared/dialog';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer, ToastHost, DialogHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a href="#main" class="sr-only z-50 rounded bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
    <div class="flex min-h-screen flex-col">
      <div class="scroll-progress" aria-hidden="true"></div>
      <app-header />
      <!-- At least a screen tall, so the footer never flashes into view and jumps away while a page loads. -->
      <main id="main" class="min-h-[calc(100vh-4rem)] flex-1" tabindex="-1"><router-outlet /></main>
      <app-footer />
    </div>
    <app-toasts />
    <app-dialog-host />
  `,
})
export class App {}
