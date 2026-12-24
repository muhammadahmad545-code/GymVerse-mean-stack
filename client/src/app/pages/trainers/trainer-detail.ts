import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { Rating, Trainer } from '../../core/models';
import { setTitle } from '../../core/titles';
import { Toasts } from '../../core/toast';
import { programShot, trainerShot } from '../../shared/art';
import { Shot } from '../../shared/scenery';
import { Loader, UI } from '../../shared/ui';
import { Reviews } from '../programs/reviews';

@Component({
  selector: 'app-trainer-detail-page',
  imports: [FormsModule, RouterLink, Shot, Reviews, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (trainer.loading() && !trainer.data()) {
      <div class="page grid gap-8 py-12 md:grid-cols-[16rem_1fr]" aria-busy="true">
        <div class="skeleton h-64"></div>
        <div class="space-y-4"><div class="skeleton h-10 w-1/2"></div><div class="skeleton h-4 w-3/4"></div><div class="skeleton h-4 w-2/3"></div></div>
      </div>
    } @else if (trainer.error()) {
      <div class="page py-16">
        <app-error [message]="trainer.error()!" (retry)="trainer.load()" />
        <p class="mt-4 text-center"><a routerLink="/trainers" class="btn-ghost"><app-icon name="arrow-left" [size]="16" /> All trainers</a></p>
      </div>
    } @else if (trainer.data(); as t) {
      <!-- Profile header -->
      <section class="banner is-tight under-nav">
        <app-shot class="banner-shot" [name]="shot()" [eager]="true" sizes="max(100vw, 110vh)" />
        <div class="page banner-body">
          <a routerLink="/trainers" class="inline-flex items-center gap-1 text-sm text-ink-300 hover:text-white"><app-icon name="arrow-left" [size]="16" /> All trainers</a>
          <div class="mt-6 grid gap-8" [class.md:grid-cols-[18rem_1fr]]="t.photo">
            @if (t.photo) {
              <img [src]="t.photo | img" [alt]="t.user.name" class="h-80 w-full rounded-2xl object-cover md:h-full" />
            }
            <div class="min-w-0">
              @if (t.status !== 'approved') {
                <p class="badge-amber mb-3">Profile {{ t.status }}: only you and admins can see this page</p>
              }
              <h1 class="display animate-fade-up text-[clamp(3.6rem,10vw,9rem)] text-white">{{ t.user.name }}</h1>
              <p class="mt-5 text-lg text-ink-300 sm:text-xl">{{ t.headline }}</p>
              <div class="mt-3"><app-stars [value]="t.rating.average" [count]="t.rating.count" [size]="16" /></div>
              <div class="mt-4 flex flex-wrap gap-1.5">
                @for (s of t.specialties; track s) {
                  <a [routerLink]="['/trainers']" [queryParams]="{ specialty: s }" class="badge bg-paper/15 font-semibold text-white hover:bg-paper/25">{{ s | label }}</a>
                }
              </div>
              <dl class="mt-7 grid gap-4 border-t border-white/10 pt-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div><dt class="text-xs text-ink-400">Experience</dt><dd class="display text-xl text-white">{{ t.experienceYears }} {{ t.experienceYears === 1 ? 'year' : 'years' }}</dd></div>
                <div><dt class="text-xs text-ink-400">Personal training</dt><dd class="display text-xl text-white">{{ t.hourlyRate ? (t.hourlyRate | money) + ' / hour' : 'Ask for a rate' }}</dd></div>
                @if (t.city) {
                  <div><dt class="text-xs text-ink-400">City</dt><dd class="display text-xl text-white">{{ t.city }}</dd></div>
                }
                @if (t.availability) {
                  <div><dt class="text-xs text-ink-400">Available</dt><dd class="mt-1 font-semibold text-white">{{ t.availability }}</dd></div>
                }
              </dl>
              <div class="mt-6 flex flex-wrap gap-2">
                @if (isMe()) {
                  <a routerLink="/studio/profile" class="btn-light"><app-icon name="edit" [size]="16" /> Edit my profile</a>
                } @else {
                  <a href="#message" class="btn-primary"><app-icon name="message" [size]="16" /> Message {{ firstName() }}</a>
                  <button type="button" class="btn-light" [disabled]="favBusy()" [attr.aria-pressed]="favorite()" (click)="toggleFavorite()">
                    <app-icon name="heart" [size]="16" [filled]="favorite()" [class.text-brand-600]="favorite()" />
                    {{ favorite() ? 'In your favourites' : 'Add to favourites' }}
                  </button>
                }
              </div>
            </div>
          </div>
        </div>
      </section>

      <div class="page grid gap-10 py-10 lg:grid-cols-[1fr_22rem]">
        <div class="min-w-0 space-y-12">
          <section>
            <h2 class="display text-2xl">About {{ firstName() }}</h2>
            <div class="prose-body mt-4">
              @for (para of bio(); track $index) {
                <p>{{ para }}</p>
              }
            </div>
            @if (t.certifications.length) {
              <h3 class="mt-6 font-semibold">Certifications</h3>
              <ul class="mt-3 space-y-2 text-sm text-ink-700">
                @for (c of t.certifications; track c) {
                  <li class="flex gap-2"><app-icon name="shield" [size]="16" class="mt-0.5 text-emerald-600" /> {{ c }}</li>
                }
              </ul>
            }
          </section>

          @if (t.videos.length) {
            <section>
              <h2 class="display text-2xl">Videos</h2>
              <div class="mt-4 grid gap-6 sm:grid-cols-2">
                @for (v of t.videos; track v._id) {
                  <figure class="card overflow-hidden">
                    <div class="aspect-video bg-ink-900">
                      <iframe
                        class="h-full w-full"
                        [src]="v.youtubeId | youtube"
                        [title]="v.title"
                        loading="lazy"
                        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                        allowfullscreen
                        referrerpolicy="strict-origin-when-cross-origin"
                      ></iframe>
                    </div>
                    <figcaption class="px-4 py-3 text-sm font-medium">{{ v.title }}</figcaption>
                  </figure>
                }
              </div>
            </section>
          }

          <section>
            <h2 class="display text-2xl">Programs</h2>
            @if (t.programs?.length) {
              <div class="mt-4 grid gap-4 sm:grid-cols-2">
                @for (p of t.programs; track p._id) {
                  <a [routerLink]="['/programs', p._id]" class="card group flex overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
                    <div class="w-28 shrink-0">
                      @if (p.cover) {
                        <img [src]="p.cover | img" alt="" class="h-full w-full object-cover" loading="lazy" />
                      } @else {
                        <app-shot class="h-full w-full" [name]="programPicture(p.category, p._id)" sizes="20rem" />
                      }
                    </div>
                    <div class="min-w-0 flex-1 p-4">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-sm text-ink-600">{{ p.category | label }}</span>
                        <span class="text-xs font-semibold" [class]="p.price ? 'text-ink-800' : 'text-emerald-700'">{{ p.price | money }}</span>
                      </div>
                      <h3 class="mt-1 font-semibold leading-snug group-hover:text-brand-700">{{ p.title }}</h3>
                      <p class="mt-1 line-clamp-2 text-sm text-ink-600">{{ p.summary }}</p>
                      <div class="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-500">
                        <span>{{ p.weeks }} weeks</span>
                        <span>{{ p.level | label }}</span>
                        <app-stars [value]="p.rating.average" [count]="p.rating.count" [size]="12" />
                      </div>
                    </div>
                  </a>
                }
              </div>
            } @else {
              <p class="mt-3 text-sm text-ink-500">{{ firstName() }} has not published a program yet.</p>
            }
          </section>

          @if (t.exercisePlans?.length || t.dietPlans?.length) {
            <section>
              <h2 class="display text-2xl">Workout and diet plans</h2>
              <div class="mt-4 grid gap-4 sm:grid-cols-2">
                @for (p of t.exercisePlans; track p._id) {
                  <a [routerLink]="['/exercise-plans', p._id]" class="card group flex gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-md">
                    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-900 text-white"><app-icon name="dumbbell" /></span>
                    <div class="min-w-0">
                      <h3 class="font-semibold leading-snug group-hover:text-brand-700">{{ p.title }}</h3>
                      <p class="mt-1 line-clamp-2 text-sm text-ink-600">{{ p.summary }}</p>
                      <div class="mt-2 flex flex-wrap gap-1.5"><span class="badge-brand">{{ p.goal | label }}</span><span class="badge">{{ p.daysPerWeek }} days a week</span></div>
                    </div>
                  </a>
                }
                @for (p of t.dietPlans; track p._id) {
                  <a [routerLink]="['/diet-plans', p._id]" class="card group flex gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-md">
                    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-plate-green text-white"><app-icon name="apple" /></span>
                    <div class="min-w-0">
                      <h3 class="font-semibold leading-snug group-hover:text-brand-700">{{ p.title }}</h3>
                      <p class="mt-1 line-clamp-2 text-sm text-ink-600">{{ p.summary }}</p>
                      <div class="mt-2 flex flex-wrap gap-1.5"><span class="badge-brand">{{ p.goal | label }}</span><span class="badge-green">{{ p.diet | label }}</span></div>
                    </div>
                  </a>
                }
              </div>
            </section>
          }

          @if (t.status === 'approved') {
            <app-reviews
              [base]="'/trainers/' + t._id"
              [rating]="t.rating"
              [blockedText]="isMe() ? 'You cannot review yourself.' : null"
              (rated)="setRating($event)"
            />
          }
        </div>

        <!-- Message form -->
        <aside id="message" class="scroll-mt-24 lg:sticky lg:top-24 lg:self-start">
          @if (!isMe()) {
            <div class="card-pad">
              <h2 class="text-lg font-semibold">Message {{ firstName() }}</h2>
              <p class="mt-1 text-sm text-ink-500">Ask about a program, personal training or a plan. Replies show up in your dashboard.</p>
              @if (!auth.signedIn()) {
                <a [routerLink]="['/auth/login']" [queryParams]="{ next: router.url }" class="btn-primary mt-5 w-full">Sign in to send a message</a>
                <p class="hint mt-2 text-center">No account? <a routerLink="/auth/register" class="font-semibold text-brand-700 hover:underline">Join free</a></p>
              } @else if (sent()) {
                <div class="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
                  <p class="flex items-center gap-2 font-semibold"><app-icon name="check-circle" [size]="16" /> Message sent</p>
                  <p class="mt-1">{{ firstName() }} will reply in your <a routerLink="/dashboard/messages" class="font-semibold underline">messages</a>.</p>
                  <button type="button" class="btn-ghost btn-sm mt-3" (click)="sent.set(false)">Write another</button>
                </div>
              } @else if (t.status === 'approved') {
                <form class="mt-5 space-y-4" (ngSubmit)="send()" novalidate>
                  <div>
                    <label class="label" for="msg-subject">Subject</label>
                    <input id="msg-subject" name="subject" class="input" [class.invalid]="errors()['subject']" maxlength="120" [(ngModel)]="subject" required />
                    @if (errors()['subject']) {
                      <p class="field-error">{{ errors()['subject'] }}</p>
                    }
                  </div>
                  <div>
                    <label class="label" for="msg-body">Message</label>
                    <textarea id="msg-body" name="body" rows="5" class="input" [class.invalid]="errors()['body']" maxlength="3000" [(ngModel)]="body" required></textarea>
                    @if (errors()['body']) {
                      <p class="field-error">{{ errors()['body'] }}</p>
                    } @else {
                      <p class="hint">At least 10 characters.</p>
                    }
                  </div>
                  <button type="submit" class="btn-primary w-full" [disabled]="sending()">
                    @if (sending()) {
                      <app-spinner [size]="14" />
                    } @else {
                      <app-icon name="send" [size]="16" />
                    }
                    Send message
                  </button>
                </form>
              }
            </div>
          }
        </aside>
      </div>
    }
  `,
})
export class TrainerDetailPage {
  private api = inject(Api);
  private toasts = inject(Toasts);
  private title = inject(Title);
  readonly router = inject(Router);
  readonly auth = inject(Auth);

  readonly id = input.required<string>();
  readonly trainer = new Loader(() => this.api.get<Trainer>(`/trainers/${this.id()}`));

  readonly favBusy = signal(false);
  readonly sending = signal(false);
  readonly sent = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly subject = signal('');
  readonly body = signal('');

  readonly isMe = computed(() => !!this.auth.user() && this.trainer.data()?.user._id === this.auth.user()!.id);
  readonly firstName = computed(() => (this.trainer.data()?.user.name || '').split(' ')[0]);
  readonly bio = computed(() => (this.trainer.data()?.bio || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean));
  readonly favorite = computed(() => !!this.auth.user()?.favoriteTrainers.includes(this.id()));

  constructor() {
    effect(() => {
      this.id();
      untracked(() => {
        // Nothing typed for one trainer is carried over to the next.
        this.subject.set('');
        this.body.set('');
        this.sent.set(false);
        this.errors.set({});
        this.favBusy.set(false);
        this.trainer.load();
      });
    });
    effect(() => {
      const t = this.trainer.data();
      if (t) setTitle(this.title, t.user.name);
    });
  }

  readonly programPicture = programShot;
  readonly shot = computed(() => trainerShot(this.trainer.data()?.specialties));

  setRating(rating: Rating): void {
    this.trainer.data.update((t) => (t ? { ...t, rating } : t));
  }

  toggleFavorite(): void {
    if (!this.auth.signedIn()) {
      this.router.navigate(['/auth/login'], { queryParams: { next: this.router.url } });
      return;
    }
    const on = !this.favorite();
    const path = `/auth/favorites/trainers/${this.id()}`;
    this.favBusy.set(true);
    (on ? this.api.post(path) : this.api.delete(path)).subscribe({
      next: () => {
        this.auth.refresh().subscribe({ next: () => this.favBusy.set(false), error: () => this.favBusy.set(false) });
        this.toasts.success(on ? 'Added to your favourites.' : 'Removed from your favourites.');
      },
      error: (err) => {
        this.favBusy.set(false);
        this.toasts.error(errorMessage(err, 'Your favourites could not be updated.'));
      },
    });
  }

  send(): void {
    const subject = this.subject().trim();
    const body = this.body().trim();
    const errors: Record<string, string> = {};
    if (subject.length < 3) errors['subject'] = 'Write a subject of 3 to 120 characters.';
    if (body.length < 10) errors['body'] = 'Write 10 to 3000 characters.';
    this.errors.set(errors);
    if (Object.keys(errors).length) return;
    this.sending.set(true);
    this.api.post(`/trainers/${this.id()}/messages`, { subject, body }).subscribe({
      next: () => {
        this.sending.set(false);
        this.sent.set(true);
        this.subject.set('');
        this.body.set('');
        this.toasts.success('Your message was sent.');
      },
      error: (err) => {
        this.sending.set(false);
        this.errors.set(fieldErrors(err));
        this.toasts.error(errorMessage(err, 'Your message could not be sent.'));
      },
    });
  }
}
