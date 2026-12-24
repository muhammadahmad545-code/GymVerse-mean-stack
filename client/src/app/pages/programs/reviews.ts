import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { Paged, Rating, Review } from '../../core/models';
import { Toasts } from '../../core/toast';
import { UI, Loader } from '../../shared/ui';
import { Dialog } from '../../shared/dialog';

/**
 * Reviews for a program or a trainer: the list (paged), and a form to write, update or remove
 * your own review. `base` is the API path of the item, e.g. `/programs/<id>`.
 */
@Component({
  selector: 'app-reviews',
  host: { class: 'block' },
  imports: [FormsModule, RouterLink, DatePipe, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="reviews-title">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="reviews-title" class="display text-2xl">Reviews</h2>
          <div class="mt-1"><app-stars [value]="rating().average" [count]="rating().count" [size]="16" /></div>
        </div>
      </div>

      <!-- Write a review -->
      <div class="card-pad mt-6">
        @if (!auth.signedIn()) {
          <p class="text-sm text-ink-600">
            <a [routerLink]="['/auth/login']" [queryParams]="{ next: router.url }" class="font-semibold text-brand-700 hover:underline">Sign in</a>
            to write a review.
          </p>
        } @else if (blockedText()) {
          <p class="flex items-start gap-2 text-sm text-ink-600"><app-icon name="info" [size]="16" class="mt-0.5 text-ink-500" /> {{ blockedText() }}</p>
        } @else {
          <form (ngSubmit)="send()" class="space-y-4" novalidate>
            <div>
              <p class="label" id="rating-label">{{ mine() ? 'Update your review' : 'Your rating' }}</p>
              <app-star-input [(value)]="stars" />
              @if (errors()['rating']) {
                <p class="field-error">{{ errors()['rating'] }}</p>
              }
            </div>
            <div>
              <label class="label" for="review-comment">Comment <span class="font-normal text-ink-500">(optional)</span></label>
              <textarea
                id="review-comment"
                name="comment"
                rows="3"
                maxlength="1000"
                class="input"
                [class.invalid]="errors()['comment']"
                [(ngModel)]="comment"
                placeholder="What was good, and what could be better?"
              ></textarea>
              <div class="flex justify-between">
                @if (errors()['comment']) {
                  <p class="field-error">{{ errors()['comment'] }}</p>
                } @else {
                  <span></span>
                }
                <p class="hint">{{ comment().length }}/1000</p>
              </div>
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="submit" class="btn-primary" [disabled]="sending()">
                @if (sending()) {
                  <app-spinner [size]="14" />
                }
                {{ mine() ? 'Update review' : 'Post review' }}
              </button>
              @if (mine()) {
                <button type="button" class="btn-danger" [disabled]="sending()" (click)="remove()"><app-icon name="trash" [size]="14" /> Remove my review</button>
              }
            </div>
          </form>
        }
      </div>

      <!-- List -->
      <div class="mt-6">
        @if (list.loading() && !list.data()) {
          <div class="space-y-3" aria-busy="true">
            @for (i of [1, 2]; track i) {
              <div class="card-pad space-y-2"><div class="skeleton h-4 w-1/3"></div><div class="skeleton h-3 w-full"></div></div>
            }
          </div>
        } @else if (list.error()) {
          <app-error [message]="list.error()!" (retry)="list.load()" />
        } @else if (list.data(); as res) {
          <ul class="space-y-3">
            @for (r of res.items; track r._id) {
              <li class="card-pad">
                <div class="flex items-start gap-3">
                  <app-avatar [name]="r.user.name" [image]="r.user.avatar" [size]="36" />
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <p class="font-semibold">
                        {{ r.user.name }}
                        @if (r.user._id === auth.user()?.id) {
                          <span class="badge-brand ml-1">You</span>
                        }
                      </p>
                      <time class="text-xs text-ink-500" [attr.datetime]="r.createdAt">{{ r.createdAt | date: 'd MMM y' }}</time>
                    </div>
                    <app-stars [value]="r.rating" [showCount]="false" />
                    @if (r.comment) {
                      <p class="mt-2 whitespace-pre-line text-sm text-ink-700">{{ r.comment }}</p>
                    }
                    @if (auth.user()?.role === 'admin' && r.user._id !== auth.user()?.id) {
                      <button type="button" class="btn-ghost btn-sm -ml-3 mt-2 text-red-600" (click)="removeAsAdmin(r)"><app-icon name="trash" [size]="14" /> Delete review</button>
                    }
                  </div>
                </div>
              </li>
            } @empty {
              <li><app-empty icon="star" title="No reviews yet" [text]="emptyText()" /></li>
            }
          </ul>
          <app-pager [meta]="res.meta" (go)="page.set($event)" />
        }
      </div>
    </section>
  `,
})
export class Reviews {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private toasts = inject(Toasts);
  readonly auth = inject(Auth);
  readonly router = inject(Router);

  /** API path of the reviewed item, e.g. `/trainers/<id>`. */
  readonly base = input.required<string>();
  readonly rating = input.required<Rating>();
  /** When set, the signed-in user cannot review, and this explains why. */
  readonly blockedText = input<string | null>(null);
  readonly emptyText = input('Be the first to share how it went.');
  readonly rated = output<Rating>();

  readonly page = signal(1);
  readonly list = new Loader<Paged<Review>>(() => this.api.page<Review>(`${this.base()}/reviews`, { page: this.page(), limit: 5 }));
  private readonly own = new Loader(() => this.api.get<Review | null>(`${this.base()}/reviews/mine`));
  readonly mine = computed(() => this.own.data());

  readonly stars = signal(0);
  readonly comment = signal('');
  readonly sending = signal(false);
  readonly errors = signal<Record<string, string>>({});

  constructor() {
    effect(() => {
      this.base();
      this.page();
      untracked(() => this.list.load(true));
    });
    effect(() => {
      this.base();
      const signedIn = this.auth.signedIn();
      untracked(() => {
        this.stars.set(0);
        this.comment.set('');
        if (signedIn) this.own.load();
        else this.own.data.set(null);
      });
    });
    // Prefill the form with the user's own review.
    effect(() => {
      const mine = this.mine();
      if (mine) {
        untracked(() => {
          this.stars.set(mine.rating);
          this.comment.set(mine.comment || '');
        });
      }
    });
  }

  send(): void {
    if (this.stars() < 1) {
      this.errors.set({ rating: 'Choose 1 to 5 stars.' });
      return;
    }
    this.errors.set({});
    this.sending.set(true);
    this.api.post<{ review: Review; rating: Rating }>(`${this.base()}/reviews`, { rating: this.stars(), comment: this.comment().trim() }).subscribe({
      next: (res) => {
        this.sending.set(false);
        this.toasts.success(this.mine() ? 'Your review was updated.' : 'Thanks for your review.');
        this.rated.emit(res.rating);
        this.page.set(1);
        this.list.load(true);
        this.own.load(true);
      },
      error: (err) => {
        this.sending.set(false);
        this.errors.set(fieldErrors(err));
        this.toasts.error(errorMessage(err, 'Your review could not be saved.'));
      },
    });
  }

  async removeAsAdmin(review: Review): Promise<void> {
    if (!await this.dialog.ask(`Delete the review by ${review.user.name}? This cannot be undone.`, 'Delete review')) return;
    this.api.delete<{ rating: Rating }>(`${this.base()}/reviews/${review._id}`).subscribe({
      next: (res) => {
        this.toasts.success('The review was deleted.');
        this.rated.emit(res.rating);
        this.page.set(1);
        this.list.load(true);
      },
      error: (err) => this.toasts.error(errorMessage(err, 'The review could not be deleted.')),
    });
  }

  async remove(): Promise<void> {
    if (!await this.dialog.ask('Remove your review?')) return;
    this.sending.set(true);
    this.api.delete<{ rating: Rating }>(`${this.base()}/reviews/mine`).subscribe({
      next: (res) => {
        this.sending.set(false);
        this.stars.set(0);
        this.comment.set('');
        this.own.data.set(null);
        this.toasts.success('Your review was removed.');
        this.rated.emit(res.rating);
        this.list.load(true);
      },
      error: (err) => {
        this.sending.set(false);
        this.toasts.error(errorMessage(err, 'Your review could not be removed.'));
      },
    });
  }
}
