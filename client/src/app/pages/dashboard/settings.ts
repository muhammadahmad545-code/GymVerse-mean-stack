import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { GOALS } from '../../core/labels';
import { Session, User } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { ImagePicker, LabelPipe, Spinner } from '../../shared/ui';

@Component({
  selector: 'app-settings-page',
  imports: [FormsModule, Icon, ImagePicker, LabelPipe, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-6 lg:grid-cols-3">
      <form class="card-pad lg:col-span-2" (ngSubmit)="saveProfile()" novalidate>
        <h2 class="text-lg font-semibold">Profile</h2>
        <p class="text-sm text-ink-500">Trainers see your name and photo when you message them or join their programs.</p>

        <div class="mt-6">
          <span class="label">Photo</span>
          <app-image-picker [round]="true" [(value)]="profile.avatar" />
          @if (pErrors()['avatar']) { <p class="field-error">{{ pErrors()['avatar'] }}</p> }
        </div>

        <div class="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label class="label" for="name">Full name</label>
            <input id="name" name="name" class="input" maxlength="60" autocomplete="name" [class.invalid]="pErrors()['name']" [(ngModel)]="profile.name" />
            @if (pErrors()['name']) { <p class="field-error">{{ pErrors()['name'] }}</p> }
          </div>
          <div>
            <label class="label" for="phone">Phone <span class="font-normal text-ink-400">(optional)</span></label>
            <input id="phone" name="phone" type="tel" class="input" maxlength="30" autocomplete="tel" [class.invalid]="pErrors()['phone']" [(ngModel)]="profile.phone" />
            @if (pErrors()['phone']) { <p class="field-error">{{ pErrors()['phone'] }}</p> } @else { <p class="hint">Only the gym sees this.</p> }
          </div>
          <div class="sm:col-span-2">
            <label class="label" for="goal">Main goal</label>
            <select id="goal" name="goal" class="input" [class.invalid]="pErrors()['goal']" [(ngModel)]="profile.goal">
              <option value="">Not set</option>
              @for (g of goals; track g) {
                <option [value]="g">{{ g | label }}</option>
              }
            </select>
            @if (pErrors()['goal']) { <p class="field-error">{{ pErrors()['goal'] }}</p> }
          </div>
          <div class="sm:col-span-2">
            <label class="label" for="bio">About you <span class="font-normal text-ink-400">(optional)</span></label>
            <textarea id="bio" name="bio" rows="4" class="input" maxlength="500" [class.invalid]="pErrors()['bio']" [(ngModel)]="profile.bio" placeholder="Your training background, injuries to know about, what you want to achieve"></textarea>
            @if (pErrors()['bio']) { <p class="field-error">{{ pErrors()['bio'] }}</p> } @else { <p class="hint">{{ profile.bio.length }} of 500 characters.</p> }
          </div>
        </div>
        <div class="mt-6 flex justify-end">
          <button type="submit" class="btn-primary" [disabled]="savingProfile()">
            @if (savingProfile()) { <app-spinner [size]="14" /> Saving } @else { Save profile }
          </button>
        </div>
      </form>

      <div class="space-y-6">
        @if (auth.user(); as u) {
          <section class="card-pad">
            <h2 class="text-lg font-semibold">Email</h2>
            <p class="mt-3 break-all text-sm font-medium">{{ u.email }}</p>
            @if (u.emailVerified) {
              <span class="badge-green mt-2"><app-icon name="check-circle" [size]="12" /> Confirmed</span>
            } @else {
              <span class="badge-amber mt-2">Not confirmed yet</span>
              <p class="mt-2 text-xs text-ink-500">Use the link we emailed you. Need a new one? Use "Resend link" at the top of the page.</p>
            }
            <p class="hint mt-3">To change your email address, contact the gym.</p>
          </section>
        }

        <form class="card-pad" (ngSubmit)="changePassword()" novalidate>
          <h2 class="text-lg font-semibold">Password</h2>
          @if (auth.isDemo()) {
            <p class="mt-2 flex gap-2 rounded-lg bg-ink-50 p-3 text-sm text-ink-600"><app-icon name="lock" [size]="16" class="mt-0.5" /> This is a shared demo account, so its password cannot be changed.</p>
          }
          <fieldset [disabled]="auth.isDemo()" class="mt-4 space-y-4">
            <div>
              <label class="label" for="current">Current password</label>
              <input id="current" name="current" type="password" class="input" autocomplete="current-password" [class.invalid]="wErrors()['currentPassword']" [(ngModel)]="pw.current" />
              @if (wErrors()['currentPassword']) { <p class="field-error">{{ wErrors()['currentPassword'] }}</p> }
            </div>
            <div>
              <label class="label" for="new">New password</label>
              <input id="new" name="new" type="password" class="input" autocomplete="new-password" maxlength="100" [class.invalid]="wErrors()['newPassword']" [(ngModel)]="pw.next" />
              @if (wErrors()['newPassword']) { <p class="field-error">{{ wErrors()['newPassword'] }}</p> } @else { <p class="hint">At least 8 characters, with a letter and a number.</p> }
            </div>
            <div>
              <label class="label" for="confirm">Type it again</label>
              <input id="confirm" name="confirm" type="password" class="input" autocomplete="new-password" [class.invalid]="wErrors()['confirm']" [(ngModel)]="pw.confirm" />
              @if (wErrors()['confirm']) { <p class="field-error">{{ wErrors()['confirm'] }}</p> }
            </div>
            <button type="submit" class="btn-dark w-full" [disabled]="savingPassword()">
              @if (savingPassword()) { <app-spinner [size]="14" /> Saving } @else { Change password }
            </button>
          </fieldset>
        </form>
      </div>
    </div>
  `,
})
export class SettingsPage implements OnInit {
  private api = inject(Api);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);
  readonly goals = GOALS;

  profile = { name: '', phone: '', bio: '', goal: '', avatar: null as string | null };
  pw = { current: '', next: '', confirm: '' };
  readonly savingProfile = signal(false);
  readonly savingPassword = signal(false);
  readonly pErrors = signal<Record<string, string>>({});
  readonly wErrors = signal<Record<string, string>>({});

  ngOnInit(): void {
    const u = this.auth.user();
    if (u) this.profile = { name: u.name, phone: u.phone || '', bio: u.bio || '', goal: u.goal || '', avatar: u.avatar };
  }

  saveProfile(): void {
    const errors: Record<string, string> = {};
    const p = this.profile;
    if (p.name.trim().length < 2) errors['name'] = 'Enter your name (2 to 60 characters).';
    if (!/^[+\d\s()-]*$/.test(p.phone.trim())) errors['phone'] = 'Use digits, spaces, +, ( ) and - only.';
    this.pErrors.set(errors);
    if (Object.keys(errors).length) return;
    const body: Record<string, unknown> = { name: p.name.trim(), phone: p.phone.trim(), bio: p.bio.trim(), avatar: p.avatar };
    if (p.goal) body['goal'] = p.goal;
    this.savingProfile.set(true);
    this.api.put<User>('/auth/me', body).subscribe({
      next: (user) => {
        this.savingProfile.set(false);
        this.auth.update(user);
        this.toasts.success('Your profile is saved.');
      },
      error: (err) => {
        this.savingProfile.set(false);
        this.pErrors.set(fieldErrors(err));
        this.toasts.error(errorMessage(err, 'Your profile could not be saved.'));
      },
    });
  }

  changePassword(): void {
    const errors: Record<string, string> = {};
    const { current, next, confirm } = this.pw;
    if (!current) errors['currentPassword'] = 'Enter your current password.';
    if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) errors['newPassword'] = 'Use at least 8 characters with a letter and a number.';
    else if (confirm !== next) errors['confirm'] = 'The two passwords do not match.';
    this.wErrors.set(errors);
    if (Object.keys(errors).length) return;
    this.savingPassword.set(true);
    this.api.put<Session>('/auth/password', { currentPassword: current, newPassword: next }).subscribe({
      next: (session) => {
        this.savingPassword.set(false);
        this.auth.start(session);
        this.pw = { current: '', next: '', confirm: '' };
        this.toasts.success('Your password is changed.');
      },
      error: (err) => {
        this.savingPassword.set(false);
        this.wErrors.set(fieldErrors(err));
        this.toasts.error(errorMessage(err, 'Your password could not be changed.'));
      },
    });
  }
}
