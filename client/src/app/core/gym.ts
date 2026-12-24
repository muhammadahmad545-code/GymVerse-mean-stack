import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, of } from 'rxjs';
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
  /** The gym's own time zone, for the open or closed sign. */
  timezone?: string;
  updatedAt?: string | null;
  /** False while no gallery photo is approved; the menu then hides the Gallery link. */
  hasGallery?: boolean;
  /** True while the server offers the one-click demo accounts. */
  demoLogin?: boolean;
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
  timezone: 'Asia/Karachi',
};

/** The OpenStreetMap embed for a map pin (free, no key needed). */
export function mapEmbedUrl({ lat, lng }: { lat: number; lng: number }): string {
  const bbox = [lng - 0.02, lat - 0.015, lng + 0.02, lat + 0.015].map((n) => n.toFixed(4)).join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

const CACHE_KEY = 'gymverse.settings';

@Injectable({ providedIn: 'root' })
export class Gym {
  private api = inject(Api);
  readonly name = 'GymVerse';
  readonly settings = signal<SiteSettings>(FALLBACK);
  readonly tagline = computed(() => this.settings().tagline);
  /**
   * Whether the address and hours are real: someone at the gym saved them, or this is the demo site.
   * Until then a live site shows none, so visitors are never sent to a made-up address.
   */
  readonly known = computed(() => this.demoLogin() || !!this.settings().updatedAt);
  readonly city = computed(() => (this.known() ? this.settings().city : ''));
  readonly area = computed(() => (this.known() ? this.settings().area : ''));
  readonly hours = computed(() => (this.known() ? this.settings().hours : []));
  readonly mapUrl = computed(() => mapEmbedUrl(this.settings().map));
  readonly hasGallery = computed(() => this.settings().hasGallery !== false);
  readonly demoLogin = computed(() => this.settings().demoLogin === true);

  /**
   * Loads the settings in the background at start-up. The page never waits for it: it shows the last
   * values this browser saw (or the defaults) and updates when the answer arrives.
   */
  load(): void {
    try {
      const saved = localStorage.getItem(CACHE_KEY);
      if (saved) this.settings.set({ ...FALLBACK, ...JSON.parse(saved) });
    } catch {
      /* private mode or bad data: keep the defaults */
    }
    this.api
      .get<SiteSettings>('/settings')
      .pipe(catchError(() => of(null)))
      .subscribe((s) => {
        if (!s) return;
        this.settings.set(s);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(s));
        } catch {
          /* storage full or blocked */
        }
      });
  }
}
