import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api';
import { Auth } from '../../core/auth';
import { Post } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, LabelPipe, Loader } from '../../shared/ui';
import { StatusBadge } from './parts';
import { Dialog } from '../../shared/dialog';

@Component({
  selector: 'app-studio-posts-page',
  imports: [RouterLink, DatePipe, Icon, Empty, ErrorBox, LabelPipe, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-lg font-semibold">My blog posts</h2>
        <p class="text-sm text-ink-500">
          @if (isAdmin()) {
            As an admin, your posts go live as soon as you publish them.
          } @else {
            An admin reads each post before it goes live. You get a notification when it is published or needs changes.
          }
        </p>
      </div>
      <a routerLink="/studio/posts/new" class="btn-primary"><app-icon name="edit" [size]="16" /> Write a post</a>
    </div>

    @if (list.loading()) {
      <div class="space-y-3">@for (i of [1, 2, 3]; track i) { <div class="skeleton h-20"></div> }</div>
    } @else if (list.error()) {
      <app-error [message]="list.error()!" (retry)="list.load()" />
    } @else if (list.data(); as items) {
      <ul class="space-y-3">
        @for (p of items; track p._id) {
          <li class="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <a [routerLink]="['/studio/posts', p._id]" class="font-semibold hover:text-brand-700">{{ p.title }}</a>
                <app-status [status]="p.status" />
              </div>
              <p class="mt-1 text-sm text-ink-500">
                {{ p.category | label }} · {{ p.readMinutes }} min read ·
                @if (p.status === 'published') { published {{ p.publishedAt | date: 'd MMM y' }} · {{ p.views }} views } @else { updated {{ p.updatedAt | date: 'd MMM y' }} }
              </p>
              @if (p.status === 'rejected') {
                <p class="mt-1 text-sm text-red-700">An admin asked for changes. Edit the post, then send it for review again.</p>
              }
            </div>
            <div class="flex flex-wrap gap-2">
              <a [routerLink]="['/blog', p.slug]" class="btn-ghost btn-sm"><app-icon name="eye" [size]="14" /> {{ p.status === 'published' ? 'View' : 'Preview' }}</a>
              @if (p.status === 'published' || p.status === 'pending') {
                <button type="button" class="btn-outline btn-sm" [disabled]="busy() === p._id" (click)="unpublish(p)">{{ p.status === 'pending' ? 'Withdraw' : 'Unpublish' }}</button>
              }
              @if (p.status === 'draft' || p.status === 'rejected') {
                <button type="button" class="btn-primary btn-sm" [disabled]="busy() === p._id" (click)="publish(p)">{{ isAdmin() ? 'Publish' : 'Send for review' }}</button>
              }
              @if (isAdmin() && p.status === 'pending') {
                <button type="button" class="btn-primary btn-sm" [disabled]="busy() === p._id" (click)="publish(p)">Publish</button>
              }
              <a [routerLink]="['/studio/posts', p._id]" class="btn-outline btn-sm" [attr.aria-label]="'Edit ' + p.title"><app-icon name="edit" [size]="14" /> Edit</a>
              <button type="button" class="btn-danger btn-sm" [disabled]="busy() === p._id" (click)="remove(p)" [attr.aria-label]="'Delete ' + p.title"><app-icon name="trash" [size]="14" /></button>
            </div>
          </li>
        } @empty {
          <li class="card">
            <app-empty icon="newspaper" title="No posts yet" text="Share training tips, recipes or answers to the questions members ask you most.">
              <a routerLink="/studio/posts/new" class="btn-primary btn-sm">Write your first post</a>
            </app-empty>
          </li>
        }
      </ul>
    }
  `,
})
export class StudioPostsPage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private auth = inject(Auth);
  private toasts = inject(Toasts);
  readonly list = new Loader(() => this.api.get<Post[]>('/blog/mine'));
  readonly busy = signal<string | null>(null);

  ngOnInit(): void {
    this.list.load();
  }

  isAdmin(): boolean {
    return this.auth.has('admin');
  }

  publish(p: Post): void {
    this.act(p, `/blog/${p._id}/publish`, (n) => (n.status === 'published' ? `"${n.title}" is live.` : `"${n.title}" was sent for review.`));
  }

  async unpublish(p: Post): Promise<void> {
    if (p.status === 'published' && !await this.dialog.ask(`Take "${p.title}" off the blog? It goes back to your drafts.`)) return;
    this.act(p, `/blog/${p._id}/unpublish`, (n) => `"${n.title}" is back in your drafts.`);
  }

  private act(p: Post, path: string, message: (n: Post) => string): void {
    this.busy.set(p._id);
    this.api.post<Post>(path).subscribe({
      next: (n) => {
        this.busy.set(null);
        this.list.data.update((items) => items?.map((x) => (x._id === p._id ? { ...x, status: n.status, publishedAt: n.publishedAt } : x)) ?? items);
        this.toasts.success(message(n));
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }

  async remove(p: Post): Promise<void> {
    if (!await this.dialog.ask(`Delete "${p.title}"? Its comments and likes are deleted too. This cannot be undone.`)) return;
    this.busy.set(p._id);
    this.api.delete(`/blog/${p._id}`).subscribe({
      next: () => {
        this.busy.set(null);
        this.list.data.update((items) => items?.filter((x) => x._id !== p._id) ?? items);
        this.toasts.success('Post deleted.');
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err));
      },
    });
  }
}
