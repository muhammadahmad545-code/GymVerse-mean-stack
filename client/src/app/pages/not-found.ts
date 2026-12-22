import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../shared/icon';
import { Plate } from '../shared/plate';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, Icon, Plate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page flex flex-col items-center overflow-hidden py-16 text-center sm:py-24">
      <div class="roll-in-now w-56 sm:w-72"><app-plate color="red" top="404" bottom="Not found" /></div>
      <h1 class="display mt-10 text-4xl sm:text-6xl">This page skipped leg day</h1>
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
