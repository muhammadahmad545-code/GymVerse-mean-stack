import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { SPECIALTIES } from '../../core/labels';
import { Trainer, Video } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { ErrorBox, ImagePicker, LabelPipe, Loader, Spinner, YoutubePipe } from '../../shared/ui';
import { ListInput, NoTrainerNote, StatusBadge } from './parts';
import { Dialog } from '../../shared/dialog';

@Component({
  selector: 'app-studio-profile-page',
  imports: [FormsModule, RouterLink, Icon, ErrorBox, ImagePicker, LabelPipe, Spinner, YoutubePipe, ListInput, NoTrainerNote, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (me.loading()) {
      <div class="skeleton h-96"></div>
    } @else if (me.error()) {
      <app-error [message]="me.error()!" (retry)="me.load()" />
    } @else if (!me.data()) {
      @if (auth.has('admin')) {
        <app-no-trainer-note what="Trainer profiles" />
      } @else {
        <div class="card-pad text-center">
          <h2 class="text-lg font-semibold">You do not have a trainer profile yet</h2>
          <p class="mt-1 text-sm text-ink-600">Apply to become a trainer. Once an admin approves you, your profile appears in the trainer directory.</p>
          <a routerLink="/become-a-trainer" class="btn-primary mt-4">Apply as a trainer</a>
        </div>
      }
    } @else if (me.data(); as t) {
      <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <h2 class="text-lg font-semibold">Trainer profile</h2>
          <app-status [status]="t.status" />
        </div>
        <a [routerLink]="['/trainers', t._id]" class="btn-outline btn-sm"><app-icon name="eye" [size]="14" /> View public profile</a>
      </div>
      @if (t.status === 'suspended') {
        <div class="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="status">
          <p class="font-semibold">Your profile is suspended and hidden from members.</p>
          @if (t.reviewNote) { <p class="mt-1">Note from the gym: {{ t.reviewNote }}</p> }
          <p class="mt-1">Please <a routerLink="/contact" class="underline">contact the gym</a> to sort it out.</p>
        </div>
      } @else if (t.status === 'pending') {
        <div class="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Your profile is waiting for an admin to approve it. You can keep improving it meanwhile.</div>
      }

      <div class="grid gap-6 lg:grid-cols-3">
        <form class="card-pad lg:col-span-2" (ngSubmit)="save()" novalidate>
          <div class="space-y-5">
            <div>
              <span class="label">Profile photo</span>
              <app-image-picker [(value)]="form.photo" />
              <p class="hint">A clear photo of you, shown on your trainer card. If empty, your account photo is used.</p>
            </div>
            <div>
              <label class="label" for="headline">Headline</label>
              <input id="headline" name="headline" class="input" maxlength="90" [class.invalid]="errors()['headline']" [(ngModel)]="form.headline" placeholder="For example: Strength coach for busy beginners" />
              @if (errors()['headline']) { <p class="field-error">{{ errors()['headline'] }}</p> } @else { <p class="hint">5 to 90 characters.</p> }
            </div>
            <div>
              <label class="label" for="bio">About you</label>
              <textarea id="bio" name="bio" rows="7" class="input" maxlength="2000" [class.invalid]="errors()['bio']" [(ngModel)]="form.bio"></textarea>
              @if (errors()['bio']) { <p class="field-error">{{ errors()['bio'] }}</p> } @else { <p class="hint">{{ form.bio.length }} of 2000 characters (at least 40).</p> }
            </div>
            <fieldset>
              <legend class="label">Specialties <span class="font-normal text-ink-400">(1 to 5)</span></legend>
              <div class="flex flex-wrap gap-2">
                @for (s of specialties; track s) {
                  <button type="button" class="chip" [class.active]="form.specialties.includes(s)" [attr.aria-pressed]="form.specialties.includes(s)" (click)="toggle(s)">{{ s | label }}</button>
                }
              </div>
              @if (errors()['specialties']) { <p class="field-error">{{ errors()['specialties'] }}</p> }
            </fieldset>
            <div class="grid gap-4 sm:grid-cols-3">
              <div>
                <label class="label" for="exp">Years of experience</label>
                <input id="exp" name="experienceYears" type="number" min="0" max="60" class="input" [class.invalid]="errors()['experienceYears']" [(ngModel)]="form.experienceYears" />
                @if (errors()['experienceYears']) { <p class="field-error">{{ errors()['experienceYears'] }}</p> }
              </div>
              <div>
                <label class="label" for="rate">Hourly rate (PKR)</label>
                <input id="rate" name="hourlyRate" type="number" min="0" max="100000" class="input" [class.invalid]="errors()['hourlyRate']" [(ngModel)]="form.hourlyRate" />
                @if (errors()['hourlyRate']) { <p class="field-error">{{ errors()['hourlyRate'] }}</p> } @else { <p class="hint">For one-to-one sessions. 0 hides it.</p> }
              </div>
              <div>
                <label class="label" for="city">City</label>
                <input id="city" name="city" class="input" maxlength="60" [(ngModel)]="form.city" />
              </div>
            </div>
            <div>
              <label class="label" for="availability">Availability</label>
              <input id="availability" name="availability" class="input" maxlength="200" [class.invalid]="errors()['availability']" [(ngModel)]="form.availability" placeholder="For example: Mon to Fri, 7 am to 1 pm" />
              @if (errors()['availability']) { <p class="field-error">{{ errors()['availability'] }}</p> }
            </div>
            <div>
              <label class="label" for="cert">Certifications</label>
              <app-list-input inputId="cert" placeholder="For example: Level 3 Personal Trainer" [max]="10" [maxLength]="100" [(values)]="form.certifications" />
              @if (errors()['certifications']) { <p class="field-error">{{ errors()['certifications'] }}</p> }
            </div>
          </div>
          <div class="mt-6 flex justify-end border-t border-ink-100 pt-5">
            <button type="submit" class="btn-primary" [disabled]="saving()">
              @if (saving()) { <app-spinner [size]="14" /> Saving } @else { Save profile }
            </button>
          </div>
        </form>

        <section class="card-pad h-fit" aria-labelledby="videos-title">
          <h2 id="videos-title" class="text-lg font-semibold">Videos</h2>
          <p class="mt-1 text-sm text-ink-500">Add up to 12 YouTube videos: form tips, a session, or a hello to new members.</p>
          <form class="mt-4 space-y-3" (ngSubmit)="addVideo()" novalidate>
            <div>
              <label class="label" for="v-title">Title</label>
              <input id="v-title" name="vTitle" class="input" maxlength="100" [class.invalid]="vErrors()['title']" [(ngModel)]="video.title" />
              @if (vErrors()['title']) { <p class="field-error">{{ vErrors()['title'] }}</p> }
            </div>
            <div>
              <label class="label" for="v-url">YouTube link</label>
              <input id="v-url" name="vUrl" class="input" [class.invalid]="vErrors()['url']" [(ngModel)]="video.url" placeholder="https://www.youtube.com/watch?v=..." />
              @if (vErrors()['url']) { <p class="field-error">{{ vErrors()['url'] }}</p> }
            </div>
            <button type="submit" class="btn-dark w-full" [disabled]="addingVideo() || t.videos.length >= 12">
              @if (addingVideo()) { <app-spinner [size]="14" /> Adding } @else { <app-icon name="plus" [size]="16" /> Add video }
            </button>
          </form>
          <ul class="mt-6 space-y-4">
            @for (v of t.videos; track v._id) {
              <li>
                <div class="aspect-video overflow-hidden rounded-xl bg-ink-900">
                  <iframe class="h-full w-full" [src]="v.youtubeId | youtube" [title]="v.title" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe>
                </div>
                <div class="mt-2 flex items-center justify-between gap-2">
                  <p class="truncate text-sm font-medium">{{ v.title }}</p>
                  <button type="button" class="btn-ghost btn-sm text-red-600" [disabled]="removing() === v._id" (click)="removeVideo(v)" [attr.aria-label]="'Remove video ' + v.title">
                    <app-icon name="trash" [size]="14" /> Remove
                  </button>
                </div>
              </li>
            } @empty {
              <li class="rounded-xl border border-dashed border-ink-300 p-4 text-center text-sm text-ink-500">No videos yet.</li>
            }
          </ul>
        </section>
      </div>
    }
  `,
})
export class StudioProfilePage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);
  readonly specialties = SPECIALTIES;
  readonly me = new Loader(() => this.api.get<Trainer | null>('/trainers/me').pipe(tap((t) => t && this.fill(t))));
  readonly saving = signal(false);
  readonly addingVideo = signal(false);
  readonly removing = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly vErrors = signal<Record<string, string>>({});

  form = {
    headline: '',
    bio: '',
    specialties: [] as string[],
    experienceYears: 0 as number | null,
    hourlyRate: 0 as number | null,
    city: '',
    availability: '',
    certifications: [] as string[],
    photo: null as string | null,
  };
  video = { title: '', url: '' };

  ngOnInit(): void {
    this.me.load();
  }

  private fill(t: Trainer): void {
    this.form = {
      headline: t.headline,
      bio: t.bio,
      specialties: [...t.specialties],
      experienceYears: t.experienceYears,
      hourlyRate: t.hourlyRate ?? 0,
      city: t.city || '',
      availability: t.availability || '',
      certifications: [...(t.certifications || [])],
      photo: t.photo || null,
    };
  }

  toggle(s: string): void {
    const list = this.form.specialties;
    if (list.includes(s)) this.form.specialties = list.filter((x) => x !== s);
    else if (list.length < 5) this.form.specialties = [...list, s];
    else this.toasts.show('You can choose up to 5 specialties.');
  }

  save(): void {
    const f = this.form;
    const errors: Record<string, string> = {};
    if (f.headline.trim().length < 5) errors['headline'] = 'Write a headline of 5 to 90 characters.';
    if (f.bio.trim().length < 40) errors['bio'] = 'Write 40 to 2000 characters about yourself.';
    if (!f.specialties.length) errors['specialties'] = 'Choose between 1 and 5 specialties.';
    const exp = Number(f.experienceYears);
    if (f.experienceYears === null || !Number.isInteger(exp) || exp < 0 || exp > 60) errors['experienceYears'] = 'Enter years of experience (0 to 60).';
    const rate = Number(f.hourlyRate || 0);
    if (!Number.isInteger(rate) || rate < 0 || rate > 100000) errors['hourlyRate'] = 'Enter a rate from 0 to 100,000.';
    this.errors.set(errors);
    if (Object.keys(errors).length) return void this.toasts.error('Please check the highlighted fields.');
    this.saving.set(true);
    const body = { ...f, headline: f.headline.trim(), bio: f.bio.trim(), experienceYears: exp, hourlyRate: rate, city: f.city.trim(), availability: f.availability.trim() };
    this.api.put<Trainer>('/trainers/me', body).subscribe({
      next: (t) => {
        this.saving.set(false);
        this.me.data.update((old) => (old ? { ...old, ...t, user: old.user } : old));
        this.toasts.success('Your trainer profile is saved.');
      },
      error: (err) => {
        this.saving.set(false);
        this.errors.set(fieldErrors(err));
        this.toasts.error(errorMessage(err, 'Your profile could not be saved.'));
      },
    });
  }

  addVideo(): void {
    const errors: Record<string, string> = {};
    if (this.video.title.trim().length < 3) errors['title'] = 'Give the video a title (3 to 100 characters).';
    if (!/(youtube\.com|youtu\.be)\/|^[\w-]{11}$/.test(this.video.url.trim())) errors['url'] = 'Paste a YouTube link.';
    this.vErrors.set(errors);
    if (Object.keys(errors).length) return;
    this.addingVideo.set(true);
    this.api.post<Video[]>('/trainers/me/videos', { title: this.video.title.trim(), url: this.video.url.trim() }).subscribe({
      next: (videos) => {
        this.addingVideo.set(false);
        this.video = { title: '', url: '' };
        this.me.data.update((t) => (t ? { ...t, videos } : t));
        this.toasts.success('Video added to your profile.');
      },
      error: (err) => {
        this.addingVideo.set(false);
        this.vErrors.set(fieldErrors(err));
        this.toasts.error(errorMessage(err, 'The video could not be added.'));
      },
    });
  }

  async removeVideo(v: Video): Promise<void> {
    if (!await this.dialog.ask(`Remove "${v.title}" from your profile?`)) return;
    this.removing.set(v._id);
    this.api.delete<Video[]>(`/trainers/me/videos/${v._id}`).subscribe({
      next: (videos) => {
        this.removing.set(null);
        this.me.data.update((t) => (t ? { ...t, videos } : t));
        this.toasts.success('Video removed.');
      },
      error: (err) => {
        this.removing.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }
}
