import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page flex flex-col items-center py-20 text-center sm:py-28">
      <p class="display text-8xl leading-none text-brand-600 sm:text-9xl">404</p>
      <h1 class="display-i mt-4 text-3xl sm:text-4xl">This page skipped leg day</h1>
      <p class="mt-3 max-w-md text-ink-600">We could not find the page you asked for. It may have moved, or the link may be wrong.</p>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <a routerLink="/" class="btn-primary"><app-icon name="home" [size]="16" /> Home page</a>
        <a routerLink="/programs" class="btn-outline"><app-icon name="list" [size]="16" /> Programs</a>
        <a routerLink="/trainers" class="btn-outline"><app-icon name="users" [size]="16" /> Trainers</a>
      </div>
      <p class="mt-8 text-sm text-ink-500">Still stuck? <a routerLink="/contact" class="font-semibold text-brand-700 hover:underline">Tell us what you were looking for</a>.</p>
    </section>
  `,
})
export class NotFoundPage {}
