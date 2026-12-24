import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { Gym } from '../../core/gym';
import { Toasts } from '../../core/toast';
import { OpenNow } from '../../shared/open-now';
import { UI } from '../../shared/ui';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-contact-page',
  imports: [FormsModule, RouterLink, OpenNow, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head shot="hall" at="50% 30%" title="Talk to the gym" text="Questions about memberships, classes or the site? Send us a message and the front desk team will reply by email." />

    <div class="page grid gap-10 py-10 lg:grid-cols-[1fr_24rem]">
      <div class="card-pad">
        @if (sent()) {
          <div class="flex flex-col items-center py-10 text-center" role="status">
            <span class="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><app-icon name="check-circle" [size]="28" /></span>
            <h2 class="mt-4 text-xl font-semibold">Message sent</h2>
            <p class="mt-2 max-w-md text-ink-600">{{ sent() }}</p>
            <div class="mt-6 flex flex-wrap justify-center gap-2">
              <button type="button" class="btn-outline" (click)="sent.set(null)">Send another message</button>
              @if (auth.signedIn()) {
                <a routerLink="/dashboard/messages" class="btn-ghost">See my messages</a>
              }
            </div>
          </div>
        } @else {
          <h2 class="text-xl font-semibold">Send a message</h2>
          <p class="mt-1 text-sm text-ink-500">All fields are required.</p>
          <form class="mt-6 space-y-5" (ngSubmit)="send()" novalidate>
            <div class="grid gap-5 sm:grid-cols-2">
              <div>
                <label class="label" for="contact-name">Your name</label>
                <input id="contact-name" name="name" class="input" autocomplete="name" maxlength="60" [class.invalid]="errors()['name']" [(ngModel)]="name" />
                @if (errors()['name']) {
                  <p class="field-error">{{ errors()['name'] }}</p>
                }
              </div>
              <div>
                <label class="label" for="contact-email">Email</label>
                <input id="contact-email" name="email" type="email" class="input" autocomplete="email" maxlength="120" [class.invalid]="errors()['email']" [(ngModel)]="email" />
                @if (errors()['email']) {
                  <p class="field-error">{{ errors()['email'] }}</p>
                } @else {
                  <p class="hint">We reply to this address.</p>
                }
              </div>
            </div>
            <div>
              <label class="label" for="contact-subject">Subject</label>
              <input id="contact-subject" name="subject" class="input" maxlength="120" [class.invalid]="errors()['subject']" [(ngModel)]="subject" />
              @if (errors()['subject']) {
                <p class="field-error">{{ errors()['subject'] }}</p>
              }
            </div>
            <div>
              <label class="label" for="contact-body">Message</label>
              <textarea id="contact-body" name="body" rows="6" class="input" maxlength="3000" [class.invalid]="errors()['body']" [(ngModel)]="body"></textarea>
              <div class="flex justify-between gap-4">
                @if (errors()['body']) {
                  <p class="field-error">{{ errors()['body'] }}</p>
                } @else {
                  <p class="hint">At least 10 characters.</p>
                }
                <p class="hint">{{ body().length }}/3000</p>
              </div>
            </div>
            <button type="submit" class="btn-primary btn-lg" [disabled]="sending()">
              @if (sending()) {
                <app-spinner [size]="16" />
              } @else {
                <app-icon name="send" [size]="18" />
              }
              Send message
            </button>
          </form>
        }
      </div>

      <aside class="space-y-6">
        @if (gym.known()) {
          <div class="card-pad">
            <h2 class="flex items-center gap-2 font-semibold"><app-icon name="clock" [size]="18" class="text-brand-600" /> Opening hours</h2>
            <p class="mt-3 font-semibold"><app-open-now /></p>
            <dl class="mt-4 space-y-2 text-sm">
              @for (h of gym.hours(); track h.days) {
                <div class="flex justify-between gap-4"><dt class="text-ink-600">{{ h.days }}</dt><dd class="text-right font-medium">{{ h.time }}</dd></div>
              }
            </dl>
          </div>
          <div class="card overflow-hidden">
            <div class="p-5 sm:p-6">
              <h2 class="flex items-center gap-2 font-semibold"><app-icon name="map-pin" [size]="18" class="text-brand-600" /> Where we are</h2>
              <p class="mt-2 text-sm text-ink-600">{{ gym.area() }}</p>
            </div>
            <iframe [src]="mapUrl()" [title]="'Map of ' + gym.area()" class="dark-map h-64 w-full border-0 border-t border-ink-200" loading="lazy" referrerpolicy="no-referrer"></iframe>
            <p class="px-5 py-2 text-xs text-ink-500">Map data from OpenStreetMap contributors</p>
          </div>
        }
      </aside>
    </div>
  `,
})
export class ContactPage {
  private api = inject(Api);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);
  readonly gym = inject(Gym);
  private sanitizer = inject(DomSanitizer);
  // Built only from numbers in the site settings (latitude and longitude), never from free text.
  readonly mapUrl = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(this.gym.mapUrl()));

  readonly name = signal('');
  readonly email = signal('');
  readonly subject = signal('');
  readonly body = signal('');
  readonly errors = signal<Record<string, string>>({});
  readonly sending = signal(false);
  readonly sent = signal<string | null>(null);

  constructor() {
    // Fill in the name and email of a signed-in visitor, without overwriting what they typed.
    effect(() => {
      const user = this.auth.user();
      if (!user) return;
      untracked(() => {
        if (!this.name()) this.name.set(user.name);
        if (!this.email()) this.email.set(user.email);
      });
    });
  }

  send(): void {
    const data = { name: this.name().trim(), email: this.email().trim(), subject: this.subject().trim(), body: this.body().trim() };
    const errors: Record<string, string> = {};
    if (data.name.length < 2) errors['name'] = 'Enter your name.';
    if (!EMAIL.test(data.email)) errors['email'] = 'Enter a valid email address.';
    if (data.subject.length < 3) errors['subject'] = 'Write a subject of 3 to 120 characters.';
    if (data.body.length < 10) errors['body'] = 'Write 10 to 3000 characters.';
    this.errors.set(errors);
    if (Object.keys(errors).length) return;

    this.sending.set(true);
    this.api.postMessage('/messages/contact', data).subscribe({
      next: (message) => {
        this.sending.set(false);
        this.sent.set(message);
        this.subject.set('');
        this.body.set('');
      },
      error: (err) => {
        this.sending.set(false);
        this.errors.set(fieldErrors(err));
        this.toasts.error(errorMessage(err, 'Your message could not be sent.'));
      },
    });
  }
}
