import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlateCalculator } from '../shared/plate-calculator';
import { PageHead } from '../shared/ui';

@Component({
  selector: 'app-calculator-page',
  imports: [RouterLink, PageHead, PlateCalculator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head color="yellow" mark="Load it" title="Plate calculator" text="Pick a weight and see which plates go on each side, with warm-up sets on the way there." />
    <div class="py-14 sm:py-20">
      <app-plate-calculator />
      <p class="page mt-12 text-ink-600">Not sure what to lift? <a routerLink="/programs" [queryParams]="{ category: 'strength' }" class="font-semibold text-ink-900 underline underline-offset-4">Follow a strength program</a> and let a trainer set it.</p>
    </div>
  `,
})
export class CalculatorPage {}
