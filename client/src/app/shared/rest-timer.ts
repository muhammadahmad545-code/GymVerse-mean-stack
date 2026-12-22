import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';

/** Counts down the rest between sets. Stays in the corner of the screen, beeps and buzzes when it is time to lift. */
@Component({
  selector: 'app-rest-timer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (length()) {
      <div class="rest-timer print:hidden" role="group" aria-label="Rest timer">
        <svg viewBox="0 0 100 100" class="h-24 w-24 shrink-0" aria-hidden="true">
          <circle cx="50" cy="50" r="48" fill="#25292b" />
          <circle cx="50" cy="50" r="42" fill="none" stroke="#43494c" stroke-width="7" />
          <circle cx="50" cy="50" r="42" fill="none" [attr.stroke]="left() ? '#f0b400' : '#2fa562'" stroke-width="7" stroke-linecap="round" stroke-dasharray="264" [attr.stroke-dashoffset]="264 * (1 - share())" transform="rotate(-90 50 50)" style="transition: stroke-dashoffset 0.25s linear" />
          <text x="50" y="51" text-anchor="middle" dominant-baseline="central" class="plate-text" font-size="24" fill="#fff">{{ clock() }}</text>
        </svg>
        <div class="min-w-0 flex-1">
          <p class="font-bold text-white" role="status">{{ left() ? 'Rest' : 'Time to lift' }}</p>
          <p class="truncate text-sm text-ink-300">{{ next() }}</p>
          <div class="mt-2 flex gap-2">
            <button type="button" class="btn btn-sm bg-white/15 text-white hover:bg-white/25" (click)="add(15)">+15 s</button>
            <button type="button" class="btn btn-sm bg-white text-ink-900 hover:bg-ink-200" (click)="stop()">{{ left() ? 'Skip' : 'Close' }}</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class RestTimer {
  readonly length = signal(0);
  readonly left = signal(0);
  readonly next = signal('');
  readonly share = computed(() => (this.length() ? this.left() / this.length() : 0));
  readonly clock = computed(() => `${Math.floor(this.left() / 60)}:${String(this.left() % 60).padStart(2, '0')}`);

  private ends = 0;
  private tick?: ReturnType<typeof setInterval>;
  private audio?: AudioContext;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      void this.audio?.close();
    });
  }

  /** Call from a tap, so the browser allows the beep later. */
  start(seconds: number, next: string): void {
    clearInterval(this.tick);
    try {
      this.audio ??= new AudioContext();
      void this.audio.resume();
    } catch {
      /* no sound on this device */
    }
    this.next.set(next);
    this.length.set(seconds);
    this.left.set(seconds);
    this.ends = Date.now() + seconds * 1000;
    // Reads the clock instead of counting, so it stays right when the phone sleeps.
    this.tick = setInterval(() => this.update(), 250);
  }

  add(seconds: number): void {
    if (!this.left()) return this.start(seconds, this.next());
    this.ends += seconds * 1000;
    this.length.update((n) => n + seconds);
    this.update();
  }

  stop(): void {
    clearInterval(this.tick);
    this.length.set(0);
    this.left.set(0);
  }

  private update(): void {
    const left = Math.max(0, Math.ceil((this.ends - Date.now()) / 1000));
    if (left !== this.left()) this.left.set(left);
    if (left) return;
    clearInterval(this.tick);
    navigator.vibrate?.([200, 100, 200]);
    this.beep(0);
    this.beep(0.28);
  }

  private beep(after: number): void {
    const a = this.audio;
    if (!a || a.state !== 'running') return;
    const tone = a.createOscillator();
    const volume = a.createGain();
    const at = a.currentTime + after;
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.18, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
    tone.connect(volume).connect(a.destination);
    tone.start(at);
    tone.stop(at + 0.22);
  }
}
