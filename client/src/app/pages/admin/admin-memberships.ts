import { ChangeDetectionStrategy, Component, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { MembershipPlan } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { Empty, ErrorBox, Loader, MoneyPipe, Spinner } from '../../shared/ui';
import { AdminHead } from './admin-shared';
import { Dialog } from '../../shared/dialog';

interface PlanForm {
  name: string;
  tagline: string;
  monthlyPrice: number | null;
  yearlyPrice: number | null;
  features: string[];
  highlighted: boolean;
  active: boolean;
  order: number | null;
}

const blank = (): PlanForm => ({ name: '', tagline: '', monthlyPrice: null, yearlyPrice: null, features: [''], highlighted: false, active: true, order: 0 });

@Component({
  selector: 'app-admin-memberships',
  imports: [FormsModule, RouterLink, Icon, Empty, ErrorBox, MoneyPipe, Spinner, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Membership plans" text="The plans members can join. Members pay at the front desk, so prices here are what the desk charges.">
      <a routerLink="/memberships" class="btn-outline"><app-icon name="eye" [size]="16" /> Public page</a>
      @if (!editing()) {
        <button type="button" class="btn-primary" (click)="startNew()"><app-icon name="plus" [size]="16" /> New plan</button>
      }
    </app-admin-head>

    @if (editing()) {
      <form #formEl class="card-pad mb-8" (ngSubmit)="save()" novalidate aria-labelledby="plan-form-title">
        <h2 id="plan-form-title" class="text-lg font-semibold">{{ editing() === 'new' ? 'New plan' : 'Edit plan' }}</h2>
        <div class="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label for="plan-name" class="label">Name</label>
            <input id="plan-name" name="name" class="input" [class.invalid]="errors()['name']" [(ngModel)]="form.name" maxlength="40" required />
            @if (errors()['name']) {
              <p class="field-error">{{ errors()['name'] }}</p>
            }
          </div>
          <div>
            <label for="plan-tagline" class="label">Tagline <span class="font-normal text-ink-500">(optional)</span></label>
            <input id="plan-tagline" name="tagline" class="input" [class.invalid]="errors()['tagline']" [(ngModel)]="form.tagline" maxlength="120" placeholder="For example: Everything you need to start" />
            @if (errors()['tagline']) {
              <p class="field-error">{{ errors()['tagline'] }}</p>
            }
          </div>
          <div>
            <label for="plan-monthly" class="label">Monthly price ({{ currency() }})</label>
            <input id="plan-monthly" name="monthlyPrice" type="number" min="0" max="1000000" step="1" inputmode="numeric" class="input" [class.invalid]="errors()['monthlyPrice']" [(ngModel)]="form.monthlyPrice" required />
            @if (errors()['monthlyPrice']) {
              <p class="field-error">{{ errors()['monthlyPrice'] }}</p>
            }
          </div>
          <div>
            <label for="plan-yearly" class="label">Yearly price ({{ currency() }})</label>
            <input id="plan-yearly" name="yearlyPrice" type="number" min="0" max="10000000" step="1" inputmode="numeric" class="input" [class.invalid]="errors()['yearlyPrice']" [(ngModel)]="form.yearlyPrice" required />
            @if (errors()['yearlyPrice']) {
              <p class="field-error">{{ errors()['yearlyPrice'] }}</p>
            } @else if (form.monthlyPrice && form.yearlyPrice) {
              <p class="hint">{{ savingText() }}</p>
            }
          </div>
        </div>

        <fieldset class="mt-6">
          <legend class="label">Features</legend>
          <p class="hint -mt-1 mb-2">Up to 12 short lines, shown as a checklist on the plan card.</p>
          <div class="space-y-2">
            @for (f of form.features; track $index; let i = $index) {
              <div class="flex gap-2">
                <label [for]="'feature-' + i" class="sr-only">Feature {{ i + 1 }}</label>
                <input [id]="'feature-' + i" [name]="'feature-' + i" class="input" maxlength="120" [(ngModel)]="form.features[i]" placeholder="For example: Open gym access, 6am to 11pm" />
                <button type="button" class="btn-ghost btn-sm shrink-0" (click)="removeFeature(i)" [attr.aria-label]="'Remove feature ' + (i + 1)"><app-icon name="x" [size]="16" /></button>
              </div>
            }
          </div>
          @if (errors()['features']) {
            <p class="field-error">{{ errors()['features'] }}</p>
          }
          @if (form.features.length < 12) {
            <button type="button" class="btn-outline btn-sm mt-2" (click)="addFeature()"><app-icon name="plus" [size]="14" /> Add a feature</button>
          }
        </fieldset>

        <div class="mt-6 grid gap-5 sm:grid-cols-3">
          <div>
            <label for="plan-order" class="label">Order</label>
            <input id="plan-order" name="order" type="number" min="0" max="100" step="1" class="input" [class.invalid]="errors()['order']" [(ngModel)]="form.order" />
            @if (errors()['order']) {
              <p class="field-error">{{ errors()['order'] }}</p>
            } @else {
              <p class="hint">Lower numbers are shown first (0 to 100).</p>
            }
          </div>
          <label class="flex items-start gap-3 rounded-xl border border-ink-200 p-3 text-sm">
            <input type="checkbox" name="highlighted" class="mt-0.5 h-4 w-4 accent-brand-600" [(ngModel)]="form.highlighted" />
            <span><span class="font-medium text-ink-900">Highlight</span><span class="block text-xs text-ink-500">Marked as the most popular choice.</span></span>
          </label>
          <label class="flex items-start gap-3 rounded-xl border border-ink-200 p-3 text-sm">
            <input type="checkbox" name="active" class="mt-0.5 h-4 w-4 accent-brand-600" [(ngModel)]="form.active" />
            <span><span class="font-medium text-ink-900">Open to join</span><span class="block text-xs text-ink-500">Unticked plans are hidden from the public page.</span></span>
          </label>
        </div>

        <div class="mt-6 flex flex-wrap gap-2">
          <button type="submit" class="btn-primary" [disabled]="saving()">
            @if (saving()) {
              <app-spinner [size]="16" /> Saving
            } @else {
              {{ editing() === 'new' ? 'Create plan' : 'Save changes' }}
            }
          </button>
          <button type="button" class="btn-ghost" (click)="cancel()" [disabled]="saving()">Cancel</button>
        </div>
      </form>
    }

    @if (plans.error()) {
      <app-error [message]="plans.error()!" (retry)="plans.load()" />
    } @else if (!plans.data()) {
      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
        @for (i of [1, 2, 3]; track i) {
          <div class="card-pad space-y-3"><div class="skeleton h-5 w-1/2"></div><div class="skeleton h-8 w-2/3"></div><div class="skeleton h-3 w-full"></div></div>
        }
      </div>
    } @else if (plans.data()!.length) {
      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        @for (p of plans.data()!; track p._id) {
          <article class="card flex flex-col p-5" [class.ring-2]="p.highlighted" [class.ring-brand-500]="p.highlighted" [class.opacity-70]="!p.active">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h2 class="text-lg font-semibold">{{ p.name }}</h2>
                @if (p.tagline) {
                  <p class="text-sm text-ink-500">{{ p.tagline }}</p>
                }
              </div>
              <div class="flex flex-col items-end gap-1">
                <span [class]="p.active ? 'badge-green' : 'badge'">{{ p.active ? 'Open' : 'Retired' }}</span>
                @if (p.highlighted) {
                  <span class="badge-brand">Highlighted</span>
                }
              </div>
            </div>
            <p class="mt-4"><span class="display text-2xl">{{ p.monthlyPrice | money: p.currency }}</span> <span class="text-sm text-ink-500">a month</span></p>
            <p class="text-sm text-ink-500">or {{ p.yearlyPrice | money: p.currency }} a year</p>
            <ul class="mt-4 flex-1 space-y-1.5 text-sm text-ink-700">
              @for (f of p.features; track $index) {
                <li class="flex items-start gap-2"><app-icon name="check" [size]="15" class="mt-0.5 shrink-0 text-emerald-600" />{{ f }}</li>
              } @empty {
                <li class="text-ink-500">No features listed.</li>
              }
            </ul>
            <div class="mt-4 flex items-center justify-between border-t border-ink-100 pt-3 text-xs text-ink-500">
              <span><span class="font-semibold text-ink-800">{{ p.activeMembers || 0 }}</span> active {{ p.activeMembers === 1 ? 'member' : 'members' }}</span>
              <span>Order {{ p.order }}</span>
            </div>
            <div class="mt-3 flex gap-2">
              <button type="button" class="btn-outline btn-sm flex-1" (click)="startEdit(p)" [disabled]="!!busy()"><app-icon name="edit" [size]="14" /> Edit</button>
              <button type="button" class="btn-danger btn-sm" (click)="remove(p)" [disabled]="!!busy()" [attr.aria-label]="'Delete ' + p.name">
                @if (busy() === p._id) {
                  <app-spinner [size]="14" />
                } @else {
                  <app-icon name="trash" [size]="14" />
                }
              </button>
            </div>
          </article>
        }
      </div>
    } @else {
      <div class="card">
        <app-empty icon="credit-card" title="No plans yet" text="Create the first membership plan so people can join.">
          <button type="button" class="btn-primary btn-sm" (click)="startNew()">New plan</button>
        </app-empty>
      </div>
    }
  `,
})
export class AdminMembershipsPage implements OnInit {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private toasts = inject(Toasts);
  private formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  readonly plans = new Loader(() => this.api.get<MembershipPlan[]>('/memberships/all'));
  readonly editing = signal<string | null>(null);
  readonly saving = signal(false);
  readonly busy = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  form: PlanForm = blank();

  ngOnInit(): void {
    this.plans.load();
  }

  currency(): string {
    return this.plans.data()?.[0]?.currency || 'PKR';
  }

  savingText(): string {
    const m = Number(this.form.monthlyPrice) || 0;
    const y = Number(this.form.yearlyPrice) || 0;
    const full = m * 12;
    if (!full || y >= full) return 'Paying yearly is not cheaper than paying monthly.';
    return `Yearly saves ${Math.round(((full - y) / full) * 100)}% compared with 12 monthly payments.`;
  }

  startNew(): void {
    this.form = blank();
    this.errors.set({});
    this.editing.set('new');
    this.scrollToForm();
  }

  startEdit(p: MembershipPlan): void {
    this.form = {
      name: p.name,
      tagline: p.tagline || '',
      monthlyPrice: p.monthlyPrice,
      yearlyPrice: p.yearlyPrice,
      features: p.features.length ? [...p.features] : [''],
      highlighted: p.highlighted,
      active: p.active,
      order: p.order,
    };
    this.errors.set({});
    this.editing.set(p._id);
    this.scrollToForm();
  }

  cancel(): void {
    this.editing.set(null);
    this.errors.set({});
  }

  addFeature(): void {
    if (this.form.features.length < 12) this.form.features = [...this.form.features, ''];
  }

  removeFeature(i: number): void {
    this.form.features = this.form.features.filter((_, n) => n !== i);
    if (!this.form.features.length) this.form.features = [''];
  }

  private scrollToForm(): void {
    setTimeout(() => this.formEl()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  private validate(): Record<string, string> {
    const f = this.form;
    const errors: Record<string, string> = {};
    const name = f.name.trim();
    if (name.length < 2 || name.length > 40) errors['name'] = 'Name the plan (2 to 40 characters).';
    if (f.tagline.trim().length > 120) errors['tagline'] = 'Keep the tagline under 120 characters.';
    const isInt = (v: number | null, max: number) => v !== null && (v as unknown) !== '' && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= max;
    if (!isInt(f.monthlyPrice, 1000000)) errors['monthlyPrice'] = 'Enter a monthly price: a whole number from 0 to 1,000,000.';
    if (!isInt(f.yearlyPrice, 10000000)) errors['yearlyPrice'] = 'Enter a yearly price: a whole number from 0 to 10,000,000.';
    if (f.order !== null && (f.order as unknown) !== '' && !isInt(f.order, 100)) errors['order'] = 'Use a whole number from 0 to 100.';
    const features = f.features.map((x) => x.trim()).filter(Boolean);
    if (features.length > 12) errors['features'] = 'Add up to 12 features.';
    else if (features.some((x) => x.length < 2 || x.length > 120)) errors['features'] = 'Each feature needs 2 to 120 characters.';
    return errors;
  }

  save(): void {
    const errors = this.validate();
    this.errors.set(errors);
    if (Object.keys(errors).length) return;
    const f = this.form;
    const body = {
      name: f.name.trim(),
      tagline: f.tagline.trim(),
      monthlyPrice: Number(f.monthlyPrice),
      yearlyPrice: Number(f.yearlyPrice),
      features: f.features.map((x) => x.trim()).filter(Boolean),
      highlighted: f.highlighted,
      active: f.active,
      order: f.order === null || (f.order as unknown) === '' ? 0 : Number(f.order),
    };
    const id = this.editing();
    const request = id === 'new' ? this.api.post<MembershipPlan>('/memberships', body) : this.api.put<MembershipPlan>(`/memberships/${id}`, body);
    this.saving.set(true);
    request.subscribe({
      next: (plan) => {
        this.saving.set(false);
        this.editing.set(null);
        this.toasts.success(id === 'new' ? `The ${plan.name} plan was created.` : `The ${plan.name} plan was saved.`);
        this.plans.load(true);
      },
      error: (err) => {
        this.saving.set(false);
        const fields = fieldErrors(err);
        const mapped: Record<string, string> = {};
        for (const [key, message] of Object.entries(fields)) mapped[key.startsWith('features') ? 'features' : key] = message;
        this.errors.set(mapped);
        const msg = errorMessage(err, 'The plan could not be saved.');
        // A duplicate name comes back as a plain message; show it under the name field.
        if (!Object.keys(mapped).length && /name|exists|duplicate/i.test(msg)) this.errors.set({ name: msg });
        this.toasts.error(msg);
      },
    });
  }

  async remove(p: MembershipPlan): Promise<void> {
    const members = p.activeMembers || 0;
    const warning = members
      ? `${members} ${members === 1 ? 'member is' : 'members are'} on "${p.name}", so it will be retired (hidden from the public page) instead of deleted. Their memberships stay valid.`
      : `Delete "${p.name}"? If anyone has ever joined it, it is retired instead so their records stay valid. Otherwise it is removed for good.`;
    if (!await this.dialog.ask(warning)) return;
    this.busy.set(p._id);
    this.api.delete<MembershipPlan | undefined>(`/memberships/${p._id}`).subscribe({
      next: (retired) => {
        this.busy.set(null);
        if (retired && retired._id) {
          this.toasts.show('Members use this plan, so it was hidden instead of deleted.', 'info', 7000);
          this.plans.data.update((list) => (list || []).map((x) => (x._id === p._id ? { ...x, active: false } : x)));
        } else {
          this.toasts.success(`The ${p.name} plan was deleted.`);
          this.plans.data.update((list) => (list || []).filter((x) => x._id !== p._id));
        }
        if (this.editing() === p._id) this.editing.set(null);
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(errorMessage(err, 'The plan could not be deleted.'));
      },
    });
  }
}
