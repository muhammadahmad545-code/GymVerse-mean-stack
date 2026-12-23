import { ChangeDetectionStrategy, Component, afterNextRender, inject } from '@angular/core';
import { NgxSonnerToaster } from 'ngx-sonner';
import { Toasts } from '../core/toast';

/** Where notices appear: stacked, swipeable, and paused while the mouse is over them. */
@Component({
  selector: 'app-toasts',
  imports: [NgxSonnerToaster],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ngx-sonner-toaster theme="dark" position="bottom-right" [closeButton]="true" [visibleToasts]="4" />`,
})
export class ToastHost {
  constructor() {
    const toasts = inject(Toasts);
    afterNextRender(() => toasts.ready());
  }
}
