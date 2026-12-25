import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Icon } from '../../shared/icon';

/** True when the server refused because the user is not an approved trainer (or is an admin). */
export function isForbidden(err: unknown): boolean {
  return err instanceof HttpErrorResponse && (err.status === 403 || err.status === 404);
}

const STATUS: Record<string, [string, string]> = {
  published: ['badge-green', 'Published'],
  approved: ['badge-green', 'Approved'],
  active: ['badge-green', 'Active'],
  draft: ['badge', 'Draft'],
  pending: ['badge-amber', 'Waiting for review'],
  rejected: ['badge-red', 'Needs changes'],
  hidden: ['badge-red', 'Hidden by admin'],
  suspended: ['badge-red', 'Suspended'],
  cancelled: ['badge-red', 'Cancelled'],
};

/** A coloured badge for a publishing status. */
@Component({
  selector: 'app-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="look()[0]">{{ look()[1] }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<string>();
  readonly look = computed(() => STATUS[this.status()] || ['badge', this.status()]);
}

/** A short list of text items (goals, equipment, tags...) edited as removable chips. */
@Component({
  selector: 'app-list-input',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div>
    <div class="flex gap-2">
      <input
        class="input"
        [id]="inputId()"
        [placeholder]="placeholder()"
        [maxLength]="maxLength()"
        [value]="draft()"
        (input)="draft.set($any($event.target).value)"
        (keydown.enter)="$event.preventDefault(); add()"
        [disabled]="values().length >= max()"
      />
      <button type="button" class="btn-outline shrink-0" (click)="add()" [disabled]="values().length >= max()">
        <app-icon name="plus" [size]="16" /> Add
      </button>
    </div>
    @if (problem()) {
      <p class="field-error">{{ problem() }}</p>
    }
    @if (values().length) {
      <ul class="mt-2 flex flex-wrap gap-2">
        @for (v of values(); track $index) {
          <li class="badge py-1 pl-3 pr-1 text-sm">
            {{ v }}
            <button type="button" class="grid h-6 w-6 place-items-center rounded-full hover:bg-ink-200" [attr.aria-label]="'Remove ' + v" (click)="remove($index)">
              <app-icon name="x" [size]="14" />
            </button>
          </li>
        }
      </ul>
    }
    <p class="hint">{{ values().length }} of {{ max() }}. Press Enter or Add after each one.</p>
  </div>`,
})
export class ListInput {
  readonly values = model<string[]>([]);
  readonly inputId = input('');
  readonly placeholder = input('');
  readonly max = input(10);
  readonly minLength = input(2);
  readonly maxLength = input(120);
  readonly lowercase = input(false);
  readonly draft = signal('');
  readonly problem = signal('');

  add(): void {
    let text = this.draft().trim();
    if (!text) return;
    if (this.lowercase()) text = text.toLowerCase();
    if (text.length < this.minLength()) return this.problem.set(`Use at least ${this.minLength()} characters.`);
    if (this.values().includes(text)) return this.problem.set('That is already in the list.');
    if (this.values().length >= this.max()) return this.problem.set(`You can add up to ${this.max()}.`);
    this.values.set([...this.values(), text]);
    this.draft.set('');
    this.problem.set('');
  }

  remove(index: number): void {
    this.values.set(this.values().filter((_, i) => i !== index));
  }
}

/** Shown on program and plan pages when the user has no approved trainer profile. */
@Component({
  selector: 'app-no-trainer-note',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="card-pad flex flex-col items-start gap-4 sm:flex-row">
    <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><app-icon name="info" /></span>
    <div>
      <h2 class="text-base font-semibold">{{ what() }} need an approved trainer profile</h2>
      @if (auth.role() === 'admin') {
        <p class="mt-1 text-sm text-ink-600">
          Admin accounts do not have a trainer profile, so they cannot write {{ what().toLowerCase() }}. You can still write blog posts and add gallery photos here,
          and look after every trainer's work from the admin area.
        </p>
        <div class="mt-4 flex flex-wrap gap-2">
          <a routerLink="/admin/programs" class="btn-outline btn-sm">All programs</a>
          <a routerLink="/studio/posts" class="btn-outline btn-sm">My blog posts</a>
          <a routerLink="/studio/gallery" class="btn-outline btn-sm">My photos</a>
        </div>
      } @else {
        <p class="mt-1 text-sm text-ink-600">
          Your trainer profile is not approved right now, so you cannot publish {{ what().toLowerCase() }}. Check your profile status, or contact the gym if you think this is a mistake.
        </p>
        <div class="mt-4 flex flex-wrap gap-2">
          <a routerLink="/studio/profile" class="btn-outline btn-sm">My trainer profile</a>
          <a routerLink="/contact" class="btn-ghost btn-sm">Contact the gym</a>
        </div>
      }
    </div>
  </div>`,
})
export class NoTrainerNote {
  readonly auth = inject(Auth);
  readonly what = input('Programs');
}

/** Days of the week as 1 to 7. */
export const DAYS = [1, 2, 3, 4, 5, 6, 7];
