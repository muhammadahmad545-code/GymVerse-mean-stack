import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { TitleStrategy, provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { routes } from './app.routes';
import { Auth } from './core/auth';
import { Gym } from './core/gym';
import { authInterceptor } from './core/http';
import { PageTitles } from './core/titles';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' })),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: TitleStrategy, useClass: PageTitles },
    // Check the stored session before the first page decides what to show; never blocks for long.
    provideAppInitializer(() => {
      const auth = inject(Auth);
      firstValueFrom(auth.restore());
    }),
    // The gym's address and hours appear on many pages, so load them before the first page shows.
    // Not awaited: the first page shows at once and the gym details fill in when they arrive.
    provideAppInitializer(() => {
      inject(Gym).load();
    }),
  ],
};
