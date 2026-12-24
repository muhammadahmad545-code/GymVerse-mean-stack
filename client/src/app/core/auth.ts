import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, of, tap, retry, throwError, timer } from 'rxjs';
import { Api } from './api';
import { Role, Session, User } from './models';

const TOKEN_KEY = 'gymverse.token';
// The three shared demo logins (same list as the server). They cannot change their password.
export const DEMO_EMAILS = ['member@gymverse.demo', 'trainer@gymverse.demo', 'admin@gymverse.demo'];

/** Who is signed in. The token lives in localStorage; the user is refreshed from the API on start. */
@Injectable({ providedIn: 'root' })
export class Auth {
  private api = inject(Api);
  private router = inject(Router);

  readonly user = signal<User | null>(null);
  readonly ready = signal(false);
  readonly signedIn = computed(() => !!this.user());
  readonly role = computed<Role | null>(() => this.user()?.role ?? null);
  readonly isDemo = computed(() => DEMO_EMAILS.includes(this.user()?.email ?? ''));

  get token(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  /** Called once at start-up: loads the user if a token is stored. */
  restore(): Observable<unknown> {
    if (!this.token) {
      this.ready.set(true);
      return of(null);
    }
    return this.refresh().pipe(
      // A slow or briefly unreachable server should not sign anyone out: try again a couple of times.
      retry({ count: 2, delay: (err) => (err?.status === 401 || err?.status === 403 ? throwError(() => err) : timer(1500)) }),
      catchError((err) => {
        // Only a real "not signed in" answer forgets the token; otherwise it is kept for the next visit.
        if (err?.status === 401 || err?.status === 403) this.clear();
        return of(null);
      }),
      tap(() => this.ready.set(true)),
    );
  }

  refresh(): Observable<User> {
    return this.api.get<User>('/auth/me').pipe(tap((u) => this.user.set(u)));
  }

  login(email: string, password: string): Observable<Session> {
    return this.api.post<Session>('/auth/login', { email, password }).pipe(tap((s) => this.start(s)));
  }

  demo(role: Role): Observable<Session> {
    return this.api.post<Session>('/auth/demo', { role }).pipe(tap((s) => this.start(s)));
  }

  register(body: Record<string, unknown>): Observable<Session> {
    return this.api.post<Session>('/auth/register', body).pipe(tap((s) => this.start(s)));
  }

  /** Stores a new session (login, sign-up, password change or reset). */
  start(session: Session): void {
    try {
      localStorage.setItem(TOKEN_KEY, session.token);
    } catch {
      /* private mode: the session lasts for this tab only */
    }
    this.user.set(session.user);
    // /auth/me adds the trainer application status, which the session does not include.
    this.refresh().subscribe({ error: () => undefined });
  }

  update(user: User): void {
    this.user.update((old) => ({ ...user, trainerStatus: user.trainerStatus ?? old?.trainerStatus ?? null }));
  }

  logout(redirect = true): void {
    this.clear();
    if (redirect) this.router.navigateByUrl('/');
  }

  private clear(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
    this.user.set(null);
  }

  has(...roles: Role[]): boolean {
    const role = this.role();
    return !!role && roles.includes(role);
  }

  /** Where each role lands after signing in. */
  home(): string {
    return this.role() === 'admin' ? '/admin' : this.role() === 'trainer' ? '/studio' : '/dashboard';
  }
}
