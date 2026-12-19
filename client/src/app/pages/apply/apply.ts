import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { Trainer } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Loader, UI } from '../../shared/ui';

type View = 'signed-out' | 'admin' | 'trainer' | 'pending' | 'suspended' | 'form';

const STEPS = [
  { icon: 'edit', title: 'Tell us about you', text: 'Your headline, experience, specialties and certifications. This becomes your public profile.' },
  { icon: 'shield', title: 'The gym reviews it', text: 'An admin checks your application. You get a notification and an email with the decision.' },
  { icon: 'trophy', title: 'Start coaching', text: 'Once approved you get the trainer studio: publish programs, workout and diet plans, articles and photos, and answer members.' },
];

@Component({
  selector: 'app-apply-page',
  imports: [FormsModule, RouterLink, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head eyebrow="For coaches" title="Become a trainer" text="Coach at GymVerse and reach members directly. Apply with your own account; it takes about five minutes." />

    <div class="page py-10">
      <ol class="grid gap-4 md:grid-cols-3">
        @for (s of steps; track s.title; let i = $index) {
          <li class="card-pad">
            <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><app-icon [name]="s.icon" /></span>
            <p class="mt-4 text-xs font-semibold text-ink-400">STEP {{ i + 1 }}</p>
            <h2 class="mt-1 font-semibold">{{ s.title }}</h2>
            <p class="mt-1 text-sm text-ink-600">{{ s.text }}</p>
          </li>
        }
      </ol>

      <div class="mx-auto mt-10 max-w-3xl">
        @switch (view()) {
          @case ('signed-out') {
            <div class="card-pad text-center">
              <h2 class="text-xl font-semibold">Start with a free account</h2>
              <p class="mx-auto mt-2 max-w-md text-sm text-ink-600">Applications are linked to a member account, so you can follow the decision and use the studio once approved.</p>
              <div class="mt-6 flex flex-wrap justify-center gap-2">
                <a routerLink="/auth/register" [queryParams]="{ next: '/become-a-trainer' }" class="btn-primary">Create an account</a>
                <a routerLink="/auth/login" [queryParams]="{ next: '/become-a-trainer' }" class="btn-outline">I already have one</a>
              </div>
            </div>
          }
          @case ('admin') {
            <div class="card-pad flex items-start gap-3">
              <app-icon name="info" class="mt-0.5 text-ink-400" />
              <div>
                <p class="font-semibold">Admins do not apply</p>
                <p class="mt-1 text-sm text-ink-600">You review applications and manage trainers from the admin area.</p>
                <a routerLink="/admin/trainers" class="btn-outline btn-sm mt-4">Trainer applications</a>
              </div>
            </div>
          }
          @case ('trainer') {
            <div class="card-pad flex items-start gap-3">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><app-icon name="check-circle" /></span>
              <div>
                <p class="font-semibold">You are a GymVerse trainer</p>
                <p class="mt-1 text-sm text-ink-600">Your profile is approved. Manage programs, plans, posts and messages in your studio.</p>
                <a routerLink="/studio" class="btn-primary btn-sm mt-4">Open the studio <app-icon name="arrow-right" [size]="14" /></a>
              </div>
            </div>
          }
          @case ('pending') {
            <div class="card-pad flex items-start gap-3">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><app-icon name="clock" /></span>
              <div>
                <p class="font-semibold">Your application is under review</p>
                <p class="mt-1 text-sm text-ink-600">The gym team will look at it soon. You will get a notification and an email when there is a decision.</p>
                <a routerLink="/notifications" class="btn-outline btn-sm mt-4">My notifications</a>
              </div>
            </div>
          }
          @case ('suspended') {
            <div class="card-pad flex items-start gap-3" role="alert">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"><app-icon name="alert" /></span>
              <div>
                <p class="font-semibold">Your trainer profile is suspended</p>
                <p class="mt-1 text-sm text-ink-600">Please contact the gym to talk about it.</p>
                <a routerLink="/contact" class="btn-outline btn-sm mt-4">Contact the gym</a>
              </div>
            </div>
          }
          @case ('form') {
            @if (previous.loading()) {
              <div class="card-pad space-y-3" aria-busy="true"><div class="skeleton h-5 w-1/3"></div><div class="skeleton h-24 w-full"></div></div>
            } @else {
              @if (previous.data()?.status === 'rejected') {
                <div class="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900" role="status">
                  <p class="font-semibold">Your last application was not approved</p>
                  @if (previous.data()!.reviewNote) {
                    <p class="mt-1">The gym said: "{{ previous.data()!.reviewNote }}"</p>
                  }
                  <p class="mt-2">Your answers are filled in below. Make your changes and send it again.</p>
                </div>
              }
              <form class="card-pad space-y-6" (ngSubmit)="submit()" novalidate>
                <h2 class="text-xl font-semibold">Your application</h2>

                <div>
                  <label class="label" for="ap-headline">Headline</label>
                  <input id="ap-headline" name="headline" class="input" maxlength="90" placeholder="For example: Strength coach for busy beginners" [class.invalid]="errors()['headline']" [(ngModel)]="headline" />
                  @if (errors()['headline']) {
                    <p class="field-error">{{ errors()['headline'] }}</p>
                  } @else {
                    <p class="hint">One line, 5 to 90 characters. Shown under your name.</p>
                  }
                </div>

                <div>
                  <label class="label" for="ap-bio">About you</label>
                  <textarea id="ap-bio" name="bio" rows="6" class="input" maxlength="2000" [class.invalid]="errors()['bio']" [(ngModel)]="bio" placeholder="How you coach, who you help, and your background."></textarea>
                  <div class="flex justify-between gap-4">
                    @if (errors()['bio']) {
                      <p class="field-error">{{ errors()['bio'] }}</p>
                    } @else {
                      <p class="hint">40 to 2000 characters.</p>
                    }
                    <p class="hint">{{ bio().length }}/2000</p>
                  </div>
                </div>

                <fieldset>
                  <legend class="label">Specialties <span class="font-normal text-ink-400">(choose 1 to 5)</span></legend>
                  <div class="flex flex-wrap gap-2">
                    @for (s of specialtyList.data() || []; track s) {
                      <button
                        type="button"
                        class="chip"
                        [class.active]="specialties().includes(s)"
                        [attr.aria-pressed]="specialties().includes(s)"
                        [disabled]="!specialties().includes(s) && specialties().length >= 5"
                        [class.opacity-40]="!specialties().includes(s) && specialties().length >= 5"
                        (click)="toggleSpecialty(s)"
                      >
                        {{ s | label }}
                      </button>
                    }
                  </div>
                  @if (errors()['specialties']) {
                    <p class="field-error">{{ errors()['specialties'] }}</p>
                  }
                </fieldset>

                <div class="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label class="label" for="ap-years">Years of experience</label>
                    <input id="ap-years" name="experienceYears" type="number" min="0" max="60" class="input" [class.invalid]="errors()['experienceYears']" [(ngModel)]="experienceYears" />
                    @if (errors()['experienceYears']) {
                      <p class="field-error">{{ errors()['experienceYears'] }}</p>
                    }
                  </div>
                  <div>
                    <label class="label" for="ap-rate">Hourly rate for personal training (PKR)</label>
                    <input id="ap-rate" name="hourlyRate" type="number" min="0" max="100000" step="100" class="input" [class.invalid]="errors()['hourlyRate']" [(ngModel)]="hourlyRate" />
                    @if (errors()['hourlyRate']) {
                      <p class="field-error">{{ errors()['hourlyRate'] }}</p>
                    } @else {
                      <p class="hint">Enter 0 if you do not offer one-to-one sessions.</p>
                    }
                  </div>
                  <div>
                    <label class="label" for="ap-city">City <span class="font-normal text-ink-400">(optional)</span></label>
                    <input id="ap-city" name="city" class="input" maxlength="60" [class.invalid]="errors()['city']" [(ngModel)]="city" />
                    @if (errors()['city']) {
                      <p class="field-error">{{ errors()['city'] }}</p>
                    }
                  </div>
                  <div>
                    <label class="label" for="ap-availability">Availability <span class="font-normal text-ink-400">(optional)</span></label>
                    <input id="ap-availability" name="availability" class="input" maxlength="200" placeholder="For example: weekday evenings" [class.invalid]="errors()['availability']" [(ngModel)]="availability" />
                    @if (errors()['availability']) {
                      <p class="field-error">{{ errors()['availability'] }}</p>
                    }
                  </div>
                </div>

                <div>
                  <label class="label" for="ap-cert">Certifications <span class="font-normal text-ink-400">(optional, up to 10)</span></label>
                  <div class="flex gap-2">
                    <input id="ap-cert" name="newCert" class="input" maxlength="100" placeholder="For example: Level 3 Personal Trainer" [(ngModel)]="newCert" (keydown.enter)="$event.preventDefault(); addCert()" [disabled]="certifications().length >= 10" />
                    <button type="button" class="btn-outline shrink-0" (click)="addCert()" [disabled]="certifications().length >= 10"><app-icon name="plus" [size]="16" /> Add</button>
                  </div>
                  @if (certError()) {
                    <p class="field-error">{{ certError() }}</p>
                  }
                  @if (errors()['certifications']) {
                    <p class="field-error">{{ errors()['certifications'] }}</p>
                  }
                  @if (certifications().length) {
                    <ul class="mt-3 space-y-2">
                      @for (c of certifications(); track $index) {
                        <li class="flex items-center justify-between gap-2 rounded-lg bg-ink-50 px-3 py-2 text-sm">
                          <span class="flex items-center gap-2"><app-icon name="shield" [size]="14" class="text-emerald-600" /> {{ c }}</span>
                          <button type="button" class="rounded p-1 text-ink-400 hover:text-red-600" (click)="removeCert($index)" [attr.aria-label]="'Remove ' + c"><app-icon name="x" [size]="14" /></button>
                        </li>
                      }
                    </ul>
                  }
                </div>

                <div>
                  <p class="label">Profile photo <span class="font-normal text-ink-400">(optional)</span></p>
                  <app-image-picker [(value)]="photo" />
                  @if (errors()['photo']) {
                    <p class="field-error">{{ errors()['photo'] }}</p>
                  }
                </div>

                <div class="flex flex-wrap items-center gap-3 border-t border-ink-100 pt-5">
                  <button type="submit" class="btn-primary btn-lg" [disabled]="sending()">
                    @if (sending()) {
                      <app-spinner [size]="16" />
                    }
                    {{ previous.data()?.status === 'rejected' ? 'Send again' : 'Send application' }}
                  </button>
                  <p class="text-sm text-ink-500">You can keep using your member account while we review it.</p>
                </div>
              </form>
            }
          }
        }
      </div>
    </div>
  `,
})
export class ApplyPage implements OnInit {
  private api = inject(Api);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);

  readonly steps = STEPS;
  readonly specialtyList = new Loader(() => this.api.get<string[]>('/trainers/specialties'));
  /** The user's earlier application, if any (gives the reason a rejected one was turned down). */
  readonly previous = new Loader(() => this.api.get<Trainer | null>('/trainers/me'));

  readonly view = computed<View>(() => {
    const user = this.auth.user();
    if (!user) return 'signed-out';
    if (user.role === 'admin') return 'admin';
    if (user.role === 'trainer' || user.trainerStatus === 'approved') return 'trainer';
    if (user.trainerStatus === 'pending') return 'pending';
    if (user.trainerStatus === 'suspended') return 'suspended';
    return 'form';
  });

  readonly headline = signal('');
  readonly bio = signal('');
  readonly specialties = signal<string[]>([]);
  readonly experienceYears = signal<number | null>(null);
  readonly hourlyRate = signal<number | null>(0);
  readonly city = signal('');
  readonly availability = signal('');
  readonly certifications = signal<string[]>([]);
  readonly newCert = signal('');
  readonly certError = signal('');
  readonly photo = signal<string | null>(null);

  readonly errors = signal<Record<string, string>>({});
  readonly sending = signal(false);

  constructor() {
    effect(() => {
      const rejected = this.view() === 'form' && this.auth.user()?.trainerStatus === 'rejected';
      untracked(() => (rejected ? this.previous.load() : this.previous.data.set(null)));
    });
    // Prefill the form with the rejected application.
    effect(() => {
      const t = this.previous.data();
      if (!t) return;
      untracked(() => {
        this.headline.set(t.headline || '');
        this.bio.set(t.bio || '');
        this.specialties.set([...(t.specialties || [])]);
        this.experienceYears.set(t.experienceYears ?? null);
        this.hourlyRate.set(t.hourlyRate ?? 0);
        this.city.set(t.city || '');
        this.availability.set(t.availability || '');
        this.certifications.set([...(t.certifications || [])]);
        this.photo.set(t.photo || null);
      });
    });
  }

  ngOnInit(): void {
    this.specialtyList.load();
  }

  toggleSpecialty(s: string): void {
    this.specialties.update((list) => (list.includes(s) ? list.filter((x) => x !== s) : list.length >= 5 ? list : [...list, s]));
  }

  addCert(): void {
    const text = this.newCert().trim();
    if (!text) return;
    if (text.length < 2) return this.certError.set('Each certification needs 2 to 100 characters.');
    if (this.certifications().some((c) => c.toLowerCase() === text.toLowerCase())) return this.certError.set('That one is already on the list.');
    this.certError.set('');
    this.certifications.update((list) => [...list, text].slice(0, 10));
    this.newCert.set('');
  }

  removeCert(i: number): void {
    this.certifications.update((list) => list.filter((_, j) => j !== i));
  }

  private validate(): Record<string, string> {
    const e: Record<string, string> = {};
    const headline = this.headline().trim();
    const bio = this.bio().trim();
    const years = this.experienceYears();
    const rate = this.hourlyRate();
    if (headline.length < 5 || headline.length > 90) e['headline'] = 'Write a headline of 5 to 90 characters.';
    if (bio.length < 40 || bio.length > 2000) e['bio'] = 'Write 40 to 2000 characters about yourself.';
    if (this.specialties().length < 1 || this.specialties().length > 5) e['specialties'] = 'Choose between 1 and 5 specialties.';
    if (years === null || !Number.isInteger(Number(years)) || years < 0 || years > 60) e['experienceYears'] = 'Enter years of experience (0 to 60).';
    if (rate !== null && (!Number.isInteger(Number(rate)) || rate < 0 || rate > 100000)) e['hourlyRate'] = 'Enter a rate from 0 to 100,000.';
    return e;
  }

  submit(): void {
    const errors = this.validate();
    this.errors.set(errors);
    if (Object.keys(errors).length) {
      this.toasts.error('Please fix the highlighted fields.');
      return;
    }
    const body = {
      headline: this.headline().trim(),
      bio: this.bio().trim(),
      specialties: this.specialties(),
      experienceYears: Number(this.experienceYears()),
      hourlyRate: Number(this.hourlyRate() ?? 0),
      city: this.city().trim(),
      availability: this.availability().trim(),
      certifications: this.certifications(),
      photo: this.photo(),
    };
    this.sending.set(true);
    this.api.post<Trainer>('/trainers/apply', body).subscribe({
      next: () => {
        this.toasts.success('Application sent. We will let you know when it has been reviewed.');
        this.auth.refresh().subscribe({
          next: () => {
            this.sending.set(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          },
          error: () => this.sending.set(false),
        });
      },
      error: (err) => {
        this.sending.set(false);
        this.errors.set(fieldErrors(err));
        this.toasts.error(errorMessage(err, 'Your application could not be sent.'));
      },
    });
  }
}
