import { Injectable, effect, inject, signal } from '@angular/core';
import { Api } from './api';
import { Auth } from './auth';

/** Keeps the unread notification count for the bell in the header, checking once a minute. */
@Injectable({ providedIn: 'root' })
export class NotificationCount {
  private api = inject(Api);
  private auth = inject(Auth);
  readonly unread = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      if (this.auth.signedIn()) this.start();
      else this.stop();
    });
  }

  refresh(): void {
    if (!this.auth.signedIn()) return;
    this.api.get<{ unread: number }>('/notifications/unread-count').subscribe({
      next: (r) => this.unread.set(r.unread),
      error: () => undefined,
    });
  }

  private start(): void {
    this.refresh();
    if (!this.timer) this.timer = setInterval(() => this.refresh(), 60_000);
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.unread.set(0);
  }
}
