import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, firstValueFrom, of, tap, timeout } from 'rxjs';
import { Api } from './api';

export interface OpeningHours {
  days: string;
  time: string;
}

/** The gym's own details. An admin edits them on the Site settings page; they are stored in the database. */
export interface SiteSettings {
  tagline: string;
  city: string;
  area: string;
  hours: OpeningHours[];
  map: { lat: number; lng: number };
  updatedAt?: string | null;
}

/** Shown only if the API cannot be reached when the site starts. */
const FALLBACK: SiteSettings = {
  tagline: 'Train with people who know your name.',
  city: 'Lahore, Pakistan',
  area: 'Gulberg III, Lahore',
  hours: [
    { days: 'Monday to Saturday', time: '6:00 am to 11:00 pm' },
    { days: 'Sunday', time: '8:00 am to 2:00 pm' },
  ],
  map: { lat: 31.515, lng: 74.35 },
};

/** The OpenStreetMap embed for a map pin (free, no key needed). */
export function mapEmbedUrl({ lat, lng }: { lat: number; lng: number }): string {
  const bbox = [lng - 0.02, lat - 0.015, lng + 0.02, lat + 0.015].map((n) => n.toFixed(4)).join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

@Injectable({ providedIn: 'root' })
export class Gym {
  private api = inject(Api);
  readonly name = 'GymVerse';
  readonly settings = signal<SiteSettings>(FALLBACK);
  readonly tagline = computed(() => this.settings().tagline);
  readonly city = computed(() => this.settings().city);
  readonly area = computed(() => this.settings().area);
  readonly hours = computed(() => this.settings().hours);
  readonly mapUrl = computed(() => mapEmbedUrl(this.settings().map));

  /** Loads the settings once at start-up; waits at most a few seconds, then keeps the fallback. */
  load(): Promise<unknown> {
    return firstValueFrom(
      this.api.get<SiteSettings>('/settings').pipe(
        timeout(4000),
        tap((s) => this.settings.set(s)),
        catchError(() => of(null)),
      ),
    );
  }
}
