import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { GOALS } from '../../core/labels';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Shot, Sparks } from '../../shared/scenery';
import { LabelPipe, Spinner } from '../../shared/ui';
import { safeNext } from './login';

interface CodeCheck {
  state: 'idle' | 'checking' | 'valid' | 'invalid';
  firstName?: string;
}

@Component({
  selector: 'app-register-page',
  imports: [Shot, Sparks, FormsModule, RouterLink, Icon, Spinner, LabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-stage page flex justify-center py-12 sm:py-16">
      <div class="auth-photo"><app-shot class="join-photo w-full" name="lats" at="52% 30%" sizes="max(52vw, 66rem)" /><app-sparks /></div>
      <form class="card-pad w-full max-w-lg" (ngSubmit)="submit()" novalidate>
        <h1 class="display mt-2 text-3xl">Create your account</h1>
        <p class="mt-2 text-sm text-ink-600">Follow programs, save plans and message trainers. Choose a membership whenever you are ready.</p>

        @if (error()) {
          <div class="mt-5 flex gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
            <app-icon name="alert" [size]="18" class="mt-0.5" /> {{ error() }}
          </div>
        }

        <div class="mt-6 space-y-4">
          <div>
            <label class="label" for="name">Full name</label>
            <input id="name" name="name" class="input" autocomplete="name" maxlength="60" [class.invalid]="errors()['name']" [(ngModel)]="name" />
            @if (errors()['name']) { <p class="field-error">{{ errors()['name'] }}</p> }
          </div>
          <div>
            <label class="label" for="email">Email</label>
            <input id="email" name="email" type="email" class="input" autocomplete="email" [class.invalid]="errors()['email']" [(ngModel)]="email" />
            @if (errors()['email']) { <p class="field-error">{{ errors()['email'] }}</p> }
          </div>
          <div>
            <label class="label" for="password">Password</label>
            <div class="relative">
              <input
                id="password"
                name="password"
                class="input pr-11"
                autocomplete="new-password"
                maxlength="100"
                aria-describedby="password-rules"
                [type]="show() ? 'text' : 'password'"
                [class.invalid]="errors()['password']"
                [(ngModel)]="password"
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-500 hover:text-ink-800"
                [attr.aria-label]="show() ? 'Hide password' : 'Show password'"
                [attr.aria-pressed]="show()"
                (click)="show.set(!show())"
              >
                <app-icon [name]="show() ? 'eye-off' : 'eye'" [size]="18" />
              </button>
            </div>
            <ul id="password-rules" class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              @for (r of rules(); track r.text) {
                <li class="inline-flex items-center gap-1" [class]="r.ok ? 'text-emerald-700' : 'text-ink-500'">
                  <app-icon [name]="r.ok ? 'check-circle' : 'check'" [size]="14" /> {{ r.text }}
                </li>
              }
            </ul>
            @if (errors()['password']) { <p class="field-error">{{ errors()['password'] }}</p> }
          </div>
          <div>
            <label class="label" for="goal">Your main goal <span class="font-normal text-ink-500">(optional)</span></label>
            <select id="goal" name="goal" class="input" [class.invalid]="errors()['goal']" [(ngModel)]="goal">
              <option value="">Choose later</option>
              @for (g of goals; track g) {
                <option [value]="g">{{ g | label }}</option>
              }
            </select>
            @if (errors()['goal']) { <p class="field-error">{{ errors()['goal'] }}</p> }
          </div>
          <div>
            <label class="label" for="referral">Referral code <span class="font-normal text-ink-500">(optional)</span></label>
            <input
              id="referral"
              name="referralCode"
              class="input uppercase"
              maxlength="16"
              autocomplete="off"
              aria-describedby="referral-state"
              [class.invalid]="errors()['referralCode'] || code().state === 'invalid'"
              [(ngModel)]="referralCode"
              (ngModelChange)="checkSoon()"
            />
            <p id="referral-state" class="mt-1 text-xs" aria-live="polite">
              @switch (code().state) {
                @case ('checking') { <span class="text-ink-500">Checking the code...</span> }
                @case ('valid') { <span class="inline-flex items-center gap-1 text-emerald-700"><app-icon name="gift" [size]="14" /> Invited by {{ code().firstName }}. You both get 14 free membership days once you pay.</span> }
                @case ('invalid') { <span class="text-red-600">That code was not found. Check it, or leave the box empty.</span> }
                @default { <span class="text-ink-500">Got a code from a friend? You both get 14 free membership days.</span> }
              }
            </p>
            @if (errors()['referralCode']) { <p class="field-error">{{ errors()['referralCode'] }}</p> }
          </div>
        </div>

        <p class="mt-5 text-xs text-ink-500">By creating an account you agree to use GymVerse respectfully and to let us email you about your account. We never sell your details.</p>

        <button type="submit" class="btn-primary mt-5 w-full" [disabled]="busy()">
          @if (busy()) { <app-spinner [size]="16" /> Creating your account } @else { Create account }
        </button>
        <p class="mt-5 text-center text-sm text-ink-600">
          Already have an account?
          <a routerLink="/auth/login" [queryParams]="next() ? { next: next() } : {}" class="font-semibold text-brand-700 hover:underline">Sign in</a>
        </p>
        <p class="mt-2 text-center text-xs text-ink-500">What we keep about you is on our <a routerLink="/privacy" class="underline underline-offset-4">privacy page</a>.</p>
      </form>
    </section>
  `,
})
export class RegisterPage implements OnInit, OnDestroy {
  private api = inject(Api);
  private auth = inject(Auth);
  private router = inject(Router);
  private toasts = inject(Toasts);
  readonly ref = input<string>();
  readonly next = input<string>();
  readonly goals = GOALS;

  name = '';
  email = '';
  password = '';
  goal = '';
  referralCode = '';
  readonly show = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly errors = signal<Record<string, string>>({});
  readonly code = signal<CodeCheck>({ state: 'idle' });
  private timer: ReturnType<typeof setTimeout> | null = null;
  private checkId = 0;

  ngOnInit(): void {
    const ref = (this.ref() || '').trim();
    if (ref) {
      this.referralCode = ref.toUpperCase().slice(0, 16);
      this.check();
    }
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  rules(): { text: string; ok: boolean }[] {
    return [
      { text: 'At least 8 characters', ok: this.password.length >= 8 },
      { text: 'A letter', ok: /[A-Za-z]/.test(this.password) },
      { text: 'A number', ok: /\d/.test(this.password) },
    ];
  }

  checkSoon(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.check(), 350);
  }

  private check(): void {
    const code = this.referralCode.trim().toUpperCase();
    const id = ++this.checkId;
    if (!code) return this.code.set({ state: 'idle' });
    this.code.set({ state: 'checking' });
    this.api.get<{ valid: boolean; firstName?: string }>(`/referrals/check/${encodeURIComponent(code)}`).subscribe({
      next: (r) => {
        if (id === this.checkId) this.code.set(r.valid ? { state: 'valid', firstName: r.firstName } : { state: 'invalid' });
      },
      error: () => {
        if (id === this.checkId) this.code.set({ state: 'idle' });
      },
    });
  }

  submit(): void {
    const errors: Record<string, string> = {};
    const name = this.name.trim();
    if (name.length < 2) errors['name'] = 'Enter your name (2 to 60 characters).';
    if (!/^\S+@\S+\.\S+$/.test(this.email.trim())) errors['email'] = 'Enter a valid email address.';
    if (this.rules().some((r) => !r.ok)) errors['password'] = 'Use at least 8 characters with a letter and a number.';
    if (this.code().state === 'invalid') errors['referralCode'] = 'This referral code does not exist.';
    this.errors.set(errors);
    this.error.set('');
    if (Object.keys(errors).length) return;

    const body: Record<string, unknown> = { name, email: this.email.trim(), password: this.password };
    if (this.goal) body['goal'] = this.goal;
    if (this.referralCode.trim()) body['referralCode'] = this.referralCode.trim().toUpperCase();
    this.busy.set(true);
    this.auth.register(body).subscribe({
      next: (s) => {
        this.busy.set(false);
        this.toasts.success(`Welcome to GymVerse, ${s.user.name.split(' ')[0]}! Check your email for a link to confirm your address.`);
        this.router.navigateByUrl(safeNext(this.next()) || '/dashboard');
      },
      error: (err) => {
        this.busy.set(false);
        this.errors.set(fieldErrors(err));
        this.error.set(errorMessage(err, 'Your account could not be created. Please try again.'));
      },
    });
  }
}
