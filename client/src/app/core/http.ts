import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Auth } from './auth';
import { Toasts } from './toast';

/** Adds the sign-in token to API calls, and signs out when the API says the session is over. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const toasts = inject(Toasts);
  const isApi = req.url.startsWith(environment.apiUrl);
  const token = auth.token;
  const request = isApi && token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(request).pipe(
    tap({
      error: (err) => {
        if (isApi && err?.status === 401 && token && !req.url.endsWith('/auth/me')) {
          auth.logout(false);
          toasts.show('Your session ended. Please sign in again.');
          router.navigate(['/auth/login'], { queryParams: { next: router.url } });
        }
      },
    }),
  );
};
