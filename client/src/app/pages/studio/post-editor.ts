import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, of, switchMap, tap } from 'rxjs';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { POST_CATEGORIES } from '../../core/labels';
import { Post } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { ErrorBox, ImagePicker, ImgPipe, LabelPipe, Loader, Spinner } from '../../shared/ui';
import { ListInput, StatusBadge } from './parts';
import { UNSAVED_HOST } from '../../shared/unsaved';

@Component({
  selector: 'app-post-editor-page',
  imports: [FormsModule, RouterLink, Icon, ErrorBox, ImagePicker, ImgPipe, LabelPipe, Spinner, ListInput, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: UNSAVED_HOST,
  template: `
    <a routerLink="/studio/posts" class="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><app-icon name="arrow-left" [size]="16" /> My posts</a>

    @if (loader.loading()) {
      <div class="skeleton h-96"></div>
    } @else if (loader.error()) {
      <app-error [message]="loader.error()!" (retry)="loader.load()" />
    } @else {
      <form (ngSubmit)="save(false)" novalidate>
        <div class="mb-6 flex flex-wrap items-center gap-3">
          <h2 class="display text-2xl">{{ id() ? 'Edit post' : 'New post' }}</h2>
          @if (status()) { <app-status [status]="status()!" /> }
        </div>

        @if (!isAdmin() && status() === 'published') {
          <p class="mb-6 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <app-icon name="info" [size]="18" class="mt-0.5" /> This post is live. Saving changes takes it off the blog until an admin reviews it again.
          </p>
        }
        @if (formError()) {
          <p class="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{{ formError() }}</p>
        }

        <div class="grid gap-6 lg:grid-cols-3">
          <section class="card-pad space-y-5 lg:col-span-2">
            <div>
              <label class="label" for="title">Title</label>
              <input id="title" name="title" class="input text-base font-semibold" maxlength="120" [class.invalid]="errors()['title']" [(ngModel)]="f.title" />
              @if (errors()['title']) { <p class="field-error">{{ errors()['title'] }}</p> } @else { <p class="hint">8 to 120 characters.</p> }
            </div>
            <div>
              <label class="label" for="excerpt">Short intro</label>
              <textarea id="excerpt" name="excerpt" rows="2" class="input" maxlength="300" [class.invalid]="errors()['excerpt']" [(ngModel)]="f.excerpt"></textarea>
              @if (errors()['excerpt']) { <p class="field-error">{{ errors()['excerpt'] }}</p> } @else { <p class="hint">Shown on the blog list. {{ f.excerpt.length }} of 300 (at least 30).</p> }
            </div>
            <div>
              <div class="tabs" role="group" aria-label="Post body">
                <button type="button" class="tab" [class.active]="!preview()" [attr.aria-pressed]="!preview()" (click)="preview.set(false)">Write</button>
                <button type="button" class="tab" [class.active]="preview()" [attr.aria-pressed]="preview()" (click)="preview.set(true)">Preview</button>
              </div>
              @if (preview()) {
                <article class="min-h-72 py-5">
                  @if (f.cover) { <img [src]="f.cover | img" alt="" class="mb-5 h-56 w-full rounded-xl object-cover" /> }
                  <p class="text-sm text-ink-600">{{ f.category ? (f.category | label) : 'No category yet' }}</p>
                  <h1 class="mt-2 text-3xl font-bold">{{ f.title || 'Your title' }}</h1>
                  @if (f.excerpt) { <p class="mt-3 text-lg text-ink-600">{{ f.excerpt }}</p> }
                  <div class="prose-body mt-6">
                    @for (para of paragraphs(); track $index) { <p>{{ para }}</p> } @empty { <p class="text-ink-500">Nothing written yet.</p> }
                  </div>
                </article>
              } @else {
                <label class="sr-only" for="body">Post body</label>
                <textarea id="body" name="body" rows="18" class="input mt-3 font-[inherit] leading-7" maxlength="20000" [class.invalid]="errors()['body']" [(ngModel)]="f.body" placeholder="Write your post here. Leave an empty line between paragraphs."></textarea>
                @if (errors()['body']) { <p class="field-error">{{ errors()['body'] }}</p> }
                <p class="hint">Plain text. Leave an empty line between paragraphs. {{ words() }} words, about {{ readMinutes() }} min read. At least 100 characters.</p>
              }
            </div>
          </section>

          <section class="card-pad h-fit space-y-5">
            <div>
              <label class="label" for="category">Category</label>
              <select id="category" name="category" class="input" [class.invalid]="errors()['category']" [(ngModel)]="f.category">
                <option value="" disabled>Choose</option>
                @for (c of categories; track c) { <option [value]="c">{{ c | label }}</option> }
              </select>
              @if (errors()['category']) { <p class="field-error">{{ errors()['category'] }}</p> }
            </div>
            <div>
              <label class="label" for="tags">Tags</label>
              <app-list-input inputId="tags" placeholder="For example: deadlift" [max]="6" [maxLength]="30" [lowercase]="true" [(values)]="f.tags" (valuesChange)="dirty.set(true)" />
              @if (errors()['tags']) { <p class="field-error">{{ errors()['tags'] }}</p> }
            </div>
            <div>
              <span class="label">Cover image</span>
              <app-image-picker [(value)]="f.cover" (valueChange)="dirty.set(true)" />
            </div>
          </section>
        </div>

        <div class="sticky bottom-0 mt-6 flex flex-wrap justify-end gap-2 border-t border-ink-200 bg-ink-50/95 py-4 backdrop-blur">
          <a routerLink="/studio/posts" class="btn-ghost">Cancel</a>
          <button type="submit" class="btn-outline" [disabled]="saving()">
            @if (saving() === 'draft') { <app-spinner [size]="14" /> }
            {{ status() === 'published' || status() === 'pending' ? 'Save changes' : 'Save as draft' }}
          </button>
          @if (showPublish()) {
            <button type="button" class="btn-primary" [disabled]="saving()" (click)="save(true)">
              @if (saving() === 'publish') { <app-spinner [size]="14" /> }
              {{ isAdmin() ? 'Save and publish' : 'Save and send for review' }}
            </button>
          }
        </div>
      </form>
    }
  `,
})
export class PostEditorPage implements OnInit {
  /** True once something was typed and not yet saved. */
  readonly dirty = signal(false);
  private api = inject(Api);
  private auth = inject(Auth);
  private router = inject(Router);
  private toasts = inject(Toasts);
  readonly id = input<string>();
  readonly categories = POST_CATEGORIES;

  f = { title: '', excerpt: '', body: '', category: '', tags: [] as string[], cover: null as string | null };
  readonly status = signal<Post['status'] | null>(null);
  readonly preview = signal(false);
  readonly saving = signal<false | 'draft' | 'publish'>(false);
  readonly errors = signal<Record<string, string>>({});
  readonly formError = signal('');
  readonly loader = new Loader<Post | null>(() => {
    const id = this.id();
    return id ? this.api.get<Post>(`/blog/id/${id}`).pipe(tap((p) => this.fill(p))) : of(null);
  });

  ngOnInit(): void {
    this.loader.load();
  }

  private fill(p: Post): void {
    this.f = { title: p.title, excerpt: p.excerpt, body: p.body || '', category: p.category, tags: [...(p.tags || [])], cover: p.cover || null };
    this.status.set(p.status);
  }

  isAdmin(): boolean {
    return this.auth.has('admin');
  }

  showPublish(): boolean {
    const s = this.status();
    return this.isAdmin() ? s !== 'published' : s !== 'pending' && s !== 'published';
  }

  paragraphs(): string[] {
    return this.f.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
  }

  words(): number {
    return this.f.body.trim() ? this.f.body.trim().split(/\s+/).length : 0;
  }

  readMinutes(): number {
    return Math.max(1, Math.round(this.words() / 200));
  }

  private validate(): boolean {
    const f = this.f;
    const e: Record<string, string> = {};
    if (f.title.trim().length < 8) e['title'] = 'Write a title of 8 to 120 characters.';
    if (f.excerpt.trim().length < 30) e['excerpt'] = 'Write a short intro of 30 to 300 characters.';
    if (f.body.trim().length < 100) e['body'] = 'Write at least 100 characters.';
    if (!f.category) e['category'] = 'Choose a category.';
    this.errors.set(e);
    if (e['body']) this.preview.set(false);
    return !Object.keys(e).length;
  }

  save(publish: boolean): void {
    this.formError.set('');
    if (!this.validate()) return void this.toasts.error('Please check the highlighted fields.');
    const f = this.f;
    const body = { title: f.title.trim(), excerpt: f.excerpt.trim(), body: f.body.trim(), category: f.category, tags: f.tags, cover: f.cover };
    const id = this.id();
    let savedId = id;
    const request: Observable<Post> = id ? this.api.put<Post>(`/blog/${id}`, body) : this.api.post<Post>('/blog', body);
    this.saving.set(publish ? 'publish' : 'draft');
    request
      .pipe(
        tap((p) => (savedId = p._id)),
        switchMap((p) => (publish ? this.api.post<Post>(`/blog/${p._id}/publish`) : of(p))),
      )
      .subscribe({
        next: (p) => {
          this.dirty.set(false);
          this.saving.set(false);
          const text =
            p.status === 'published' ? (publish ? `"${p.title}" is live on the blog.` : 'Your changes are live.') : p.status === 'pending' ? `"${p.title}" is waiting for an admin to review it.` : `"${p.title}" is saved as a draft.`;
          this.toasts.success(text);
          this.router.navigateByUrl('/studio/posts');
        },
        error: (err) => {
          this.saving.set(false);
          if (savedId && !id) {
            this.toasts.error(`Saved as a draft, but not sent: ${errorMessage(err)}`);
            this.dirty.set(false);
            this.router.navigate(['/studio/posts', savedId], { replaceUrl: true });
            return;
          }
          const fields = fieldErrors(err);
          this.errors.set(fields);
          if (fields['body']) this.preview.set(false);
          if (!Object.keys(fields).length) this.formError.set(errorMessage(err, 'The post could not be saved.'));
          this.toasts.error(errorMessage(err, 'The post could not be saved.'));
        },
      });
  }
}
