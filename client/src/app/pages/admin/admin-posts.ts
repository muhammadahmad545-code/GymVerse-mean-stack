import { Slide } from '../../shared/fx';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Post } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, ImgPipe, LabelPipe, Loader, Spinner } from '../../shared/ui';
import { AdminCounts, AdminHead, badgeClass } from './admin-shared';
import { Dialog } from '../../shared/dialog';

type PostStatus = Post['status'];
const TABS: { status: PostStatus; text: string; empty: string; hint: string }[] = [
  { status: 'pending', text: 'Waiting for review', empty: 'No posts waiting', hint: 'When a trainer sends a post for review, it shows up here.' },
  { status: 'published', text: 'Published', empty: 'Nothing published yet', hint: 'Published posts appear on the blog.' },
  { status: 'rejected', text: 'Rejected', empty: 'No rejected posts', hint: 'Posts you send back to their author show up here.' },
  { status: 'draft', text: 'Drafts', empty: 'No drafts', hint: 'Posts still being written, or taken off the blog.' },
];

@Component({
  selector: 'app-admin-posts',
  imports: [Slide, DatePipe, RouterLink, Icon, Empty, ErrorBox, ImgPipe, LabelPipe, Spinner, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Blog review" text="Trainers' posts wait here until you read and publish them. The author is notified of each decision.">
      <a routerLink="/studio/posts/new" class="btn-primary"><app-icon name="edit" [size]="16" /> Write a post</a>
    </app-admin-head>

    <nav appSlide class="tabs mb-6" aria-label="Post status">
      @for (t of tabs; track t.status) {
        <a class="tab" [class.active]="current() === t.status" [routerLink]="[]" [queryParams]="{ status: t.status === 'pending' ? null : t.status }" [attr.aria-current]="current() === t.status ? 'page' : null">
          {{ t.text }}
          @if (t.status === 'pending' && pendingCount()) {
            <span class="badge-brand ml-1">{{ pendingCount() }}</span>
          }
        </a>
      }
    </nav>

    @if (posts.error()) {
      <app-error [message]="posts.error()!" (retry)="posts.load()" />
    } @else if (posts.loading() && !posts.data()) {
      <div class="space-y-3" aria-busy="true" aria-label="Loading">
        @for (i of [1, 2, 3]; track i) {
          <div class="card-pad space-y-3"><div class="skeleton h-4 w-1/2"></div><div class="skeleton h-3 w-full"></div></div>
        }
      </div>
    } @else if (posts.data(); as items) {
      @if (items.length) {
        <div class="space-y-3">
          @for (p of items; track p._id) {
            <article class="card overflow-hidden">
              <div class="flex flex-col gap-4 p-5 sm:flex-row">
                @if (p.cover) {
                  <img [src]="p.cover | img" alt="" class="h-24 w-full shrink-0 rounded-xl object-cover sm:w-36" loading="lazy" />
                }
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <h2 class="text-base font-semibold">{{ p.title }}</h2>
                    <span [class]="badge(p.status)">{{ p.status | label }}</span>
                  </div>
                  <p class="mt-1 text-xs text-ink-500">
                    By {{ p.author.name || 'a deleted user' }} ({{ p.author.role | label }}), {{ p.category | label }}, {{ p.readMinutes }} min read, updated {{ p.updatedAt | date: 'd MMM y' }}
                  </p>
                  <p class="mt-2 text-sm text-ink-600">{{ p.excerpt }}</p>
                  @if (p.tags.length) {
                    <div class="mt-2 flex flex-wrap gap-1.5">
                      @for (tag of p.tags; track tag) {
                        <span class="badge">#{{ tag }}</span>
                      }
                    </div>
                  }
                </div>
              </div>

              @if (openId() === p._id) {
                <div class="border-t border-ink-100 bg-ink-50/60 px-5 py-5 sm:px-8" [id]="'post-body-' + p._id">
                  @if (full.error()) {
                    <app-error [message]="full.error()!" (retry)="full.load()" />
                  } @else if (full.data(); as f) {
                    <div class="prose-body max-w-3xl">
                      @for (para of paragraphs(f.body); track $index) {
                        <p>{{ para }}</p>
                      }
                    </div>
                  } @else {
                    <div class="space-y-2" aria-busy="true" aria-label="Loading the post">
                      <div class="skeleton h-3 w-full"></div>
                      <div class="skeleton h-3 w-11/12"></div>
                      <div class="skeleton h-3 w-4/5"></div>
                    </div>
                  }
                </div>
              }

              <div class="flex flex-wrap items-center gap-2 border-t border-ink-100 px-5 py-3">
                <button type="button" class="btn-ghost btn-sm" [attr.aria-expanded]="openId() === p._id" [attr.aria-controls]="'post-body-' + p._id" (click)="toggle(p)">
                  <app-icon [name]="openId() === p._id ? 'x' : 'book'" [size]="14" /> {{ openId() === p._id ? 'Close' : 'Read the post' }}
                </button>
                @if (busy() === p._id) {
                  <app-spinner [size]="16" />
                }
                @if (p.status === 'pending' || p.status === 'rejected' || p.status === 'draft') {
                  <button type="button" class="btn-primary btn-sm" [disabled]="!!busy()" (click)="review(p, 'publish')"><app-icon name="check" [size]="14" /> Publish</button>
                }
                @if (p.status === 'pending') {
                  <button type="button" class="btn-danger btn-sm" [disabled]="!!busy()" (click)="review(p, 'reject')">Send back</button>
                }
                @if (p.status === 'published') {
                  <a [routerLink]="['/blog', p.slug]" class="btn-outline btn-sm"><app-icon name="eye" [size]="14" /> View on blog</a>
                  <button type="button" class="btn-outline btn-sm" [disabled]="!!busy()" (click)="unpublish(p)">Unpublish</button>
                }
                <button type="button" class="btn-danger btn-sm ml-auto" [disabled]="!!busy()" (click)="remove(p)" [attr.aria-label]="'Delete ' + p.title">
                  <app-icon name="trash" [size]="14" /> Delete
                </button>
              </div>
            </article>
          }
        </div>
      } @else {
        <div class="card">
          <app-empty icon="newspaper" [title]="tab().empty" [text]="tab().hint" />
        </div>
      }
    }
  `,
})
export class AdminPostsPage {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private toasts = inject(Toasts);
  private counts = inject(AdminCounts);

  readonly status = input<string>();
  readonly tabs = TABS;
  readonly tab = computed(() => TABS.find((t) => t.status === this.status()) || TABS[0]);
  readonly current = computed(() => this.tab().status);
  readonly pendingCount = computed(() => this.counts.counts()?.pendingPosts || 0);
  readonly badge = badgeClass;

  readonly posts = new Loader(() => this.api.get<Post[]>('/admin/posts', { status: this.current() }));
  readonly openId = signal<string | null>(null);
  readonly full = new Loader(() => this.api.get<Post>(`/blog/id/${this.openId()}`));
  readonly busy = signal<string | null>(null);

  constructor() {
    effect(() => {
      this.current();
      untracked(() => {
        this.openId.set(null);
        this.posts.load();
      });
    });
  }

  paragraphs(body: string | undefined): string[] {
    return (body || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  }

  toggle(p: Post): void {
    if (this.openId() === p._id) {
      this.openId.set(null);
      return;
    }
    this.openId.set(p._id);
    this.full.load();
  }

  async review(p: Post, decision: 'publish' | 'reject'): Promise<void> {
    if (decision === 'reject' && !await this.dialog.ask(`Send "${p.title}" back to ${p.author.name}? It stays off the blog and the author is told it needs changes.`)) return;
    this.run(p, this.api.put<Post>(`/blog/${p._id}/review`, { decision }), decision === 'publish' ? `"${p.title}" is live on the blog.` : `"${p.title}" was sent back to its author.`);
  }

  async unpublish(p: Post): Promise<void> {
    if (!await this.dialog.ask(`Take "${p.title}" off the blog? It goes back to draft.`)) return;
    this.run(p, this.api.post<Post>(`/blog/${p._id}/unpublish`), `"${p.title}" is back to draft.`);
  }

  async remove(p: Post): Promise<void> {
    if (!await this.dialog.ask(`Delete "${p.title}" for good? Its comments and likes go with it. This cannot be undone.`)) return;
    this.run(p, this.api.delete(`/blog/${p._id}`), `"${p.title}" was deleted.`);
  }

  private run(p: Post, request: ReturnType<Api['delete']>, done: string): void {
    this.busy.set(p._id);
    request.subscribe({
      next: () => {
        this.busy.set(null);
        if (this.openId() === p._id) this.openId.set(null);
        // Every action moves the post out of the current tab.
        this.posts.data.update((items) => (items || []).filter((x) => x._id !== p._id));
        this.counts.refresh();
        this.toasts.success(done);
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err, 'This change could not be saved.'));
      },
    });
  }
}
