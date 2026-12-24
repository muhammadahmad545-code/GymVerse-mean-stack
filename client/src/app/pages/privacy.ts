import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Gym } from '../core/gym';
import { PageHead } from '../shared/ui';

/** What the site keeps about people, in plain words. Change it whenever the site starts keeping something new. */
@Component({
  selector: 'app-privacy-page',
  imports: [RouterLink, PageHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head shot="chalk" at="50% 45%" title="Privacy" text="What we keep about you, who can see it and how to have it removed." />
    <div class="page py-14 sm:py-20">
      <div class="mx-auto max-w-2xl space-y-10">
        @for (part of parts; track part.title) {
          <section>
            <h2 class="display text-3xl">{{ part.title }}</h2>
            <ul class="mt-4 list-disc space-y-2 pl-5 text-ink-700">
              @for (line of part.lines; track line) { <li>{{ line }}</li> }
            </ul>
          </section>
        }
        <p class="border-t border-ink-200 pt-8 text-ink-700">
          Questions, or want your account deleted? <a routerLink="/contact" class="font-semibold text-ink-900 underline underline-offset-4">Write to the gym</a>
          or ask at the front desk{{ gym.area() ? ' in ' + gym.area() : '' }}.
        </p>
      </div>
    </div>
  `,
})
export class PrivacyPage {
  readonly gym = inject(Gym);
  readonly parts: { title: string; lines: string[] }[] = [
    {
      title: 'What we keep',
      lines: [
        'Your account: name, email, and a scrambled form of your password that nobody can read back.',
        'What you choose to add: phone number, photo, a few words about you and your training goal.',
        'Your membership and the payments you make at the front desk. We never ask for card details on this site.',
        'What you do here: programs you follow or ask to buy, plans you save, reviews, comments, likes and messages.',
        'If you only use the contact form or the newsletter: what you typed there.',
      ],
    },
    {
      title: 'Who can see it',
      lines: [
        'Everyone: your name and photo beside reviews and comments you post.',
        'A trainer: your name when you follow their program, and the messages you send them.',
        'Gym staff: your account, membership, payments and messages sent to the gym.',
        'We do not sell your details or use them for advertising.',
      ],
    },
    {
      title: 'Your browser and other companies',
      lines: [
        'Your browser remembers that you are signed in and which sets you ticked. The site has no advertising or tracking cookies.',
        'Fonts come from Google, the map from OpenStreetMap and trainer videos from YouTube. Loading them shows those companies your internet address.',
        'The companies that host the site, store its database and send its emails hold this information for us.',
      ],
    },
    {
      title: 'Your choices',
      lines: [
        'Change your details any time under Settings in your dashboard.',
        'Every newsletter has an unsubscribe link.',
        'Ask us to delete your account. Records of payments you made are kept for the gym\'s accounts.',
      ],
    },
  ];
}
