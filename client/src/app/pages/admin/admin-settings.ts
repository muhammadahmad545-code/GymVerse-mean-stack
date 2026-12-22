import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Gym, OpeningHours, SiteSettings, mapEmbedUrl } from '../../core/gym';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Spinner } from '../../shared/ui';
import { AdminHead } from './admin-shared';

const MAX_ROWS = 7;

@Component({
  selector: 'app-admin-settings',
  imports: [FormsModule, DatePipe, RouterLink, Icon, Spinner, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Site settings" text="The gym's details shown in the footer and on the About and Contact pages. Changes go live as soon as you save." />

    @if (problem()) {
      <div class="mb-6 flex gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
        <app-icon name="alert" [size]="18" class="mt-0.5" /> {{ problem() }}
      </div>
    }

    @if (!ready()) {
      <div class="card-pad flex items-center gap-3 text-sm text-ink-600" role="status">
        @if (loadError()) {
          <app-icon name="alert" [size]="18" class="text-red-600" /> {{ loadError() }}
          <button type="button" class="btn-outline btn-sm ml-auto" (click)="fetch()">Try again</button>
        } @else {
          <app-spinner [size]="16" /> Loading the saved settings…
        }
      </div>
    } @else {
    <form class="grid gap-6 xl:grid-cols-5" (ngSubmit)="save()" novalidate>
      <div class="space-y-6 xl:col-span-3">
        <section class="card-pad space-y-5" aria-labelledby="about-title">
          <h2 id="about-title" class="font-semibold">The gym</h2>
          <div>
            <label class="label" for="set-tagline">Tagline</label>
            <input id="set-tagline" name="tagline" class="input" maxlength="120" [class.invalid]="errors()['tagline']" [ngModel]="tagline()" (ngModelChange)="tagline.set($event)" />
            @if (errors()['tagline']) { <p class="field-error">{{ errors()['tagline'] }}</p> } @else { <p class="hint">Shown in the footer and as the About page heading. 5 to 120 characters.</p> }
          </div>
          <div class="grid gap-5 sm:grid-cols-2">
            <div>
              <label class="label" for="set-area">Address</label>
              <input id="set-area" name="area" class="input" maxlength="120" autocomplete="street-address" [class.invalid]="errors()['area']" [ngModel]="area()" (ngModelChange)="area.set($event)" />
              @if (errors()['area']) { <p class="field-error">{{ errors()['area'] }}</p> } @else { <p class="hint">For example: Gulberg III, Lahore</p> }
            </div>
            <div>
              <label class="label" for="set-city">City and country</label>
              <input id="set-city" name="city" class="input" maxlength="80" [class.invalid]="errors()['city']" [ngModel]="city()" (ngModelChange)="city.set($event)" />
              @if (errors()['city']) { <p class="field-error">{{ errors()['city'] }}</p> }
            </div>
          </div>
        </section>

        <section class="card-pad" aria-labelledby="hours-title">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="hours-title" class="font-semibold">Opening hours</h2>
              <p class="mt-1 text-sm text-ink-500">One row per group of days, 1 to {{ maxRows }} rows.</p>
            </div>
            <button type="button" class="btn-dark btn-sm" [disabled]="hours().length >= maxRows" (click)="addRow()"><app-icon name="plus" [size]="14" /> Add row</button>
          </div>
          <div class="mt-4 max-w-xs">
            <label class="label" for="set-zone">Time zone</label>
            <select id="set-zone" name="timezone" class="input" [ngModel]="timezone()" (ngModelChange)="timezone.set($event)">
              @for (z of zones(); track z) { <option [value]="z">{{ z.replaceAll('_', ' ') }}</option> }
            </select>
            @if (errors()['timezone']) { <p class="field-error">{{ errors()['timezone'] }}</p> } @else { <p class="hint">Used for the "Open now" sign.</p> }
          </div>
          @if (errors()['hours']) { <p class="field-error mt-3">{{ errors()['hours'] }}</p> }
          <div class="mt-4 space-y-5 sm:space-y-3">
            @for (h of hours(); track $index; let i = $index) {
              <fieldset class="grid grid-cols-[1fr_auto] items-end gap-2 sm:grid-cols-[1fr_1fr_auto] sm:gap-3">
                <legend class="sr-only">Opening hours row {{ i + 1 }}</legend>
                <div class="col-span-2 sm:col-span-1">
                  <label class="text-xs font-medium text-ink-600" [for]="'h-days-' + i">Days</label>
                  <input class="input mt-1" [id]="'h-days-' + i" [name]="'days' + i" maxlength="40" placeholder="Monday to Friday" [class.invalid]="errors()['hours[' + i + '].days']" [ngModel]="h.days" (ngModelChange)="setRow(i, 'days', $event)" />
                </div>
                <div>
                  <label class="text-xs font-medium text-ink-600" [for]="'h-time-' + i">Times</label>
                  <input class="input mt-1" [id]="'h-time-' + i" [name]="'time' + i" maxlength="40" placeholder="6:00 am to 11:00 pm" [class.invalid]="errors()['hours[' + i + '].time']" [ngModel]="h.time" (ngModelChange)="setRow(i, 'time', $event)" />
                </div>
                <button type="button" class="btn-ghost btn-sm mb-0.5 text-red-600" [disabled]="hours().length <= 1" (click)="removeRow(i)" [attr.aria-label]="'Remove opening hours row ' + (i + 1)"><app-icon name="trash" [size]="15" /></button>
                @if (errors()['hours[' + i + '].days'] || errors()['hours[' + i + '].time']) {
                  <p class="field-error col-span-2 sm:col-span-3">{{ errors()['hours[' + i + '].days'] || errors()['hours[' + i + '].time'] }}</p>
                }
              </fieldset>
            }
          </div>
        </section>
      </div>

      <section class="card overflow-hidden xl:col-span-2" aria-labelledby="map-title">
        <div class="space-y-4 p-5 sm:p-6">
          <div>
            <h2 id="map-title" class="font-semibold">Map pin</h2>
            <p class="mt-1 text-sm text-ink-500">
              To find your numbers, open <a href="https://www.openstreetmap.org" target="_blank" rel="noopener" class="font-medium text-brand-700 hover:underline">OpenStreetMap</a>,
              right-click the gym and choose "Show address". The first number is the latitude, the second the longitude.
            </p>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label" for="set-lat">Latitude</label>
              <input id="set-lat" name="lat" type="number" step="0.0001" class="input" inputmode="decimal" [class.invalid]="errors()['map.lat']" [ngModel]="lat()" (ngModelChange)="lat.set($event)" />
              @if (errors()['map.lat']) { <p class="field-error">{{ errors()['map.lat'] }}</p> }
            </div>
            <div>
              <label class="label" for="set-lng">Longitude</label>
              <input id="set-lng" name="lng" type="number" step="0.0001" class="input" inputmode="decimal" [class.invalid]="errors()['map.lng']" [ngModel]="lng()" (ngModelChange)="lng.set($event)" />
              @if (errors()['map.lng']) { <p class="field-error">{{ errors()['map.lng'] }}</p> }
            </div>
          </div>
        </div>
        @if (preview(); as url) {
          <iframe [src]="url" title="Map preview" class="dark-map h-72 w-full border-0 border-t border-ink-200" loading="lazy" referrerpolicy="no-referrer"></iframe>
        } @else {
          <p class="border-t border-ink-200 p-6 text-center text-sm text-ink-500">Enter a valid latitude and longitude to see the map.</p>
        }
      </section>

      <div class="flex flex-wrap items-center justify-end gap-3 xl:col-span-5">
        @if (gym.settings().updatedAt; as at) {
          <p class="mr-auto text-xs text-ink-500">Last saved {{ at | date: 'd MMM y, h:mm a' }}</p>
        }
        <a routerLink="/contact" class="btn-ghost" target="_blank">See the contact page</a>
        <button type="submit" class="btn-primary" [disabled]="saving()">
          @if (saving()) { <app-spinner [size]="14" /> } @else { <app-icon name="check" [size]="16" /> }
          Save settings
        </button>
      </div>
    </form>
    }
  `,
})
export class AdminSettingsPage {
  private api = inject(Api);
  private toasts = inject(Toasts);
  private sanitizer = inject(DomSanitizer);
  readonly gym = inject(Gym);
  readonly maxRows = MAX_ROWS;

  private readonly start = this.gym.settings();
  readonly tagline = signal(this.start.tagline);
  readonly city = signal(this.start.city);
  readonly area = signal(this.start.area);
  readonly hours = signal<OpeningHours[]>(this.start.hours.map((h) => ({ ...h })));
  readonly timezone = signal(this.start.timezone || 'Asia/Karachi');
  readonly zones = computed(() => [...new Set([...(Intl.supportedValuesOf?.('timeZone') ?? []), this.timezone()])].sort());
  readonly lat = signal<number | string>(this.start.map.lat);
  readonly lng = signal<number | string>(this.start.map.lng);
  /** The form only shows once the saved values arrive, so built-in defaults can never be saved over them. */
  readonly ready = signal(false);
  readonly loadError = signal('');

  constructor() {
    this.fetch();
  }

  fetch(): void {
    this.loadError.set('');
    this.api.get<SiteSettings>('/settings').subscribe({
      next: (s) => {
        this.fill(s);
        this.gym.settings.set(s);
        this.ready.set(true);
      },
      error: (err) => this.loadError.set(errorMessage(err, 'The saved settings could not be loaded.')),
    });
  }

  private fill(s: SiteSettings): void {
    this.tagline.set(s.tagline);
    this.city.set(s.city);
    this.area.set(s.area);
    this.hours.set(s.hours.map((h) => ({ ...h })));
    this.timezone.set(s.timezone || 'Asia/Karachi');
    this.lat.set(s.map.lat);
    this.lng.set(s.map.lng);
  }
  readonly errors = signal<Record<string, string>>({});
  readonly problem = signal('');
  readonly saving = signal(false);

  /** The map preview, only for numbers that make sense. */
  readonly preview = computed(() => {
    const lat = Number(this.lat());
    const lng = Number(this.lng());
    if (this.lat() === '' || this.lng() === '' || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(mapEmbedUrl({ lat, lng }));
  });

  addRow(): void {
    if (this.hours().length < MAX_ROWS) this.hours.update((rows) => [...rows, { days: '', time: '' }]);
  }

  removeRow(i: number): void {
    if (this.hours().length > 1) this.hours.update((rows) => rows.filter((_, j) => j !== i));
  }

  setRow(i: number, key: keyof OpeningHours, value: string): void {
    this.hours.update((rows) => rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  }

  private validate(): Record<string, string> {
    const e: Record<string, string> = {};
    const len = (s: string, min: number, max: number) => s.trim().length >= min && s.trim().length <= max;
    if (!len(this.tagline(), 5, 120)) e['tagline'] = 'Write a tagline of 5 to 120 characters.';
    if (!len(this.city(), 2, 80)) e['city'] = 'Write the city in 2 to 80 characters.';
    if (!len(this.area(), 3, 120)) e['area'] = 'Write the address in 3 to 120 characters.';
    this.hours().forEach((h, i) => {
      if (!len(h.days, 2, 40)) e[`hours[${i}].days`] = `Row ${i + 1}: write the days in 2 to 40 characters.`;
      else if (!len(h.time, 2, 40)) e[`hours[${i}].time`] = `Row ${i + 1}: write the times in 2 to 40 characters.`;
    });
    const lat = Number(this.lat());
    const lng = Number(this.lng());
    if (this.lat() === '' || !Number.isFinite(lat) || Math.abs(lat) > 90) e['map.lat'] = 'Enter a latitude from -90 to 90.';
    if (this.lng() === '' || !Number.isFinite(lng) || Math.abs(lng) > 180) e['map.lng'] = 'Enter a longitude from -180 to 180.';
    return e;
  }

  save(): void {
    const errors = this.validate();
    this.errors.set(errors);
    this.problem.set('');
    if (Object.keys(errors).length) return void this.toasts.error('Please check the highlighted fields.');
    const body: SiteSettings = {
      tagline: this.tagline().trim(),
      city: this.city().trim(),
      area: this.area().trim(),
      hours: this.hours().map((h) => ({ days: h.days.trim(), time: h.time.trim() })),
      map: { lat: Number(this.lat()), lng: Number(this.lng()) },
      timezone: this.timezone(),
    };
    this.saving.set(true);
    this.api.put<SiteSettings>('/settings', body).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.gym.settings.set(saved);
        this.toasts.success('Site settings saved. The footer, About and Contact pages now show them.');
      },
      error: (err) => {
        this.saving.set(false);
        this.errors.set(fieldErrors(err));
        this.problem.set(errorMessage(err, 'The settings could not be saved.'));
      },
    });
  }
}
