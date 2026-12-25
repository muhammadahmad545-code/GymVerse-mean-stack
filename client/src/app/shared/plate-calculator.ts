import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from './icon';
import { Flow } from './flow';
import { RadioKeys } from './radio-keys';

/** Real plate sizes, drawn at 435 units to the metre. */
const DISCS = [
  { kg: 25, w: 28, h: 196, face: '#cf2318', edge: '#b51c12', ink: '#fff' },
  { kg: 20, w: 24, h: 196, face: '#1b5fb8', edge: '#144d99', ink: '#fff' },
  { kg: 15, w: 20, h: 196, face: '#f0b400', edge: '#d49e00', ink: '#151718' },
  { kg: 10, w: 17, h: 196, face: '#1a7f45', edge: '#146838', ink: '#fff' },
  { kg: 5, w: 13, h: 100, face: '#fdfdfc', edge: '#c4c9c8', ink: '#151718' },
  { kg: 2.5, w: 10, h: 84, face: '#cf2318', edge: '#b51c12', ink: '' },
  { kg: 1.25, w: 8, h: 66, face: '#99a1a3', edge: '#7c8488', ink: '' },
];
const MID = 98;
/** From the middle of the bar to where the plates start. Phones get a shorter shaft, so the whole bar fits with plates you can read. */
const SHOULDER = 298;
const PHONE_SHOULDER = 110;

/** The fewest plates for one side, heaviest first, the way they go on the bar. */
export function platesPerSide(total: number, bar: number): number[] {
  let left = Math.round(((total - bar) / 2) * 100) / 100;
  const out: number[] = [];
  for (const { kg } of DISCS) {
    while (left >= kg - 0.001) {
      out.push(kg);
      left = Math.round((left - kg) * 100) / 100;
    }
  }
  return out;
}

const step = (kg: number) => Math.round(kg / 2.5) * 2.5;

/** Choose a weight and see which plates go on the bar, with warm-up sets on the way there. */
@Component({
  selector: 'app-plate-calculator',
  imports: [FormsModule, Icon, Flow, RadioKeys],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="page grid items-end gap-x-16 gap-y-8 lg:grid-cols-[1fr_1fr]">
      <div>
        <p class="flex items-baseline" aria-live="polite">
          <app-flow class="narrow text-[clamp(6.5rem,19vw,15rem)] leading-[0.78] text-ink-900 [font-variant-numeric:tabular-nums]" [value]="shown()" [upTo]="2" />
          <span class="ml-3 text-ink-600"><span class="block text-2xl font-bold text-ink-900">kg</span>{{ pounds() }} lb</span>
        </p>
      </div>
      <div class="lg:pb-2">
        <div class="flex items-center gap-3">
          <button type="button" class="round-btn" (click)="nudge(-2.5)" [disabled]="goal() <= bar()" aria-label="2.5 kg less"><app-icon name="minus" [size]="20" /></button>
          <input type="range" class="weight-slider" [min]="bar()" max="260" step="2.5" [ngModel]="goal()" (ngModelChange)="set($event)" [style.--fill]="fill()" aria-label="Weight in kilograms" [attr.aria-valuetext]="goal() + ' kilograms'" />
          <button type="button" class="round-btn" (click)="nudge(2.5)" [disabled]="goal() >= 260" aria-label="2.5 kg more"><app-icon name="plus" [size]="20" /></button>
        </div>
        <div class="mt-5 flex flex-wrap items-center gap-2" appRadioKeys role="radiogroup" aria-label="Bar">
          @for (b of [20, 15]; track b) {
            <button type="button" role="radio" class="chip" [class.active]="bar() === b" [attr.aria-checked]="bar() === b" (click)="useBar(b)">{{ b }} kg bar</button>
          }
          <p class="ml-auto text-sm text-ink-600">
            @if (perSide().length) { Each side: <strong class="text-ink-900">{{ perSide().join(' + ') }}</strong> } @else { Just the bar }
          </p>
        </div>
      </div>
    </div>

    <!-- The bar, front view, on a lifting platform -->
    <div class="platform-stage mt-10 sm:mt-14">
      <div class="platform" aria-hidden="true"><span></span></div>
      <svg [attr.viewBox]="(SHOULDER - shoulder()) + ' 0 ' + (2 * shoulder() + 404) + ' 200'" class="platform-bar" role="img" [attr.aria-label]="label()">
        <rect [attr.x]="491 - shoulder()" y="92" [attr.width]="2 * shoulder() + 18" height="12" fill="#a5acaf" />
        <rect [attr.x]="491 - shoulder()" y="93.5" [attr.width]="2 * shoulder() + 18" height="3.5" fill="#eceeee" />
        @for (side of [-1, 1]; track side) {
          <rect [attr.x]="side > 0 ? 504 + shoulder() : 316 - shoulder()" y="87.5" width="180" height="21" rx="2" fill="#b9bfc2" />
          <rect [attr.x]="side > 0 ? 504 + shoulder() : 316 - shoulder()" y="90.5" width="180" height="5" fill="#f3f4f2" />
          <rect [attr.x]="side > 0 ? 493 + shoulder() : 494 - shoulder()" y="82" width="13" height="32" rx="2" fill="#7c8488" />
        }
        @for (d of drawn(); track d.key) {
          <g class="plate-on" [style.--from]="d.side * 160 + 'px'">
            <rect [attr.x]="d.x" [attr.y]="MID - d.h / 2" [attr.width]="d.w" [attr.height]="d.h" rx="4" [attr.fill]="d.face" [attr.stroke]="d.edge" stroke-width="1" />
            <rect [attr.x]="d.side > 0 ? d.x + d.w - 4 : d.x" [attr.y]="MID - d.h / 2 + 2" width="4" [attr.height]="d.h - 4" rx="2" [attr.fill]="d.edge" />
            @if (d.ink) {
              <text [attr.x]="d.x + d.w / 2" y="44" text-anchor="middle" class="plate-text" [attr.font-size]="shoulder() < SHOULDER ? 15 : 13" [attr.fill]="d.ink" [attr.visibility]="d.h > 150 ? null : 'hidden'">{{ d.kg }}</text>
            }
          </g>
        }
        @if (perSide().length) {
          @for (c of collars(); track c.side) {
            <g class="collar" [style.transform]="'translateX(' + c.x + 'px)'">
              <rect x="0" y="80" width="14" height="36" rx="3" fill="#565e62" /><rect x="4" y="70" width="6" height="13" rx="2" fill="#7c8488" />
            </g>
          }
        }
      </svg>
    </div>

    <div class="page mt-10">
      <h2 class="font-semibold">Work up to it</h2>
      <ol class="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-ink-300 bg-ink-300 sm:grid-cols-5">
        @for (s of ladder(); track $index) {
          <li class="bg-ink-50 max-sm:last:col-span-2">
            <button type="button" class="w-full px-4 py-3 text-left transition" [class]="shown() === s.kg ? 'bg-brand-500 text-coal' : 'hover:bg-white'" [attr.aria-pressed]="shown() === s.kg" (click)="shown.set(s.kg)">
              <span class="narrow block text-3xl leading-none">{{ s.kg }} kg</span>
              <span class="mt-1 block text-sm opacity-80">{{ s.note }}</span>
            </button>
          </li>
        }
      </ol>
    </div>
  `,
})
export class PlateCalculator {
  readonly MID = MID;
  readonly SHOULDER = SHOULDER;
  private readonly phone = matchMedia('(max-width: 767px)');
  readonly shoulder = signal(this.phone.matches ? PHONE_SHOULDER : SHOULDER);
  readonly bar = signal(20);
  /** The weight you want to lift, and the one drawn on the bar (a warm-up set can be shown instead). */
  readonly goal = signal(100);
  readonly shown = signal(100);

  readonly perSide = computed(() => platesPerSide(this.shown(), this.bar()));
  readonly pounds = computed(() => Math.round(this.shown() * 2.20462));
  readonly fill = computed(() => `${((this.goal() - this.bar()) / (260 - this.bar())) * 100}%`);
  readonly label = computed(() => `A ${this.bar()} kg bar loaded to ${this.shown()} kg${this.perSide().length ? `. Each side: ${this.perSide().join(', ')} kg` : ''}`);

  readonly drawn = computed(() => {
    const seen = new Map<number, number>();
    let out = 0;
    return this.perSide().flatMap((kg) => {
      const d = DISCS.find((x) => x.kg === kg)!;
      const n = (seen.get(kg) ?? 0) + 1;
      seen.set(kg, n);
      const at = out;
      out += d.w + 1;
      return ([1, -1] as const).map((side) => ({ ...d, side, key: `${side}:${kg}:${n}`, x: 500 + side * (this.shoulder() + 7 + at) - (side < 0 ? d.w : 0) }));
    });
  });
  readonly collars = computed(() => {
    const w = this.perSide().reduce((a, kg) => a + DISCS.find((x) => x.kg === kg)!.w + 1, 0);
    return [
      { side: 1, x: 500 + this.shoulder() + 7 + w },
      { side: -1, x: 500 - this.shoulder() - 7 - w - 14 },
    ];
  });

  readonly ladder = computed(() => {
    const at = (share: number) => Math.max(this.bar(), step(this.goal() * share));
    return [
      { kg: this.bar(), note: 'Bar only, 10 reps' },
      { kg: at(0.4), note: '5 reps' },
      { kg: at(0.6), note: '3 reps' },
      { kg: at(0.8), note: '2 reps' },
      { kg: this.goal(), note: 'Your working set' },
    ].filter((s, i, all) => i === all.length - 1 || (s.kg < this.goal() && all.findIndex((x) => x.kg === s.kg) === i));
  });

  constructor() {
    const fit = () => this.shoulder.set(this.phone.matches ? PHONE_SHOULDER : SHOULDER);
    this.phone.addEventListener('change', fit);
    inject(DestroyRef).onDestroy(() => this.phone.removeEventListener('change', fit));
  }

  set(kg: number | string): void {
    const value = Math.min(260, Math.max(this.bar(), Number(kg)));
    this.goal.set(value);
    this.shown.set(value);
  }

  nudge(by: number): void {
    this.set(this.goal() + by);
  }

  useBar(kg: number): void {
    this.bar.set(kg);
    // 2.5 kg steps start at the bar, so 15 and 20 kg bars share the same scale.
    this.set(this.goal());
  }
}
