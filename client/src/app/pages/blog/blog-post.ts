import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { Auth } from '../../core/auth';
import { Comment, Post } from '../../core/models';
import { setTitle } from '../../core/titles';
import { Toasts } from '../../core/toast';
import { PostCard } from '../../shared/cards';
import { postShot } from '../../shared/art';
import { Shot } from '../../shared/scenery';
import { Loader, UI } from '../../shared/ui';
import { Dialog } from '../../shared/dialog';

@Component({
  selector: 'app-blog-post-page',
  imports: [Shot, FormsModule, RouterLink, DatePipe, PostCard, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (post.loading() && !post.data()) {
      <div class="mx-auto max-w-3xl space-y-4 px-4 py-12" aria-busy="true">
        <div class="skeleton h-4 w-24"></div>
        <div class="skeleton h-12 w-full"></div>
        <div class="skeleton h-72 w-full"></div>
        <div class="skeleton h-4 w-full"></div>
        <div class="skeleton h-4 w-5/6"></div>
      </div>
    } @else if (post.error()) {
      <div class="page py-16">
        <app-error [message]="post.error()!" (retry)="post.load()" />
        <p class="mt-4 text-center"><a routerLink="/blog" class="btn-ghost"><app-icon name="arrow-left" [size]="16" /> All articles</a></p>
      </div>
    } @else if (post.data(); as p) {
      <article class="pb-16">
        <header class="banner is-tight under-nav">
          @if (p.cover) {
            <img [src]="p.cover | img" alt="" class="banner-shot h-full w-full object-cover" />
          } @else {
            <app-shot class="banner-shot" [name]="shot()" [eager]="true" sizes="max(100vw, 110vh)" />
          }
          <div class="banner-body mx-auto w-full max-w-4xl px-4 sm:px-6">
          <a routerLink="/blog" class="inline-flex items-center gap-1 text-sm font-medium hover:underline"><app-icon name="arrow-left" [size]="16" /> All articles</a>
          @if (p.status !== 'published') {
            <p class="badge-amber mt-4">Preview: this post is {{ p.status }} and not public yet</p>
          }
          <a [routerLink]="['/blog']" [queryParams]="{ category: p.category }" class="mt-8 block font-semibold hover:underline">{{ p.category | label }}</a>
          <h1 class="display mt-3 text-5xl text-white sm:text-7xl">{{ p.title }}</h1>
          <p class="mt-5 text-lg">{{ p.excerpt }}</p>
          <div class="mt-6 flex flex-wrap items-center gap-3 text-sm">
            <app-avatar [name]="p.author.name" [image]="p.author.avatar" [size]="36" />
            <span class="font-semibold">{{ p.author.name }}</span>
            <span aria-hidden="true">·</span>
            <time [attr.datetime]="p.publishedAt || p.createdAt">{{ p.publishedAt || p.createdAt | date: 'd MMM y' }}</time>
            <span aria-hidden="true">·</span>
            <span>{{ p.readMinutes }} min read</span>
            <span aria-hidden="true">·</span>
            <span>{{ p.views }} {{ p.views === 1 ? 'view' : 'views' }}</span>
          </div>
        </div></header>

        @if (p.cover) {
          <div class="mx-auto mt-8 max-w-4xl px-4 sm:px-6">
            <div class="h-64 overflow-hidden rounded-2xl sm:h-96">
              <img [src]="p.cover | img" alt="" class="h-full w-full object-cover" />
            </div>
          </div>
        }

        <div class="mx-auto mt-10 max-w-3xl px-4 sm:px-6">
          <div class="prose-body text-[1.05rem]">
            @for (para of paragraphs(); track $index) {
              <p class="whitespace-pre-line">{{ para }}</p>
            }
          </div>

          @if (p.tags.length) {
            <div class="mt-8 flex flex-wrap gap-2">
              @for (t of p.tags; track t) {
                <a [routerLink]="['/blog']" [queryParams]="{ tag: t }" class="badge hover:bg-ink-200">#{{ t }}</a>
              }
            </div>
          }

          <div class="mt-8 flex flex-wrap items-center gap-2 border-y border-ink-200 py-4">
            <button type="button" class="btn-outline" [disabled]="liking() || p.status !== 'published'" [attr.aria-pressed]="!!p.liked" (click)="like()">
              <app-icon name="heart" [size]="16" [filled]="!!p.liked" [class.text-brand-600]="p.liked" />
              {{ p.liked ? 'Liked' : 'Like' }}
              <span class="text-ink-500">{{ p.likeCount || 0 }}</span>
            </button>
            <button type="button" class="btn-ghost" (click)="share()"><app-icon name="share" [size]="16" /> Share</button>
            <a href="#comments" class="btn-ghost"><app-icon name="message" [size]="16" /> {{ comments().length }} {{ comments().length === 1 ? 'comment' : 'comments' }}</a>
          </div>

          <!-- Comments -->
          <section id="comments" class="mt-10 scroll-mt-24" aria-labelledby="comments-title">
            <h2 id="comments-title" class="display text-2xl">Comments</h2>

            @if (!auth.signedIn()) {
              <p class="card-pad mt-4 text-sm text-ink-600">
                <a [routerLink]="['/auth/login']" [queryParams]="{ next: router.url }" class="font-semibold text-brand-700 hover:underline">Sign in</a>
                to join the conversation.
              </p>
            } @else if (p.status === 'published') {
              <form class="card-pad mt-4 space-y-3" (ngSubmit)="addComment()" novalidate>
                <div class="flex gap-3">
                  <app-avatar [name]="auth.user()!.name" [image]="auth.user()!.avatar" [size]="36" />
                  <div class="flex-1">
                    <label for="comment-body" class="sr-only">Your comment</label>
                    <textarea
                      id="comment-body"
                      name="body"
                      rows="3"
                      maxlength="1000"
                      class="input"
                      [class.invalid]="commentError()"
                      placeholder="Share a thought or ask a question"
                      [(ngModel)]="draft"
                    ></textarea>
                    @if (commentError()) {
                      <p class="field-error">{{ commentError() }}</p>
                    }
                  </div>
                </div>
                <div class="flex justify-end">
                  <button type="submit" class="btn-primary btn-sm" [disabled]="sending()">
                    @if (sending()) {
                      <app-spinner [size]="12" />
                    }
                    Post comment
                  </button>
                </div>
              </form>
            }

            <ul class="mt-6 space-y-4">
              @for (c of comments(); track c._id) {
                <li class="flex gap-3">
                  <app-avatar [name]="who(c).name" [image]="who(c).avatar" [size]="36" />
                  <div class="min-w-0 flex-1 rounded-2xl bg-white px-4 py-3 ring-1 ring-ink-200">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <p class="text-sm font-semibold">
                        {{ who(c).name }}
                        @if (who(c)._id === p.author._id) {
                          <span class="badge-brand ml-1">Author</span>
                        }
                      </p>
                      <div class="flex items-center gap-2">
                        <time class="text-xs text-ink-500" [attr.datetime]="c.at">{{ c.at | ago }}</time>
                        @if (canDelete(c)) {
                          <button type="button" class="rounded p-1 text-ink-500 hover:bg-red-50 hover:text-red-600" [disabled]="deleting() === c._id" (click)="removeComment(c)" aria-label="Delete comment">
                            <app-icon name="trash" [size]="14" />
                          </button>
                        }
                      </div>
                    </div>
                    <p class="mt-1 whitespace-pre-line break-words text-sm text-ink-700">{{ c.body }}</p>
                  </div>
                </li>
              } @empty {
                <li class="text-sm text-ink-500">No comments yet. Be the first to say something.</li>
              }
            </ul>
          </section>
        </div>

        @if (related().length) {
          <section class="page mt-16">
            <h2 class="display text-2xl">More on {{ p.category | label }}</h2>
            <div class="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              @for (r of related(); track r._id) {
                <app-post-card [post]="r" />
              }
            </div>
          </section>
        }
      </article>
    }
  `,
})
export class BlogPostPage {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private toasts = inject(Toasts);
  private title = inject(Title);
  readonly router = inject(Router);
  readonly auth = inject(Auth);

  readonly slug = input.required<string>();
  readonly post = new Loader(() => this.api.get<Post>(`/blog/${encodeURIComponent(this.slug())}`));

  readonly liking = signal(false);
  readonly sending = signal(false);
  readonly deleting = signal<string | null>(null);
  readonly commentError = signal('');
  readonly draft = signal('');

  readonly shot = computed(() => postShot(this.post.data()?.category || ''));
  readonly paragraphs = computed(() => (this.post.data()?.body || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean));
  readonly comments = computed(() => this.post.data()?.comments || []);
  // Related posts come without category or author; they share this post's category.
  readonly related = computed(() => {
    const p = this.post.data();
    return (p?.related || []).map((r) => ({ ...r, category: r.category || p!.category }));
  });

  constructor() {
    effect(() => {
      this.slug();
      untracked(() => {
        this.draft.set('');
        this.commentError.set('');
        this.post.load();
      });
    });
    effect(() => {
      const p = this.post.data();
      if (p) setTitle(this.title, p.title);
    });
  }

  private needAccount(): boolean {
    if (this.auth.signedIn()) return false;
    this.router.navigate(['/auth/login'], { queryParams: { next: this.router.url } });
    return true;
  }

  /** The commenter; their account may have been deleted since. */
  who(c: Comment): { _id: string; name: string; avatar?: string | null } {
    return (c.user as Comment['user'] | null) ?? { _id: '', name: 'Former member', avatar: null };
  }

  canDelete(c: Comment): boolean {
    const me = this.auth.user();
    if (!me) return false;
    return me.role === 'admin' || this.who(c)._id === me.id || this.post.data()?.author._id === me.id;
  }

  like(): void {
    if (this.needAccount()) return;
    const p = this.post.data()!;
    this.liking.set(true);
    this.api.post<{ liked: boolean; likeCount: number }>(`/blog/${p._id}/like`).subscribe({
      next: (res) => {
        this.liking.set(false);
        this.post.data.update((old) => (old ? { ...old, liked: res.liked, likeCount: res.likeCount } : old));
      },
      error: (err) => {
        this.liking.set(false);
        this.toasts.error(errorMessage(err, 'That did not work. Please try again.'));
      },
    });
  }

  async share(): Promise<void> {
    const p = this.post.data()!;
    const url = location.href.split('#')[0];
    if (navigator.share) {
      try {
        await navigator.share({ title: p.title, text: p.excerpt, url });
      } catch {
        /* the visitor closed the share sheet */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      this.toasts.success('Link copied. Paste it anywhere to share.');
    } catch {
      this.toasts.error('The link could not be copied. Copy it from the address bar instead.');
    }
  }

  addComment(): void {
    const body = this.draft().trim();
    if (body.length < 2) {
      this.commentError.set('Write 2 to 1000 characters.');
      return;
    }
    this.commentError.set('');
    this.sending.set(true);
    const p = this.post.data()!;
    this.api.post<Comment[]>(`/blog/${p._id}/comments`, { body }).subscribe({
      next: (comments) => {
        this.sending.set(false);
        this.draft.set('');
        this.post.data.update((old) => (old ? { ...old, comments } : old));
        this.toasts.success('Your comment was posted.');
      },
      error: (err) => {
        this.sending.set(false);
        this.commentError.set(fieldErrors(err)['body'] || '');
        this.toasts.error(errorMessage(err, 'Your comment could not be posted.'));
      },
    });
  }

  async removeComment(c: Comment): Promise<void> {
    if (!await this.dialog.ask('Delete this comment?')) return;
    const p = this.post.data()!;
    this.deleting.set(c._id);
    this.api.delete(`/blog/${p._id}/comments/${c._id}`).subscribe({
      next: () => {
        this.deleting.set(null);
        this.post.data.update((old) => (old ? { ...old, comments: (old.comments || []).filter((x) => x._id !== c._id) } : old));
        this.toasts.success('Comment deleted.');
      },
      error: (err) => {
        this.deleting.set(null);
        this.toasts.error(errorMessage(err, 'The comment could not be deleted.'));
      },
    });
  }
}
